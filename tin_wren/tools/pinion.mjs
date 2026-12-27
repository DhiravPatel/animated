// Takes the smallest wheel and its plain brass out of gears.glb, for the pads and rockers that need nothing else.
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { prune, dedup, meshopt } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
await MeshoptDecoder.ready; await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const d = await io.read('public/a/c/gears.glb'); for (const n of d.getRoot().listNodes()) if (/^(gear_|escape)/.test(n.getName())) n.dispose()
const plain = d.getRoot().listMaterials().find(m => m.getName() === 'plain_brass'); for (const m of d.getRoot().listMeshes()) for (const q of m.listPrimitives()) q.setMaterial(plain)
await d.transform(prune(), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' })); await io.write('public/a/c/pinion.glb', d)
console.log(d.getRoot().listNodes().map(n => n.getName()), d.getRoot().listMaterials().map(m => m.getName()), d.getRoot().listTextures().map(t => [t.getName(), t.getSize(), t.getImage().length]))
