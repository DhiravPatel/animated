import * as THREE from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const A = `${import.meta.env.BASE_URL}assets/`
// name -> which nodes of the scan to keep (some files hold several variants side by side)
const MODELS = {
  barrier: ['concrete_road_barrier', null],
  barrel: ['Barrel_01', null],
  can: ['metal_trash_can', (n) => /^metal_trash_can(_handle_(left|right))?$/.test(n)],
  hydrant: ['fire_hydrant', (n) => !n.includes('_aged')],
  tyre: ['old_tyre', null],
  crate: ['wooden_crate_01', null],
  plastic: ['plastic_crate_01', null],
  bag: ['trashbag', null],
  box: ['cardboard_box_01', null],
  table: ['wooden_picnic_table', null],
}
const TEX = ['asphalt_02', 'concrete_floor_worn_001', 'plywood']

/** Loads everything; `onProgress(0..1)`. Models come back centred on x/z and standing on y = 0. */
export async function loadAssets(renderer, onProgress) {
  const manager = new THREE.LoadingManager()
  manager.onProgress = (_, done, total) => onProgress?.(done / total)
  const tl = new THREE.TextureLoader(manager), gl = new GLTFLoader(manager), hl = new HDRLoader(manager)
  const aniso = renderer.capabilities.getMaxAnisotropy()

  const tex = {}
  const texJobs = TEX.flatMap((name) => ['diff', 'nor', 'rough'].map(async (k) => {
    const t = await tl.loadAsync(`${A}tex/${name}_${k}.jpg`)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = aniso
    if (k === 'diff') t.colorSpace = THREE.SRGBColorSpace
    ;(tex[name] ??= {})[k] = t
  }))

  const models = {}
  const modelJobs = Object.entries(MODELS).map(async ([key, [dir, keep]]) => {
    const g = await gl.loadAsync(`${A}models/${dir}/${dir}.gltf`)
    const holder = new THREE.Group()
    const picked = []
    g.scene.updateMatrixWorld(true)
    g.scene.traverse((o) => { if (o.isMesh && (!keep || keep(o.name))) picked.push(o) })
    for (const m of picked) {
      const c = new THREE.Mesh(m.geometry, m.material)
      c.applyMatrix4(m.matrixWorld)
      c.castShadow = c.receiveShadow = true
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (m.material[k]) m.material[k].anisotropy = aniso
      holder.add(c)
    }
    const box = new THREE.Box3().setFromObject(holder), ctr = box.getCenter(new THREE.Vector3())
    for (const c of holder.children) c.position.sub(new THREE.Vector3(ctr.x, box.min.y, ctr.z))
    holder.userData.size = box.getSize(new THREE.Vector3())
    models[key] = holder
  })

  const sky = {}
  const skyJobs = [
    hl.loadAsync(`${A}sky/sky_1k.hdr`).then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; sky.env = t }),
    tl.loadAsync(`${A}sky/sky_8k.jpg`).then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; sky.bg = t }),
  ]
  await Promise.all([...texJobs, ...modelJobs, ...skyJobs])
  return { tex, models, sky }
}
