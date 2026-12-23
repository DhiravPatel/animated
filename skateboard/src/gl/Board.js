import * as THREE from 'three'
import { deckTex, woodTex, plyTex, gripTex, wheelRingTex } from './textures.js'
import { DECKS, WHEELS, TRUCKS } from '../state.js'

// One unit is 10 cm. The board runs along X, standing side is +Y.
export const L = 8.1, W = 2.1, TH = 0.11
const A = L / 2, R = 1.3, K0 = 2.5
const NS = 150, NT = 22
export const TRUCK_X = 2.2, AXLE_Y = -0.475, WHEEL_Z = 0.86, WHEEL_R = 0.27

const halfWidth = (x) => {
  const ax = Math.abs(x)
  if (ax <= A - R) return W / 2
  const d = Math.min(1, (ax - (A - R)) / R)
  return (W / 2) * Math.pow(1 - Math.pow(d, 2.5), 1 / 2.5)
}
/** Kicked nose and tail plus the concave across the width. */
const lift = (x, zn) => {
  const ax = Math.abs(x)
  let y = 0, u = 0
  if (ax > K0) { u = (ax - K0) / (A - K0); y = (x > 0 ? 0.5 : 0.44) * Math.pow(u, 1.8) }
  return y + 0.075 * zn * zn * (1 - Math.min(1, u * 1.4))
}

function surface(off, flipV) {
  const pos = [], uv = [], idx = []
  for (let i = 0; i <= NS; i++) for (let j = 0; j <= NT; j++) {
    const x = -A + (L * i) / NS, t = -1 + (2 * j) / NT
    pos.push(x, lift(x, t) + off, t * halfWidth(x))
    uv.push(i / NS, flipV ? 1 - j / NT : j / NT)
  }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) {
    const a = i * (NT + 1) + j, b = a + NT + 1
    idx.push(a, a + 1, b, a + 1, b + 1, b)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function rim() {
  const pos = [], uv = [], idx = []
  for (const side of [-1, 1]) {
    const base = pos.length / 3
    for (let i = 0; i <= NS; i++) {
      const x = -A + (L * i) / NS, y = lift(x, side), z = side * halfWidth(x)
      pos.push(x, y + TH / 2, z, x, y - TH / 2, z)
      uv.push(i / NS, 1, i / NS, 0)
    }
    for (let i = 0; i < NS; i++) {
      const a = base + i * 2
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function buildBoard() {
  const board = new THREE.Group()
  const parts = [] // { obj, base, off, delay } for the exploded view
  const anchors = {} // label points, in board space
  const add = (obj, off, delay = 0) => { board.add(obj); parts.push({ obj, base: obj.position.clone(), off: new THREE.Vector3(...off), delay }); return obj }

  // ---------- materials
  const decks = DECKS.map((_, i) => deckTex(i))
  const rings = [wheelRingTex(true), wheelRingTex(true), wheelRingTex(true), wheelRingTex(false)]
  const mGrip = new THREE.MeshStandardMaterial({ map: gripTex(), roughness: 1, side: THREE.DoubleSide })
  mGrip.bumpMap = mGrip.map
  mGrip.bumpScale = 0.6
  const mWood = new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.6, side: THREE.DoubleSide })
  const mGraphic = new THREE.MeshPhysicalMaterial({ map: decks[0], roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4, side: THREE.DoubleSide })
  const mPly = new THREE.MeshStandardMaterial({ map: plyTex(DECKS[0].accent), roughness: 0.55, side: THREE.DoubleSide })
  const mTruck = new THREE.MeshStandardMaterial({ color: TRUCKS[0].color, metalness: 1, roughness: TRUCKS[0].rough })
  const mSteel = new THREE.MeshStandardMaterial({ color: '#a9adb3', metalness: 1, roughness: 0.2 })
  const mBush = new THREE.MeshStandardMaterial({ color: DECKS[0].accent, roughness: 0.55 })
  const mWheel = new THREE.MeshPhysicalMaterial({ color: WHEELS[0].color, roughness: 0.36, clearcoat: 0.35, clearcoatRoughness: 0.4 })
  const mRing = new THREE.MeshBasicMaterial({ map: rings[0], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  const mShield = new THREE.MeshStandardMaterial({ color: DECKS[0].accent, metalness: 0.3, roughness: 0.4 })

  // ---------- deck
  const deck = new THREE.Group()
  deck.add(new THREE.Mesh(surface(TH / 2, false), mWood), new THREE.Mesh(surface(-TH / 2, false), mGraphic), new THREE.Mesh(rim(), mPly))
  add(deck, [0, 0.5, 0], 0.1)
  anchors.deck = new THREE.Vector3(-1.1, 0, W / 2)

  const grip = new THREE.Mesh(surface(TH / 2 + 0.006, false), mGrip)
  add(grip, [0, 1.55, 0], 0)
  anchors.grip = new THREE.Vector3(1.4, TH / 2, W / 2)

  // ---------- hardware
  const bolts = new THREE.Group()
  const head = new THREE.CylinderGeometry(0.045, 0.045, 0.02, 14), shaft = new THREE.CylinderGeometry(0.02, 0.02, 0.34, 8)
  for (const tx of [-TRUCK_X, TRUCK_X]) for (const dx of [-0.26, 0.26]) for (const dz of [-0.2, 0.2]) {
    const b = new THREE.Group()
    const h = new THREE.Mesh(head, mSteel), s = new THREE.Mesh(shaft, mSteel)
    s.position.y = -0.17
    b.add(h, s)
    b.position.set(tx + dx, lift(tx + dx, dz / (W / 2)) + TH / 2 + 0.014, dz)
    bolts.add(b)
  }
  add(bolts, [0, 2.35, 0], 0)
  anchors.bolts = new THREE.Vector3(TRUCK_X + 0.26, TH / 2 + 0.03, 0.2)

  // ---------- trucks
  const hangerShape = new THREE.Shape()
  ;[[-0.7, -0.5], [0.7, -0.5], [0.66, -0.34], [0.3, -0.12], [-0.3, -0.12], [-0.66, -0.34]].forEach(([x, y], i) => (i ? hangerShape.lineTo(x, y) : hangerShape.moveTo(x, y)))
  const hangerGeo = new THREE.ExtrudeGeometry(hangerShape, { depth: 0.22, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3 })
  hangerGeo.translate(0, 0, -0.11)
  hangerGeo.rotateY(Math.PI / 2)
  const hex = new THREE.CylinderGeometry(0.075, 0.075, 0.07, 6)
  const truck = (x, turn) => {
    const g = new THREE.Group()
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.56), mTruck)
    base.position.y = -0.04
    const pivot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.3), mTruck)
    pivot.position.set(0.22, -0.13, 0)
    const hanger = new THREE.Mesh(hangerGeo, mTruck)
    hanger.position.set(-0.02, 0.08, 0)
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.24, 14), mSteel)
    axle.rotation.x = Math.PI / 2
    axle.position.y = AXLE_Y + TH / 2
    const king = new THREE.Group()
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.52, 10), mSteel)
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.1, 18), mBush), b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.1, 18), mBush)
    b1.position.y = 0.11; b2.position.y = -0.13
    const kn = new THREE.Mesh(hex, mSteel)
    kn.position.y = -0.23
    king.add(pin, b1, b2, kn)
    king.position.set(-0.17, -0.27, 0)
    king.rotation.z = -0.42
    g.add(base, pivot, hanger, axle, king)
    for (const s of [-1, 1]) {
      const n = new THREE.Mesh(hex, mSteel)
      n.rotation.x = Math.PI / 2
      n.position.set(0, AXLE_Y + TH / 2, s * 1.085)
      g.add(n)
    }
    g.position.set(x, -TH / 2, 0)
    g.rotation.y = turn
    return g
  }
  add(truck(-TRUCK_X, 0), [0, -0.85, 0], 0.15)
  add(truck(TRUCK_X, Math.PI), [0, -0.85, 0], 0.15)
  anchors.truck = new THREE.Vector3(-TRUCK_X, -0.3, 0.45)

  // ---------- wheels and bearings
  const prof = [[0.11, -0.13], [0.165, -0.13], [0.2, -0.168], [0.24, -0.166], [0.262, -0.14], [0.27, -0.1], [0.27, 0.1], [0.262, 0.14], [0.24, 0.166], [0.2, 0.168], [0.165, 0.13], [0.11, 0.13]]
  const wheelGeo = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 48)
  wheelGeo.rotateX(Math.PI / 2)
  const ringGeo = new THREE.RingGeometry(0.17, 0.245, 48)
  const bearGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.2, 24)
  bearGeo.rotateX(Math.PI / 2)
  const shieldGeo = new THREE.RingGeometry(0.05, 0.098, 24)
  const spinners = []
  for (const x of [-TRUCK_X, TRUCK_X]) for (const s of [-1, 1]) {
    const w = new THREE.Group()
    w.add(new THREE.Mesh(wheelGeo, mWheel))
    for (const f of [-1, 1]) {
      const ring = new THREE.Mesh(ringGeo, mRing)
      ring.position.z = f * 0.1685
      if (f < 0) ring.rotation.y = Math.PI
      w.add(ring)
    }
    w.position.set(x, AXLE_Y, s * WHEEL_Z)
    add(w, [0, -0.85, s * 0.75], 0.3)
    const b = new THREE.Group()
    b.add(new THREE.Mesh(bearGeo, mSteel))
    for (const f of [-1, 1]) {
      const sh = new THREE.Mesh(shieldGeo, mShield)
      sh.position.z = f * 0.101
      if (f < 0) sh.rotation.y = Math.PI
      b.add(sh)
    }
    b.position.set(x, AXLE_Y, s * WHEEL_Z)
    add(b, [0, -0.85, s * 1.45], 0.45)
    spinners.push(w, b)
  }
  anchors.wheel = new THREE.Vector3(TRUCK_X, AXLE_Y, WHEEL_Z)
  anchors.bearing = new THREE.Vector3(-TRUCK_X, AXLE_Y, WHEEL_Z)
  const anchorPart = { grip, bolts, deck }

  const ease = (t) => t * t * (3 - 2 * t)
  return {
    group: board,
    spinners,
    setExplode(e) {
      for (const p of parts) {
        const k = ease(Math.min(1, Math.max(0, (e - p.delay * 0.5) / (1 - p.delay * 0.5))))
        p.obj.position.copy(p.base).addScaledVector(p.off, k)
      }
    },
    /** Where a part's label should point, in board space, for the current explosion. */
    anchor(key, e, out) {
      const p = key === 'truck' ? parts[3] : key === 'wheel' ? parts[parts.length - 2] : key === 'bearing' ? parts[8] : parts.find((q) => q.obj === anchorPart[key])
      const k = ease(Math.min(1, Math.max(0, (e - p.delay * 0.5) / (1 - p.delay * 0.5))))
      return out.copy(anchors[key]).addScaledVector(p.off, k)
    },
    setConfig({ deck: d, wheel: w, truck: t }) {
      mGraphic.map = decks[d]
      mPly.map.dispose()
      mPly.map = plyTex(DECKS[d].accent)
      mBush.color.set(DECKS[d].accent)
      mShield.color.set(DECKS[d].accent)
      mWheel.color.set(WHEELS[w].color)
      mRing.map = rings[w]
      mTruck.color.set(TRUCKS[t].color)
      mTruck.roughness = TRUCKS[t].rough
      mGraphic.needsUpdate = mPly.needsUpdate = mRing.needsUpdate = true
    },
  }
}
