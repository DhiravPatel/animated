import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { patch } from './render.js'
const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader()
export const models = {}
const U = (p) => import.meta.env.BASE_URL + 'a/' + p
export const url = U
export const progress = { done: 0, total: 0, label: '' }
const track = async (label, p) => { progress.total++; const r = await p; progress.done++; progress.label = label; return r }
export async function model(path) {
  if (models[path]) return models[path]
  return (models[path] = track(path, gl.loadAsync(U(path + '.glb')).then((g) => {
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; for (const m of [].concat(o.material)) { if (m.map) m.map.anisotropy = 8; patch(m) } } })
    models[path] = g.scene; return g.scene
  })))
}
export function texture(path, srgb = true, repeat = true) {
  return track(path, tl.loadAsync(U(path)).then((t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }))
}
export const json = (p) => fetch(U(p)).then((r) => r.json())
export const buffer = (p) => track(p, fetch(U(p)).then((r) => r.arrayBuffer()))
