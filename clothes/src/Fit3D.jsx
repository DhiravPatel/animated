import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { Cloth } from './Cloth.js'
import { garment, alphaMask } from './garments.js'

const FOV = 30
const CAM_Z = 14

/**
 * The chosen fit as real cloth: both pieces hang from their top edge, swing
 * when a new one drops in, turn with the pointer and can be poked.
 */
export default function Fit3D({ top, bottom, layout }) {
  const canvas = useRef(null)
  const api = useRef(null)

  useEffect(() => {
    const renderer = new THREE.WebGLRenderer({ canvas: canvas.current, alpha: true, antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100)
    camera.position.z = CAM_Z
    const key = new THREE.DirectionalLight(0xffffff, 2.6)
    key.position.set(-4, 6, 10)
    scene.add(key, new THREE.HemisphereLight(0xffffff, 0x8a857c, 1.5))
    const rig = new THREE.Group()
    scene.add(rig)

    const slots = { top: null, bottom: null }
    let dead = false
    const state = { layout: null, upp: 1, mouse: { x: 0, y: 0, px: 0, py: 0, on: false }, turn: 0 }

    const build = (item, isTop) => {
      const g = garment(item, isTop)
      const tex = new THREE.CanvasTexture(g.canvas)
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 8
      const height = 2
      const width = (height * g.w) / g.h
      const mask = alphaMask(g.canvas)
      // photos do not always start at the top of the frame: hang from where the cloth starts
      let first = 0
      scan: for (; first < 1; first += 0.01) for (let u = 0.01; u < 1; u += 0.02) if (mask(u, first)) break scan
      const maxV = first + (isTop ? 0.55 : 0.07) // tops hang from the whole shoulder and sleeve line
      const cloth = new Cloth({
        width, height, cols: isTop ? 34 : 26, rows: isTop ? 32 : 40, iterations: 7, mask,
        pinRule: (_i, _j, _u, v) => (v <= maxV ? 0 : -1),
        material: new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }),
      })
      cloth.gravity = 8
      cloth.wind = 1.2
      cloth.compress = 0.6
      cloth.damping = 0.972
      cloth.kick(isTop ? 0.07 : -0.07)
      const group = new THREE.Group()
      group.add(cloth.mesh)
      rig.add(group)
      return { cloth, group, tex, code: item.code }
    }
    const drop = (slot) => {
      if (!slot?.cloth) return
      rig.remove(slot.group)
      slot.cloth.mesh.geometry.dispose()
      slot.cloth.mesh.material.dispose()
      slot.tex.dispose()
    }

    const place = () => {
      const L = state.layout
      if (!L) return
      renderer.setSize(L.W, L.H, false)
      camera.aspect = L.W / L.H
      camera.updateProjectionMatrix()
      state.upp = (2 * CAM_Z * Math.tan((FOV * Math.PI) / 360)) / L.H
      for (const [name, r] of [['top', L.top], ['bottom', L.bottom]]) {
        const s = slots[name]
        if (!s?.cloth) continue
        s.scale = (r.h * state.upp) / 2
        s.x = (r.x - L.W / 2) * state.upp
        s.y = -(r.y - L.H / 2) * state.upp
        s.group.position.set(s.x, s.y, name === 'top' ? 0.12 : 0)
        s.group.scale.setScalar(s.scale)
      }
    }

    api.current = {
      set(topItem, bottomItem, layout) {
        state.layout = layout
        for (const [name, item, isTop] of [['top', topItem, true], ['bottom', bottomItem, false]]) {
          if (slots[name]?.code === item.code) continue
          drop(slots[name])
          slots[name] = { code: item.code } // held until the photo has loaded
          Promise.resolve(garment(item, isTop).ready).then(() => {
            if (dead || slots[name]?.code !== item.code || slots[name].cloth) return
            slots[name] = build(item, isTop)
            place()
          })
        }
        place()
      },
    }

    const onMove = (e) => {
      const r = canvas.current.getBoundingClientRect()
      const m = state.mouse
      m.x = e.clientX - r.left
      m.y = e.clientY - r.top
      if (!m.on) { m.px = m.x; m.py = m.y; m.on = true }
    }
    window.addEventListener('pointermove', onMove, { passive: true })

    let raf
    const loop = (ms) => {
      raf = requestAnimationFrame(loop)
      const L = state.layout
      if (!L) return
      const { mouse: m, upp } = state
      const wx = (m.x - L.W / 2) * upp
      const wy = -(m.y - L.H / 2) * upp
      const vx = (m.x - m.px) * upp
      const vy = -(m.y - m.py) * upp
      m.px = m.x
      m.py = m.y
      state.turn += ((m.on ? (m.x / L.W - 0.5) * 1.1 : 0) - state.turn) * 0.06
      rig.rotation.y = state.turn + Math.sin(ms / 1800) * 0.08
      for (const s of [slots.top, slots.bottom]) {
        if (!s?.cloth) continue
        if (m.on && (vx || vy)) {
          let lx = vx / s.scale, ly = vy / s.scale
          const mag = Math.hypot(lx, ly)
          if (mag > 0.12) { lx *= 0.12 / mag; ly *= 0.12 / mag }
          s.cloth.push((wx - s.x) / s.scale, (wy - s.y) / s.scale, lx, ly, 0.36, 0.09)
        }
        s.cloth.step(ms / 1000)
        s.cloth.update()
      }
      renderer.render(scene, camera)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      dead = true
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      drop(slots.top)
      drop(slots.bottom)
      renderer.dispose()
    }
  }, [])

  useEffect(() => {
    api.current?.set(top, bottom, layout)
  }, [top, bottom, layout])

  return <canvas ref={canvas} className="fit3d" aria-hidden="true" />
}
