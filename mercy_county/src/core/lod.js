// Lighter versions of scanned meshes for things further away. Only the triangle list is new; the vertices are shared.
import * as THREE from 'three'
import { MeshoptSimplifier as S } from 'meshoptimizer'
import { G } from './g.js'
export const lodReady = S.ready
// strict: for buildings, keep every open edge and allow almost no change of shape
export function lod(g, ratio, strict) {
  const key = 'l' + ratio + (strict ? 's' : ''), C = (g.userData.lods ??= {}); if (C[key]) return C[key]; const n = g.index?.count || 0; if (n < 1500) return (C[key] = g)
  const p = g.attributes.position, P = (C.pos ??= (() => { const f = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { f[i * 3] = p.getX(i); f[i * 3 + 1] = p.getY(i); f[i * 3 + 2] = p.getZ(i) } return f })())
  const src = Uint32Array.from(g.index.array), want = Math.max(300, Math.floor((n * ratio) / 3) * 3); let [ix] = S.simplify(src, P, 3, want, strict ? .003 : ratio < .2 ? .03 : .015, strict ? ['LockBorder'] : [])
  if (!strict && ix.length > want * 4 && ratio < .2) { const [q] = S.simplifySloppy(src, P, 3, null, want, .08); if (q.length > 90) ix = q }
  const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(new THREE.BufferAttribute(p.count < 65536 ? Uint16Array.from(ix) : ix, 1)); g.computeBoundingSphere(); o.boundingSphere = g.boundingSphere; o.boundingBox = g.boundingBox; o.userData = { lodOf: g }; return (C[key] = o)
}
// swap a mesh between its versions; level 0 is the original
export function setLod(m, level, r1 = .35, r2 = .1, strict) { if (m.userData.lv === level) return; const base = (m.userData.g0 ??= m.geometry); m.userData.lv = level; m.geometry = level === 0 ? base : lod(base, level === 1 ? r1 : r2, strict) }

// Many copies of one scan, sorted by distance every few metres into three levels of detail.
const fwd = new THREE.Vector3(), M = new THREE.Matrix4()
export class Field {
  constructor(src, list) { // list: [x, y, z, yaw, scale]
    const d = new THREE.Object3D(); this.I = list.map(([x, y, z, ry, s]) => { d.position.set(x, y, z); d.rotation.set(0, ry, 0); d.scale.setScalar(s); d.updateMatrix(); return { x, y, z, s, m: d.matrix.clone() } }); this.parts = []; this.p = new THREE.Vector3(1e6, 0, 0); this.d = new THREE.Vector3()
    src.updateWorldMatrix(true, true); this.size = new THREE.Box3().setFromObject(src).getSize(new THREE.Vector3()).length() / 2
    src.traverse((o) => { if (!o.isMesh) return; const L = [0, 1, 2].map((k) => { const m = new THREE.InstancedMesh(k ? lod(o.geometry, k === 1 ? .25 : .1) : o.geometry, o.material, list.length); m.frustumCulled = false; m.castShadow = k < 2; m.receiveShadow = true; m.count = 0; m.matrixAutoUpdate = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); G.scene.add(m); return m }); this.parts.push({ L, w: o.matrixWorld.clone(), n: [0, 0, 0] }) })
  }
  update(force) {
    const c = G.camera.position; G.camera.getWorldDirection(fwd); if (!force && this.p.distanceToSquared(c) < 20 && this.d.dot(fwd) > .985) return; this.p.copy(c); this.d.copy(fwd); const half = Math.atan(Math.tan((G.camera.fov * Math.PI) / 360) * Math.hypot(1, G.camera.aspect)) + .32, cs = Math.cos(half); for (const P of this.parts) P.n = [0, 0, 0]
    for (const i of this.I) { const dx = i.x - c.x, dy = i.y - c.y, dz = i.z - c.z, d = Math.hypot(dx, dy, dz), r = this.size * i.s, q = r / d; if (q < .006) continue; if (d > 55 + r && (dx * fwd.x + dy * fwd.y + dz * fwd.z) / d < cs) continue; const k = q > .16 ? 0 : q > .035 ? 1 : 2; for (const P of this.parts) P.L[k].setMatrixAt(P.n[k]++, M.multiplyMatrices(i.m, P.w)) }
    for (const P of this.parts) P.L.forEach((m, k) => { if (m.count || P.n[k]) m.instanceMatrix.needsUpdate = true; m.count = P.n[k]; m.visible = m.count > 0 })
  }
}
