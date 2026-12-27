// Renderer, cascaded sun shadows, photographed skies that follow the clock, haze and film finish.
import * as THREE from 'three'
import { CSM } from 'three/addons/csm/CSM.js'
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode, DepthOfFieldEffect, Effect, BlendFunction } from 'postprocessing'
import { N8AOPostPass } from 'n8ao'
import { lod, setLod } from './lod.js'
import { G, clamp, lerp, smooth } from './g.js'

export const U = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uFogSun: { value: new THREE.Color() }, uFogTop: { value: new THREE.Color() }, uTime: { value: 0 }, uWind: { value: 1 } }
let csm = null
const waiting = new Set()
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif'
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogV = mvPosition.xyz;\n#endif'
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor; varying vec3 vFogV; uniform float fogDensity; uniform vec3 uSun, uFogSun, uFogTop;\n#endif'
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
{ float d = length(vFogV); vec3 w = normalize((vec4(vFogV, 0.) * viewMatrix).xyz);
  float s = pow(max(dot(w, normalize(uSun * vec3(1., .3, 1.))), 0.), 5.);
  vec3 fc = mix(mix(fogColor, uFogTop, smoothstep(.02, .45, w.y)), uFogSun, s * .85);
  float wy = cameraPosition.y + w.y * d; float hf = exp(-max(mix(cameraPosition.y, wy, .6), 0.) * .006);
  float f = 1. - exp(-pow(d * fogDensity * hf, 1.25)); gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, clamp(f, 0., 1.)); }
#endif`

// Every lit material passes through here so it gets cascaded shadows and the directional haze.
export function patch(m, extra) {
  if (m.userData.patched) return m
  m.userData.patched = true; m.shadowSide = m.side === THREE.DoubleSide ? THREE.DoubleSide : THREE.FrontSide
  if (extra) m.userData.extra = extra
  if (csm) wire(m); else waiting.add(m)
  return m
}
function wire(m) {
  if (m.isMeshStandardMaterial) csm.setupMaterial(m)
  const base = m.onBeforeCompile, ex = m.userData.extra
  m.onBeforeCompile = (s, r) => { base?.call(m, s, r); Object.assign(s.uniforms, U); ex?.(s, r) }
  m.customProgramCacheKey = () => 'mc' + (ex ? ex.toString().length + '|' + (m.userData.key || m.uuid) : '')
  m.needsUpdate = true
}

class Grade extends Effect {
  constructor() {
    super('Grade', `uniform float amt, dead, flash;
    void mainImage(const in vec4 c, const in vec2 uv, out vec4 o){ vec3 k = c.rgb; float l = dot(k, vec3(.2126,.7152,.0722));
      k = mix(vec3(l), k, 1.12); vec3 sh = vec3(.94,1.,1.07), hi = vec3(1.06,1.,.92); k *= mix(sh, hi, smoothstep(.05,.75,l)); k = mix(k, k*k*(3.-2.*k), .28);
      vec2 q = uv - .5; k *= 1. - dot(q,q) * (.55 + amt);
      float n = fract(sin(dot(uv * resolution + fract(time) * 91.7, vec2(12.9898,78.233))) * 43758.5453); k += (n - .5) * .03 * (.15 + sqrt(max(l, 0.)));
      k = mix(k, vec3(dot(k, vec3(.33))) * vec3(.95,.8,.74), dead); k += flash; o = vec4(k, c.a); }`,
    { blendFunction: BlendFunction.NORMAL, uniforms: new Map([['amt', new THREE.Uniform(0)], ['dead', new THREE.Uniform(0)], ['flash', new THREE.Uniform(0)]]) })
  }
}

// Photographs of real skies, keyed to the hour. The sun sits at the centre of each picture.
const KEYS = [
  { h: 0, img: 'dusk', night: 1, sky: .0, sun: 0x9db4ff, si: 1.7, env: .85, fog: 0x0a0e18, fs: 0x141a28, ft: 0x070a14, ex: 1.15 },
  { h: 5, img: 'dusk', night: 1, sky: .03, sun: 0x9db4ff, si: 1.5, env: .8, fog: 0x10141f, fs: 0x1d2233, ft: 0x0b0f1c, ex: 1.15 },
  { h: 6.3, img: 'dawn', night: 0, sky: .8, sun: 0xffa56b, si: 1.7, env: .75, fog: 0xb09a92, fs: 0xf0b488, ft: 0x7f90ad, ex: 1 },
  { h: 8.5, img: 'morning', night: 0, sky: 1, sun: 0xffd9ae, si: 3.7, env: .85, fog: 0xb6b9b4, fs: 0xecd9bb, ft: 0x86a3c2, ex: .95 },
  { h: 12, img: 'noon', night: 0, sky: 1, sun: 0xfff1dc, si: 4.4, env: .95, fog: 0xb8c4cf, fs: 0xdcdcd4, ft: 0x86a8cf, ex: .9 },
  { h: 15.5, img: 'noon', night: 0, sky: 1, sun: 0xffe6c2, si: 4.3, env: .92, fog: 0xc0c2bd, fs: 0xe9dcc2, ft: 0x86a4c8, ex: .92 },
  { h: 17.6, img: 'gold', night: 0, sky: 1, sun: 0xffb673, si: 4.1, env: .8, fog: 0xc3a584, fs: 0xffcf8f, ft: 0x86a0b4, ex: .98 },
  { h: 19.1, img: 'sunset', night: 0, sky: .5, sun: 0xff9458, si: 2.8, env: .72, fog: 0xa87a63, fs: 0xffa15c, ft: 0x7d7f9b, ex: 1.05 },
  { h: 20.3, img: 'dusk', night: .25, sky: .45, sun: 0xb58fb0, si: .8, env: .6, fog: 0x51495c, fs: 0x8d6a72, ft: 0x37405e, ex: 1.1 },
  { h: 21.5, img: 'dusk', night: 1, sky: .07, sun: 0x9db4ff, si: 1.7, env: .85, fog: 0x11151f, fs: 0x1d2130, ft: 0x0b0f1c, ex: 1.15 },
  { h: 24, img: 'dusk', night: 1, sky: .0, sun: 0x9db4ff, si: 1.7, env: .85, fog: 0x0a0e18, fs: 0x141a28, ft: 0x070a14, ex: 1.15 },
]
for (const k of KEYS) for (const c of ['sun', 'fog', 'fs', 'ft']) k[c] = new THREE.Color(k[c])

export function createRender(canvas, skies) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false })
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false
  const scene = (G.scene = new THREE.Scene()), cam = (G.camera = new THREE.PerspectiveCamera(52, 1, .12, 6000))
  scene.fog = new THREE.FogExp2(0xc3a584, .00052)
  const Q = { low: { mp: .8, sh: 1024, far: 100, ao: false, aa: 0, every: [1, 3, 9] }, medium: { mp: 1.3, sh: 1024, far: 150, ao: true, aa: 1, every: [1, 3, 8] }, high: { mp: 2.1, sh: 2048, far: 220, ao: true, aa: 1, every: [1, 2, 5] }, ultra: { mp: 4.2, sh: 3072, far: 300, ao: true, aa: 2, every: [1, 2, 3] } }
  let q = Q[G.settings.quality] || Q.medium
  csm = new CSM({ maxFar: q.far, cascades: 3, mode: 'custom', customSplitsCallback: (n, near, far, out) => { out.push(.075, .3, 1) }, parent: scene, shadowMapSize: q.sh, lightDirection: new THREE.Vector3(-1, -1, 0), camera: cam, lightMargin: 260, lightNear: 1, lightFar: 1600, shadowBias: -.00012, lightIntensity: 3 })
  csm.fade = true
  csm.lights.forEach((l, i) => { l.shadow.normalBias = [.02, .06, .16][i]; l.shadow.radius = 1.6 })
  waiting.forEach(wire); waiting.clear()

  const skyU = { a: { value: null }, b: { value: null }, k: { value: 0 }, ga: { value: 1 }, gb: { value: 1 }, night: { value: 0 }, sun: U.uSun, sunC: { value: new THREE.Color() }, fog: { value: new THREE.Color() }, fs: U.uFogSun, t: U.uTime, disk: { value: 1 }, haze: { value: 1 } }
  const skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform sampler2D a,b; uniform float k,ga,gb,night,t,disk,haze; uniform vec3 sun,sunC,fog,fs;
    float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
    vec3 look(sampler2D m, vec2 uv){ vec3 e = textureGrad(m, uv, dFdx(uv)*.0+vec2(1./8192.,0.), vec2(0.,1./4096.)).rgb; return e * e * 6.; }
    void main(){ vec3 w = normalize(d); float az = atan(w.x, w.z) - atan(sun.x, sun.z); float el = asin(clamp(w.y, -.999, .999));
      vec2 uv = vec2(fract(.5 + az / 6.2831853), 1. - (1.5707963 - max(el, .004)) / 3.14159265 * (2048./1088.));
      vec3 c = mix(look(a, uv) * ga, look(b, uv) * gb, k);
      c = c * mix(vec3(1.), vec3(.35,.45,.8), night * .7);
      vec3 cell = floor(w * 210.); float s = h(cell); vec3 fr = fract(w * 210.) - .5; float st = step(.9965, s) * smoothstep(.32, .0, length(fr)) * (.5 + .5 * sin(t * (2. + s * 9.) + s * 90.));
      float band = exp(-pow(dot(w, normalize(vec3(.5,.35,-.8))) * 3.2, 2.)); 
      c += night * (st * vec3(1.1,1.15,1.3) * 1.6 + vec3(.02,.032,.066) + band * vec3(.028,.03,.045)) * smoothstep(-.02, .2, w.y);
      float m = dot(w, sun); c += sunC * disk * (smoothstep(.99985, .99994, m) * mix(26., 5., night) + pow(max(m,0.), 900.) * .8 * (1. - night) + pow(max(m,0.), 60.) * mix(.12, .015, night));
      float s5 = pow(max(dot(w, normalize(sun * vec3(1.,.3,1.))), 0.), 5.); vec3 fc = mix(fog, fs, s5 * .85);
      c = mix(c, fc, haze * smoothstep(.13, -.01, w.y) * .9);
      c += (h(w * 1000.) - .5) * .008; gl_FragColor = vec4(max(c, 0.), 1.); }` })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), skyM); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky)
  const envScene = new THREE.Scene(), envSky = new THREE.Mesh(sky.geometry, skyM.clone()); envSky.material.uniforms = { ...skyU, disk: { value: 0 }, haze: { value: 0 } }; envSky.scale.setScalar(50); envSky.material.vertexShader = 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }'
  const ground = new THREE.Mesh(new THREE.CircleGeometry(48, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6b5138 })); ground.position.y = -1.5; envScene.add(envSky, ground)
  const pmrem = new THREE.PMREMGenerator(r); let envRT = null, envHour = -99

  const comp = new EffectComposer(r, { frameBufferType: THREE.HalfFloatType, multisampling: 0 }); comp.addPass(new RenderPass(scene, cam))
  const ao = new N8AOPostPass(scene, cam, 1, 1); Object.assign(ao.configuration, { aoRadius: 1.6, distanceFalloff: .6, intensity: 2.6, halfRes: true, gammaCorrection: false, color: new THREE.Color(0x0a0604) }); ao.setQualityMode('Performance'); ao.autoDetectTransparency = false; ao.configuration.transparencyAware = false; ao.enabled = q.ao; comp.addPass(ao)
  const bloom = new BloomEffect({ intensity: .5, luminanceThreshold: 1.35, luminanceSmoothing: .5, mipmapBlur: true, radius: .72 })
  const dof = new DepthOfFieldEffect(cam, { worldFocusDistance: 3, worldFocusRange: 4, bokehScale: 3.2, resolutionScale: .5 }), dofPass = new EffectPass(cam, dof); dofPass.enabled = false; comp.addPass(dofPass)
  const grade = new Grade(), tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC })
  comp.addPass(new EffectPass(cam, bloom, tone, grade)); const aa = [SMAAPreset.LOW, SMAAPreset.MEDIUM, SMAAPreset.HIGH], smaa = new SMAAEffect({ preset: aa[q.aa] }); comp.addPass(new EffectPass(cam, smaa))

  let cullT = 0, small = null; const fwd = new THREE.Vector3(), cullP = new THREE.Vector3(1e6, 0, 0)
  const R = { r, scene, cam, comp, csm, grade, dof, dofPass, sunI: 1, night: 0, scale: 1,
    // static things that would only cover a couple of pixels are not drawn at all
    settle(skip) { small = []; const b = new THREE.Box3(), s = new THREE.Vector3(); scene.updateMatrixWorld(true); scene.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || !o.frustumCulled || o.parent?.isLOD || skip(o)) return; let r, c = new THREE.Vector3(), pad = 0; if (o.isInstancedMesh) { o.geometry.computeBoundingSphere(); o.computeBoundingSphere(); const g = o.geometry.boundingSphere.radius; let k = 0; const m = new THREE.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); k = Math.max(k, m.getMaxScaleOnAxis()) } r = g * k; c.copy(o.boundingSphere.center); pad = Math.max(0, o.boundingSphere.radius - r) } else { b.setFromObject(o); r = b.getSize(s).length() / 2; b.getCenter(c) } const heavy = !o.isInstancedMesh && o.geometry.index?.count > 1500; if (heavy) { lod(o.geometry, .3, true) } small.push([o, c, r / .0052 + pad, o.castShadow, r / .016 + pad, heavy ? b.setFromObject(o.parent.children.length < 60 ? o.parent : o).getSize(s).length() / 2 : 0]) }) },
    cull() { for (const [o, c, far, sh, shFar, big] of small || []) { const d = c.distanceTo(cam.position); o.visible = d < far; if (sh) o.castShadow = d < shFar; if (big) { const k = big / Math.max(d, 1); setLod(o, k > .3 ? 0 : 1, .3, .3, true) } } },
    resize() { const w = innerWidth, h = innerHeight; r.setPixelRatio(Math.min(devicePixelRatio, Math.sqrt((q.mp * 1e6) / (w * h))) * R.scale); comp.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); csm.updateFrustums() },
    quality(n) { q = Q[n] || Q.medium; R.saver = 0; R.scale = 1; csm.maxFar = q.far; csm.lights.forEach((l) => { l.shadow.mapSize.setScalar(q.sh); l.shadow.map?.dispose(); l.shadow.map = null }); ao.enabled = q.ao; smaa.applyPreset(aa[q.aa]); R.resize() },
    // when the machine is struggling, give up ambient shading first, then shadow distance
    save(n) { R.saver = n; ao.enabled = q.ao && n < 1; csm.maxFar = q.far * (n > 1 ? .6 : 1); csm.updateFrustums() },
    cut(on, dist = 2.5) { dofPass.enabled = on && G.settings.quality !== 'low'; if (on) { dof.cocMaterial.worldFocusDistance = dist; dof.cocMaterial.worldFocusRange = Math.max(1.6, dist * .9) } },
    setTime(force) {
      const h = ((G.hour % 24) + 24) % 24; let i = 0; while (KEYS[i + 1].h < h) i++; const A = KEYS[i], B = KEYS[i + 1], raw = (h - A.h) / (B.h - A.h), t = smooth(0, 1, raw)
      // the sun rises in the east, crosses the south, sets in the west; the moon takes the night shift
      const day = clamp((h - 5.6) / 14.2, 0, 1), isDay = h > 5.75 && h < 19.75, nt = ((h + 24 - 19.75) % 24) / 10, p = isDay ? day : clamp(nt, 0.08, .92)
      const el = isDay ? Math.max(.045, Math.sin(p * Math.PI) * 1.02) : Math.sin(p * Math.PI) * .75 + .12, az = (isDay ? lerp(-1.75, 1.75, p) : lerp(-1.2, 1.4, p)) + .25
      U.uSun.value.set(-Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize()
      const sunC = skyU.sunC.value.copy(A.sun).lerp(B.sun, t), edge = isDay ? smooth(5.75, 6.4, h) * (1 - smooth(19.25, 19.75, h)) : smooth(0, .06, nt) * (1 - smooth(.94, 1, nt))
      R.sunI = lerp(A.si, B.si, t) * lerp(.05, 1, edge); csm.lightDirection.copy(U.uSun.value).negate()
      for (const l of csm.lights) { l.color.copy(sunC); l.intensity = R.sunI }
      scene.fog.color.copy(A.fog).lerp(B.fog, t); skyU.fog.value.copy(scene.fog.color); U.uFogSun.value.copy(A.fs).lerp(B.fs, t); U.uFogTop.value.copy(A.ft).lerp(B.ft, t)
      skyU.a.value = skies[A.img]; skyU.b.value = skies[B.img]; skyU.k.value = t; skyU.ga.value = A.sky; skyU.gb.value = B.sky; R.night = skyU.night.value = lerp(A.night, B.night, t)
      r.toneMappingExposure = lerp(A.ex, B.ex, t) * .82
      scene.environmentIntensity = lerp(A.env, B.env, t)
      if (force || Math.abs(h - envHour) > .3) { envHour = h; const n = pmrem.fromScene(envScene, 0, .1, 200); envRT?.dispose(); envRT = n; scene.environment = n.texture }
    },
    render(dt) { U.uTime.value += dt; csm.update()
      // far shadow layers are refreshed less often, unless the view has swung round
      const d = cam.getWorldDirection(fwd); csm.lights.forEach((l, i) => { const s = (l.shadow.st ??= { n: i, d: new THREE.Vector3(), p: new THREE.Vector3() }), due = ++s.n >= q.every[i] || s.d.dot(d) < .992 || s.p.distanceToSquared(cam.position) > [0, 4, 36][i]; l.shadow.autoUpdate = false; if (due) { s.n = 0; s.d.copy(d); s.p.copy(cam.position); l.shadow.needsUpdate = true } })
      if ((cullT -= dt) < 0 || cullP.distanceToSquared(cam.position) > 400) { cullT = .3; cullP.copy(cam.position); R.cull() } r.info.reset(); comp.render(dt) },
  }
  G.render = R; R.resize(); addEventListener('resize', R.resize); return R
}
