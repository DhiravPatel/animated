// A clockwork figure is many small parts, and each part costs a drawing (and one more for its shadow).
// Here all parts of one material become a single skin, with the parts as its bones. The code that turns the parts stays as it was.
import * as THREE from 'three'
const made = new Map(), ONE = new THREE.Matrix4()

function skin(list) {
  const key = list.map(n => n.geometry.uuid).join(); if (made.has(key)) return made.get(key)
  let v = 0, t = 0; for (const { geometry: g } of list) { v += g.attributes.position.count; t += g.index ? g.index.count : g.attributes.position.count }
  const out = { position: new Float32Array(v * 3), normal: new Float32Array(v * 3), uv: new Float32Array(v * 2) }, who = new Uint8Array(v * 4), much = new Uint8Array(v * 4), index = v > 65535 ? new Uint32Array(t) : new Uint16Array(t); let at = 0, k = 0
  list.forEach(({ geometry: g }, i) => { const n = g.attributes.position.count
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = g.attributes[name]; if (!a) continue; for (let q = 0; q < n; q++) { out[name][(at + q) * size] = a.getX(q); out[name][(at + q) * size + 1] = a.getY(q); if (size === 3) out[name][(at + q) * 3 + 2] = a.getZ(q) } }
    for (let q = 0; q < n; q++) { who[(at + q) * 4] = i; much[(at + q) * 4] = 255 }
    const m = g.index ? g.index.count : n; for (let q = 0; q < m; q++) index[k++] = at + (g.index ? g.index.getX(q) : q); at += n })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(out.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(out.normal, 3)); g.setAttribute('uv', new THREE.BufferAttribute(out.uv, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(who, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(much, 4, true)); g.setIndex(new THREE.BufferAttribute(index, 1))
  made.set(key, g); return g }

// o: a fresh copy of a figure. Call it before looking up the parts by name.
export function rig(o) {
  const by = new Map(), all = []; o.traverse(n => { if (n.isMesh && !n.isSkinnedMesh && !n.isInstancedMesh) all.push(n) })
  const up = o.parent, p = o.position.clone(), q = o.quaternion.clone(), s = o.scale.clone(); up && o.removeFromParent(); o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1); o.updateMatrixWorld(true)
  const ball = new THREE.Box3().setFromObject(o).getBoundingSphere(new THREE.Sphere()); ball.radius *= 1.6 // room for legs and wings to swing
  for (const n of all) { const b = new THREE.Object3D(); b.name = n.name; b.position.copy(n.position); b.quaternion.copy(n.quaternion); b.scale.copy(n.scale); b.userData = n.userData; const f = n.parent, i = f.children.indexOf(n); for (const c of [...n.children]) b.add(c); f.children[i] = b; b.parent = f; n.parent = null
    const l = by.get(n.material); if (l) l.push([n, b]); else by.set(n.material, [[n, b]]) }
  for (const [mat, l] of by) { const [first] = l[0], m = new THREE.SkinnedMesh(skin(l.map(e => e[0])), mat); m.castShadow = l.some(e => e[0].castShadow); m.receiveShadow = first.receiveShadow; m.boundingSphere = ball.clone(); m.bind(new THREE.Skeleton(l.map(e => e[1]), l.map(() => ONE)), ONE); o.add(m) }
  o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); up?.add(o); o.updateMatrixWorld(true); return o }
export const unrig = o => o.traverse(n => { if (n.isSkinnedMesh) n.skeleton.dispose() })
