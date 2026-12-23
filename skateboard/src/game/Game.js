import * as THREE from 'three'
import { buildBoard, WHEEL_R } from '../gl/Board.js'
import { sparkTex } from '../gl/textures.js'
import { setRoll, sfx } from './audio.js'

const SC = 0.12 // board model units -> metres
const RIDE = 0.745 * SC
const G = 9.5
const LANES = [-2.2, 0, 2.2]
const HALF = 3.3 // half the skateable width
const SKY_ROT = -1.32
const SUN = new THREE.Vector3(-0.36 * 0.69, 0.72, 0.93 * 0.69).normalize()
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const ease = (t) => t * t * (3 - 2 * t)
const pick = (a) => a[Math.floor(Math.random() * a.length)]

export const TRICKS = {
  kick: { name: 'Kickflip', pts: 300, dur: 0.46, flip: 1, shove: 0, stat: 'kickflip' },
  heel: { name: 'Heelflip', pts: 300, dur: 0.46, flip: -1, shove: 0, stat: 'heelflip' },
  shove: { name: 'Pop shove-it', pts: 250, dur: 0.42, flip: 0, shove: 0.5, stat: 'shove' },
  tre: { name: 'Tre flip', pts: 700, dur: 0.62, flip: 1, shove: 1, stat: 'tre' },
}
const MISSIONS = [
  { text: 'Land 3 kickflips', stat: 'kickflip', n: 3 },
  { text: 'Grind 25 metres', stat: 'grindM', n: 25 },
  { text: 'Clear 5 obstacles', stat: 'gaps', n: 5 },
  { text: 'Land a tre flip', stat: 'tre', n: 1 },
  { text: 'Land a 3-trick combo', stat: 'combo3', n: 1 },
  { text: 'Skate 300 m without bailing', stat: 'clean', n: 300 },
  { text: 'Land 2 pop shove-its', stat: 'shove', n: 2 },
  { text: 'Score 2,000 in one combo', stat: 'combo2k', n: 1 },
  { text: 'Flip out of a grind', stat: 'flipOut', n: 1 },
  { text: 'Launch off 2 kickers', stat: 'kicker', n: 2 },
  { text: 'Land 2 heelflips', stat: 'heelflip', n: 2 },
]

export function createGame(canvas, assets, emit) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.62

  const scene = new THREE.Scene()
  scene.background = assets.sky.bg
  scene.environment = assets.sky.env
  scene.backgroundRotation.y = scene.environmentRotation.y = SKY_ROT
  scene.environmentIntensity = 0.5
  scene.fog = new THREE.Fog('#b4bfc9', 45, 300)
  const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 3000)

  const sun = new THREE.DirectionalLight('#fff1dc', 8.5)
  sun.castShadow = true
  sun.shadow.mapSize.set(4096, 4096)
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 34, bottom: -10, near: 1, far: 120 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.0002
  sun.shadow.normalBias = 0.02
  scene.add(sun, sun.target)

  // ---------------------------------------------------------------- ground
  const T = assets.tex
  const TILE = 4
  const gMaps = ['diff', 'nor', 'rough'].map((k) => T.asphalt_02[k])
  for (const t of gMaps) t.repeat.set(1400 / TILE, 500 / TILE)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 500), new THREE.MeshStandardMaterial({ map: gMaps[0], normalMap: gMaps[1], roughnessMap: gMaps[2], normalScale: new THREE.Vector2(1.2, 1.2), color: '#c9c6c1' }))
  ground.rotation.x = -Math.PI / 2
  ground.position.x = 500
  ground.receiveShadow = true
  scene.add(ground)

  // worn road paint
  const paint = (dash) => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 32
    const x = c.getContext('2d')
    x.fillStyle = '#e8e4d8'; x.fillRect(0, 3, dash ? 380 : 1024, 26)
    const img = x.getImageData(0, 0, 1024, 32), d = img.data
    for (let i = 0; i < d.length; i += 4) { const n = Math.random(); d[i + 3] = d[i + 3] * (n < 0.38 ? 0.12 : 0.55 + n * 0.3) }
    x.putImageData(img, 0, 0)
    x.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(0,0,0,${0.3 + Math.random() * 0.6})`; x.fillRect(Math.random() * 1024, Math.random() * 32, 6 + Math.random() * 50, 1 + Math.random() * 3) }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy()
    t.repeat.set(600 / 9, 1)
    return t
  }
  const paints = []
  for (const [z, dash] of [[-3.8, true], [3.8, true], [-7.6, false]]) {
    const t = paint(dash)
    const m = new THREE.Mesh(new THREE.PlaneGeometry(600, 0.13), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 }))
    m.rotation.x = -Math.PI / 2
    m.position.set(260, 0.004, z)
    m.receiveShadow = true
    scene.add(m); paints.push(t)
  }

  // ---------------------------------------------------------------- roadside
  const M = assets.models
  const scenery = []
  for (let i = 0; i < 40; i++) {
    const b = M.barrier.clone()
    scene.add(b); scenery.push({ o: b, every: 1.62, i, n: 40, z: -9.4, back: 20, gapEvery: 13 })
  }

  // ---------------------------------------------------------------- park pieces
  const steel = new THREE.MeshStandardMaterial({ color: '#c9ccd0', metalness: 0.9, roughness: 0.38 })
  const steelDark = new THREE.MeshStandardMaterial({ color: '#5b5d60', metalness: 1, roughness: 0.5 })
  const texSet = (name, rx, ry) => Object.fromEntries(['diff', 'nor', 'rough'].map((k) => { const t = T[name][k].clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return [k, t] }))
  const pbr = (name, rx, ry, extra) => { const s = texSet(name, rx, ry); return new THREE.MeshStandardMaterial({ map: s.diff, normalMap: s.nor, roughnessMap: s.rough, ...extra }) }
  const shadowed = (m) => { m.castShadow = m.receiveShadow = true; return m }

  function makeRail(len) {
    const g = new THREE.Group(), top = 0.42
    const bar = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 16), steel))
    bar.rotation.z = Math.PI / 2; bar.position.set(len / 2, top - 0.03, 0); g.add(bar)
    for (let x = 0.25; x < len; x += (len - 0.5) / Math.round(len / 2)) {
      const leg = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, top - 0.05, 10), steel)); leg.position.set(x, (top - 0.05) / 2, 0); g.add(leg)
      const foot = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.012, 0.14), steelDark)); foot.position.set(x, 0.006, 0); g.add(foot)
    }
    return { g, top, hw: 0.05, sink: 0.05 }
  }
  function makeLedge(len) {
    const g = new THREE.Group(), top = 0.4, w = 0.6
    const mats = [pbr('concrete_floor_worn_001', w / 1.5, top / 1.5), null, pbr('concrete_floor_worn_001', len / 1.5, w / 1.5), null, pbr('concrete_floor_worn_001', len / 1.5, top / 1.5), null]
    mats[1] = mats[0]; mats[3] = mats[2]; mats[5] = mats[4]
    const body = shadowed(new THREE.Mesh(new THREE.BoxGeometry(len, top, w), mats)); body.position.set(len / 2, top / 2, 0); g.add(body)
    for (const s of [-1, 1]) { const e = shadowed(new THREE.Mesh(new THREE.BoxGeometry(len, 0.045, 0.045), steel)); e.position.set(len / 2, top - 0.02, s * (w / 2 - 0.018)); g.add(e) }
    return { g, top: top + 0.005, hw: w / 2 }
  }
  function makeKicker() {
    const len = 2.3, h = 0.55, w = 1.7
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(len, 0); s.lineTo(len, h); s.lineTo(0, 0.015); s.closePath()
    const geo = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); geo.translate(0, 0, -w / 2)
    const g = new THREE.Group()
    g.add(shadowed(new THREE.Mesh(geo, pbr('plywood', 0.8, 0.8, { color: '#b4bcc2' }))))
    const lip = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.004, w), steel)); lip.rotation.z = Math.atan(h / len); lip.position.set(0.14, 0.035, 0); g.add(lip)
    return { g, len, h, hw: w / 2 }
  }
  const prop = (key, scale = 1, rotY = 0) => {
    const g = M[key].clone(); g.scale.setScalar(scale); g.rotation.y = rotY
    const sz = M[key].userData.size, sw = Math.abs(Math.sin(rotY)) > 0.5
    return { g, sx: (sw ? sz.z : sz.x) * scale, sz: (sw ? sz.x : sz.z) * scale, top: sz.y * scale }
  }
  // things you have to get over
  const BLOCKS = [
    { name: 'barrel', make: () => prop('barrel', 0.8, Math.random() * 6) },
    { name: 'trash can', make: () => prop('can', 0.77, Math.random() * 6) },
    { name: 'hydrant', make: () => prop('hydrant', 0.86, Math.random() * 6) },
    { name: 'barrier', make: () => prop('barrier', 0.8, Math.PI / 2) },
    { name: 'picnic table', make: () => prop('table', 0.92, 0) },
    { name: 'trash bags', make: () => { const a = prop('bag', 1, Math.random() * 6), b = prop('bag', 0.9, Math.random() * 6); b.g.position.z = 0.42; const g = new THREE.Group(); g.add(a.g, b.g); g.position.z = -0.2; const w = new THREE.Group(); w.add(g); return { g: w, sx: 0.55, sz: 0.95, top: 0.57 } } },
    { name: 'crates', make: () => { const a = prop('crate', 1, 0.1), b = prop('crate', 1, -0.25); b.g.position.y = a.top; const g = new THREE.Group(); g.add(a.g, b.g); return { g, sx: 0.85, sz: 0.5, top: a.top * 2 } } },
    { name: 'tyres', make: () => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const t = M.tyre.clone(); t.rotation.x = Math.PI / 2; t.position.set((Math.random() - 0.5) * 0.05, 0.08 + i * 0.16, (Math.random() - 0.5) * 0.05); g.add(t) } return { g, sx: 0.6, sz: 0.6, top: 0.48 } } },
    { name: 'boxes', make: () => { const a = prop('box', 1.3, 0.3), b = prop('plastic', 1.2, 1.2); b.g.position.z = 0.55; const g = new THREE.Group(); g.add(a.g, b.g); g.position.z = -0.27; const w = new THREE.Group(); w.add(g); return { g: w, sx: 0.6, sz: 1.1, top: 0.44 } } },
  ]

  const objs = [] // { kind, s0, s1, z, hw, top, g, name, over, done }
  const put = (o) => { scene.add(o.g); objs.push(o); return o }
  const addBlock = (s, z, def = pick(BLOCKS)) => { const p = def.make(); p.g.position.z = z; return put({ kind: 'block', name: def.name, g: p.g, s: s + p.sx / 2, s0: s, s1: s + p.sx, z, hw: p.sz / 2, top: p.top }) }
  const addGrind = (s, z, len, type) => { const p = type === 'rail' ? makeRail(len) : makeLedge(len); p.g.position.z = z; return put({ kind: 'grind', name: type, g: p.g, s, s0: s, s1: s + len, z, hw: p.hw, top: p.top, sink: p.sink || 0 }) }
  const addKicker = (s, z) => { const p = makeKicker(); p.g.position.z = z; return put({ kind: 'ramp', name: 'kicker', g: p.g, s, s0: s, s1: s + p.len, z, hw: p.hw, top: p.h }) }

  let nextSpawn = 40
  function spawn() {
    const s = nextSpawn, r = Math.random(), hard = clamp(P.dist / 900, 0, 1)
    let len = 0
    if (r < 0.2) addBlock(s, pick(LANES))
    else if (r < 0.36) { const skip = Math.floor(Math.random() * 3); LANES.forEach((z, i) => { if (i !== skip) addBlock(s + Math.random() * 1.5, z) }) }
    else if (r < 0.54) { len = 7 + Math.random() * 5; addGrind(s, pick(LANES), len, 'rail') }
    else if (r < 0.7) { len = 6 + Math.random() * 4; addGrind(s, pick(LANES), len, 'ledge') }
    else if (r < 0.86) { const z = pick(LANES); addKicker(s, z); addBlock(s + 4.2, z); if (Math.random() < 0.6) addBlock(s + 5.6, z); len = 7 }
    else { const z = pick(LANES); addKicker(s, z); len = 4 + 8; addGrind(s + 5.2, z, 7, 'rail') }
    nextSpawn = s + len + (20 - hard * 7) + Math.random() * 8
  }

  // ---------------------------------------------------------------- the board
  const root = new THREE.Group(), trick = new THREE.Group()
  trick.rotation.order = 'ZYX'
  root.add(trick); scene.add(root)
  const board = buildBoard()
  board.group.scale.setScalar(SC)
  board.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } })
  trick.add(board.group)

  // sparks
  const N = 160, sPos = new Float32Array(N * 3).fill(-999), sVel = new Float32Array(N * 3), sLife = new Float32Array(N)
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3))
  const sparks = new THREE.Points(sGeo, new THREE.PointsMaterial({ size: 0.035, map: sparkTex(), color: new THREE.Color(3, 1.6, 0.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))
  sparks.frustumCulled = false; scene.add(sparks)
  let sNext = 0

  // ---------------------------------------------------------------- state
  const input = { left: false, right: false, touch: 0, jump: false, release: false, trick: null }
  const P = {}
  let mode = 'idle', score = 0, lives = 3, combo = null, missions = [], stats = {}, done = 0, best = +(localStorage.getItem('sevenply-best') || 0)
  function resetPlayer() {
    Object.assign(P, { dist: 0, speed: 4, z: 0, vz: 0, y: 0, vy: 0, ground: true, grind: null, charge: 0, trick: null, flipBase: 0, shoveBase: 0, bail: null, safe: 0, vyG: 0, pitch: 0, squash: 0, lean: 0, air: 0 })
  }
  resetPlayer()
  const freshMission = () => { const taken = missions.map((m) => m.text); const d = pick(MISSIONS.filter((m) => !taken.includes(m.text))); return { ...d, start: stats[d.stat] || 0, got: 0 } }
  const sendMissions = () => emit('missions', missions.map((m) => ({ text: m.text, got: Math.floor(m.got), n: m.n })))
  const bump = (stat, by = 1) => {
    stats[stat] = (stats[stat] || 0) + by
    let changed = false
    for (let i = 0; i < missions.length; i++) {
      const m = missions[i]
      if (m.stat !== stat) continue
      const got = Math.min(m.n, stats[stat] - m.start)
      if (Math.floor(got) !== Math.floor(m.got)) changed = true
      m.got = got
      if (got >= m.n) {
        score += 1000; done++; sfx.ding()
        emit('goal', { text: m.text, life: done % 3 === 0 && lives < 3 })
        if (done % 3 === 0 && lives < 3) { lives++; emit('lives', lives) }
        missions[i] = freshMission(); changed = true
      }
    }
    if (changed) sendMissions()
  }
  const comboAdd = (name, pts) => {
    combo ??= { items: [], base: 0 }
    combo.items.push(name); combo.base += pts
    emit('combo', { items: combo.items.slice(-4), base: Math.round(combo.base), mult: combo.items.length })
  }
  const comboBank = () => {
    if (!combo) return
    const mult = combo.items.length, total = Math.round(combo.base * mult)
    score += total
    if (mult >= 3) bump('combo3')
    if (total >= 2000) bump('combo2k')
    stats.bestCombo = Math.max(stats.bestCombo || 0, total)
    emit('landed', { total, mult, items: combo.items })
    combo = null
  }

  function start() {
    for (const o of objs) scene.remove(o.g)
    objs.length = 0
    resetPlayer()
    score = 0; lives = 3; combo = null; stats = {}; done = 0; nextSpawn = 34; missions = []
    for (let i = 0; i < 3; i++) missions.push(freshMission())
    mode = 'play'
    emit('lives', lives); emit('combo', null); sendMissions(); emit('mode', mode)
  }
  function bail() {
    if (P.bail || P.safe > 0) return
    P.bail = { t: 0, rx: (Math.random() - 0.5) * 16, ry: (Math.random() - 0.5) * 10, rz: -6 - Math.random() * 6, y: P.y, vy: 2.6 }
    P.grind = null; P.trick = null; P.ground = false; combo = null; lives--
    shake = 1
    for (const m of missions) if (m.stat === 'clean') { m.start = stats.clean || 0; m.got = 0 }
    sfx.bail(); emit('combo', null); emit('bail'); emit('lives', lives); sendMissions()
  }

  const groundH = (s, z) => {
    for (const o of objs) if (o.kind === 'ramp' && s >= o.s0 && s <= o.s1 && Math.abs(z - o.z) < o.hw) return o.top * ((s - o.s0) / (o.s1 - o.s0))
    return 0
  }

  let shake = 0
  const dbg = { P, objs, scene, camera, sun, cam: null, SUN }
  function step(dt) {
    const p = P
    if (mode === 'idle') { p.dist += 3.2 * dt; p.speed = 3.2; p.z = Math.sin(p.dist * 0.12) * 0.9; p.lean = Math.cos(p.dist * 0.12) * 0.12; return }
    if (mode !== 'play' && mode !== 'over') return

    // ---- a bail plays out, then you are put back on the board
    if (p.bail) {
      const b = p.bail
      b.t += dt; b.vy -= G * dt; b.y += b.vy * dt
      if (b.y < 0) { b.y = 0; b.vy = -b.vy * 0.35; b.rx *= 0.5; b.ry *= 0.5; b.rz *= 0.5 }
      p.speed *= Math.exp(-dt * 2.4); p.dist += p.speed * dt
      if (b.t > 1.5) {
        if (lives <= 0) { finish(); return }
        const keep = objs.filter((o) => o.s1 < p.dist - 2 || o.s0 > p.dist + 16)
        for (const o of objs) if (!keep.includes(o)) scene.remove(o.g)
        objs.length = 0; objs.push(...keep)
        Object.assign(p, { bail: null, y: 0, vy: 0, ground: true, speed: 4, safe: 1.8, flipBase: 0, shoveBase: 0, vz: 0 })
      }
      return
    }
    if (mode === 'over') { p.speed *= Math.exp(-dt * 1.5); p.dist += p.speed * dt; return }

    const target = 6.6 + Math.min(4.6, p.dist / 240)
    p.speed += (target - p.speed) * dt * 0.7
    const prevDist = p.dist
    p.dist += p.speed * dt
    p.safe = Math.max(0, p.safe - dt)
    bump('clean', p.dist - prevDist)

    // ---- steering
    const st = clamp((input.right ? 1 : 0) - (input.left ? 1 : 0) + input.touch, -1, 1)
    if (!p.grind) {
      p.vz += (st * 4.4 - p.vz) * Math.min(1, dt * (p.ground ? 10 : 3.5))
      p.z = clamp(p.z + p.vz * dt, -HALF, HALF)
      if (Math.abs(p.z) >= HALF) p.vz = 0
    }
    p.lean += ((p.ground ? p.vz * 0.075 : 0) - p.lean) * Math.min(1, dt * 10)

    // ---- pop
    if (input.jump && (p.ground || p.grind)) p.charge = Math.min(1, p.charge + dt * 1.7)
    if (input.release) {
      if (p.ground || p.grind) {
        const wasGrind = !!p.grind
        p.vy = Math.max(0, p.vyG * 0.9) + 4.25 + p.charge * 1.5
        p.ground = false; p.grind = null; p.air = 0; p.outOfGrind = wasGrind
        comboAdd(p.charge > 0.75 ? 'Big ollie' : 'Ollie', p.charge > 0.75 ? 120 : 50)
        sfx.pop()
      }
      p.charge = 0
    }
    input.release = false

    // ---- flip tricks
    if (input.trick && !p.ground && !p.grind && !p.trick) p.trick = { def: TRICKS[input.trick], t: 0 }
    input.trick = null
    if (p.trick) {
      p.trick.t += dt / p.trick.def.dur
      if (p.trick.t >= 1) {
        const d = p.trick.def
        p.shoveBase += d.shove * Math.PI * 2
        comboAdd(d.name, d.pts); bump(d.stat)
        if (p.outOfGrind) bump('flipOut')
        p.trick = null
      }
    }

    // ---- up and down
    const h = groundH(p.dist, p.z)
    if (p.ground) {
      if (h >= p.y - 0.06) { p.vyG = (h - p.y) / dt; p.y = h } else {
        p.ground = false; p.air = 0; p.outOfGrind = false
        p.vy = clamp(p.vyG * 1.9, 0, 7)
        if (p.vy > 1) { comboAdd('Kicker', 100); bump('kicker'); sfx.pop() }
        p.vyG = 0
      }
    } else if (p.grind) {
      const o = p.grind
      p.y = o.top; p.z += (o.z - p.z) * Math.min(1, dt * 14)
      const m = p.dist - prevDist
      combo && (combo.base += m * 16); bump('grindM', m)
      emit('combo', combo && { items: combo.items.slice(-4), base: Math.round(combo.base), mult: combo.items.length })
      for (let k = 0; k < 2; k++) if (Math.random() < 0.7) {
        const i = sNext; sNext = (sNext + 1) % N
        sPos[i * 3] = (k ? 0.26 : -0.26) + (Math.random() - 0.5) * 0.05; sPos[i * 3 + 1] = p.y + 0.02; sPos[i * 3 + 2] = p.z
        sVel[i * 3] = -p.speed * (0.15 + Math.random() * 0.5); sVel[i * 3 + 1] = 0.4 + Math.random() * 1.6; sVel[i * 3 + 2] = (Math.random() - 0.5) * 1.6
        sLife[i] = 0.12 + Math.random() * 0.28
      }
      if (p.dist > o.s1 + 0.1) { p.grind = null; p.vy = 0; p.air = 0; p.outOfGrind = true }
    } else {
      const py = p.y
      p.vy -= G * dt; p.y += p.vy * dt; p.air += dt
      // catch a rail or a ledge on the way down
      if (p.vy <= 0 && !p.trick) for (const o of objs) {
        if (o.kind !== 'grind' || p.dist < o.s0 - 0.25 || p.dist > o.s1 - 0.4) continue
        if (Math.abs(p.z - o.z) > o.hw + 0.3) continue
        if (py >= o.top - 0.02 && p.y <= o.top + 0.01 || (p.y < o.top && p.y > o.top - 0.16)) {
          p.grind = o; p.y = o.top; p.vy = 0
          comboAdd(o.name === 'rail' ? '50-50 rail' : '50-50 ledge', 150)
          sfx.land(); shake = Math.max(shake, 0.25)
          break
        }
      }
      if (!p.grind && p.y <= h) {
        p.y = h; p.ground = true; p.vyG = 0
        if (p.trick && p.trick.t < 0.82) { bail(); return }
        if (p.trick) { const d = p.trick.def; p.shoveBase += d.shove * Math.PI * 2; comboAdd(d.name, d.pts); bump(d.stat); p.trick = null }
        p.squash = 1; shake = Math.max(shake, 0.35); sfx.land()
        comboBank()
      }
    }

    // ---- things in the way
    for (const o of objs) {
      if (o.kind === 'ramp') continue
      const inS = p.dist + 0.36 > o.s0 && p.dist - 0.36 < o.s1, inZ = Math.abs(p.z - o.z) < o.hw + 0.11
      if (inS && inZ) {
        if (p.grind === o) continue
        if (p.y < o.top - (o.kind === 'grind' ? 0.16 : 0.07)) { bail(); return }
        o.over = true
      } else if (o.over && !o.done && p.dist - 0.36 >= o.s1) {
        o.done = true
        if (o.kind === 'block' && !p.ground) { comboAdd(`Over the ${o.name}`, 200); bump('gaps') }
      }
    }

    while (nextSpawn < p.dist + 130) spawn()
    while (objs.length && objs[0].s1 < p.dist - 18) scene.remove(objs.shift().g)
  }
  function finish() {
    mode = 'over'
    const isBest = score > best
    if (isBest) { best = score; localStorage.setItem('sevenply-best', String(best)) }
    emit('over', { score, best, isBest, dist: Math.round(P.dist), bestCombo: stats.bestCombo || 0, goals: done })
    emit('mode', mode)
  }

  // ---------------------------------------------------------------- frame
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3()
  let vw = 1, vh = 1, tall = false, last = performance.now(), raf, time = 0, first = true, acc = 0, paused = false
  const resize = () => {
    vw = window.innerWidth; vh = window.innerHeight
    renderer.setSize(vw, vh, false)
    camera.aspect = vw / vh; tall = camera.aspect < 0.9
    camera.updateProjectionMatrix()
  }
  resize(); window.addEventListener('resize', resize)

  const hud = { score: 0, speed: 0, dist: 0, charge: 0, air: false, grind: false }
  function frame(now) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!paused) {
      acc += dt
      while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120 }
      time += dt
    }
    const p = P
    // world slides under a board that stays at x = 0
    const off = (p.dist / TILE) % 1
    for (const t of gMaps) t.offset.x = off
    for (const t of paints) t.offset.x = (p.dist / 9) % 1
    for (const o of objs) o.g.position.x = o.s - p.dist
    for (const s of scenery) {
      const span = s.every * s.n
      let x = s.i * s.every - (p.dist % span)
      if (x < -s.back) x += span
      const idx = Math.floor((p.dist + x) / s.every + 0.5)
      s.o.visible = !s.gapEvery || idx % s.gapEvery > 2
      s.o.position.set(x, 0, s.z)
    }

    // board pose
    let flip = 0, shove = p.shoveBase, pitch = 0, y = p.y
    if (p.trick) { const k = ease(Math.min(1, p.trick.t)), d = p.trick.def; flip = d.flip * Math.PI * 2 * k; shove += d.shove * Math.PI * 2 * k }
    if (p.bail) { const b = p.bail; flip = b.rx * b.t; shove += b.ry * b.t; pitch = b.rz * b.t * 0.4; y = b.y }
    else if (!p.ground && !p.grind) pitch = clamp(p.vy * 0.07, -0.3, 0.42)
    else if (p.ground) pitch = Math.atan(p.vyG / Math.max(1, p.speed))
    pitch += p.charge * -0.05
    p.pitch += (pitch - p.pitch) * (p.bail ? 1 : Math.min(1, dt * 16))
    p.squash = Math.max(0, p.squash - dt * 5)
    const buzz = p.ground ? Math.sin(time * 90) * 0.0012 * Math.min(1, p.speed / 6) : p.grind ? Math.sin(time * 140) * 0.003 : 0
    root.position.set(0, y + RIDE - (p.grind ? p.grind.sink : 0) - p.charge * 0.012 - p.squash * 0.012 + buzz, p.z)
    root.rotation.set(p.lean, -p.vz * 0.045, 0)
    trick.rotation.set(flip, shove, p.pitch)
    root.visible = !(p.safe > 0 && Math.floor(time * 14) % 2 === 0)
    if (p.ground || mode === 'idle') for (const w of board.spinners) w.rotation.z = -p.dist / (WHEEL_R * SC)

    // sparks
    for (let i = 0; i < N; i++) {
      if (sLife[i] <= 0) continue
      sLife[i] -= dt
      const j = i * 3
      if (sLife[i] <= 0) { sPos[j + 1] = -999; continue }
      sVel[j + 1] -= 7 * dt
      sPos[j] += sVel[j] * dt; sPos[j + 1] += sVel[j + 1] * dt; sPos[j + 2] += sVel[j + 2] * dt
    }
    sGeo.attributes.position.needsUpdate = true

    // camera: a filmer rolling alongside, a little behind
    shake = Math.max(0, shake - dt * 3.2)
    const wide = tall ? 1.35 : 1
    if (mode === 'idle') {
      const a = time * 0.22
      v1.set(-Math.cos(a) * 1.9 * wide, 0.42 + Math.sin(a * 0.7) * 0.18, p.z + Math.sin(a) * 1.9 * wide + 0.6)
      v2.set(0.1, 0.1, p.z)
    } else {
      v1.set(-1.75 * wide, 0.62 + y * 0.5, p.z * 0.88 + 1.3 * wide)
      v2.set(1.7, 0.1 + y * 0.6, p.z * 0.92 - 0.3)
    }
    const f = first ? 1 : 1 - Math.exp(-dt * (mode === 'idle' ? 3 : 7))
    camPos.lerp(v1, f); camLook.lerp(v2, f); first = false
    camera.position.copy(camPos)
    camera.position.x += Math.sin(time * 1.3) * 0.012 + (Math.random() - 0.5) * shake * 0.07
    camera.position.y += Math.sin(time * 1.9) * 0.01 + Math.sin(time * 31) * 0.0025 * Math.min(1, p.speed / 6) + (Math.random() - 0.5) * shake * 0.07
    camera.lookAt(camLook)
    if (dbg.cam) { camera.position.fromArray(dbg.cam.pos); camera.lookAt(...dbg.cam.look) }
    const fov = (tall ? 74 : 58) + (p.speed - 6) * 1.5
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * 0.08; camera.updateProjectionMatrix() }

    sun.target.position.set(6, 0, p.z * 0.5)
    sun.position.copy(sun.target.position).addScaledVector(SUN, 50)

    setRoll(p.speed, (p.ground || mode === 'idle') && !p.bail && !paused, !!p.grind && !paused)
    hud.score = score; hud.speed = p.speed; hud.dist = p.dist; hud.charge = p.charge; hud.air = !p.ground && !p.grind && !p.bail; hud.grind = !!p.grind; hud.trick = p.trick ? p.trick.def.name : ''
    emit('frame', hud)
    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(frame)

  return {
    start,
    input,
    get mode() { return mode },
    get best() { return best },
    setPaused(v) { paused = v; emit('mode', v ? 'pause' : mode) },
    toIdle() { for (const o of objs) scene.remove(o.g); objs.length = 0; resetPlayer(); mode = 'idle'; paused = false; emit('mode', mode) },
    setDeck(i) { board.setConfig({ deck: i, wheel: 0, truck: 0 }) },
    debug: dbg,
    get state() { return { score, lives, stats, done, combo } },
    dispose() { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); renderer.dispose() },
  }
}
