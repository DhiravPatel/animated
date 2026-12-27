// Fetching things: models, pictures, light. Everything is kept until the world changes.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { patch } from './stage.js'

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), kept = new Map()
export const base = import.meta.env?.BASE_URL ?? '/'
export const small = { on: false } // phones get half-size pictures
const wait = ms => new Promise(r => setTimeout(r, ms))
export async function again(f, n = 3) { for (let i = 0; ; i++) try { return await f() } catch (e) { if (i >= n - 1) throw e; await wait(500 * 2 ** i) } }
const once = (key, group, make) => { let k = kept.get(key); if (!k) { k = { group: new Set(), p: make().catch(e => { kept.delete(key); throw e }) }; kept.set(key, k) } k.group.add(group); return k.p }

function halve(t) { const im = t?.image; if (!im || t.userData.halved || !im.width || im.width <= 512) return; const c = document.createElement('canvas'); c.width = im.width >> 1; c.height = im.height >> 1; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); im.close?.(); t.image = c; t.source.data = c; t.userData.halved = true; t.needsUpdate = true }
function plain(m, o) { // every surface becomes the one kind of material the game lights
  if (m.userData.done) return m.userData.done
  const s = new THREE.MeshStandardMaterial({ name: m.name, map: m.map, color: m.color, normalMap: m.normalMap, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, roughness: m.roughness, metalness: m.metalness, aoMap: m.aoMap, emissiveMap: m.emissiveMap, emissive: m.emissive, side: m.side, alphaTest: m.alphaTest, vertexColors: m.vertexColors })
  if (m.normalMap) s.normalScale.copy(m.normalScale); if (m.aoMap) s.aoMapIntensity = m.aoMapIntensity
  const glass = m.transmission > .2; if (glass || (m.transparent && m.opacity < 1)) { s.transparent = true; s.opacity = glass ? .22 : m.opacity; s.depthWrite = false; s.roughness = Math.min(s.roughness, .12); s.userData.glass = true }
  else if (m.transparent || m.alphaTest) { s.alphaTest = .45; s.transparent = false; s.alphaToCoverage = true; s.userData.leaf = true; o = { ...o, leaf: 1, sway: o.breeze } }
  for (const t of [s.map, s.normalMap, s.roughnessMap, s.metalnessMap, s.aoMap, s.emissiveMap]) if (t) { t.anisotropy = 4; if (small.on) halve(t) }
  patch(s, o); m.userData.done = s; return s
}
async function model(url, group, o) { return once(url, group, async () => { const g = await again(() => gltf.loadAsync(url)); g.scene.updateMatrixWorld(true); g.scene.traverse(n => { if (n.isMesh) { n.material = Array.isArray(n.material) ? n.material.map(m => plain(m, o)) : plain(n.material, o); const glass = n.material.userData?.glass; n.castShadow = !glass; n.receiveShadow = true } }); return g }) }
export const prop = (file, group) => model(`${base}a/p/${file}.glb`, group, group === 'garden' ? { breeze: .035 } : {})
export const cast = (name, group = 'always') => model(`${base}a/c/${name}.glb`, group, name === 'wren' ? { self: true, edge: .95, lift: 1.12 } : /^(beetle|frog|spider|moth|rat|cuckoo|jewel|feather|spare_key|mousetrap)$/.test(name) ? { edge: .6, ...(/^(jewel|feather|spare_key)$/.test(name) && { glint: 1 }) } : {})
export const picture = (path, group, o = {}) => once(path + (o.wrap ? '*' : ''), group, async () => {
  const b = await again(async () => { const r = await fetch(base + path); if (!r.ok) throw new Error(r.status + ' ' + path); return r.blob() }), im = await createImageBitmap(b, { imageOrientation: o.flip === false ? 'none' : 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...(small.on && o.half && { resizeWidth: o.half, resizeHeight: o.half, resizeQuality: 'high' }) })
  const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = o.wrap || o.wrapX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapT = o.wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = o.aniso ?? 1; t.generateMipmaps = o.mips !== false; t.minFilter = o.mips === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t })
export const light = (name, gl) => once('env/' + name, 'always', async () => { const h = await again(() => new HDRLoader().loadAsync(`${base}a/env/${name}.hdr`)); h.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(gl), r = pm.fromEquirectangular(h); h.dispose(); pm.dispose(); return r.texture })
export const json = path => once(path, 'always', () => again(async () => { const r = await fetch(base + path); if (!r.ok) throw new Error(path); return r.json() }))

export async function forget(keep) { // let go of everything only the old world used
  for (const [k, v] of kept) { v.group = new Set([...v.group].filter(g => g === 'always' || g === keep)); if (v.group.size) continue; kept.delete(k); const g = await v.p.catch(() => null); if (!g) continue
    if (g.isTexture) { g.image?.close?.(); g.dispose() } else g.scene?.traverse(n => { if (!n.isMesh) return; n.geometry.dispose(); for (const m of [].concat(n.material)) { for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.aoMap, m.emissiveMap]) if (t) { t.image?.close?.(); t.dispose() } m.dispose() } }) }
}
