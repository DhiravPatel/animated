import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { MotionBlurPass } from './motionBlur.js';
import { rand } from './textures.js';
import { Smoke } from './smoke.js';
import { makeVehicle, setVehicleAssets } from './vehicles.js';
import { LANE, buildWorld } from './highway.js';

// Turns the photograph so the highway in it runs on from ours. That also puts its sun to
// the right and a little behind the racers.
const SUN_AZIMUTH = 0.36;

// Frees GPU resources for a subtree, leaving anything marked as shared.
function disposeTree(obj) {
  obj.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (m.userData.shared) continue;
      for (const key of ['map', 'emissiveMap', 'normalMap', 'roughnessMap']) if (m[key] && !m[key].userData.shared) m[key].dispose();
      m.dispose();
    }
  });
}

export class RaceScene {
  constructor(container, assets) {
    this.container = container;
    this.assets = assets;
    setVehicleAssets(assets);
    this.onTick = null;
    this.idle = { pos: 0, vel: 0, nitro: 0, wobble: 0 };
    this.view = { mode: 'menu', p: this.idle, b: this.idle, intro: 1, winner: null };
    this.time = 0;
    this.trackLen = 0;
    this.cars = {};
    this.playerColor = new THREE.Color('#1d4f86');
    this.fireworkClock = 0;
    this.wordPop = 0;

    const renderer = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.85;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    // Real sky: the HDR lights the scene, a sharper copy of it is the backdrop. Both are
    // turned so the sun sits where SUN_AZIMUTH says.
    const scene = (this.scene = new THREE.Scene());
    const turn = assets.sun.azimuth - SUN_AZIMUTH;
    scene.background = assets.sky;
    scene.environment = assets.env;
    scene.backgroundRotation.y = turn;
    scene.environmentRotation.y = turn;
    scene.environmentIntensity = 0.72;
    scene.fog = new THREE.FogExp2(assets.haze, 0.0007);
    const el = assets.sun.elevation;
    this.sunDir = new THREE.Vector3(Math.cos(el) * Math.cos(SUN_AZIMUTH), Math.sin(el), Math.cos(el) * Math.sin(SUN_AZIMUTH));

    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 3000);
    this.camera.position.set(6, 3, 8);

    const sun = (this.sun = new THREE.DirectionalLight(0xfff0dc, 6.2));
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    const sc = sun.shadow.camera;
    sc.left = -80;
    sc.right = 80;
    sc.top = 80;
    sc.bottom = -80;
    sc.near = 1;
    sc.far = 520;
    sc.updateProjectionMatrix();
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = 0.06;
    scene.add(sun, sun.target);

    this.smoke = new Smoke(scene);

    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }));
    this.composer.addPass(new RenderPass(scene, this.camera));
    this.blur = new MotionBlurPass(this.camera);
    this.composer.addPass(this.blur);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.06, 0.4, 1.0);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.buildTrack(900);
    this.setCars({ playerColor: '#1d4f86', botColor: '#b9481c', playerName: '', botName: '', playerType: 'sports', botType: 'concept' });

    this._resize = this._resize.bind(this);
    this.ro = new ResizeObserver(this._resize);
    this.ro.observe(container);
    this._resize();

    this.last = performance.now();
    this._loop = this._loop.bind(this);
    this.raf = requestAnimationFrame(this._loop);
  }

  // ---------- world ----------

  buildTrack(len) {
    if (this.world && Math.abs(len - this.trackLen) < 1) return;
    if (this.world) {
      this.scene.remove(this.world.group);
      disposeTree(this.world.group);
    }
    this.trackLen = len;
    this.world = buildWorld(len, this.assets);
    this.scene.add(this.world.group);
  }

  // ---------- cars ----------

  setCars({ playerColor, botColor, playerName, botName, playerType, botType }) {
    for (const k of ['p', 'b']) {
      if (this.cars[k]) {
        this.scene.remove(this.cars[k].group);
        disposeTree(this.cars[k].group);
      }
    }
    this.playerColor.set(playerColor);
    this.cars.p = makeVehicle(playerType, playerColor, playerName, false);
    this.cars.b = makeVehicle(botType, botColor, botName, true);
    this.scene.add(this.cars.p.group, this.cars.b.group);
  }

  // ---------- effects ----------

  _rear(who) {
    return this.cars[who === 'bot' ? 'b' : 'p'].group.position;
  }

  // A mistake locks the rear tyres for a moment.
  skid(who) {
    const p = this._rear(who);
    for (const s of [-0.75, 0.75]) this.smoke.emit(p.x + s, 0.2, p.z + 1.4, { count: 4, size: 0.7, grow: 2.6, life: 0.9, alpha: 0.4 });
  }

  launch(who) {
    const p = this._rear(who);
    for (const s of [-0.75, 0.75]) this.smoke.emit(p.x + s, 0.2, p.z + 1.5, { count: 9, size: 0.8, grow: 3.4, life: 1.6, alpha: 0.42 });
  }

  // ---------- frame ----------

  _updateCar(car, r, lane, dt) {
    const t = this.time;
    const g = car.group;
    const wob = r.wobble || 0;
    const boosting = r.nitro > 0;
    g.position.set(lane + Math.sin(t * 0.7 + car.phase) * 0.14 + Math.sin(t * 38) * 0.22 * wob, 0, -r.pos);
    g.rotation.y = Math.sin(t * 36) * 0.13 * wob;
    car.body.rotation.z = Math.sin(t * 29) * 0.025 * wob;
    const accel = dt > 0 ? (r.vel - car.prevVel) / dt : 0;
    car.prevVel = r.vel;
    car.pitch += (THREE.MathUtils.clamp(accel * 0.0005, -0.01, 0.018) - car.pitch) * Math.min(1, dt * 8);
    car.body.rotation.x = car.pitch;
    for (const w of car.wheels) w.pivot.rotateOnAxis(w.axis, -(r.vel * dt) / w.r);

    for (const f of car.flames) {
      f.visible = boosting;
      if (boosting) f.scale.set(1, 1, rand(0.6, 1.25));
    }
    if (car.tag) car.tag.visible = this.view.mode === 'finish' || (this.view.mode === 'race' && this.view.intro >= 1);
  }

  _updateCamera(dt) {
    const v = this.view;
    const cam = this.camera;
    const t = this.time;
    const p = this.cars.p.group.position;
    const k = 1 - Math.exp(-dt * 5);
    let fov = 42;

    if (v.mode === 'race') {
      const e = THREE.MathUtils.smootherstep(v.intro, 0, 1);
      const ang = (1 - e) * 2.5; // sweep from the front quarter to behind
      const boost = v.p.nitro > 0 ? 1 : 0;
      const dist = 8.2 + Math.min(v.p.vel, 70) * 0.012;
      const shake = (boost * 0.07 + (v.p.wobble || 0) * 0.1) * (v.p.vel > 2 ? 1 : 0);
      const tx = -LANE * 0.5 + Math.sin(ang) * dist + (Math.random() - 0.5) * shake;
      const buzz = Math.min(v.p.vel, 70) / 70;
      const ty = 2.05 + (1 - e) * 0.2 + (Math.sin(t * 23) + Math.sin(t * 37.3)) * 0.004 * buzz + (Math.random() - 0.5) * shake;
      cam.position.x += (tx - cam.position.x) * (e < 1 ? 1 : k);
      cam.position.y += (ty - cam.position.y) * (e < 1 ? 1 : k);
      cam.position.z = p.z + Math.cos(ang) * dist;
      cam.lookAt(-LANE * 0.35 * e + p.x * (1 - e), 1.3 - 0.35 * (1 - e), p.z - 13 * e);
      fov = 46 + Math.min(v.p.vel, 75) * 0.2 + boost * 5;
    } else {
      // Slow showcase orbit (menu) or victory orbit (finish)
      const target = v.mode === 'finish' && v.winner === 'bot' ? this.cars.b.group.position : p;
      const a = t * (v.mode === 'finish' ? 0.45 : 0.2) + 0.6;
      const r = v.mode === 'finish' ? 9.5 : 9;
      const tx = target.x + LANE + Math.sin(a) * r;
      const tz = target.z + Math.cos(a) * r;
      const ty = 1.45 + Math.sin(t * 0.3) * 0.35;
      const kk = this.snap ? 1 : 1 - Math.exp(-dt * 2.5);
      cam.position.x += (tx - cam.position.x) * kk;
      cam.position.y += (ty - cam.position.y) * kk;
      cam.position.z += (tz - cam.position.z) * kk;
      cam.lookAt(target.x + LANE, 0.9, target.z);
      this.snap = false;
    }
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov += (fov - cam.fov) * Math.min(1, dt * 4);
      cam.updateProjectionMatrix();
    }

    // Keep the car out from under the menu panel on wide screens.
    const off = v.mode === 'menu' && this.w > 980 ? -0.17 : 0;
    this.offset = (this.offset ?? off) + (off - (this.offset ?? off)) * Math.min(1, dt * 3);
    if (Math.abs(this.offset) > 0.001) cam.setViewOffset(this.w, this.h, this.offset * this.w, 0, this.w, this.h);
    else if (cam.view) cam.clearViewOffset();
  }

  _loop(now) {
    this.raf = requestAnimationFrame(this._loop);
    const real = Math.min(0.25, (now - this.last) / 1000);
    const dt = Math.min(0.05, real); // visuals never take a big jump
    this.last = now;
    this.time += dt;
    this.onTick?.(real);
    const v = this.view;

    this._updateCar(this.cars.p, v.p, -LANE, dt);
    this._updateCar(this.cars.b, v.b, LANE, dt);
    this._updateCamera(dt);
    const cam = this.camera;
    const pz = this.cars.p.group.position.z;
    this.world.update(dt, pz);

    // The sun's shadow box follows the player; snapped so shadow edges don't crawl.
    const sz = Math.round(pz / 4) * 4;
    this.sun.target.position.set(4, 0, sz - 38);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 260);

    this.smoke.update(dt);
    this.blur.setCars([this.cars.p.group.position, this.cars.b.group.position]);
    this.blur.shutter = v.mode === 'race' && dt > 0 ? Math.min(1, 1 / 60 / dt) * 0.75 : 0;
    this.bloom.strength = 0.06;
    this.composer.render(dt);
  }

  snapCamera() {
    this.snap = true;
  }

  _resize() {
    const w = (this.w = Math.max(1, this.container.clientWidth));
    const h = (this.h = Math.max(1, this.container.clientHeight));
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    disposeTree(this.scene);
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
