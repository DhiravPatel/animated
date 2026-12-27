// The town of Mercy and everything standing in the county.
import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { G, V, seeded, lerp } from '../core/g.js'
import { patch } from '../core/render.js'
import { model } from '../core/assets.js'
import { height, roads, PLACES, nearest } from './map.js'

const TRI = new Set(['diner', 'motel', 'shack', 'shop', 'container', 'ruin', 'industrial', 'mill', 'store', 'ghosta', 'ghostb', 'brick', 'shanty', 'church', 'fencea', 'fenceb', 'fencec', 'burned'])
const BOX = { mobile: [15, 3.2, 3.4], watertower: [5.4, 12, 5.4], radio: [5, 40, 5], pumpjack: [5.2, 4, 1.8], motelsign: [.5, 6, .5], gassign: [.3, 5, 1.6], gaspump: [1.1, 2, .7] }
const tris = {}
export const lights = [] // night light sources: {p, c, i, r}
export const props = []  // loose, breakable or explosive things
function trimesh(name, src) {
  if (tris[name]) return tris[name]; const P = [], I = [], v = V(); src.updateMatrixWorld(true)
  src.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position, b = P.length / 3; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z) } const x = o.geometry.index; for (let i = 0; i < x.count; i++) I.push(x.getX(i) + b) })
  return (tris[name] = [new Float32Array(P), new Uint32Array(I)])
}
const q = new THREE.Quaternion(), UP = V(0, 1, 0)
export async function place(name, x, z, rot = 0, o = {}) {
  const src = await model((o.p ? 'p/' : 'b/') + name), m = src.clone(), y = (o.y ?? height(x, z)) + (o.dy || 0), a = (rot * Math.PI) / 180, s = o.s || 1
  m.position.set(x, y, z); m.rotation.y = a; m.scale.setScalar(s); m.updateMatrixWorld(true); m.traverse((k) => (k.matrixAutoUpdate = false)); G.scene.add(m); if (!o.p && !/fence|sign|pump/.test(name)) { const bb = new THREE.Box3().setFromObject(m), sz = bb.getSize(V()), ce = bb.getCenter(V()); (G.footprints ??= []).push([ce.x, ce.z, sz.x, sz.z]) } q.setFromAxisAngle(UP, a)
  if (o.solid !== false) { let d
    if (TRI.has(name) && s === 1) d = RAPIER.ColliderDesc.trimesh(...trimesh(name, src)).setTranslation(x, y, z)
    else { const b = BOX[name] || new THREE.Box3().setFromObject(src).getSize(V()).toArray(); d = RAPIER.ColliderDesc.cuboid((b[0] * s) / 2, (b[1] * s) / 2, (b[2] * s) / 2).setTranslation(x, y + (b[1] * s) / 2, z) }
    const c = G.world.createCollider(d.setRotation(q).setFriction(.7).setCollisionGroups(0x0001ffff)); G.surface.set(c.handle, /barrel|car|container|pump|fence|sign|tower|radio|mobile/i.test(name) ? 'metal' : /brick|industrial|barrier/.test(name) ? 'stone' : 'wood') }
  return m
}
// painted signs and posters
export function sign(text, w, h, x, y, z, rot, st = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round((1024 * h) / w); const g = c.getContext('2d'), L = [].concat(text)
  g.fillStyle = st.bg || '#e9dfc8'; g.fillRect(0, 0, c.width, c.height); if (st.band) { g.fillStyle = st.band; g.fillRect(0, c.height * .72, c.width, c.height * .28) }
  const r = seeded(text.length * 7 + (w * 10) | 0); g.fillStyle = st.fg || '#7d2419'; g.textAlign = 'center'; g.textBaseline = 'middle'
  L.forEach((t, i) => { const [str, k0] = [].concat(t), k = st.band && i === L.length - 1 ? Math.min(k0, .21) : k0, size = c.height * (k || .7 / L.length); g.font = `800 ${size}px "${st.font || 'Oswald Variable'}", sans-serif`; const fw = g.measureText(str).width, sq = Math.min(1, (c.width * .9) / fw); g.save(); g.translate(c.width / 2, st.band ? c.height * (i === L.length - 1 ? .865 : .37) : c.height * ((i + .5) / L.length) * .94 + c.height * .035); g.scale(sq, 1); if (st.band && i === L.length - 1) g.fillStyle = st.bg; g.fillText(str, 0, 0); g.restore() })
  // sun and sand have been at it
  g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${r() < .5 ? '90,66,44' : '214,194,160'},${r() * .16})`; const s = r() ** 3 * 60 + 1; g.fillRect(r() * c.width, r() * c.height, s * (r() < .3 ? .15 : 1), s * (r() < .3 ? 3 : .5)) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  const mt = patch(new THREE.MeshStandardMaterial({ map: t, roughness: .75, emissive: 0xffffff, emissiveMap: st.glow ? t : null, emissiveIntensity: 0 })); if (!st.glow) mt.emissive.set(0); else G.nightMats.push([mt, st.glow])
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .12), [0, 1, 2, 3].map(() => patch(new THREE.MeshStandardMaterial({ color: 0x3a3028, roughness: .9 }))).concat(mt, mt)); m.position.set(x, y, z); m.rotation.y = (rot * Math.PI) / 180; m.castShadow = m.receiveShadow = true; G.scene.add(m); return m
}
// loose props share instanced draws per site
async function scatter(site, list) { const by = {}; for (const [n, dx, dz, r = 0, s = 1, solid = 1, dy = 0] of list) (by[n] ??= []).push([site.x + dx, site.z + dz, r, s, solid, dy])
  for (const [n, L] of Object.entries(by)) { const src = await model('p/' + n); src.updateMatrixWorld(true); const size = new THREE.Box3().setFromObject(src).getSize(V()), d = new THREE.Object3D(); const mats = L.map(([x, z, r, s, solid, dy]) => { d.position.set(x, height(x, z) + dy, z); d.rotation.set(0, (r * Math.PI) / 180, 0); d.scale.setScalar(s); d.updateMatrix(); if (solid) { q.setFromAxisAngle(UP, (r * Math.PI) / 180); const c = G.world.createCollider(RAPIER.ColliderDesc.cuboid((size.x * s) / 2, (size.y * s) / 2, (size.z * s) / 2).setTranslation(x, d.position.y + (size.y * s) / 2, z).setRotation(q).setCollisionGroups(0x0001ffff)); G.surface.set(c.handle, /barrel|can|tank|box_01|car/i.test(n) && !/card/.test(n) ? 'metal' : /barrier/.test(n) ? 'stone' : 'wood') } return d.matrix.clone() })
    src.traverse((o) => { if (!o.isMesh) return; const m = new THREE.InstancedMesh(o.geometry, o.material, L.length); mats.forEach((M, i) => m.setMatrixAt(i, M.clone().multiply(o.matrixWorld))); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); G.scene.add(m) }) } }
// red drums and gas tanks: dynamic, and very much not bulletproof
export async function explosive(name, x, z, y) { const src = await model('p/' + name), m = src.clone(), b = new THREE.Box3().setFromObject(src).getSize(V()); y ??= height(x, z); G.scene.add(m)
  const body = G.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y + b.y / 2 + .02, z).setLinearDamping(.3).setAngularDamping(.8).setCanSleep(true)); const c = G.world.createCollider(RAPIER.ColliderDesc.cylinder(b.y / 2, b.x / 2).setDensity(90).setFriction(.8).setCollisionGroups(0x0004ffff), body); G.surface.set(c.handle, 'metal')
  const p = { m, body, c, h: b.y / 2, hp: 30, name }; props.push(p); G.byCollider.set(c.handle, { prop: p }); return p }
export function updateProps(all) { for (const p of props) { if (p.dead || (!all && p.body.isSleeping())) continue; const t = p.body.translation(), r = p.body.rotation(); p.m.quaternion.set(r.x, r.y, r.z, r.w); p.m.position.set(0, -p.h, 0).applyQuaternion(p.m.quaternion).add(t) } }
export function removeProp(p) { if (p.dead) return; p.dead = true; p.m.removeFromParent(); G.byCollider.delete(p.c.handle); G.world.removeRigidBody(p.body) }

export async function buildWorld() {
  G.nightMats = []; const T = [], add = (...a) => T.push(place(...a)), L = (x, y, z, c, i, r) => lights.push({ p: V(x, y, z), c: new THREE.Color(c), i, r })
  // sidewalks
  const conc = patch(new THREE.MeshStandardMaterial({ map: G.tex.concD.value, normalMap: G.tex.concN.value, roughness: .92 })); conc.color.setRGB(2.5, 2.3, 2)
  const slab = (x, z, w, d) => { const g = new THREE.BoxGeometry(w, .5, d), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, (p.getX(i) + x) * .3, (p.getZ(i) + z) * .3 + p.getY(i) * .3); const m = new THREE.Mesh(g, conc); m.position.set(x, height(x, z) - .11, z); m.receiveShadow = true; G.scene.add(m); const c = G.world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, .25, d / 2).setTranslation(x, height(x, z) - .11, z).setCollisionGroups(0x0001ffff)); G.surface.set(c.handle, 'stone') }
  for (const s of [-1, 1]) { slab(-62, s * 7.3, 112, 3.4); slab(62, s * 7.3, 112, 3.4) } slab(-6.8, -48, 3, 78); slab(6.8, -48, 3, 78); slab(-6.8, 44, 3, 70); slab(6.8, 44, 3, 70)
  // north side of the highway
  add('diner', -47, -22, 0); add('brick', 16, -26, -90); add('brick', 27, -26, -90); add('brick', -17, -26, -90); add('store', 47, -17.5, 0); add('ghostb', 63, -17, 0); add('church', 98, -30, -90); add('ghosta', 80, -18, 0); add('container', -78, -19, 0); add('shanty', -95, -21, 0); add('watertower', -73, -52); add('shack', 27, -72, -90); add('ghostb', -18, -66, 90); add('ruin', -27, -96, 20); add('shop', 22, -98, 180)
  // south side
  add('industrial', -44, 21, 90); add('container', -72, 17, 180); add('container', -72, 23.5, 180, { dy: 0 }); add('shop', 43, 34, 180); add('gassign', 31, 11.5, 90); add('gaspump', 38, 15.5, 0); add('gaspump', 43, 15.5, 0); add('gaspump', 48, 15.5, 0); add('motel', 98, 24, 90); add('motelsign', 72, 13, 90); add('shack', 19, 62, -90); add('ghosta', -20, 40, 90); add('mobile', -24, 66, 90); add('shanty', -21, 90, 90); add('container', 17, 92, -90)
  sign([['HARLAN’S', .52], ['EAT · SINCE 1951', .24]], 5.4, 1.5, -52, 6.1, -13.9, 0, { bg: '#f0e4c8', band: '#a3311f', fg: '#a3311f', glow: 1.3 }); L(-47, 3.6, -11, 0xffb066, 30, 16)
  sign('COUNTY SHERIFF', 6.4, .9, -17, 4.35, -9.55, 0, { bg: '#2c3a34', fg: '#e6d8a8', glow: .5 }); L(-17, 3.6, -7.5, 0xcfe0ff, 16, 12)
  sign('FIRST MERCY BANK', 6.6, .9, 16, 4.35, -9.55, 0, { bg: '#ddd2b6', fg: '#2f2a22' }); sign('PELL’S DRUGS', 6.6, .9, 27, 4.35, -9.55, 0, { bg: '#e3cf9a', fg: '#1f4d49', glow: .6 }); L(27, 3.6, -7.5, 0xffd9a0, 14, 11)
  sign('GENERAL STORE', 4.6, .75, 47, 5.05, -11.7, 0, { bg: '#e9dfc8', fg: '#3a2417', glow: .6 }); L(47, 3, -10.5, 0xffc27a, 16, 11)
  sign([['PRUITT AUTO', .5], ['REPAIR · PAINT · TOW', .26]], 11, 2.2, -44, 6.2, 15.35, 180, { bg: '#d9c9a0', band: '#24404a', fg: '#24404a', glow: .5 }); L(-44, 4, 12, 0xffd29a, 26, 15)
  L(43, 4.6, 16, 0xf2ecd8, 44, 19); L(72, 8, 12, 0xffa050, 26, 18); L(98, 3.5, 13.5, 0xffb870, 22, 16); L(31, 6, 11, 0xffe9c0, 14, 12); L(0, 6, 0, 0xffc98a, 20, 18); L(-95, 4, -14, 0xffb070, 12, 10); L(63, 3, -11, 0xffb070, 10, 10)
  // a canopy over the pumps
  { const st = patch(new THREE.MeshStandardMaterial({ color: 0xb9b2a0, roughness: .6, metalness: .1 })), rd = patch(new THREE.MeshStandardMaterial({ color: 0x8e2a1c, roughness: .55 })); const bx = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; G.scene.add(b); G.world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z).setCollisionGroups(0x0001ffff)) }; bx(17, .35, 8, 43, 5.1, 15.8, st); bx(17.1, .5, .12, 43, 5.1, 11.8, rd); bx(17.1, .5, .12, 43, 5.1, 19.8, rd); bx(.3, 5, .3, 36, 2.5, 15.8, st); bx(.3, 5, .3, 50, 2.5, 15.8, st); slab(43, 15.8, 16, 2.2) }
  // trailer court
  const P = PLACES, c = P.trailers; for (const [x, z, r] of [[-30, -14, 25], [-8, -26, -8], [22, -22, 10], [38, 6, 78], [-34, 20, 100], [2, 26, 175]]) add('mobile', c.x + x, c.z + z, r); add('shanty', c.x - 48, c.z + 2, 60); add('burned', c.x + 20, c.z + 30, 40); add('container', c.x + 44, c.z + 34, 30); L(c.x, 0, c.z, 0xffb877, 30, 22); lights.at(-1).p.y = c.h + 4; L(c.x - 20, 0, c.z + 8, 0xffa860, 18, 14); lights.at(-1).p.y = c.h + 3
  // oil field
  const o = P.oil; for (const [x, z, r] of [[-62, -40, 20], [-70, 12, -30], [-30, 52, 80], [34, 60, 160], [74, 20, 200], [66, -36, 250], [0, -78, 90]]) add('pumpjack', o.x + x, o.z + z, r); add('container', o.x + 14, o.z - 6, 12); add('container', o.x - 24, o.z + 8, 95); add('shanty', o.x + 40, o.z - 4, -40); for (let i = 0; i < 9; i++) add(['fencea', 'fenceb', 'fencec'][i % 3], o.x - 30 + i * 3, o.z + 32, 0); L(o.x, o.h + 7, o.z, 0xffdca8, 60, 30); L(o.x + 40, o.h + 5, o.z - 10, 0xffc080, 30, 20)
  sign([['CRANE OIL CO.', .46], ['KEEP OUT', .3]], 5, 1.7, o.x + 9, o.h + 2.4, o.z + 80, 20, { bg: '#e8e2d2', band: '#7d1f16', fg: '#1d1a17' })
  // mill
  const m = P.mill; add('mill', m.x + 4, m.z + 8, 200); add('mill', m.x - 30, m.z + 26, 150); add('shack', m.x + 32, m.z - 6, -70); add('ghosta', m.x - 34, m.z - 16, 80); add('ruin', m.x + 36, m.z + 30, 0); add('container', m.x + 14, m.z - 26, 20); add('ghostb', m.x - 8, m.z + 44, 180); add('burned', m.x - 18, m.z - 36, 110); for (let i = 0; i < 6; i++) add(['fenceb', 'fencea', 'fencec'][i % 3], m.x - 28 + i * 3, m.z - 44, 0); L(m.x + 2, m.h + 5, m.z - 8, 0xffb060, 60, 26); L(m.x + 30, m.h + 4, m.z - 14, 0xffa050, 34, 18); L(m.x - 28, m.h + 4, m.z - 8, 0xffa050, 34, 18)
  // mast, strip, old town
  const k = P.radio; add('radio', k.x - 6, k.z - 14, 0); add('container', k.x + 12, k.z - 8, 200); add('shanty', k.x - 22, k.z + 6, 80); L(k.x - 6, k.h + 43, k.z - 14, 0xff2a18, 60, 60); L(k.x + 8, k.h + 4, k.z, 0xffd0a0, 26, 18)
  const a = P.strip; add('industrial', a.x + 40, a.z - 30, 90); add('container', a.x + 5, a.z - 44, 0); add('watertower', a.x + 70, a.z + 6)
  const w = P.ghost; add('ghosta', w.x - 14, w.z - 10, 30); add('ghostb', w.x + 12, w.z - 14, -10); add('church', w.x + 4, w.z + 18, 100); add('ruin', w.x - 22, w.z + 12, 200); add('ruin', w.x + 28, w.z + 6, 80)
  // billboards out on the highway
  const ads = [[-330, -36, 78, [['MERCY', .5], ['GAS · FOOD · 1 MILE', .22]], { bg: '#d8b26a', fg: '#3b1e12' }], [350, 44, -100, [['CRANE OIL', .42], ['WE’RE IN THIS TOGETHER', .2]], { bg: '#e8e2d2', band: '#7d1f16', fg: '#7d1f16' }], [-860, 96, 70, [['LAST CHANCE', .4], ['HARLAN’S DINER 5 MI', .24]], { bg: '#a3311f', fg: '#f0e4c8' }], [900, -104, -84, [['JESUS SAVES', .4], ['PELL’S DRUGS SAVES MORE', .18]], { bg: '#24404a', fg: '#efe2c0' }], [60, 235, 185, [['STARLITE MOTEL', .38], ['COLOR TV · COLD AIR', .2]], { bg: '#23233c', fg: '#e9b95a' }]]
  const post = patch(new THREE.MeshStandardMaterial({ color: 0x5b4a3a, roughness: .9 })); for (const [x, z, r, t, st] of ads) { const y = height(x, z); sign(t, 9.6, 4.2, x, y + 5.6, z, r, st); for (const s of [-3, 0, 3]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.28, 8, .28), post), A = (r * Math.PI) / 180; b.position.set(x + Math.cos(A) * s - Math.sin(A) * .22, y + 3.6, z - Math.sin(A) * s - Math.cos(A) * .22); b.castShadow = true; G.scene.add(b); G.world.createCollider(RAPIER.ColliderDesc.cuboid(.15, 4, .15).setTranslation(b.position.x, b.position.y, b.position.z).setCollisionGroups(0x0001ffff)) } }
  await Promise.all(T)
  const S = (site, l) => T.push(scatter(site, l)), town = { x: 0, z: 0 }
  S(town, [['fire_hydrant', 9.2, -9.4], ['fire_hydrant', -60, 9.4], ['metal_trash_can', 22, -9.6, 20], ['metal_trash_can', -30, -11, 90], ['metal_trash_can', 56, 24, 0], ['trashbag', -30.8, -11.8, 40, 1, 0], ['trashbag', 21, -10.1, 90, 1.1, 0], ['trashbag', -31.4, -11, 0, .9, 0], ['utility_box_01', 34.5, -11, 0], ['utility_box_01', -10.6, 12, 90], ['wooden_picnic_table', -60, -13, 12], ['wooden_picnic_table', -66, -15, -20], ['plastic_monobloc_chair_01', 86, 15, 170], ['plastic_monobloc_chair_01', 92, 15.2, 190], ['plastic_monobloc_chair_01', 108, 15, 150], ['old_tyre', -59, 14, 20, 1.1, 0], ['old_tyre', -59.7, 14.2, 100, 1.1, 0], ['old_tyre', -28, 14.4, 60, 1.1, 0], ['covered_car', -78, 11.6, 80], ['covered_car', 112, -13, 10], ['cardboard_box_01', 50.5, -13.6, 20, 1, 0], ['wooden_crate_01', 52, -14.2, 80], ['barrel_03', -27, 13.8, 0], ['barrel_03', -26.2, 14.4, 60], ['Barrel_02', -61, 13.2, 0], ['exterior_aircon_unit', 34, -40, 90, 1, 0], ['wooden_crate_01', -66, 14, 10], ['plastic_monobloc_chair_01', -52.5, -12.3, 30], ['bogus', 0, 0]].filter((x) => x[0] !== 'bogus'))
  S(c, [['wooden_picnic_table', -10, 4, 30], ['plastic_monobloc_chair_01', -5, 2, 200], ['plastic_monobloc_chair_01', -14, 7, 60], ['plastic_monobloc_chair_01', 6, 5, -60], ['propane_tank', -20, -18, 0, 1.2], ['propane_tank', 14, -16, 0, 1.2], ['metal_trash_can', 12, -12, 0], ['trashbag', 13, -11, 0, 1, 0], ['old_tyre', 26, 22, 30, 1, 0], ['covered_car', 30, -6, 20], ['wooden_crate_01', -24, 6, 45], ['wooden_crate_01', 8, 12, 5], ['concrete_road_barrier', -18, 34, 12], ['concrete_road_barrier', -2, 14, 100], ['cardboard_box_01', -12, 9, 0, 1, 0], ['barrel_03', -3, -8, 0, 1.1]])
  S(o, [['concrete_road_barrier', -6, 24, 0], ['concrete_road_barrier', -4.2, 24, 4], ['concrete_road_barrier', 12, 20, 60], ['barrel_03', 20, 6, 0, 1.1], ['barrel_03', 21, 6.6, 0, 1.1], ['barrel_03', 20.4, 7.4, 0, 1.1], ['wooden_crate_01', 6, 10, 30, 1.4], ['wooden_crate_01', -14, -8, 70, 1.4], ['old_military_crate', 30, 12, 20, 1.3], ['utility_box_01', 8, -9, 0], ['concrete_road_barrier', -18, -14, 80], ['concrete_road_barrier', 28, -18, 30], ['old_tyre', 0, 14, 0, 1.6, 0], ['covered_car', -36, 24, 40]])
  S(m, [['concrete_road_barrier', -6, -28, 0], ['concrete_road_barrier', -4, -28.2, 6], ['wooden_crate_01', 6, -14, 20, 1.5], ['wooden_crate_01', -14, -10, 70, 1.5], ['wooden_crate_01', 16, -12, 50, 1.5], ['old_military_crate', 0, -18, 10, 1.4], ['barrel_03', 22, -14, 0, 1.1], ['barrel_03', -20, -22, 0, 1.1], ['concrete_road_barrier', 18, -34, 40], ['concrete_road_barrier', -22, -4, 90], ['dead_tree_trunk', -10, -20, 30, 1.8, 1], ['old_tyre', 9, -22, 0, 1.6, 0]])
  S(k, [['wooden_crate_01', 2, -4, 20, 1.3], ['utility_box_01', -1, -12, 0], ['concrete_road_barrier', -10, 12, 30], ['barrel_03', 8, -12, 0]]); S(w, [['dead_tree_trunk', 0, 0, 40, 1.5, 0], ['wooden_crate_01', 10, -8, 0], ['bogus', 0, 0]].filter((x) => x[0] !== 'bogus'))
  await Promise.all(T)
  await poles()
  for (const [n, x, z] of [['propane_tank', 54, 20], ['Barrel_01', 55, 21.4], ['Barrel_01', -30, 14.6], ['Barrel_01', c.x + 16, c.z + 8], ['propane_tank', c.x - 22, c.z + 14], ['Barrel_01', m.x + 8, m.z - 16], ['Barrel_01', m.x - 16, m.z - 13], ['propane_tank', m.x + 20, m.z - 20], ['Barrel_01', m.x + 26, m.z - 16], ['Barrel_01', o.x + 24, o.z + 2]]) await explosive(n, x, z)
}
// telegraph poles with sagging wires down the highway and the north road
async function poles() {
  const src = await model('p/pole'), W = [], M = [], d = new THREE.Object3D(); src.updateMatrixWorld(true)
  for (const [name, side] of [['hwy', -1], ['north', 1], ['south', -1], ['east', 1]]) { const r = roads[name]; let prev = null; for (let i = 6; i < r.pts.length; i += 11) { const p = r.pts[i], off = (r.w + 5.2) * side, x = p.x - p.dz * off, z = p.z + p.dx * off; if (Math.hypot(x, z) < 150 && name !== 'hwy') { prev = null; continue } if (Math.abs(x) < 118 && name === 'hwy') { prev = null; continue } let clash = false; for (const o of Object.values(roads)) if (o !== r && nearest(o, x, z)[1] < o.w + 1.5) clash = true; if (clash) { prev = null; continue }
      const y = height(x, z) - .25, a = Math.atan2(p.dx, p.dz); d.position.set(x, y, z); d.rotation.set(0, a, 0); d.updateMatrix(); M.push(d.matrix.clone()); G.world.createCollider(RAPIER.ColliderDesc.cylinder(4, .16).setTranslation(x, y + 4, z).setCollisionGroups(0x0001ffff)); const tip = [-.72, 0, .72].map((k) => V(x + Math.cos(a) * k, y + 7.95, z - Math.sin(a) * k)); if (prev) tip.forEach((t, k) => { const s = prev[k]; for (let q2 = 0; q2 < 8; q2++) for (const u of [q2 / 8, (q2 + 1) / 8]) W.push(lerp(s.x, t.x, u), lerp(s.y, t.y, u) - 4 * u * (1 - u) * 1.1, lerp(s.z, t.z, u)) }); prev = tip } }
  const blocks = {}; M.forEach((m) => (blocks[Math.floor(m.elements[12] / 500) + ',' + Math.floor(m.elements[14] / 500)] ??= []).push(m)); for (const B of Object.values(blocks)) src.traverse((o) => { if (!o.isMesh) return; const m = new THREE.InstancedMesh(o.geometry, o.material, B.length); B.forEach((k, i) => m.setMatrixAt(i, k.clone().multiply(o.matrixWorld))); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); G.scene.add(m) })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(W, 3)); const m = patch(new THREE.LineBasicMaterial({ color: 0x14100c, transparent: true, opacity: .8 }), (s) => { s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.a *= smoothstep(420., 40., length(vFogV));') }); m.fog = true; G.scene.add(new THREE.LineSegments(g, m))
}
// a handful of real lights are moved to wherever the night needs them
let pool = null, tick = 0
export function updateLights(dt) {
  const n = G.render.night; pool ??= Array.from({ length: 6 }, () => { const l = new THREE.PointLight(0xffffff, 0, 20, 1.6); G.scene.add(l); return l })
  for (const [m, k] of G.nightMats) m.emissiveIntensity = k * Math.max(n, .0)
  if ((tick -= dt) > 0) return; tick = .35; const c = G.camera.position, L = n < .1 ? [] : lights.map((l) => [l, l.p.distanceToSquared(c)]).filter((a) => a[1] < 170 ** 2).sort((a, b) => a[1] - b[1]).slice(0, 6)
  pool.forEach((l, i) => { const s = L[i]?.[0]; if (!s) { l.intensity = 0; return } l.position.copy(s.p); l.color.copy(s.c); l.distance = s.r * 1.7; l.intensity = s.i * n * 2.4 })
}
