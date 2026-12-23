import * as THREE from 'three'
import { Cloth } from './Cloth.js'
import { bannerTexture, garmentTexture, fabricTexture, FABRIC_PHYSICS } from './textures.js'
import { PIECES, FABRICS, COLORS } from '../lib/data.js'

const FOV = 30
const CAM_Z = 14
const BANNER_CLIPS = 9

/**
 * One fixed, transparent WebGL layer above the page. Every 3D object follows
 * a DOM element ([data-gl]) each frame, so layout, pinning and scrolling are
 * all driven by the document and the cloth simply inherits the motion.
 */
export class Stage {
  constructor(canvas) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100)
    this.camera.position.z = CAM_Z

    const key = new THREE.DirectionalLight(0xffffff, 2.4)
    key.position.set(-4, 6, 10)
    const rim = new THREE.DirectionalLight(0xffc9a8, 0.9)
    rim.position.set(7, -2, 5)
    this.scene.add(key, rim, new THREE.HemisphereLight(0xffffff, 0x6f675c, 1.25))

    this.items = []
    this.mouse = { x: 0, y: 0, px: 0, py: 0, seen: false }
    this.started = false
    this.released = new Array(BANNER_CLIPS).fill(false)
    this.anyReleased = false

    this.onMove = (e) => {
      this.mouse.x = e.clientX
      this.mouse.y = e.clientY
      if (!this.mouse.seen) {
        this.mouse.px = e.clientX
        this.mouse.py = e.clientY
        this.mouse.seen = true
      }
    }
    this.onResize = () => this.resize()
    window.addEventListener('pointermove', this.onMove, { passive: true })
    window.addEventListener('resize', this.onResize)
    this.resize()
  }

  async init() {
    await Promise.all([
      document.fonts.load('800 100px Syne', 'MOLT04'),
      document.fonts.load("500 20px 'DM Mono'", 'MOLT'),
    ]).catch(() => {})
    this.buildBanner()
    this.buildGarments()
    this.buildSwatch()
  }

  add(el, cloth, opts) {
    const group = new THREE.Group()
    group.add(cloth.mesh)
    group.visible = false
    this.scene.add(group)
    const item = { el, cloth, group, fresh: true, cy: 0, ix: 0, iy: 0, radius: 0.5, push: 0.5, ...opts }
    this.items.push(item)
    return item
  }

  buildBanner() {
    const el = document.querySelector('[data-gl="banner"]')
    if (!el) return
    const portrait = window.innerWidth < window.innerHeight * 0.85
    const { texture, aspect } = bannerTexture(portrait)
    const height = 4
    const width = height * aspect
    const cols = portrait ? 40 : 64
    const rows = portrait ? 52 : 38
    const every = cols / (BANNER_CLIPS - 1)
    const cloth = new Cloth({
      width, height, cols, rows, iterations: 9,
      pinRule: (i) => (i % every === 0 ? i / every : -1),
      material: new THREE.MeshStandardMaterial({ map: texture, side: THREE.DoubleSide, roughness: 0.78 }),
    })
    cloth.wind = 6
    cloth.gravity = 6
    cloth.compress = 0.45
    this.banner = this.add(el, cloth, { localW: width, localH: height, radius: 0.75, push: 0.55, hold: true })
  }

  buildGarments() {
    const metal = new THREE.MeshStandardMaterial({ color: COLORS.bone, roughness: 0.35, metalness: 0.6 })
    this.garments = PIECES.map((piece, i) => {
      const el = document.querySelector(`[data-gl="garment-${i}"]`)
      if (!el) return null
      const { texture, mask, pinMaxV, hanger } = garmentTexture(piece.id)
      const cloth = new Cloth({
        width: 1.72, height: 2.15, cols: 30, rows: 38, mask, iterations: 7,
        pinRule: (_i, _j, _u, v) => (v <= pinMaxV ? 0 : -1),
        material: new THREE.MeshStandardMaterial({
          map: texture, alphaTest: 0.5, side: THREE.DoubleSide, roughness: piece.id === 'dress' ? 0.4 : 0.85,
        }),
      })
      cloth.mesh.position.y = -0.125 // cloth spans +0.95 … -1.2, hook above
      cloth.wind = piece.id === 'dress' ? 3 : 1.4
      cloth.gravity = 8
      cloth.compress = 0.6
      cloth.damping = 0.975
      const item = this.add(el, cloth, { localW: 2.0, localH: 2.45, cy: 0.025, ix: 0.75, iy: 0.15, radius: 0.42, push: 0.6 })
      item.group.add(makeHanger(hanger, metal))
      return item
    })
  }

  buildSwatch() {
    const el = document.querySelector('[data-gl="swatch"]')
    if (!el) return
    this.fabricTextures = FABRICS.map((f, i) => fabricTexture(f.id, f.name, i))
    const size = 3
    const cols = 32
    const material = new THREE.MeshStandardMaterial({
      map: this.fabricTextures[0], bumpMap: this.fabricTextures[0], side: THREE.DoubleSide,
    })
    const cloth = new Cloth({
      width: size, height: size, cols, rows: cols, iterations: 8,
      pinRule: (i) => (i % 8 === 0 ? 0 : -1),
      material,
    })
    this.swatch = this.add(el, cloth, { localW: size * 1.04, localH: size * 1.12, cy: -0.12, iy: 0.25, radius: 0.6, push: 0.6 })
    this.setFabric(0, true)
  }

  /** Re-skin the swatch and give it that fabric's weight and drape. */
  setFabric(i, silent) {
    if (!this.swatch) return
    const { cloth } = this.swatch
    const p = FABRIC_PHYSICS[FABRICS[i].id]
    const mat = cloth.mesh.material
    mat.map = this.fabricTextures[i]
    mat.bumpMap = this.fabricTextures[i]
    mat.bumpScale = p.bump
    mat.roughness = p.roughness
    mat.needsUpdate = true
    cloth.wind = p.wind
    cloth.gravity = p.gravity
    cloth.damping = p.damping
    if (!silent) cloth.kick(-0.5)
  }

  /** Called once the preloader opens: the banner drops and unfurls. */
  start() {
    if (this.started) return
    this.started = true
    const cloth = this.banner?.cloth
    if (!cloth) return
    // go limp for the drop so it unrolls instead of springing open
    const stiff = cloth.compress
    cloth.compress = 0.12
    cloth.collapse()
    setTimeout(() => (cloth.compress = stiff), 1800)
  }

  /** 0…1 through the hero: clips let go left to right and the sheet falls. */
  setHeroProgress(p) {
    if (!this.banner) return
    const { cloth } = this.banner
    if (p < 0.05) {
      if (this.anyReleased) {
        cloth.restore()
        cloth.windX = 0
        this.released.fill(false)
        this.anyReleased = false
      }
      return
    }
    for (let c = 0; c < BANNER_CLIPS; c++) {
      if (!this.released[c] && p > 0.1 + c * 0.038) {
        this.released[c] = true
        this.anyReleased = true
        cloth.release(c)
        cloth.windX = 5
      }
    }
  }

  resize() {
    const w = window.innerWidth
    const h = window.innerHeight
    this.vw = w
    this.vh = h
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.upp = (2 * CAM_Z * Math.tan((FOV * Math.PI) / 360)) / h // world units per CSS px
  }

  frame(t) {
    const { vw, vh, upp, mouse } = this
    const mwx = (mouse.x - vw / 2) * upp
    const mwy = -(mouse.y - vh / 2) * upp
    const mvx = (mouse.x - mouse.px) * upp
    const mvy = -(mouse.y - mouse.py) * upp
    mouse.px = mouse.x
    mouse.py = mouse.y
    const moved = mouse.seen && (mvx || mvy)

    for (const item of this.items) {
      const { el, cloth, group } = item
      const r = el.getBoundingClientRect()
      const on =
        r.width > 0 && r.bottom > -vh * 0.35 && r.top < vh * 1.35 && r.right > -vw * 0.4 && r.left < vw * 1.4
      if (!on || (item.hold && !this.started)) {
        group.visible = false
        item.fresh = true
        continue
      }
      const s = Math.min(r.width / item.localW, r.height / item.localH) * upp
      const x = (r.left + r.width / 2 - vw / 2) * upp
      const y = -(r.top + r.height / 2 - vh / 2) * upp - item.cy * s

      // anchor moved: leave the free particles behind so the cloth swings
      if (!item.fresh && (item.ix || item.iy)) {
        let dx = ((x - group.position.x) / s) * item.ix
        let dy = ((y - group.position.y) / s) * item.iy
        const m = Math.hypot(dx, dy)
        if (m > 0.06) { dx *= 0.06 / m; dy *= 0.06 / m }
        if (m > 1e-5) cloth.shift(-dx, -dy)
      }
      item.fresh = false
      group.visible = true
      group.position.set(x, y, 0)
      group.scale.setScalar(s)

      if (moved) {
        let vx = mvx / s
        let vy = mvy / s
        const m = Math.hypot(vx, vy)
        if (m > 0.35) { vx *= 0.35 / m; vy *= 0.35 / m }
        cloth.push((mwx - x) / s - cloth.mesh.position.x, (mwy - y) / s - cloth.mesh.position.y, vx, vy, item.radius, item.push)
      }
      cloth.step(t)
      cloth.update()
    }
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    window.removeEventListener('pointermove', this.onMove)
    window.removeEventListener('resize', this.onResize)
    this.renderer.dispose()
  }
}

function tube(points, radius, material, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2] ?? 0)), closed)
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 48, radius, 8, closed), material)
}

function makeHanger(type, material) {
  const g = new THREE.Group()
  const top = type === 'bar' ? 0.9 : 0.96
  g.add(tube([[0, top], [0, top + 0.09], [0.07, top + 0.15], [0.06, top + 0.24], [0, top + 0.28], [-0.06, top + 0.24]], 0.012, material))
  if (type === 'bar') {
    g.add(tube([[-0.5, 0.8], [0.5, 0.8]], 0.018, material))
    g.add(tube([[-0.42, 0.8], [0, top], [0.42, 0.8]], 0.011, material))
  } else {
    g.add(tube([[-0.6, 0.7], [-0.3, 0.84], [0, top], [0.3, 0.84], [0.6, 0.7]], 0.016, material))
  }
  g.position.z = -0.04
  return g
}
