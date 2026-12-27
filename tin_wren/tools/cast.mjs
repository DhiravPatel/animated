// Packs a character or machine exported from Blender: node tools/cast.mjs <raw.glb> <name> [--tex 1024,512,512] [--tris 6000] [--notes "..."]
// Keeps every named part and its pivot, slims pictures and geometry, writes public/a/c/<name>.glb and src/data/cast/<name>.json
import fs from 'fs'; import path from 'path'
import { Logger, getBounds } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { weld, simplify, prune, dedup, textureCompress, quantize, unpartition } from '@gltf-transform/functions'
import { MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'
import { io } from './pack.mjs'
const ROOT = path.resolve(import.meta.dirname, '..'), A = process.argv.slice(2), [raw, name] = A, opt = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : A[i + 1] }, r3 = v => Math.round(v * 1000) / 1000
const doc = (await io.read(path.resolve(raw))).setLogger(new Logger(Logger.Verbosity.ERROR)), root = doc.getRoot(), scene = root.getDefaultScene() ?? root.listScenes()[0]
const tris = () => root.listMeshes().flatMap(m => m.listPrimitives()).reduce((a, p) => a + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0)
for (const p of root.listMeshes().flatMap(m => m.listPrimitives())) for (const k of ['TANGENT', 'TEXCOORD_1', 'TEXCOORD_2']) if (p.getAttribute(k)) p.setAttribute(k, null)
await doc.transform(prune({ keepLeaves: true }), dedup(), weld()); const was = tris(), want = +opt('tris', 6000); if (was > want) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: want / was, error: .01 }))
const [c, n, o] = opt('tex', '1024,512,512').split(',').map(Number), T = (s, slots, q) => textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [s, s], quality: q, slots })
await doc.transform(T(c, /baseColor|emissive|diffuse/i, 84), T(n, /normal/i, 86), T(o, /metallic|occlusion|transmission/i, 80), quantize({ pattern: /^(NORMAL|TEXCOORD_0|WEIGHTS_0|JOINTS_0)$/ }), prune({ keepLeaves: true }), unpartition())
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
const file = `${ROOT}/public/a/c/${name}.glb`; fs.mkdirSync(path.dirname(file), { recursive: true }); await io.write(file, doc)
const b = getBounds(scene), parts = {}; for (const k of root.listNodes()) { const q = k.getRotation(), s = k.getScale(); if (k.getName()) parts[k.getName()] = { pivot: k.getWorldTranslation().map(r3), ...(k.getParentNode() && { in: k.getParentNode().getName() }) }; if (!root.listSkins().length && (Math.abs(Math.abs(q[3]) - 1) > 1e-3 || s.some(v => Math.abs(v - 1) > 1e-3))) console.log('WARNING: node', k.getName(), 'is turned or scaled at rest', q.map(r3), s.map(r3)) }
const out = `${ROOT}/src/data/cast/${name}.json`; fs.mkdirSync(path.dirname(out), { recursive: true })
const info = { size: b.max.map((v, i) => r3(v - b.min[i])), min: b.min.map(r3), max: b.max.map(r3), parts, clips: root.listAnimations().map(a => a.getName()), mats: root.listMaterials().map(m => m.getName()), tris: Math.round(tris()), kb: Math.round(fs.statSync(file).size / 1024), notes: opt('notes', '') }
fs.writeFileSync(out, JSON.stringify(info, null, 1) + '\n'); console.log(JSON.stringify(info))
