// One picture engine for the whole site: photograph or 3D scene -> depth of field -> film.
import * as THREE from 'three'
import { FILMS, FILM_GLSL } from './film.js'

const V = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`

export const WORLD_GLSL = /* glsl */`
uniform sampler2D uPhoto, uGain, uDepth;
uniform vec4 uSector;      // yaw0, yaw1, pitch0, pitch1 (radians)
uniform vec2 uAim;         // yaw, pitch
uniform float uStops, uInv; uniform vec2 uLift; // uLift moves the optical centre, to sit in the space the caption leaves free
vec3 toWorld(vec3 d){
  float c = cos(uAim.y), s = sin(uAim.y); d = vec3(d.x, d.y * c + d.z * s, d.z * c - d.y * s);
  c = cos(uAim.x); s = sin(uAim.x); return vec3(d.x * c + d.z * s, d.y, d.z * c - d.x * s);
}
vec2 sectorUv(vec3 d){
  d = normalize(d); vec2 a = vec2(atan(d.x, d.z), asin(clamp(d.y, -1., 1.)));
  return (a - uSector.xz) / (uSector.yw - uSector.xz);
}
vec3 light(vec2 uv){ return texture2D(uPhoto, uv).rgb * exp2(texture2D(uGain, uv).r * uStops); }
float invDist(vec2 uv){ return texture2D(uDepth, uv).r * uInv; }`

const WORLD = /* glsl */`
varying vec2 vUv; ${WORLD_GLSL}
uniform sampler2D uStillA, uStillB; uniform float uMix, uMode, uStillAspect, uAspect;
uniform float uTan;        // tan(half horizontal field) of the whole picture
uniform float uCoc, uFocusInv, uMaxCoc;  // radius in px for one dioptre of defocus
uniform vec4 uShake;
vec4 world(vec2 p){
  vec2 uv = sectorUv(toWorld(vec3((p.x - uLift.x) * uTan, (p.y - uLift.y) * uTan / uAspect, 1.)));
  return vec4(light(uv), clamp((uFocusInv - invDist(uv)) * uCoc, -uMaxCoc, uMaxCoc));
}
void main(){
  vec2 p = vUv * 2. - 1.;
  if (uMode > .5) {
    float r = uAspect / uStillAspect; vec2 s = r > 1. ? vec2(1., 1. / r) : vec2(r, 1.);
    vec2 uv = vec2(p.x, p.y - uLift.y) * s / (1. + abs(uLift.y)) * .5 + .5;
    gl_FragColor = vec4(mix(texture2D(uStillA, uv).rgb, texture2D(uStillB, uv).rgb, uMix), 0.);
    return;
  }
  if (uShake.z > 0.) {
    vec4 a = vec4(0.);
    for (int i = 0; i < 14; i++) { float t = float(i) / 13. - .5; a += world(p + vec2(uShake.x * t + uShake.y * t * t, uShake.y * t - uShake.x * t * t * 1.4) * uShake.z); }
    gl_FragColor = a / 14.;
  } else gl_FragColor = world(p);
  gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(24.));
}`

const FROM3D = /* glsl */`
varying vec2 vUv; uniform sampler2D uTex, uDepthTex; uniform float uNear, uFar, uCoc, uFocus, uMaxCoc;
void main(){
  float z = texture2D(uDepthTex, vUv).r, d = uNear * uFar / (uFar - z * (uFar - uNear));
  vec4 t = texture2D(uTex, vUv);   // the finder picture marks itself with a low alpha: it is always in focus
  gl_FragColor = vec4(min(t.rgb, vec3(12.)), clamp(uCoc * (1. - uFocus / d), -uMaxCoc, uMaxCoc) * smoothstep(.3, .95, t.a));
}`

// Golden-angle gather, at half size while things move and at full size for the picture that stays. Near things may spill over far ones, never the other way round.
const BOKEH = /* glsl */`
varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uPx; uniform float uMaxCoc, uRound, uStep, uKnee, uTurn, uUnit;
void main(){
  vec4 c = texture2D(uTex, vUv); c.a *= uUnit; float cs = abs(c.a), tot = 1., amt = cs;
  vec3 col = min(c.rgb, vec3(uKnee)); float r = sqrt(min(uStep * uStep, .64) + 2. * uStep * uTurn), a = (hash0(gl_FragCoord.xy) + uTurn * 2.618) * 6.283; // every extra pass falls between the samples of the ones before
  for (int i = 0; i < 300; i++) {
    if (r > uMaxCoc) break;
    float seg = mod(a, .62832) - .31416, poly = mix(.9511 / cos(seg), 1., uRound);
    vec4 s = texture2D(uTex, vUv + vec2(cos(a), sin(a)) * r * poly * uPx);
    s.a *= uUnit; float ss = abs(s.a); if (s.a > c.a) ss = min(ss, cs * 2.);
    float m = smoothstep(r - .75, r + .75, ss);
    col += mix(col / tot, min(s.rgb, vec3(uKnee)), m); amt += mix(amt / tot, ss, m);
    tot += 1.; a += 2.39996; r += min(uStep / r, .35 * r + .7); // the first rings stay fine, so slight blur is smooth too
  }
  gl_FragColor = vec4(col / tot, amt / tot);
}`.replace('void main', 'float hash0(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }\nvoid main')

const LAMP_V = /* glsl */`
attribute vec4 aLamp; attribute vec3 aColour; // yaw, pitch, inverse distance, size
uniform vec2 uAim, uRes; uniform float uTan, uAspect, uCoc, uFocusInv, uMaxCoc, uEnergy; uniform vec2 uLift; varying vec2 vP; varying vec3 vC; varying vec2 vOff;
void main(){
  float cp = cos(aLamp.y); vec3 d = vec3(sin(aLamp.x - uAim.x) * cp, sin(aLamp.y), cos(aLamp.x - uAim.x) * cp);
  float c = cos(uAim.y), s = sin(uAim.y); d = vec3(d.x, d.y * c - d.z * s, d.z * c + d.y * s);
  vec2 p = d.xy / d.z / vec2(uTan, uTan / uAspect);
  float r = clamp(abs((uFocusInv - aLamp.z) * uCoc), 0., uMaxCoc);
  vP = position.xy; vOff = p; p += uLift; vC = aColour * uEnergy * smoothstep(2.5, 6., r) / (r * r + 1.); // same brightness at any picture size
  gl_Position = d.z < .2 || r < 2.5 ? vec4(2., 2., 2., 1.) : vec4(p + position.xy * (r + 1.5) * 2. / uRes, 0., 1.);
}`
const LAMP_F = /* glsl */`
varying vec2 vP; varying vec3 vC; varying vec2 vOff; uniform float uRound;
void main(){
  float a = atan(vP.y, vP.x), seg = mod(a, .62832) - .31416, l = length(vP) / mix(.9511 / cos(seg), 1., uRound);
  float cat = length(vP + vOff * .55);                       // discs turn into cat's eyes towards the corners
  float e = 1. - smoothstep(.93, 1., l); e *= 1. - smoothstep(1.12, 1.24, cat);
  gl_FragColor = vec4(vC * e * (.82 + .3 * smoothstep(.6, .95, l)), 0.);
}`

const FINAL = /* glsl */`
varying vec2 vUv; ${WORLD_GLSL} ${FILM_GLSL}
uniform sampler2D uSharp, uSoft, uOver; uniform vec2 uRes; uniform float uAspect, uTan;
uniform float uExposure, uOverlay, uVignette, uGrain, uCurtain, uShotBlack;
uniform vec4 uFrame;       // half width, half height (px), line opacity, outside dimming
uniform vec3 uPatch;       // half width, half height (px), strength
uniform float uFocusInv, uBase, uDpr;
uniform vec3 uCols;        // film boundaries 0..1 and film index for the plain case
uniform float uSplit;
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main(){
  vec4 a = texture2D(uSharp, vUv), b = texture2D(uSoft, vUv);
  vec2 h = .8 / vec2(textureSize(uSoft, 0)); // four taps cancel the pattern left by turning the samples pixel by pixel
  b.rgb = .25 * (texture2D(uSoft, vUv + h).rgb + texture2D(uSoft, vUv - h).rgb + texture2D(uSoft, vUv + vec2(h.x, -h.y)).rgb + texture2D(uSoft, vUv + vec2(-h.x, h.y)).rgb);
  vec3 c = mix(a.rgb, b.rgb, smoothstep(.35, 1.1, b.a));
  vec2 px = (vUv - .5) * uRes; float R = length(px) / (.5 * length(uRes));
  c *= 1. - uVignette * R * R * (.55 + .45 * R); px -= uLift * .5 * uRes;
  if (uOverlay > 0.) { vec4 o = texture2D(uOver, vUv); c = c * (1. - o.a * uOverlay) + o.rgb * uOverlay / max(uExposure, .001); }
  // the rangefinder patch: a second look from a few centimetres to the side
  if (uPatch.z > 0.) {
    float e = box(px, uPatch.xy, 3. * uDpr), m = 1. - smoothstep(-1.2, 1.2, e);
    if (m > 0.) {
      vec2 p = vUv * 2. - 1.; vec3 d = vec3((p.x - uLift.x) * uTan, (p.y - uLift.y) * uTan / uAspect, 1.); vec2 uv = sectorUv(toWorld(d)); vec3 one = light(uv);
      float off = 0.; for (int i = 0; i < 5; i++) { off = uBase * (invDist(uv) - uFocusInv); uv = sectorUv(toWorld(d + vec3(off, 0., 0.))); }
      vec3 two = light(uv);
      c = mix(c, (one * vec3(.62, .7, .72) + two * vec3(.74, .62, .4)) * 1.0, m * uPatch.z);
    }
  }
  c *= uExposure; if (uFrame.w > 0.) c *= 1. - uFrame.w * 1.6 * smoothstep(-1., 1., box(px, uFrame.xy, 10. * uDpr));
  int fi = int(uCols.z + .5);
  if (uSplit > 0.) fi = vUv.x < uCols.x ? 0 : vUv.x < uCols.y ? 1 : 2;
  Film f = uFilm[0]; if (fi == 1) f = uFilm[1]; else if (fi == 2) f = uFilm[2];
  f.c.w *= uGrain;
  vec3 s = develop(c, f, gl_FragCoord.xy / (uDpr * .62));
  if (uSplit > 0.) { float e = min(abs(vUv.x - uCols.x), abs(vUv.x - uCols.y)) * uRes.x; s = mix(s, vec3(.965, .95, .91), (1. - smoothstep(uDpr * .9, uDpr * 1.6, e)) * uSplit); }
  if (uFrame.z > 0. || uFrame.w > 0.) {
    vec2 q = abs(px), h = uFrame.xy; float d = box(px, h, 10. * uDpr);
    float line = 1. - smoothstep(uDpr * .9, uDpr * 1.9, abs(d));
    line *= step(h.x * .16, q.x) * step(h.y * .2, q.y) ;            // open in the middle of each side, like real frame lines
    s = mix(s, vec3(.99, .97, .9), line * uFrame.z);
  }
  if (uCurtain != 0.) {                                       // the cloth curtain crosses, right to left
    float x = vUv.x, k = uCurtain > 0. ? smoothstep(1. - uCurtain - .003, 1. - uCurtain + .003, x) : 1. - smoothstep(-uCurtain - .003, -uCurtain + .003, x);
    vec3 cloth = vec3(.055, .051, .047) * (.9 + .14 * grainAt(gl_FragCoord.xy / uDpr * vec2(1.6, .5)));
    s = mix(s, cloth, k);
  }
  gl_FragColor = vec4(mix(s, vec3(.02), uShotBlack), 1.);
}`

const ROUNDS = 8
const tex1 = (r, g, b, a = 255) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t }

class Rig { // the set of buffers for one picture size
  constructor(gl) { this.gl = gl; this.w = 0 }
  size(w, h, with3d) {
    if (w !== this.w || h !== this.h) {
      this.dispose(); this.w = w; this.h = h
      const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }
      this.a = new THREE.WebGLRenderTarget(w, h, o)
      this.b = new THREE.WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), o)
    }
    if (with3d && !this.s) {
      this.s = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 })
      this.s.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType)
    }
    return this
  }
  lose3d() { this.s?.depthTexture.dispose(); this.s?.dispose(); this.s = null }
  fine() { return this.f ??= new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }) }
  dispose() { this.a?.dispose(); this.b?.dispose(); this.f?.dispose(); this.f = null; this.lose3d(); this.w = 0 }
}

export class Stage {
  constructor(canvas) {
    const gl = this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false })
    gl.autoClear = false; gl.toneMapping = THREE.NoToneMapping; gl.outputColorSpace = THREE.LinearSRGBColorSpace
    this.screen = new Rig(gl); this.fast = new Rig(gl); this.shot = new Rig(gl); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.blank = tex1(0, 0, 0); this.clear = tex1(0, 0, 0, 0)
    const w = this.w = { // shared by every pass that looks at the place
      uPhoto: { value: this.blank }, uGain: { value: this.blank }, uDepth: { value: this.blank }, uSector: { value: new THREE.Vector4(-1, 1, -1, 1) },
      uAim: { value: new THREE.Vector2() }, uStops: { value: 0 }, uInv: { value: 1 }, uTan: { value: .5 }, uAspect: { value: 1 }, uFocusInv: { value: 0 }, uCoc: { value: 0 }, uMaxCoc: { value: 0 }, uRound: { value: 1 }, uLift: { value: new THREE.Vector2() },
    }
    const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader, uniforms, depthTest: false, depthWrite: false })
    this.pWorld = pass(WORLD, { ...w, uStillA: { value: this.blank }, uStillB: { value: this.blank }, uMix: { value: 0 }, uMode: { value: 0 }, uStillAspect: { value: 1.78 }, uShake: { value: new THREE.Vector4() } })
    this.p3d = pass(FROM3D, { uTex: { value: null }, uDepthTex: { value: null }, uNear: { value: .01 }, uFar: { value: 10 }, uCoc: { value: 0 }, uFocus: { value: 1 }, uMaxCoc: w.uMaxCoc })
    this.pBokeh = pass(BOKEH, { uTex: { value: null }, uPx: { value: new THREE.Vector2() }, uMaxCoc: { value: 0 }, uRound: w.uRound, uStep: { value: 1 }, uKnee: { value: 6 }, uTurn: { value: 0 }, uUnit: { value: .5 } })
    this.pMore = this.pBokeh.clone(); this.pMore.uniforms = this.pBokeh.uniforms; Object.assign(this.pMore, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendSrcAlpha: THREE.ConstantAlphaFactor, blendDstAlpha: THREE.OneMinusConstantAlphaFactor }) // the same blur, averaged into what is there
    this.pFinal = pass(FINAL, { ...w, uSharp: { value: null }, uSoft: { value: null }, uOver: { value: this.blank }, uRes: { value: new THREE.Vector2() }, uExposure: { value: 1 }, uOverlay: { value: 0 }, uVignette: { value: .2 }, uGrain: { value: 1 },
      uCurtain: { value: 0 }, uShotBlack: { value: 0 }, uFrame: { value: new THREE.Vector4() }, uPatch: { value: new THREE.Vector3() }, uBase: { value: .0686 }, uDpr: { value: 1 }, uCols: { value: new THREE.Vector3(.33, .66, 0) }, uSplit: { value: 0 },
      uFilm: { value: FILMS.map(f => ({ m: new THREE.Matrix3().set(...f.m), c: new THREE.Vector4(f.toe, f.slope, f.sat, f.grain), w: new THREE.Vector4(...f.warm, f.bw) })) } })
    this.lamps = new THREE.Mesh(new THREE.InstancedBufferGeometry(), new THREE.ShaderMaterial({ vertexShader: LAMP_V, fragmentShader: LAMP_F, uniforms: { ...w, uRes: { value: new THREE.Vector2() }, uEnergy: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, premultipliedAlpha: true }))
    this.lamps.frustumCulled = false; this.lampScene = new THREE.Scene(); this.lampScene.add(this.lamps); this.lamps.visible = false
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.pWorld); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad)
    this.lost = false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true }); canvas.addEventListener('webglcontextrestored', () => location.reload())
  }

  resize(w, h, dpr) { this.gl.setPixelRatio(1); this.gl.setSize(Math.round(w * dpr), Math.round(h * dpr), false); this.dpr = dpr; this.W = Math.round(w * dpr); this.H = Math.round(h * dpr) }

  setPlace(p) { // p: { photo, gain, depth, meta, lamps }
    const w = this.w, r = Math.PI / 180, m = p.meta
    w.uPhoto.value = p.photo; w.uGain.value = p.gain ?? this.blank; w.uDepth.value = p.depth ?? this.blank
    w.uSector.value.set(m.yaw0 * r, m.yaw1 * r, m.pitch0 * r, m.pitch1 * r); w.uStops.value = m.maxStops; w.uInv.value = m.invMax
    const g = this.lamps.geometry; g.dispose(); const n = this.lamps.geometry = new THREE.InstancedBufferGeometry(), L = p.lamps ?? []
    n.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); n.setIndex([0, 1, 2, 0, 2, 3])
    n.setAttribute('aLamp', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(l => [l.yaw * r, l.pitch * r, l.inv, 1])), 4))
    n.setAttribute('aColour', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(l => l.c)), 3)); n.instanceCount = L.length; this.lamps.visible = L.length > 0
  }

  unfold(pic, gain, stops) { // picture and gain back into one map of real brightness, for reflections
    const t = new THREE.WebGLRenderTarget(pic.image.width, pic.image.height, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false })
    const m = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 vUv; uniform sampler2D a, b; uniform float s; void main(){ gl_FragColor = vec4(texture2D(a, vUv).rgb * exp2(texture2D(b, vUv).r * s), 1.); }', uniforms: { a: { value: pic }, b: { value: gain }, s: { value: stops } }, depthTest: false, depthWrite: false })
    this.draw(m, t); this.gl.setRenderTarget(null); m.dispose(); pic.dispose(); gain.dispose(); return t
  }

  draw(mat, target) { this.quad.material = mat; this.gl.setRenderTarget(target); this.gl.render(this.qs, this.cam) }

  /* s: { mode:'world'|'still'|'studio', frameW (px of the 36 mm frame), aim, focus (m), stop, exposure, film, split, cols, overlay, studio:{scene,camera,coc,focus}, frame, patch, curtain, vignette, shake } */
  render(s, shot, scale = 1) { // scale < 1 while things move; the last still frame is always drawn at full size
    if (this.lost) return
    const gl = this.gl, W = shot ? shot.w : Math.round(this.W * scale), H = shot ? shot.h : Math.round(this.H * scale), dpr = shot ? shot.w / 1000 : this.dpr * scale, w = this.w
    const three = s.mode === 'studio' || s.overlay > 0, rig = (shot ? this.shot : scale < 1 ? this.fast : this.screen).size(W, H, three && !!s.studio)
    const f = this.pFinal.uniforms, frame = (shot ? W : s.frameW * dpr)
    w.uAspect.value = W / H; shot ? w.uLift.value.set(0, 0) : w.uLift.value.set(2 * (s.side ?? 0) * dpr / W, -2 * (s.lift ?? 0) * dpr / H); w.uTan.value = .36 * W / frame; w.uAim.value.set(s.aim[0] * Math.PI / 180, s.aim[1] * Math.PI / 180)
    w.uFocusInv.value = 1 / s.focus; w.uRound.value = s.stop < 1.6 ? 1 : s.stop < 2.4 ? .7 : .25
    // 50 mm lens: blur circle on film in mm, then as a radius in pixels of the 36 mm wide frame
    const perDioptre = 2.5 / s.stop / (1 - .05 / s.focus) / 36 * frame / 2, still = s.mode === 'still'
    w.uCoc.value = still ? 0 : perDioptre
    const cap = Math.min(W * .045, 90), far = Math.max(1 / s.focus, w.uInv.value - 1 / s.focus) * perDioptre
    w.uMaxCoc.value = still ? 0 : s.mode === 'studio' ? Math.min(cap, W * .02, s.studio?.focus < 1 ? s.studio.coc * W * 1.05 : 1e9) : Math.min(cap, far)
    if (three && s.studio) {
      const c = s.studio.camera; c.aspect = W / H; c.updateProjectionMatrix(); s.studio.before?.(W, H, frame)
      gl.setRenderTarget(rig.s); gl.setClearColor(0, 0); gl.clear(true, true, false); gl.render(s.studio.scene, c)
    }
    if (s.mode === 'studio' && s.studio) {
      const u = this.p3d.uniforms, c = s.studio.camera; u.uTex.value = rig.s.texture; u.uDepthTex.value = rig.s.depthTexture; u.uNear.value = c.near; u.uFar.value = c.far
      u.uCoc.value = s.studio.coc * W; u.uFocus.value = s.studio.focus; this.draw(this.p3d, rig.a)
    } else {
      const u = this.pWorld.uniforms; u.uMode.value = still ? 1 : 0
      if (still) { u.uStillA.value = s.still.a; u.uStillB.value = s.still.b; u.uMix.value = s.still.mix; u.uStillAspect.value = s.still.aspect }
      u.uShake.value.set(...(s.shake ?? [0, 0, 0]), 0); this.draw(this.pWorld, rig.a)
    }
    const blur = w.uMaxCoc.value > .6 && !(s.mode === 'studio' && !(s.studio?.coc > .0005))
    let soft = null; if (blur) {
      const fine = !!shot || s.fine && scale === 1, unit = fine ? 1 : .5, u = this.pBokeh.uniforms, m = Math.max(1.2, w.uMaxCoc.value * unit); soft = fine ? rig.fine() : rig.b
      u.uTex.value = rig.a.texture; u.uPx.value.set(1 / unit / W, 1 / unit / H); u.uUnit.value = unit; u.uMaxCoc.value = m; u.uStep.value = Math.max(.5, m * m / 2 / (fine ? 64 : 110)); u.uKnee.value = s.mode === 'studio' ? 3 : 3.2 // lamps are drawn as their own discs
      const lamps = s.mode === 'world' && this.lamps.visible ? (frame / 1360) ** 2 : 0; this.lamps.material.uniforms.uRes.value.set(W, H)
      this.soft = k => { // one round of samples; every further round is averaged in
        u.uTurn.value = [0, .5, .25, .75, .125, .625, .375, .875][k % 8]; this.pMore.blendAlpha = 1 / (k + 1); this.draw(k ? this.pMore : this.pBokeh, soft)
        if (lamps) { this.lamps.material.uniforms.uEnergy.value = lamps / (k + 1); gl.setRenderTarget(soft); gl.render(this.lampScene, this.cam) }
      }
      for (let k = 0; k < (shot ? ROUNDS : 1); k++) this.soft(k)
    } else this.soft = null
    f.uSharp.value = rig.a.texture; f.uSoft.value = soft ? soft.texture : this.clear; f.uOver.value = s.overlay > 0 && s.studio ? rig.s.texture : this.clear; f.uOverlay.value = s.mode !== 'studio' && s.studio ? s.overlay ?? 0 : 0
    const FW = shot ? W : this.W, FH = shot ? H : this.H, fd = shot ? dpr : this.dpr, ff = frame * FW / W
    f.uRes.value.set(FW, FH); f.uDpr.value = fd; f.uExposure.value = s.exposure ?? 1; f.uVignette.value = s.vignette ?? .2; f.uGrain.value = s.grain ?? 1
    f.uCurtain.value = shot ? 0 : s.curtain ?? 0; f.uSplit.value = shot ? 0 : s.split ?? 0; f.uCols.value.set(s.cols?.[0] ?? .33, s.cols?.[1] ?? .66, s.film ?? 0); f.uShotBlack.value = 0
    const fr = shot ? null : s.frame; fr ? f.uFrame.value.set(ff / 2, ff / 3, fr.line, fr.dim) : f.uFrame.value.set(0, 0, 0, 0)
    const pt = shot ? 0 : s.patch ?? 0; f.uPatch.value.set(ff * .052, ff * .036, pt)
    this.draw(this.pFinal, shot ? shot.target : null); if (shot) this.soft = null
  }
  refine(k) { if (!this.soft || this.lost || k >= ROUNDS) return false; this.soft(k); this.draw(this.pFinal, null); return true } // while the picture rests, its blur gets smoother frame by frame
  trim() { for (const r of [this.screen, this.fast]) r.lose3d() } // the 3D buffers are large and half the page doesn't need them

  // Take the picture: same engine, 3:2, straight to a canvas.
  async take(s, w = 1200) {
    const h = Math.round(w / 3 * 2), target = this.out ??= new THREE.WebGLRenderTarget(w, h, { depthBuffer: false })
    this.render(s, { w, h, target }); const px = new Uint8Array(w * h * 4); await this.gl.readRenderTargetPixelsAsync(target, 0, 0, w, h, px); this.shot.dispose()
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), d = x.createImageData(w, h)
    for (let y = 0; y < h; y++) d.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4)
    x.putImageData(d, 0, 0); return c
  }
}
