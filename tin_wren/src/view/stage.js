// The camera, the light and the way every surface takes it.
import * as THREE from 'three'
export const BALLS = 8, LAMPS = 4, FRONT = 3, BACK = -26, DEG = Math.PI / 180
export const DIM = { value: 1 } // how light the blurred cards are
export const U = { uTime: { value: 0 }, uBall: { value: Array.from({ length: BALLS }, () => new THREE.Vector4()) }, uHaze: { value: new THREE.Color('#5a5248') }, uAir: { value: new THREE.Vector4(-4, 26, -4, 7) }, uWind: { value: 0 }, uLamp: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4()) }, uGlint: { value: .2 }, uEdge: { value: new THREE.Color('#ffffff') } }

const HEAD = `varying vec3 vWp; uniform vec3 uEdge; uniform vec4 uBall[${BALLS}]; uniform vec3 uHaze; uniform vec4 uAir; uniform vec4 uLamp[${LAMPS}]; uniform float uGlint;
// the warm pool of light round a lit lantern
vec3 lampLight(vec3 p, vec3 n) { float s = 0.; for (int i = 0; i < ${LAMPS}; i++) { vec4 l = uLamp[i]; if (l.w <= 0.) continue; vec3 d = l.xyz - p; float q = dot(d, d); if (q > 121.) continue; float k = 1. - q / 121.; s += l.w * k * k / (1. + q * .09) * (.25 + .75 * max(0., dot(n, d * inversesqrt(q + .01)))); } return vec3(1., .56, .22) * s; }
float nearShade(vec3 p, vec3 n) { float o = 1.; for (int i = 0; i < ${BALLS}; i++) { vec4 b = uBall[i]; if (b.w <= 0.) continue; vec3 d = b.xyz - p; float l2 = dot(d, d), r2 = b.w * b.w; if (l2 > r2 * 26.) continue; float l = sqrt(l2); o *= 1. - clamp(dot(n, d / l) * .92 + .08, 0., 1.) * min(r2 / l2, .9); } return o; }`
export function patch(m, o = {}) {
  m.userData.how = o; m.customProgramCacheKey = () => JSON.stringify(o)
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform float uTime, uWind;' + (o.spin ? 'attribute float turn;' : ''))
      .replace('#include <beginnormal_vertex>', o.spin ? 'float sa = uTime * 1.7 + turn, sc = cos(sa), ss = sin(sa); mat2 sm = mat2(sc, ss, -ss, sc); #include <beginnormal_vertex>\nobjectNormal.xz = sm * objectNormal.xz;'.replace('; #include', ';\n#include') : '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + (o.spin ? '\ntransformed.xz = sm * transformed.xz; transformed.y += sin(uTime * 2.1 + turn * 1.7) * .06;' : '') + (o.sway ? `\n{ vec3 q = (modelMatrix * vec4(transformed, 1.)).xyz; float k = max(0., transformed.y) * ${(+o.sway).toFixed(3)}; transformed.x += (sin(uTime * 1.3 + q.x * .7 + q.z) * .5 + sin(uTime * 2.9 + q.x * 1.9) * .22 * (1. + abs(uWind) * 3.) + uWind * 4.) * k; }` : ''))
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nq = instanceMatrix * q;\n#endif\nvWp = (modelMatrix * q).xyz; }')
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>' + (o.self ? '' : '\n{ float ns = nearShade(vWp, inverseTransformDirection(normal, viewMatrix)); reflectedLight.indirectDiffuse *= ns; reflectedLight.indirectSpecular *= ns; reflectedLight.directDiffuse *= .45 + .55 * ns; }'))
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * lampLight(vWp, inverseTransformDirection(normal, viewMatrix));${o.glint ? ` outgoingLight += diffuseColor.rgb * uGlint * ${o.glint.toFixed(2)};` : ''}\n` + (o.edge ? `{ float e = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6); outgoingLight = outgoingLight * ${(o.lift ?? 1).toFixed(2)} + uEdge * (diffuseColor.rgb * .6 + .25) * e * (.55 + .45 * inverseTransformDirection(normal, viewMatrix).y) * ${o.edge.toFixed(2)}; }\n` : '') + `#include <opaque_fragment>\n${o.self ? '' : 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, smoothstep(uAir.x, uAir.x - uAir.y, vWp.z) * .8);'} gl_FragColor.rgb *= mix(.1, 1., smoothstep(uAir.z - uAir.w, uAir.z, vWp.y));`)
    if (o.leaf) f = f.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, 'float faceDirection = 1.;')) // the back of a leaf is lit like its front
    if (o.ground) { // a floor that goes out of focus with distance and never shows its tiles
      f = f.replace('#include <map_fragment>', `float gB = clamp((abs(vWp.z + .5) - 3.4) * .33, 0., 5.); vec4 sC = texture2D(map, vMapUv, gB); if (gB > 1.) { vec2 o1 = vec2(.0071, .0053) * gB; sC = (sC + texture2D(map, vMapUv + o1, gB) + texture2D(map, vMapUv - o1, gB) + texture2D(map, vMapUv + vec2(o1.y, -o1.x), gB)) * .25; } float big = dot(texture2D(map, vMapUv * .137 + .31, 2.).rgb, vec3(.333)) / max(.02, dot(texture2D(map, vMapUv, 9.).rgb, vec3(.333))); sC.rgb *= mix(1., big, .55); diffuseColor *= sC;`)
        .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', 'texture2D( normalMap, vNormalMapUv, gB )'))
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness; vec4 orm = texture2D(roughnessMap, vRoughnessMapUv, gB); roughnessFactor *= orm.g; diffuseColor.rgb *= mix(1., orm.r, .8);')
        .replace('#include <alphamap_fragment>', `diffuseColor.a = smoothstep(${BACK.toFixed(1)}, ${(BACK + 13).toFixed(1)}, vWp.z);`)
    }
    s.fragmentShader = f }
  return m
}

const lens = new THREE.PerspectiveCamera(28, 1, 4, 140)
export class Stage {
  constructor(canvas, { ratio = 2, phone = false } = {}) {
    const gl = this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); gl.toneMapping = THREE.AgXToneMapping; gl.toneMappingExposure = 1.2; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.info.autoReset = true
    this.scene = new THREE.Scene(); this.lens = lens; this.phone = phone; this.cap = ratio; this.scale = 1; this.slow = 0; this.late = 21; this.mean = 16.7; this.first = 0; this.look = { x: 0, y: 4, view: 13, tilt: 8, yaw: 0 }
    const sun = this.sun = new THREE.DirectionalLight('#fff1dd', 2.6), n = phone ? 1024 : 2048; sun.castShadow = true; sun.shadow.mapSize.set(n, n); sun.shadow.bias = -.0005; sun.shadow.normalBias = .035; sun.shadow.radius = phone ? 2 : 3.2; this.sunDir = new THREE.Vector3(-.45, .8, .5).normalize()
    this.kick = new THREE.DirectionalLight('#dfe8f5', .7); this.kick.position.set(.6, .7, -.8); this.scene.add(sun, sun.target, this.kick)
    // the room behind, already out of focus
    this.back = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { map: { value: null }, at: { value: new THREE.Vector4(0, .5, .1, .4) }, gain: { value: 1 }, px: { value: new THREE.Vector2(4096, 728) } },
      vertexShader: 'varying vec2 u; void main() { u = position.xy; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: `varying vec2 u; uniform sampler2D map; uniform vec4 at; uniform float gain; uniform vec2 px;
        vec4 soft(vec2 p) { p = p * px - .5; vec2 f = fract(p); p -= f; vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), g = w1 + w2, h = w2 / g; vec2 a = (p - .5) / px, b = (p + .5 + h) / px, c = (p + 2.5) / px; vec4 s = texture2D(map, vec2(b.x, b.y)) * g.x * g.y + texture2D(map, vec2(a.x, b.y)) * w0.x * g.y + texture2D(map, vec2(c.x, b.y)) * w3.x * g.y + texture2D(map, vec2(b.x, a.y)) * g.x * w0.y + texture2D(map, vec2(b.x, c.y)) * g.x * w3.y; return s / (g.x * g.y + w0.x * g.y + w3.x * g.y + g.x * w0.y + g.x * w3.y); }
        void main() { gl_FragColor = vec4(max(vec3(0.), soft(at.xy + u * at.zw).rgb) * gain, 1.);
        #include <colorspace_fragment>
        }` }))
    this.back.frustumCulled = false; this.back.renderOrder = -100; this.scene.add(this.back); this.pan = 0; this.turnBy = .0011
  }
  room(r, env, back) { // r: an entry of rooms.json
    U.uGlint.value = r.glint ?? .2; for (const l of U.uLamp.value) l.w = 0
    DIM.value = 1
    this.scene.environment = env; this.scene.environmentIntensity = r.ambient ?? 1; this.gl.toneMappingExposure = r.exposure ?? 1.2; const s = r.sun ?? {}; this.sun.color.set(s.color ?? '#fff1dd'); this.sun.intensity = s.intensity ?? 2.6; this.sunDir.fromArray(s.dir ?? [-.45, .8, .5]).normalize()
    this.kick.position.fromArray(r.rim?.dir ?? [.6, .7, -.8]); this.kick.color.set(r.kick?.color ?? '#dfe8f5'); this.kick.intensity = r.kick?.intensity ?? .6; U.uHaze.value.set(r.fog ?? '#5a5248'); U.uEdge.value.set(r.edge ?? r.rim?.color ?? '#eef3f7').multiplyScalar(r.edgeGain ?? Math.min(1.1, .35 + this.sun.intensity * .1)); const m = this.back.material.uniforms; m.map.value = back; m.px.value.set(back.image.width, back.image.height); m.gain.value = r.gain ?? 1; this.pan = (r.view ?? r.yaw ?? 0) / 360; this.turnBy = .0011; if (r.sweep && r.span) { this.pan = r.sweep[0] / 360 - r.span[0] * (this.turnBy = Math.min(.004, (r.sweep[1] - r.sweep[0]) / 360 / Math.max(40, r.span[1] - r.span[0]))) } this.base = { sun: this.sun.intensity, env: this.scene.environmentIntensity, gain: m.gain.value, haze: U.uHaze.value.clone() } }
  shade(d) { if (!this.base) return; this.sun.intensity = this.base.sun * d; this.scene.environmentIntensity = this.base.env * (.35 + .65 * d); this.back.material.uniforms.gain.value = this.base.gain * (.3 + .7 * d); DIM.value = .3 + .7 * d; U.uHaze.value.copy(this.base.haze).multiplyScalar(DIM.value) }
  size(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; this.apply() }
  apply() { const r = Math.min(this.dpr, this.cap) * this.scale; this.gl.setPixelRatio(r); this.gl.setSize(this.w, this.h, false); lens.aspect = this.w / this.h; lens.updateProjectionMatrix() }
  // if frames keep arriving late, draw fewer pixels; not up again within a scene, so the picture does not flicker between sizes
  pace(ms) { if (ms > 250) return; this.slow = this.slow * .97 + (ms > this.late ? .03 : 0); this.mean = this.mean * .9 + ms * .1; if (this.slow < .55) return
    if (this.scale > .55) { this.first = Math.max(this.first, this.mean); this.scale = Math.max(.55, this.scale * .84) }
    else if (this.first) { const none = this.mean > this.first * .9; this.first = 0; if (!none) return; this.late = this.mean * 1.25; this.scale = 1 } // fewer pixels did not help: the browser or the processor sets the pace
    else return
    this.slow = 0; this.apply() }
  // a new scene may be lighter, or the computer less busy: try two sizes up
  rest() { if (this.mean < this.late * .7) this.late = 21; this.slow = this.first = 0; this.scale = Math.min(1, this.scale / .7) }
  fresh() { this.scale = 1; this.late = 21; this.slow = this.first = 0 }
  aim() { const l = this.look, d = l.view / 2 / Math.tan(14 * DEG), t = l.tilt * DEG, y = l.yaw * DEG; lens.position.set(l.x + Math.sin(y) * d * Math.cos(t), l.y + Math.sin(t) * d, Math.cos(y) * Math.cos(t) * d); lens.lookAt(l.x, l.y, 0); if (l.roll) lens.rotateZ(l.roll); lens.near = Math.max(.5, d - 14); lens.far = d + 60; lens.updateProjectionMatrix(); this.dist = d
    const a = lens.aspect, m = this.back.material.uniforms.at.value, v = 28 / 360, W = l.view * a; m.set(this.pan + l.x * this.turnBy + l.yaw / 360, (24 - l.tilt * .55 + l.y * .06) / 64, v * a / 2, 14 / 64)
    const s = this.sun.shadow.camera, half = Math.max(W, l.view) * .5 + 5, step = half * 2 / this.sun.shadow.mapSize.x * 8, sx = Math.round(l.x / step) * step, sy = Math.round(l.y / step) * step; if (Math.abs(s.right - half) > .5) { s.left = s.bottom = -half; s.right = s.top = half; s.near = 1; s.far = 130; s.updateProjectionMatrix() } this.sun.target.position.set(sx, sy, -1); this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 60) }
  draw() { this.aim(); this.gl.render(this.scene, lens) }
  spot(x, y, z = 0) { V.set(x, y, z).project(lens); return [(V.x + 1) / 2 * this.w, (1 - V.y) / 2 * this.h, V.z] }
}
const V = new THREE.Vector3()
