// The camera on a roll of seamless paper: model, light, soft shadow, iris and every moving part.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { WORLD_GLSL } from './stage.js'
import { texture, strips, pacer } from './upload.js'
import PARTS from './data/parts.json'

const lin = hex => new THREE.Color(hex)
export const LENS = new THREE.Vector3(.00995, .03385, .04)

const PAPER = {
  vertexShader: /* glsl */`varying vec3 vP; varying vec3 vN; void main(){ vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: /* glsl */`
    varying vec3 vP; varying vec3 vN; uniform vec3 uPaper; uniform sampler2D uShade; uniform float uShadow, uPool, uWord; uniform sampler2D uSign; uniform mat4 uHero; uniform vec4 uBox;
    void main(){
      vec2 uv = (vP.xz - vec2(-.03, .06)) / 1.1 + .5; vec4 s = texture2D(uShade, uv);
      vec2 e = smoothstep(vec2(.5), vec2(.4), abs(uv - .5)); float m = e.x * e.y * uShadow * step(vP.y, .001);
      float key = 1. - s.r * m, amb = 1. - s.g * m, r = length(vP.xz - vec2(.05, .1));
      float pool = exp(-r * r * .75) * uPool, up = smoothstep(0., 2.2, vP.y);
      vec4 h = uHero * vec4(vP, 1.); vec2 w = (h.xy / h.w - uBox.xy) / uBox.zw + .5;        // lettering thrown on to the paper from the hero viewpoint: it only lines up from there
      float sm = texture2D(uSign, w).r, ink = h.w > 0. && w.x > .001 && w.x < .999 && w.y > .001 && w.y < .999 ? sm * uWord : 0.;
      vec3 bounce = mix(vec3(1.), uPaper / max(max(uPaper.r, uPaper.g), uPaper.b), .35);
      vec3 c = mix(uPaper, vec3(.93, .85, .68), ink) * (amb * (.5 + .14 * up) * bounce + key * (.2 + .62 * pool) * vec3(1.03, 1., .955));
      gl_FragColor = vec4(c, 1.);
    }`,
}

export class Studio {
  constructor(stage) {
    this.stage = stage; this.gl = stage.gl; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(30, 1.6, .001, 12)
    this.coc = 0; this.focus = 1; this.ready = false; this.parts = {}; this.rest = {}; this.colour = null; this.env = {}
    this.key = new THREE.DirectionalLight(0xfff4e4, 2.1); this.key.position.set(-.42, .75, .48); this.key.target.position.set(0, .035, .01); this.key.castShadow = true
    const c = this.key.shadow; c.mapSize.set(1536, 1536); c.camera.left = -.13; c.camera.right = .13; c.camera.top = .13; c.camera.bottom = -.13; c.camera.near = .4; c.camera.far = 1.5; c.bias = -.0004; c.normalBias = .0006; c.radius = 5
    this.rim = new THREE.DirectionalLight(0xe6efff, .5); this.rim.position.set(.6, .5, -.7)
    this.scene.add(this.key, this.key.target, this.rim)
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.shadowMap.autoUpdate = false
    this.shade = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, format: THREE.RGBAFormat })
    const pts = []; for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector2(.0001 + i * .15, 0)); for (let i = 1; i <= 24; i++) { const a = i / 24 * Math.PI / 2; pts.push(new THREE.Vector2(1.5 + Math.sin(a) * 1.3, 1.3 - Math.cos(a) * 1.3)) } pts.push(new THREE.Vector2(2.8, 5))
    this.paper = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), new THREE.ShaderMaterial({ ...PAPER, side: THREE.DoubleSide, uniforms: { uPaper: { value: lin('#c89b45') }, uShade: { value: this.shade.texture }, uShadow: { value: 1 }, uPool: { value: 1 }, uWord: { value: 0 }, uSign: { value: null }, uHero: { value: new THREE.Matrix4() }, uBox: { value: new THREE.Vector4(0, 0, 3, .82) } } }))
    this.scene.add(this.paper); this.product = new THREE.Group(); this.scene.add(this.product)
  }

  async load(base, papers, hurry = () => false) {
    const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const pace = pacer(hurry), o = { mips: false, pace }, [pic, gain, gltf] = await Promise.all([texture(this.gl, base + 'env.webp', o), texture(this.gl, base + 'envgain.webp', { ...o, srgb: false }), L.loadAsync(base + 'cam.glb')])
    this.room = this.stage.unfold(pic, gain, 9.6795); this.hdr = this.room.texture; this.hdr.mapping = THREE.EquirectangularReflectionMapping
    const max = Math.min(8, this.gl.capabilities.getMaxAnisotropy())
    gltf.scene.updateMatrixWorld(true)
    for (const name in PARTS.parts) {
      const o = gltf.scene.getObjectByName(name); if (!o) continue
      this.parts[name] = o; this.rest[name] = { p: o.position.clone(), q: o.quaternion.clone(), axis: new THREE.Vector3(...(PARTS.parts[name].axis ?? [0, 0, 1])) }
    }
    gltf.scene.traverse(o => {
      if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; const m = o.material
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (m[k]) m[k].anisotropy = max
    })
    if (this.parts.strap) { const s = this.parts.strap; s.scale.x = -1; s.position.x = .0006 - s.position.x; this.rest.strap.p.copy(s.position) } // the strap falls to the right, clear of the text
    this.product.add(gltf.scene); this.root = gltf.scene
    this.explodeZ = { iris: PARTS.iris, mid: PARTS.mid }; for (const n in this.parts) if (PARTS.parts[n].explode !== undefined) this.explodeZ[n] = PARTS.parts[n].explode
    for (const n of ['glass3', 'lensCell3']) if (this.parts[n]) { this.parts[n].removeFromParent(); delete this.parts[n] } // the optical design has seven elements
    this.glass(); this.iris(); this.mark(); this.eyepiece(); this.casters()
    await this.warm(papers, pace); this.ready = true; this.gl.shadowMap.needsUpdate = true
  }

  async warm(papers, pace) { // the heavy first-time work, a little per frame, while the reader is still at the finder
    const gl = this.gl, done = new Map(), KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'], mats = new Set(); this.root.traverse(o => o.isMesh && mats.add(o.material))
    for (const m of mats) for (const k of KEYS) { const t = m[k]; if (!t || done.has(t)) continue
      if (t.image.width > 1100 && typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap) { const n = await strips(gl, t.image, { srgb: t.colorSpace === THREE.SRGBColorSpace, anisotropy: t.anisotropy, wrap: t.wrapS, pace }); t.image.close(); n.channel = t.channel; done.set(t, n) } else { await pace(); gl.initTexture(t); done.set(t, t) } }
    for (const m of mats) for (const k of KEYS) if (m[k]) m[k] = done.get(m[k])
    const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 }), into = f => { gl.setRenderTarget(rt); const r = f(); gl.setRenderTarget(null); return r }
    for (const p of papers) { await pace(); this.setPaper(p) } this.hdr.dispose(); this.room.dispose(); this.hdr = null
    this.mood(1); this.view({ tx: 0, ty: .03, tz: 0, az: .5, el: .4, r: .5, tan: .2, sx: 0, sy: 0, coc: 0 }); await pace(); await into(() => gl.compileAsync(this.scene, this.camera)); await pace(); this.bake('camera'); await pace()
    gl.shadowMap.needsUpdate = true; into(() => { gl.clear(true, true, false); gl.render(this.scene, this.camera) }); rt.dispose()
  }

  glass() {
    this.coat = new THREE.MeshPhysicalMaterial({ color: 0x0b0a10, metalness: 0, roughness: .02, transparent: true, opacity: .2, envMapIntensity: 1.7, iridescence: 1, iridescenceIOR: 1.38, iridescenceThicknessMaximum: 220, specularIntensity: 1, depthWrite: false })
    const out = this.apart = { value: 0 } // out in the open, each element shows its thickness and picks up the lights
    this.coat.onBeforeCompile = s => { s.uniforms.uApart = out; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uApart;\nvoid main() {').replace('#include <opaque_fragment>', `#include <opaque_fragment>
      float rim = pow(1. - abs(dot(normalize(vViewPosition), normal)), 1.7), shine = clamp(dot(totalSpecular, vec3(.33)), 0., 3.);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, totalSpecular * 1.1 + vec3(.42, .56, .55) * rim, uApart); gl_FragColor.a = mix(gl_FragColor.a, clamp(.1 + rim * .72 + shine * .6, 0., .94), uApart);`) }
    for (const n in this.parts) if (/^glass\d|finderGlass|rangefinderGlass|frameCounterGlass/.test(n)) this.parts[n].traverse(o => { if (o.isMesh) { o.material = /^glass/.test(n) ? this.coat : this.coat.clone(); if (!/^glass/.test(n)) { o.material.opacity = .5; o.material.color.set(0x05060a) } o.castShadow = o.receiveShadow = false; o.renderOrder = 5 } })
  }

  iris() { // ten blades, each a crescent turning on its own pin, as in a real diaphragm
    const g = this.diaphragm = new THREE.Group(), s = new THREE.Shape(), ri = .0119, ro = .0174, a0 = -.12, a1 = 2.55
    s.absarc(0, 0, ro, a0, a1, false); s.absarc(0, 0, ri, a1, a0, true)
    const geo = new THREE.ShapeGeometry(s, 40), pin = .0146, P = geo.attributes.position, N = geo.attributes.normal
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), r = Math.hypot(x, y), k = r < (ri + ro) / 2 ? .62 : .12, l = Math.hypot(k, 1); N.setXYZ(i, x / r * k / l, y / r * k / l, 1 / l) } // brushed blades catch the light one after another
    const edge = new THREE.RingGeometry(ri, ri + .00017, 48, 1, a0, a1 - a0), under = new THREE.RingGeometry(ri - .0017, ri, 48, 1, a0, a1 - a0), U = under.attributes.position, C = new Float32Array(U.count * 4)
    for (let i = 0; i < U.count; i++) C[i * 4 + 3] = Math.hypot(U.getX(i), U.getY(i)) > ri - .0008 ? .62 : 0
    under.setAttribute('color', new THREE.BufferAttribute(C, 4)); for (const q of [geo, edge, under]) q.translate(-pin, 0, 0)
    this.steel = new THREE.MeshStandardMaterial({ color: 0x5b5853, metalness: 1, roughness: .34, side: THREE.DoubleSide, envMapIntensity: .95 })
    const rim = new THREE.MeshStandardMaterial({ color: 0xb9b3a8, metalness: 1, roughness: .3, side: THREE.DoubleSide }), shade = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })
    this.blades = Array.from({ length: 10 }, (_, i) => {
      const h = new THREE.Group(), b = new THREE.Mesh(geo, this.steel), e = new THREE.Mesh(edge, rim), u = new THREE.Mesh(under, shade); h.rotation.z = i * Math.PI / 5; b.position.x = pin; b.rotation.order = 'ZYX'; b.rotation.x = -.035
      e.position.z = .00002; u.position.z = .00001; b.add(e, u); for (const m of [b, e, u]) m.castShadow = m.receiveShadow = false; h.add(b); g.add(h); return b
    })
    const ring = new THREE.Mesh(new THREE.RingGeometry(.0121, .0178, 64), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: .7, metalness: .3 })); ring.position.z = .0011; g.add(ring)
    this.well = new THREE.Mesh(new THREE.CircleGeometry(.0135, 48), new THREE.ShaderMaterial({ uniforms: this.stage.w, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy / .0135; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vP; ${WORLD_GLSL} void main(){ vec2 p = vP; vec2 uv = sectorUv(toWorld(vec3(p.x * .42, -p.y * .42, 1.))); float r = length(p); gl_FragColor = vec4(light(uv) * .55 * smoothstep(1., .55, r), 1.); }` }))
    this.well.position.z = -.0095; g.add(this.well)
    g.position.set(LENS.x, LENS.y, .0383); this.product.add(g); this.setStop(1.4)
  }
  mark() { // the index beside the speed dial, for the view where the body is not there to carry it
    const g = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-.0011, .0021), new THREE.Vector2(.0011, .0021)]), m = this.index = new THREE.Mesh(new THREE.ShapeGeometry(g), new THREE.MeshBasicMaterial({ color: 0xe0401e, side: THREE.DoubleSide }))
    m.rotation.x = Math.PI / 2; m.position.set(-.0178, .0765, .0015 + .0093); m.visible = false; m.castShadow = false; this.product.add(m)
  }
  mood(v) { if (v === this.lit) return; this.lit = v; this.scene.environmentIntensity = 1.05 * v; this.key.intensity = 2.1 * v; this.rim.intensity = .5 * v } // daylight in the studio, less over a street at night

  setStop(n) { const r = .0117 * 1.4 / n, d = .0119 - r, a = 2 * Math.asin(Math.min(1, d / (2 * .0146))); for (const b of this.blades) b.rotation.z = a }

  eyepiece() { // a window on to the place, focused at infinity like a real finder
    const m = new THREE.ShaderMaterial({ uniforms: { ...this.stage.w, uGlow: this.glow = { value: 1 } }, vertexShader: 'varying vec3 vD; void main(){ vec4 p = modelMatrix * vec4(position, 1.); vD = p.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec3 vD; uniform float uGlow; ${WORLD_GLSL} void main(){ vec3 d = normalize(vD); if (d.z < .05) { gl_FragColor = vec4(vec3(.01), 1.); return; } vec2 uv = sectorUv(toWorld(vec3(-d.x, d.y, d.z))); vec2 e = smoothstep(vec2(0.), vec2(.02), uv) * smoothstep(vec2(1.), vec2(.98), uv); gl_FragColor = vec4(light(uv) * e.x * e.y * uGlow, .2); }`, blending: THREE.NoBlending })
    this.parts.eyepieceGlass?.traverse(o => { if (o.isMesh) { o.material = m; o.castShadow = false } })
  }

  // True area-light shadow on the paper: the object is flattened on to the floor from many points of a softbox and of the sky.
  // Every vertex carries its own share of the slide apart, so the lens's shadow comes apart with it.
  caster(filter) {
    const list = []; for (const n in this.parts) if (filter.test(n) && !/glass/i.test(n)) this.parts[n].traverse(o => { if (o.isMesh) list.push([o, this.explodeZ[n] ?? 0]) })
    let vn = 0, inn = 0; for (const [o] of list) { vn += o.geometry.attributes.position.count; inn += o.geometry.index.count }
    const P = new Float32Array(vn * 3), E = new Float32Array(vn), I = new Uint32Array(inn), v = new THREE.Vector3(); let a = 0, b = 0
    for (const [o, slide] of list) {
      const p = o.geometry.attributes.position, ix = o.geometry.index; for (let i = 0; i < ix.count; i++) I[b + i] = ix.getX(i) + a
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(P, (a + i) * 3); E[a + i] = slide } a += p.count; b += ix.count
    }
    const g = new THREE.BufferGeometry(), s = new THREE.Scene(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aSlide', new THREE.BufferAttribute(E, 1)); g.setIndex(new THREE.BufferAttribute(I, 1))
    const m = new THREE.Mesh(g, this.flat); m.frustumCulled = false; s.add(m); return s
  }
  casters() {
    this.flat = new THREE.ShaderMaterial({ uniforms: { uL: { value: new THREE.Vector4() }, uZ: { value: 0 }, uE: { value: 0 }, uC: { value: new THREE.Vector4() } }, side: THREE.DoubleSide, transparent: true, depthFunc: THREE.LessDepth,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `attribute float aSlide; uniform vec4 uL; uniform float uZ, uE;
        void main(){ vec3 p = vec3(position.x, max(position.y, 0.), position.z + aSlide * uE); vec3 q = uL.w > .5 ? uL.xyz + (p - uL.xyz) * (uL.y / (uL.y - p.y)) : p - uL.xyz * (p.y / uL.y); gl_Position = vec4((q.xz - vec2(-.03, .06)) / 1.1 * 2., uZ, 1.); }`,
      fragmentShader: 'uniform vec4 uC; void main(){ gl_FragColor = uC; }' })
    this.product.updateMatrixWorld(true); this.cast = { camera: this.caster(/./), lens: this.caster(/^(lens|focus|aperture)/) }; this.flatCam = new THREE.OrthographicCamera()
  }
  bake(kind, e = 0, fast = kind === 'lens') { // the lens slides while you scroll: a rougher shadow then, the full one as soon as it rests
    const b = this.baked; if (b && b.kind === kind && Math.abs(b.e - e) < 5e-4 && (fast || !b.fast)) return false; this.baked = { kind, e, fast }
    const u = this.flat.uniforms, gl = this.gl, [N, M] = kind === 'lens' ? fast ? [24, 28] : [40, 48] : [64, 96]; u.uE.value = e; gl.setRenderTarget(this.shade); gl.setClearColor(0, 0); gl.clear(true, true, false)
    const many = (n, aim) => { for (let i = 0; i < n; i++) { aim((i + .5) / n, i * 2.39996); u.uZ.value = .9 - i / n * 1.8; gl.render(this.cast[kind], this.flatCam) } }
    many(N, (f, t) => { const r = Math.sqrt(f) * .2; u.uL.value.set(-.5 + Math.cos(t) * r, .85 + Math.sin(t) * r * .5, .42 + Math.sin(t) * r, 1); u.uC.value.set(1 / N, 0, 0, 0) }); gl.clear(false, true, false)
    many(M, (f, t) => { const r = Math.sqrt(f) * .985; u.uL.value.set(Math.cos(t) * r, Math.sqrt(1 - r * r), Math.sin(t) * r, 0); u.uC.value.set(0, 1 / M, 0, 0) }); gl.setRenderTarget(null); return true
  }
  settle() { const b = this.baked; if (b?.fast) this.bake(b.kind, b.e, false) }

  // The name, thrown large on to the paper. o: the pose from which the lettering reads true.
  sign(text, o, box) {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 560; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 2048, 560)
    x.font = '780 440px "Mona Sans Variable", sans-serif'; x.letterSpacing = '-16px'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; const m = x.measureText(text).width; x.translate(1024, 300); x.scale(1980 / m, 1); x.fillText(text, 0, 0)
    const t = this.sheet ??= new THREE.CanvasTexture(c); t.image = c; t.anisotropy = 8; t.needsUpdate = true; const u = this.paper.material.uniforms; u.uSign.value = t
    const e = new THREE.PerspectiveCamera(Math.atan(.2) * 360 / Math.PI, 1, .01, 20), ce = Math.cos(o.el); e.position.set(o.tx + o.r * Math.sin(o.az) * ce, o.ty + o.r * Math.sin(o.el), o.tz + o.r * Math.cos(o.az) * ce); e.lookAt(o.tx, o.ty, o.tz); e.updateMatrixWorld(); e.updateProjectionMatrix()
    u.uHero.value.multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse); u.uBox.value.set(...box)
  }
  set word(v) { this.paper.material.uniforms.uWord.value = v }

  setPaper(hex) {
    if (hex === this.colour || !this.hdr && !this.env[hex]) return false; this.colour = hex; this.paper.material.uniforms.uPaper.value.copy(lin(hex))
    if (!this.env[hex]) {
      const s = new THREE.Scene(); s.background = this.hdr; const d = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: lin(hex).multiplyScalar(.62) })); d.position.y = -1.2; s.add(d)
      const p = this.pm ??= new THREE.PMREMGenerator(this.gl); this.env[hex] = p.fromScene(s, 0, .1, 60).texture; d.geometry.dispose(); d.material.dispose()
    }
    this.scene.environment = this.env[hex]; return true
  }

  // slide or turn a part from its resting place
  move(n, dz = 0, turn = 0, dx = 0, dy = 0) { const o = this.parts[n], r = this.rest[n]; if (!o) return; o.position.set(r.p.x + dx, r.p.y + dy, r.p.z + dz); if (turn) o.quaternion.setFromAxisAngle(r.axis, turn).multiply(r.q); else o.quaternion.copy(r.q) }
  show(list) { for (const n in this.parts) this.parts[n].visible = !list || list.test(n) }

  view(p) { // p: target, az, el, r, tan (vertical), sx, sy (shift in fractions of the picture), coc
    const c = this.camera, ce = Math.cos(p.el); this.shift = [p.sx, p.sy]; c.position.set(p.tx + p.r * Math.sin(p.az) * ce, p.ty + p.r * Math.sin(p.el), p.tz + p.r * Math.cos(p.az) * ce)
    c.lookAt(p.tx, p.ty, p.tz); c.fov = Math.atan(p.tan) * 360 / Math.PI; c.near = Math.min(.02, Math.max(.0004, p.r * .1)); c.far = 9; this.coc = p.coc; this.focus = p.focus ?? p.r
    this.before = (W, H) => { if (p.sx || p.sy) c.setViewOffset(W, H, -p.sx * W, -p.sy * H, W, H); else c.clearViewOffset() }
  }
}
