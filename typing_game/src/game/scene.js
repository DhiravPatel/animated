import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { MONO, glowTex, rand } from './textures.js';
import { makeVehicle, setVehicleAssets } from './vehicles.js';
import { LANE, buildWorld } from './world.js';

// Where the sun sits relative to the road: behind the racers and off to the right, so
// the cars are lit from behind the camera and tree shadows fall across the lanes.
const SUN_AZIMUTH = THREE.MathUtils.degToRad(64);

const hdr = (hex, k = 2) => new THREE.Color(hex).multiplyScalar(k);

class Particles {
  constructor(n, map) {
    this.n = n;
    this.cursor = 0;
    this.pos = new Float32Array(n * 3).fill(-9999);
    this.col = new Float32Array(n * 3);
    this.base = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.max = new Float32Array(n);
    this.grav = new Float32Array(n);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ size: 0.26, map, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })
    );
    this.points.frustumCulled = false;
  }

  emit(x, y, z, { count = 10, color, speed = 6, life = 0.7, gravity = 9, bias = [0, 0, 0], spread = 0.2 }) {
    for (let k = 0; k < count; k++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.n;
      const u = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const sp = speed * rand(0.35, 1);
      this.pos[i * 3] = x + rand(-spread, spread);
      this.pos[i * 3 + 1] = y + rand(-spread, spread);
      this.pos[i * 3 + 2] = z + rand(-spread, spread);
      this.vel[i * 3] = s * Math.cos(a) * sp + bias[0];
      this.vel[i * 3 + 1] = u * sp + bias[1];
      this.vel[i * 3 + 2] = s * Math.sin(a) * sp + bias[2];
      const c = Array.isArray(color) ? color[Math.floor(Math.random() * color.length)] : color;
      this.base[i * 3] = c.r;
      this.base[i * 3 + 1] = c.g;
      this.base[i * 3 + 2] = c.b;
      this.life[i] = this.max[i] = life * rand(0.6, 1);
      this.grav[i] = gravity;
    }
  }

  update(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const j = i * 3;
      if (this.life[i] <= 0) {
        this.pos[j + 1] = -9999;
        continue;
      }
      this.vel[j + 1] -= this.grav[i] * dt;
      this.pos[j] += this.vel[j] * dt;
      this.pos[j + 1] += this.vel[j + 1] * dt;
      this.pos[j + 2] += this.vel[j + 2] * dt;
      if (this.pos[j + 1] < 0.05 && this.vel[j + 1] < 0) {
        this.pos[j + 1] = 0.05;
        this.vel[j + 1] *= -0.4;
      }
      const f = this.life[i] / this.max[i];
      this.col[j] = this.base[j] * f;
      this.col[j + 1] = this.base[j + 1] * f;
      this.col[j + 2] = this.base[j + 2] * f;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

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
    this.playerColor = new THREE.Color('#1f7fd6');
    this.fireworkClock = 0;
    this.wordPop = 0;

    const renderer = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.85;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
    scene.fog = new THREE.FogExp2(assets.haze, 0.0026);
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

    this.glow = glowTex();
    this.glow.userData.shared = true;

    this._buildSpeedLines();
    this.particles = new Particles(900, this.glow);
    scene.add(this.particles.points);
    this._buildHologram();

    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.07, 0.5, 1.0);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.buildTrack(900);
    this.setCars({ playerColor: '#1f7fd6', botColor: '#f0641e', playerName: '', botName: '', playerType: 'sports', botType: 'concept' });

    this._resize = this._resize.bind(this);
    this.ro = new ResizeObserver(this._resize);
    this.ro.observe(container);
    this._resize();

    this.last = performance.now();
    this._loop = this._loop.bind(this);
    this.raf = requestAnimationFrame(this._loop);
  }

  // ---------- world ----------

  _buildSpeedLines() {
    const n = (this.slN = 90);
    this.slData = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.slData[i * 3] = side * rand(2.5, 14);
      this.slData[i * 3 + 1] = rand(0.2, 7);
      this.slData[i * 3 + 2] = rand(-80, 10);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    this.speedLines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    this.speedLines.frustumCulled = false;
    this.scene.add(this.speedLines);
  }

  _buildHologram() {
    const c = (this.holoCanvas = document.createElement('canvas'));
    c.width = 1024;
    c.height = 256;
    this.holoTex = new THREE.CanvasTexture(c);
    this.holoTex.colorSpace = THREE.SRGBColorSpace;
    this.holo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.holoTex, transparent: true, depthWrite: false, fog: false, color: hdr('#ffffff', 1.25) }));
    this.holo.scale.set(13, 3.25, 1);
    this.holo.visible = false;
    this.holo.renderOrder = 5;
    this.scene.add(this.holo);
  }

  setWord(word, typed) {
    const g = this.holoCanvas.getContext('2d');
    const { width: w, height: h } = this.holoCanvas;
    g.clearRect(0, 0, w, h);
    if (!word) {
      this.holoTex.needsUpdate = true;
      return;
    }
    const size = Math.min(180, (w - 90) / (word.length * 0.62));
    g.font = `700 ${size}px ${MONO}`;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    const cw = g.measureText('m').width;
    const tw = cw * word.length;
    let x = (w - tw) / 2;
    // dark plate so the word reads against a bright sky
    g.fillStyle = 'rgba(8,10,20,0.6)';
    g.beginPath();
    g.roundRect(x - 34, h / 2 - size * 0.66, tw + 68, size * 1.32, size * 0.22);
    g.fill();
    const col = '#' + this.playerColor.getHexString();
    for (let i = 0; i < word.length; i++) {
      if (i < typed) {
        g.shadowColor = col;
        g.shadowBlur = 22;
        g.fillStyle = col;
        g.fillText(word[i], x, h / 2);
        g.shadowBlur = 0;
        g.fillStyle = 'rgba(255,255,255,0.55)';
        g.fillText(word[i], x, h / 2);
      } else {
        g.shadowBlur = 0;
        g.fillStyle = 'rgba(255,255,255,0.14)';
        g.fillText(word[i], x, h / 2);
        g.lineWidth = 4;
        g.strokeStyle = 'rgba(255,255,255,0.9)';
        g.strokeText(word[i], x, h / 2);
      }
      x += cw;
    }
    g.shadowBlur = 0;
    this.holoTex.needsUpdate = true;
  }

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

  sparks(who) {
    const p = this.cars[who === 'bot' ? 'b' : 'p'].group.position;
    this.particles.emit(p.x, 0.3, p.z + 1, {
      count: 26,
      color: [hdr('#ffb020', 2), hdr('#ff4a2e', 2), hdr('#ffffff', 1.5)],
      speed: 7,
      life: 0.6,
      gravity: 14,
      bias: [0, 3, 6],
    });
  }

  popWord() {
    const h = this.holo.position;
    this.wordPop = 1;
    this.particles.emit(h.x, h.y, h.z, {
      count: 34,
      color: [hdr('#' + this.playerColor.getHexString(), 2), hdr('#ffffff', 1.4)],
      speed: 9,
      life: 0.55,
      gravity: 4,
      spread: 1.6,
      bias: [0, 1, -this.view.p.vel * 0.7],
    });
  }

  nitroBurst(who) {
    const p = this.cars[who === 'bot' ? 'b' : 'p'].group.position;
    this.particles.emit(p.x, 0.6, p.z + 2.4, {
      count: 70,
      color: [hdr('#4fd8ff', 2.4), hdr('#ffffff', 2), hdr('#7a6bff', 2)],
      speed: 12,
      life: 0.8,
      gravity: 2,
      bias: [0, 1, 10],
    });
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
      if (boosting) f.scale.set(1.4, 1.4, rand(1.1, 1.8));
    }
    if (boosting) {
      this.particles.emit(g.position.x, 0.4, g.position.z + 2.5, {
        count: 2,
        color: [hdr('#4fd8ff', 2), hdr('#ffffff', 1.6)],
        speed: 2.5,
        life: 0.5,
        gravity: -1,
        bias: [0, 0.4, 4],
        spread: 0.3,
      });
    }
    if (car.tag) car.tag.visible = this.view.mode === 'finish' || (this.view.mode === 'race' && this.view.intro >= 1);
  }

  _updateCamera(dt) {
    const v = this.view;
    const cam = this.camera;
    const t = this.time;
    const p = this.cars.p.group.position;
    const k = 1 - Math.exp(-dt * 5);
    let fov = 50;

    if (v.mode === 'race') {
      const e = THREE.MathUtils.smootherstep(v.intro, 0, 1);
      const ang = (1 - e) * 2.5; // sweep from the front quarter to behind
      const boost = v.p.nitro > 0 ? 1 : 0;
      const dist = 8.4 + Math.min(v.p.vel, 70) * 0.03;
      const shake = (boost * 0.07 + (v.p.wobble || 0) * 0.1) * (v.p.vel > 2 ? 1 : 0);
      const tx = -LANE * 0.5 + Math.sin(ang) * dist + (Math.random() - 0.5) * shake;
      const ty = 3.0 + (1 - e) * 0.6 + (Math.random() - 0.5) * shake;
      cam.position.x += (tx - cam.position.x) * (e < 1 ? 1 : k);
      cam.position.y += (ty - cam.position.y) * (e < 1 ? 1 : k);
      cam.position.z = p.z + Math.cos(ang) * dist;
      cam.lookAt(-LANE * 0.35 * e + p.x * (1 - e), 1.3, p.z - 13 * e);
      fov = 58 + Math.min(v.p.vel, 75) * 0.3 + boost * 7;
    } else {
      // Slow showcase orbit (menu) or victory orbit (finish)
      const target = v.mode === 'finish' && v.winner === 'bot' ? this.cars.b.group.position : p;
      const a = t * (v.mode === 'finish' ? 0.45 : 0.2) + 0.6;
      const r = v.mode === 'finish' ? 9.5 : 9;
      const tx = target.x + LANE + Math.sin(a) * r;
      const tz = target.z + Math.cos(a) * r;
      const ty = 2.3 + Math.sin(t * 0.3) * 0.5;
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

    // Hologram of the word being typed, floating over the player's lane
    const racing = v.mode === 'race' && v.intro >= 1;
    this.holo.visible = racing;
    if (racing) {
      this.wordPop = Math.max(0, this.wordPop - dt * 5);
      const s = 1 + this.wordPop * 0.35;
      this.holo.scale.set(13 * s, 3.25 * s, 1);
      this.holo.position.set(-LANE * 0.4, 5.5 + Math.sin(this.time * 2.2) * 0.1, pz - 11);
    }

    // Speed streaks
    const sp = v.mode === 'race' ? v.p.vel : 0;
    const arr = this.speedLines.geometry.attributes.position.array;
    const lenK = 0.04 + (v.p.nitro > 0 ? 0.05 : 0);
    for (let i = 0; i < this.slN; i++) {
      const j = i * 3;
      this.slData[j + 2] += sp * dt * 1.4;
      if (this.slData[j + 2] > 10) this.slData[j + 2] -= 90;
      const x = cam.position.x + this.slData[j];
      const z = cam.position.z + this.slData[j + 2];
      arr[i * 6] = x;
      arr[i * 6 + 1] = this.slData[j + 1];
      arr[i * 6 + 2] = z;
      arr[i * 6 + 3] = x;
      arr[i * 6 + 4] = this.slData[j + 1];
      arr[i * 6 + 5] = z - sp * lenK;
    }
    this.speedLines.geometry.attributes.position.needsUpdate = true;
    this.speedLines.material.opacity = THREE.MathUtils.clamp((sp - 30) / 50, 0, 1) * 0.1 + (v.p.nitro > 0 ? 0.2 : 0);

    // Fireworks for the winner
    if (v.mode === 'finish') {
      this.fireworkClock -= dt;
      if (this.fireworkClock <= 0) {
        this.fireworkClock = v.winner === 'player' ? 0.28 : 0.9;
        const c = this.cars[v.winner === 'bot' ? 'b' : 'p'];
        const hues = ['#22e3ff', '#ff3d81', '#b6ff3c', '#ffb020', '#9d6bff', '#ffffff'];
        this.particles.emit(c.group.position.x + rand(-9, 9), rand(6, 13), c.group.position.z + rand(-9, 9), {
          count: 46,
          color: hdr(hues[Math.floor(Math.random() * hues.length)], 2.4),
          speed: 8,
          life: 1.3,
          gravity: 3.5,
        });
      }
    }

    this.particles.update(dt);
    this.bloom.strength = 0.07 + (v.p.nitro > 0 && v.mode === 'race' ? 0.22 : 0);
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
