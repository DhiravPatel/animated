// Builds what you see of a level: floors, scanned things, pictures out of focus, jewels, loose bits and paper notes.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import PROPS from '../data/props.js'
import { patch, FRONT, BACK, DEG, U, DIM } from './stage.js'
import { prop, cast, picture, light, json, forget, small } from './load.js'

const NEARER = 'vec4 v = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; vec4 n = projectionMatrix * (v + vec4(0., 0., 3., 0.)); gl_Position.z = n.z / n.w * gl_Position.w;' // drawn where it stands, sorted as if a little closer, so the floor does not cut its feet
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), E = new THREE.Euler()
export const rand = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647
const PIT = 16

const source = (c, group) => c.cast ? cast(c.file, group) : prop(c.file, group)
export async function propMesh(p, group) { // one scanned thing, standing on its own bottom centre
  const c = PROPS[p.id], g = await source(c, group), out = new THREE.Group(), turned = new THREE.Group(), src = c.part ? g.scene.getObjectByName(c.part) : g.scene
  if (!src) throw new Error(`part ${c.part} missing in ${c.file}`)
  turned.rotation.set(...c.rot.map(d => d * DEG)); turned.position.set(...c.off); src.traverse(n => { if (n.isMesh) { const m = new THREE.Mesh(n.geometry, n.material); m.castShadow = n.castShadow; m.receiveShadow = true; m.applyMatrix4(n.matrixWorld); turned.add(m) } })
  const spun = new THREE.Group(); spun.rotation.y = (p.ry ?? 0) * DEG + (p.flip ? Math.PI : 0); spun.scale.setScalar(p.s ?? 1); spun.add(turned); out.add(spun); return out
}
export const still = o => { o.updateMatrixWorld(true); o.traverse(n => { n.matrixAutoUpdate = false; n.matrixWorldAutoUpdate = false }); return o }

const surfaces = new Map()
async function surface(name, info, kind, group) {
  const key = name + kind; if (surfaces.has(key)) return surfaces.get(key)
  const s = info[name]; if (!s) throw new Error('no surface ' + name); const o = { wrap: true, aniso: small.on ? 4 : 8, half: 512 }
  const p = (async () => { const [map, n, r] = await Promise.all([picture(`a/t/${name}_c.webp`, group, o), picture(`a/t/${name}_n.webp`, group, { ...o, data: true }), picture(`a/t/${name}_r.webp`, group, { ...o, data: true })])
    const m = new THREE.MeshStandardMaterial({ map, normalMap: n, roughnessMap: r, roughness: s.rough ?? 1, metalness: s.metal ?? 0, color: s.tint ?? '#ffffff', envMapIntensity: s.shine ?? 1 }); m.normalScale.setScalar(s.bump ?? 1); m.transparent = true; return patch(m, { ground: kind }) })()
  surfaces.set(key, p); return p
}
// a slab of floor with soft edges; its pictures are laid by true size
function slab(x0, x1, top, thick, size, frontSize, z0 = BACK, z1 = FRONT, r = .22) {
  const g = new RoundedBoxGeometry(x1 - x0, thick, z1 - z0, 3, Math.min(r, thick / 2 - .01)).translate((x0 + x1) / 2, top - thick / 2, (z0 + z1) / 2), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (ay >= ax && ay >= az) uv.setXY(i, x / size, -z / size); else if (az >= ax) uv.setXY(i, x / frontSize, y / frontSize); else uv.setXY(i, z / frontSize, y / frontSize) }
  return g
}
function split(g) { // the upper face gets the floor material, the rest the edge material
  const ix = g.index ? g.index.array : [...Array(g.attributes.position.count).keys()], n = g.attributes.normal, a = [], b = []; for (let i = 0; i < ix.length; i += 3) (n.getY(ix[i]) + n.getY(ix[i + 1]) + n.getY(ix[i + 2]) > 2.1 ? a : b).push(ix[i], ix[i + 1], ix[i + 2])
  const part = l => { const h = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) h.setAttribute(k, g.attributes[k]); h.setIndex(l); return h }; return [part(a), part(b)]
}

// soft dark where things touch what they stand on
function contacts(level) {
  const list = []; for (const p of level.props) { const c = PROPS[p.id]; if (p.contact === false) continue; const w = p.w * .5 * (p.hit === 'top' ? .82 : .94), d = c.size[2] * p.s * .5 * .9; let on = null
    for (const g of level.ground) if (Math.abs(g.top - p.y) < .03 && p.x + w > g.x0 && p.x - w < g.x1) on = { x0: g.x0, x1: g.x1, z0: BACK, z1: FRONT - .15, y: g.top }
    if (!on) for (const q of level.props) if (q !== p && q.hit === 'solid') for (const s of q.solid) if (Math.abs(q.y + s[3] - p.y) < .04 && p.x > q.x + s[0] && p.x < q.x + s[2]) { const e = PROPS[q.id].size[2] * q.s * .5; on = { x0: q.x + s[0], x1: q.x + s[2], z0: q.z - e, z1: q.z + e, y: p.y } }
    if (on) list.push([p.x, p.z, w, d, on, Math.min(1.1, .35 + p.h * .13)]) }
  if (!list.length) return null
  const n = list.length, pos = new Float32Array(n * 12), box = new Float32Array(n * 16), soft = new Float32Array(n * 4), ix = []
  list.forEach(([x, z, w, d, on, m], i) => { const x0 = Math.max(on.x0, x - w - m), x1 = Math.min(on.x1, x + w + m), z0 = Math.max(on.z0, z - d - m), z1 = Math.min(on.z1, z + d + m); [[x0, z1], [x1, z1], [x1, z0], [x0, z0]].forEach(([a, b], k) => { pos.set([a, on.y + .012, b], (i * 4 + k) * 3); box.set([a - x, b - z, w, d], (i * 4 + k) * 4); soft[i * 4 + k] = m }); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3) })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('box', new THREE.BufferAttribute(box, 4)); g.setAttribute('soft', new THREE.BufferAttribute(soft, 1)); g.setIndex(ix)
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, vertexShader: 'attribute vec4 box; attribute float soft; varying vec4 b; varying float s; void main() { b = box; s = soft; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec4 b; varying float s; void main() { vec2 q = abs(b.xy) - b.zw; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.); float a = 1. - smoothstep(-s * .5, s, d); gl_FragColor = vec4(.035, .025, .02, a * a * .62); }' })); m.renderOrder = 2; m.frustumCulled = false; return m
}

// pictures of things already out of focus, all from one sheet, in one draw per depth
async function cards(level, group) {
  if (!level.cards.length) return []; const data = await CARDS[`../data/cards/${level.light ?? level.world}.json`]?.() ?? await CARDS[`../data/cards/${level.world}.json`]?.(); if (!data) return []; const d = data.default, t = await picture(d.atlas.replace(/^(public)?\/?/, ''), group, { mips: true }), out = []
  const deep = { far: -18, mid: -8, fore: 5.2 }, R = rand(11)
  for (const layer of ['far', 'mid', 'fore']) { const list = level.cards.filter(c => (d.cards[c.id] ?? log(c.id)) && (c.layer ?? d.cards[c.id].layer) === layer).map(c => ({ ...c, z: c.z ?? deep[layer] - (layer === 'fore' ? 0 : R() * 2.2) })).sort((a, b) => a.z - b.z); if (!list.length) continue
    const n = list.length, pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), sh = new Float32Array(n * 4), ix = [], [W, H] = d.size
    list.forEach((c, i) => { const k = d.cards[c.id], s = c.s ?? 1, w = k.size[0] * s, h = k.size[1] * s, y = c.y - k.foot * s, [rx, ry, rw, rh] = k.rect; let u0 = (rx + .5) / W, u1 = (rx + rw - .5) / W; if (c.flip) [u0, u1] = [u1, u0]; const v1 = 1 - (ry + .5) / H, v0 = 1 - (ry + rh - .5) / H
      pos.set([c.x - w / 2, y, c.z, c.x + w / 2, y, c.z, c.x + w / 2, y + h, c.z, c.x - w / 2, y + h, c.z], i * 12); uv.set([u0, v0, u1, v0, u1, v1, u0, v1], i * 8); sh.fill((c.shade ?? 1) * (/^nearlamp/.test(c.id) ? -1 : 1), i * 4, i * 4 + 4); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3) })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('shade', new THREE.BufferAttribute(sh, 1)); g.setIndex(ix)
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: layer !== 'fore', toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { map: { value: t }, dim: DIM }, vertexShader: 'attribute float shade; varying vec2 u; varying float s; void main() { u = uv; s = shade; ' + NEARER + ' }', fragmentShader: `uniform sampler2D map; uniform float dim; varying vec2 u; varying float s; void main() { vec4 c = texture2D(map, u); gl_FragColor = vec4(c.rgb * abs(s) * (s < 0. ? 1. : dim), c.a);\n#include <colorspace_fragment>\ngl_FragColor.rgb *= c.a; if (s < 0.) gl_FragColor.a = 0.; }` /* a flame (minus) adds its light, everything else covers */ }))
    m.frustumCulled = false; m.renderOrder = { far: 4, mid: 5, fore: 40 }[layer]; out.push(m) }
  return out
}
const CARDS = import.meta.glob('../data/cards/*.json'), log = id => { console.warn('no card', id) }

// small loose things on the floor, scattered by hand-picked rules
const BITS = { // shape, size, how many to a unit, colours, how flat
  shavings: { make: () => curl(), n: 1.1, s: [.18, .5], c: ['#c79a63', '#b98a52', '#d9b483', '#a87843'], rough: .85 },
  dust: { make: () => new THREE.IcosahedronGeometry(.5, 0), n: 5, s: [.02, .06], c: ['#8f7b62', '#a8957a', '#6d5b47'], rough: 1 },
  crumbs: { make: () => chunk(), n: 3.2, s: [.04, .15], c: ['#c08a4c', '#a86f38', '#d6a86b', '#8e5a2c'], rough: .95 },
  pebbles: { make: () => chunk(), n: 2.2, s: [.07, .32], c: ['#8a8378', '#6f685e', '#a39a8b', '#77705f'], rough: .9 },
  screws: { make: () => nail(), n: .22, s: [.8, 1.1], c: ['#8d8880', '#a08a5a', '#6f6a63'], rough: .42, metal: 1 },
  sugar: { make: () => new THREE.BoxGeometry(1, 1, 1), n: 7, s: [.03, .06], c: ['#efe9de', '#fffaf0'], rough: .5 },
  filings: { make: () => new THREE.BoxGeometry(1, .3, .2), n: 5, s: [.04, .12], c: ['#a98a4a', '#c9a75e', '#6f6a63'], rough: .4, metal: 1 },
}
function curl() { const g = new THREE.PlaneGeometry(1, .32, 22, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getX(i) + .5) * 9.5, r = .16 + t * .019; p.setXYZ(i, Math.cos(t) * r, Math.sin(t) * r + .3, p.getY(i) + t * .035) } g.computeVertexNormals(); return g.toNonIndexed() }
function chunk() { const g = new THREE.IcosahedronGeometry(.5, 1), p = g.attributes.position, R = rand(5), h = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); const s = h.get(k) ?? h.set(k, .68 + R() * .45).get(k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * .75, p.getZ(i) * s) } g.computeVertexNormals(); return g }
function nail() { const a = new THREE.CylinderGeometry(.035, .012, .62, 8).rotateZ(Math.PI / 2), b = new THREE.CylinderGeometry(.085, .085, .035, 12).rotateZ(Math.PI / 2).translate(-.32, 0, 0); return mergeGeometries([a.toNonIndexed(), b.toNonIndexed()]).translate(0, .085, 0) }
function strewn(level) { const out = [], R = rand(77), C = new THREE.Color(), shut = level.props.filter(p => p.hit !== 'none')
  for (const kind in BITS) { const L = level.scatter.filter(s => s.kind === kind); if (!L.length) continue; const b = BITS[kind], spots = []
    for (const s of L) { const n = Math.round((s.x1 - s.x0) * b.n * s.density); for (let i = 0; i < n; i++) { const x = s.x0 + R() * (s.x1 - s.x0), z = s.z ?? (R() < .62 ? -1.2 - R() ** 1.4 * 9 : R() * (FRONT - .5)), k = b.s[0] + R() ** 1.7 * (b.s[1] - b.s[0]); if (shut.some(p => Math.abs(p.y - s.y) < .5 && x > p.x - p.w / 2 - k * .5 && x < p.x + p.w / 2 + k * .5 && Math.abs(z - p.z) < PROPS[p.id].size[2] / 2 + k * .5)) continue; spots.push([x, s.y, z, k]) } }
    if (!spots.length) continue; const m = new THREE.InstancedMesh(b.make(), patch(new THREE.MeshStandardMaterial({ roughness: b.rough, metalness: b.metal ?? 0, side: kind === 'shavings' ? THREE.DoubleSide : THREE.FrontSide }), {}), spots.length); m.receiveShadow = true; m.castShadow = kind !== 'dust' && kind !== 'sugar'
    spots.forEach(([x, y, z, k], i) => { const free = kind === 'crumbs' || kind === 'pebbles' || kind === 'dust' || kind === 'sugar'; Q.setFromEuler(E.set(free ? R() * 6 : (R() - .5) * .25, R() * 6.28, free ? R() * 6 : (R() - .5) * .25)); m.setMatrixAt(i, M4.compose(V.set(x, y + (free ? k * .28 : 0), z), Q, S1.clone().multiplyScalar(k))); m.setColorAt(i, C.set(b.c[Math.floor(R() * b.c.length)]).multiplyScalar(.75 + R() * .4)) }); out.push(m) }
  return out }

export function jewels(list, src) { // every jewel in one draw; a taken one is left out, and so are those far out of sight
  const parts = []; src.scene.traverse(o => o.isMesh && parts.push(o)); const R = rand(3), turn = new Float32Array(list.length).map(() => R() * 6.28), g = new THREE.Group()
  const all = parts.map(o => { const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); geo.computeBoundingBox(); geo.setAttribute('turn', new THREE.InstancedBufferAttribute(turn.slice(), 1)); const m = new THREE.InstancedMesh(geo, patch(Object.assign(o.material.clone(), { userData: {}, envMapIntensity: 1.5 }), { spin: 1, glint: 1.2 }), Math.max(1, list.length)); m.count = list.length; m.castShadow = true; m.frustumCulled = false; g.add(m); return m })
  const mid = all[0]?.geometry.boundingBox.getCenter(new THREE.Vector3()).y ?? 0
  const live = list.map(() => 1); let at = null, reach = 0
  const fill = () => { let n = 0; list.forEach(([x, y], i) => { if (!live[i] || (at !== null && Math.abs(x - at) > reach)) return; M4.makeTranslation(x, y - mid, 0); for (const m of all) { m.setMatrixAt(n, M4); m.geometry.attributes.turn.setX(n, turn[i]) } n++ }); for (const m of all) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = m.geometry.attributes.turn.needsUpdate = true } }
  const set = (i, s) => { live[i] = s; fill() }, see = (x, r) => { r += 5; if (at !== null && Math.abs(x - at) < 2 && Math.abs(r - reach) < 1) return; at = x; reach = r; fill() }
  fill(); return { group: g, set, see }
}

// a small paper tag with a hand-set line on it
export function tag(text, w = 4.2) { const c = document.createElement('canvas'), x = c.getContext('2d'), F = 46; x.font = `600 ${F}px "Familjen Grotesk Variable", sans-serif`; const words = text.split(' '), lines = ['']; for (const q of words) { const l = lines.at(-1), t = l ? l + ' ' + q : q; if (x.measureText(t).width > 520 && l) lines.push(q); else lines[lines.length - 1] = t } const W = Math.ceil(Math.max(...lines.map(l => x.measureText(l).width))) + 90, H = lines.length * 58 + 62; c.width = W; c.height = H
  const R = rand(text.length + 9); x.fillStyle = '#e9dfc8'; x.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${90 + R() * 60 | 0},${70 + R() * 50 | 0},40,${R() * .07})`; x.fillRect(R() * W, R() * H, 1 + R() * 5, 1 + R() * 2) } const v = x.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, W * .65); v.addColorStop(0, 'rgba(120,85,40,0)'); v.addColorStop(1, 'rgba(120,85,40,.28)'); x.fillStyle = v; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(70,45,25,.55)'; x.lineWidth = 2; x.strokeRect(13, 13, W - 26, H - 26)
  x.font = `600 ${F}px "Familjen Grotesk Variable", sans-serif`; x.fillStyle = '#3b2a1c'; x.textAlign = 'center'; x.textBaseline = 'middle'; lines.forEach((l, i) => x.fillText(l, W / 2, 31 + 29 + i * 58 + 2))
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const s = 1 / 92, g = new THREE.PlaneGeometry(W * s, H * s, 8, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (p.getX(i) / (W * s)) ** 2 * .22); g.computeVertexNormals(); const m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ map: t, roughness: .92, side: THREE.DoubleSide }), {})); m.castShadow = m.receiveShadow = true; m.rotation.z = (R() - .5) * .07; m.rotation.x = -.1; m.userData.own = [t, g, m.material]; return m }

// where a lantern's flame is, above its foot
const FLAMES = { storm_lantern: [1.95, .1], wood_lantern: [4.2, 0], brass_lantern: [3, 0], brass_candlestick: [7, 0], wooden_candlestick: [4.5, 0] }
export async function build(level, stage, { progress = () => {}, words = s => s } = {}) {
  const group = level.world, root = new THREE.Group(), own = [], add = o => { root.add(o); return o }; surfaces.clear(); await forget(group)
  const rooms = (await import('../data/rooms.json')).default, info = (await import('../data/surfaces.json')).default, look = level.light ?? level.world, r = rooms[look]
  let done = 0; const ids = [...new Set(level.props.map(p => p.id))], total = ids.length + 6, tick = p => p.then(v => { progress(++done / total); return v })
  const [env, back, jewel] = await Promise.all([tick(light(look, stage.gl)), tick(picture((level.near ? r.near : r.bg).replace(/^(public)?\/?/, ''), group, { wrapX: true, mips: false })), tick(cast('jewel')), ...ids.map(id => tick(source(PROPS[id], group)))])
  stage.room({ ...r, span: [level.x0, level.x1], ...level.room }, env, back); U.uAir.value.set(-3.5, 30, (level.dark ?? level.fall + 4.5), 7)
  // floors: joined by material so a whole level costs a handful of draws
  const by = new Map(), put = (mat, kind, g) => { const k = mat + '|' + kind; (by.get(k) ?? by.set(k, []).get(k)).push(g) }
  for (const g of level.ground) { if (g.bare) continue; const thick = g.thick ?? info[g.mat].thick ?? 1.6, front = g.front ?? g.mat, z0 = g.z0 ?? BACK, z1 = g.z1 ?? FRONT, [a, b] = split(slab(g.x0, g.x1, g.top, Math.min(thick, (g.top - (g.bottom ?? -1e9))), info[g.mat].size, info[front].size, z0, z1)); put(g.mat, 'top', a); put(front, 'edge', b)
    const low = g.bottom ?? g.top - PIT; if (g.top - low > thick + .1 && !g.shelf) { const inset = g.inset ?? .7, [, c] = split(slab(g.x0 + inset, g.x1 - inset, g.top - thick, Math.max(.5, Math.min(PIT, g.top - low) - thick), info[front].size, info[front].size, z0, z1 - inset, .1)); put(front, 'under', c) } }
  for (const [k, l] of by) { const [mat, kind] = k.split('|'), m = await surface(mat, info, kind === 'top' ? 'top' : 'edge', group), g = l.length > 1 ? mergeGeometries(l) : l[0], q = add(new THREE.Mesh(g, m)); q.receiveShadow = true; q.castShadow = kind !== 'top'; q.renderOrder = kind === 'top' ? 0 : -1; own.push(g) }
  tick(Promise.resolve())
  for (const p of level.props) { const m = await propMesh(p, group); m.position.set(p.x, p.y, p.z); if (p.tilt) m.rotation.z = p.tilt * DEG; add(still(m)) }
  const c = contacts(level); if (c) { add(c); own.push(c.geometry, c.material) }
  for (const m of await tick(cards(level, group))) { add(m); own.push(m.geometry, m.material) }
  for (const m of strewn(level)) { add(m); own.push(m.geometry, m.material, m) }
  const js = jewels(level.jewels, jewel); add(js.group); js.group.children.forEach(m => own.push(m, m.geometry, m.material))
  for (const n of level.notes) { const t = tag(words(n.text)); t.position.set(n.x, n.y, n.z ?? -1.6); add(t); own.push(...t.userData.own) }
  progress(1); const lamps = (level.lamps ?? []).slice(); if (r.flames) for (const p of level.props) { const f = FLAMES[p.id]; if (f) lamps.push([p.x, p.y + f[0] * (p.s ?? 1), p.z + f[1], r.flames]) }
  return { root, jewels: js, lamps, dispose() { for (const o of own) o.dispose?.(); root.removeFromParent() } }
}
export async function warm(stage, root, pause) { // put every picture on the graphics card before the curtain goes up, one a frame
  const seen = new Set(); root.traverse(o => { if (o.material) for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) if (m[k]) seen.add(m[k]) }); let t = performance.now()
  for (const x of seen) { stage.gl.initTexture(x); if (performance.now() - t > 10) { await pause(); t = performance.now() } } await stage.gl.compileAsync(stage.scene, stage.lens)
}
