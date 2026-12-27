// Turns a scanned model into a light game prop and measures it.
//   node tools/pack.mjs list <polyhaven id | path.gltf|glb>      -> parts inside, with sizes in game units
//   node tools/pack.mjs build tools/lists/<group>.json [id ...]  -> public/a/p/<file>.glb  and  src/data/props/<group>.json
// Game units: 1 unit = 5 cm. +x right, +y up, +z towards the player. A prop's origin is the bottom centre of its box.
import fs from 'fs'; import path from 'path'
import { NodeIO, Logger, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { flatten, joinPrimitives, weld, simplify, prune, dedup, textureCompress, transformMesh, quantize, reorder, unpartition, clearNodeParent, clearNodeTransform, getSceneVertexCount } from '@gltf-transform/functions'
import { MeshoptSimplifier, MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'
import { Euler, Matrix4, Vector3 } from 'three'
import { model } from './get.mjs'
const ROOT = path.resolve(import.meta.dirname, '..'), U = 20
await Promise.all([MeshoptSimplifier.ready, MeshoptDecoder.ready, MeshoptEncoder.ready])
export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const r2 = v => Math.round(v * 100) / 100
const find = async (src, res) => fs.existsSync(path.resolve(ROOT, src)) ? path.resolve(ROOT, src) : model(src, res)

export function triangles(doc, name) { // all triangles of the file (or of one part of it), in file space
  const out = []
  for (const n of doc.getRoot().listNodes()) { if (name && n.getName() !== name) continue; const m = n.getMesh(); if (!m) continue; const M = new Matrix4().fromArray(n.getWorldMatrix()), v = new Vector3()
    for (const p of m.listPrimitives()) { const a = p.getAttribute('POSITION'), ix = p.getIndices(), c = ix ? ix.getCount() : a.getCount(), e = []
      for (let i = 0; i < c; i++) { a.getElement(ix ? ix.getScalar(i) : i, e); v.fromArray(e).applyMatrix4(M); out.push(v.x, v.y, v.z) } } }
  return new Float32Array(out)
}
export function measure(tris, rot = [0, 0, 0], opt = {}) { // size, offset and the walkable outline of a prop once turned
  const R = new Matrix4().makeRotationFromEuler(new Euler(...rot.map(d => d * Math.PI / 180), 'XYZ')), P = new Float32Array(tris.length), v = new Vector3(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
  for (let i = 0; i < tris.length; i += 3) { v.set(tris[i], tris[i + 1], tris[i + 2]).applyMatrix4(R); for (let k = 0; k < 3; k++) { const c = v.getComponent(k); P[i + k] = c; if (c < lo[k]) lo[k] = c; if (c > hi[k]) hi[k] = c } }
  const off = [-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2], size = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], w = size[0], step = Math.max(.05, w / 160), n = Math.ceil(w / step), top = new Float32Array(n + 1).fill(-1), band = opt.band ?? Math.max(.35, size[2] * .22)
  const zc = opt.zc ?? 0
  for (let i = 0; i < P.length; i += 9) { // rasterise each triangle's plane onto x columns inside the band around the middle
    const a = [P[i] + off[0], P[i + 1] + off[1], P[i + 2] + off[2]], b = [P[i + 3] + off[0], P[i + 4] + off[1], P[i + 5] + off[2]], c = [P[i + 6] + off[0], P[i + 7] + off[1], P[i + 8] + off[2]]
    let poly = [a, b, c]
    for (const [s, l] of [[1, zc + band], [-1, -(zc - band)]]) { const q = []; for (let k = 0; k < poly.length; k++) { const p0 = poly[k], p1 = poly[(k + 1) % poly.length], d0 = l - s * p0[2], d1 = l - s * p1[2]; if (d0 >= 0) q.push(p0); if (d0 * d1 < 0) { const t = d0 / (d0 - d1); q.push([p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t, p0[2] + (p1[2] - p0[2]) * t]) } } poly = q; if (!poly.length) break }
    for (let k = 0; k < poly.length; k++) { const p0 = poly[k], p1 = poly[(k + 1) % poly.length], x0 = Math.min(p0[0], p1[0]), x1 = Math.max(p0[0], p1[0]), i0 = Math.max(0, Math.floor((x0 + w / 2) / step)), i1 = Math.min(n, Math.ceil((x1 + w / 2) / step))
      for (let j = i0; j <= i1; j++) { const x = Math.min(x1, Math.max(x0, -w / 2 + j * step)), t = Math.abs(p1[0] - p0[0]) < 1e-6 ? 1 : (x - p0[0]) / (p1[0] - p0[0]), y = Math.abs(p1[0] - p0[0]) < 1e-6 ? Math.max(p0[1], p1[1]) : p0[1] + (p1[1] - p0[1]) * t; if (y > top[j]) top[j] = y } }
  }
  let pts = []; for (let j = 0; j <= n; j++) if (top[j] > .04) pts.push([-w / 2 + j * step, top[j]])
  const slim = (p, tol) => { if (p.length < 3) return p; let bi = 0, bd = 0; const [a, b] = [p[0], p.at(-1)]; for (let i = 1; i < p.length - 1; i++) { const y = a[1] + (b[1] - a[1]) * (p[i][0] - a[0]) / (b[0] - a[0]), d = Math.abs(p[i][1] - y); if (d > bd) { bd = d; bi = i } } return bd < tol ? [a, b] : [...slim(p.slice(0, bi + 1), tol).slice(0, -1), ...slim(p.slice(bi), tol)] }
  pts = slim(pts, opt.tol ?? Math.max(.06, size[1] * .012))
  return { size: size.map(r2), off: off.map(r2), top: pts.map(p => p.map(r2)) }
}
async function shape(e) { // one light file
  const doc = (await io.read(await find(e.src, e.res ?? '1k'))).setLogger(new Logger(Logger.Verbosity.ERROR)), root = doc.getRoot(), scene = root.getDefaultScene() ?? root.listScenes()[0]
  for (const a of root.listAnimations()) a.dispose()
  if (e.nodes) { const want = new Set(e.nodes); for (const n of root.listNodes()) if (n.getMesh() && !want.has(n.getName())) n.setMesh(null) }
  if (e.drop) for (const n of root.listNodes()) if (n.getMesh() && e.drop.includes(n.getName())) n.setMesh(null)
  for (const n of root.listNodes()) n.setSkin(null)
  await doc.transform(prune(), flatten()); for (const n of root.listNodes()) { clearNodeParent(n); clearNodeTransform(n) }
  const s = U * (e.scale ?? 1), parts = e.parts ? e.parts.map(p => ({ id: p.id, s: s * (p.scale ?? 1), nodes: root.listNodes().filter(n => n.getMesh() && (p.nodes ?? [p.node]).includes(n.getName())) })) : [{ id: 'all', s, nodes: root.listNodes().filter(n => n.getMesh()) }]
  for (const n of root.listNodes()) if (n.getMesh() && !parts.some(p => p.nodes.includes(n))) n.dispose()
  for (const p of parts) { if (!p.nodes.length) throw new Error('part not found: ' + p.id); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
    for (const n of p.nodes) { const b = getBounds(n); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], b.min[k]); hi[k] = Math.max(hi[k], b.max[k]) } }
    p.M = new Matrix4().makeScale(p.s, p.s, p.s).multiply(new Matrix4().makeTranslation(-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2)).toArray(); const seen = new Set(); for (const n of p.nodes) { if (seen.has(n.getMesh())) n.setMesh(n.getMesh().clone()); seen.add(n.getMesh()); transformMesh(n.getMesh(), p.M) } }
  for (const m of root.listMaterials()) { m.setDoubleSided(e.doubleSided ?? m.getDoubleSided()); if (e.noNormal) m.setNormalTexture(null) }
  for (const p of root.listMeshes().flatMap(m => m.listPrimitives())) { for (const k of ['TANGENT', 'COLOR_0', 'TEXCOORD_1', 'TEXCOORD_2', 'JOINTS_0', 'WEIGHTS_0']) if (p.getAttribute(k)) p.setAttribute(k, null) }
  for (const p of parts) { // one mesh per part, one primitive per material
    const by = new Map(); for (const q of p.nodes.flatMap(n => n.getMesh().listPrimitives())) { const k = q.getMaterial(); by.has(k) ? by.get(k).push(q) : by.set(k, [q]) }
    const mesh = doc.createMesh(p.id), node = doc.createNode(p.id).setMesh(mesh); for (const l of by.values()) { const keys = l.map(q => q.listSemantics().sort().join()), ok = l.filter((_, i) => keys[i] === keys[0]); mesh.addPrimitive(ok.length > 1 ? joinPrimitives(ok) : ok[0]); for (const q of l) if (!ok.includes(q)) mesh.addPrimitive(q) }
    for (const n of p.nodes) n.dispose(); scene.addChild(node); p.node = node }
  await doc.transform(prune(), dedup(), weld())
  const count = () => root.listMeshes().flatMap(m => m.listPrimitives()).reduce((a, p) => a + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0)
  const was = count(), want = e.tris ?? 3000
  if (was > want) for (const error of [e.error ?? .004, .01, .03]) { await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: want / count(), error, lockBorder: false })); if (count() < want * 1.25) break }
  const [cs, ns, os] = e.tex ?? [1024, 512, 512]
  await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [cs, cs], quality: e.q ?? 80, slots: /baseColor|emissive|diffuse/i }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [ns, ns], quality: e.nq ?? 82, slots: /normal/i }), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [os, os], quality: e.qo ?? 74, slots: /metallic|occlusion/i }))
  const tris = Object.fromEntries(parts.map(p => [p.id, triangles(doc, p.id)]))
  for (const q of new Set(root.listMeshes().flatMap(m => m.listPrimitives().map(p => p.getAttribute('POSITION'))))) if (q.getArray() instanceof Float32Array) q.setArray(Float32Array.from(q.getArray(), v => Math.round(v * 1024) / 1024)) // a grid of .05 mm packs smaller
  await doc.transform(quantize({ pattern: /^(NORMAL|TEXCOORD_0)$/ }), prune(), reorder({ encoder: MeshoptEncoder, target: 'size' }), unpartition())
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
  const file = `${ROOT}/public/a/p/${e.id}.glb`; fs.mkdirSync(path.dirname(file), { recursive: true }); await io.write(file, doc)
  return { tris, was, now: count(), mats: root.listMaterials().length, kb: Math.round(fs.statSync(file).size / 1024) }
}
const entry = (e, v, s, part) => { const T0 = s.tris[part ?? 'all'], m = measure(T0, v.rot, v), [w, h] = m.size, T = m.top.length ? Math.max(...m.top.map(p => p[1])) : h
  return { file: e.id, ...(part && { part }), rot: v.rot ?? [0, 0, 0], off: v.sink ?? e.sink ? [m.off[0], r2(m.off[1] - (v.sink ?? e.sink)), m.off[2]] : m.off, size: m.size, ...((v.z ?? e.z) !== undefined && { z: v.z ?? e.z }), ...((v.contact ?? e.contact) === false && { contact: false }), hit: v.hit ?? e.hit ?? 'solid', solid: v.solid ?? [[r2(-w / 2 + Math.min(.12, w * .03)), 0, r2(w / 2 - Math.min(.12, w * .03)), r2(T)]], top: v.top ?? m.top, world: v.world ?? e.world, note: v.note ?? e.note ?? '', tris: T0.length / 9, mats: s.mats, kb: s.kb, src: e.src } }
if (process.argv[1]?.endsWith('pack.mjs')) {
  const [, , cmd, a, ...ids] = process.argv
  if (cmd === 'list') {
    const doc = await io.read(await find(a, '1k'))
    for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const b = getBounds(n), t = m.listPrimitives().reduce((s, p) => s + (p.getIndices()?.getCount() ?? 0) / 3, 0); console.log(n.getName().padEnd(44), 'size', b.max.map((v, i) => r2((v - b.min[i]) * U)).join(' x ').padEnd(24), 'centre', b.max.map((v, i) => r2((v + b.min[i]) / 2 * U)).join(',').padEnd(22), 'tris', Math.round(t), m.listPrimitives().map(p => p.getMaterial()?.getName()).join('|')) }
  }
  if (cmd === 'build') {
    const list = JSON.parse(fs.readFileSync(a)), out = `${ROOT}/src/data/props/${path.basename(a)}`; fs.mkdirSync(path.dirname(out), { recursive: true })
    const data = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out)) : {}, todo = list.filter(e => !ids.length || ids.includes(e.id))
    let i = 0; await Promise.all(Array.from({ length: 3 }, async () => { while (i < todo.length) { const e = todo[i++]; try { const s = await shape(e); if (e.parts) for (const p of e.parts) { const q = { ...e, note: undefined, ...p }; data[p.id] = entry(q, q, s, p.id); data[p.id].file = e.id; for (const v of p.variants ?? []) { data[v.id] = entry(q, v, s, p.id); data[v.id].file = e.id } } else { data[e.id] = entry(e, e, s); for (const v of e.variants ?? []) data[v.id] = entry(e, v, s) } console.log(e.id.padEnd(22), String(Math.round(s.was)).padStart(7), '->', String(Math.round(s.now)).padStart(5), 'tris', s.mats, 'mat', s.kb + ' KB', e.parts ? e.parts.length + ' parts' : data[e.id].size.join(' x ')) } catch (x) { console.log('FAILED', e.id, x.message) } } }))
    const known = new Set(list.flatMap(e => e.parts ? e.parts.flatMap(p => [p.id, ...(p.variants ?? []).map(v => v.id)]) : [e.id, ...(e.variants ?? []).map(v => v.id)])); for (const k in data) if (!known.has(k)) delete data[k]
    fs.writeFileSync(out, '{\n' + Object.keys(data).sort().map(k => JSON.stringify(k) + ':' + JSON.stringify(data[k])).join(',\n') + '\n}\n'); merge()
  }
  if (cmd === 'merge') merge()
}
function merge() { // every group's list becomes the one catalogue the game reads
  const dir = `${ROOT}/src/data/props`, all = {}; for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(`${dir}/${f}`)))) { if (all[k]) console.log('SAME NAME TWICE', k, f); all[k] = v }
  const t = `${ROOT}/src/data/.props.${process.pid}`; fs.writeFileSync(t, '// Made by tools/pack.mjs. Do not edit by hand.\nexport default {\n' + Object.keys(all).sort().map(k => JSON.stringify(k) + ':' + JSON.stringify(all[k])).join(',\n') + '\n}\n'); fs.renameSync(t, `${ROOT}/src/data/props.js`)
}
