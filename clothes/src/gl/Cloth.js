import * as THREE from 'three'

const H = 1 / 60
const H2 = H * H

/**
 * Verlet cloth on a regular grid. Local space: x right, y up, centred on 0.
 * `mask(u, v)` (v = 0 at the top) cuts a silhouette out of the grid, so a
 * garment's sleeves and legs hang and swing independently.
 * `pinRule(i, j, u, v)` is called for the top-most live particle of each
 * column and returns a clip id (>= 0) to pin it, or -1 to leave it free.
 */
export class Cloth {
  constructor({ width, height, cols, rows, mask, pinRule, material, iterations = 6 }) {
    Object.assign(this, { width, height, cols, rows, iterations })
    const nx = cols + 1
    const ny = rows + 1
    const n = nx * ny
    this.nx = nx
    this.ny = ny
    this.n = n

    const pos = new Float32Array(n * 3)
    const uv = new Float32Array(n * 2)
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i
        const u = i / cols
        const v = j / rows
        pos[k * 3] = (u - 0.5) * width
        pos[k * 3 + 1] = (0.5 - v) * height
        uv[k * 2] = u
        uv[k * 2 + 1] = 1 - v
      }
    }
    this.pos = pos
    this.prev = pos.slice()
    this.rest = pos.slice()
    this.active = new Uint8Array(n)
    this.w = new Float32Array(n) // inverse mass; 0 = pinned

    const index = []
    const edges = new Map()
    const key = (a, b) => (a < b ? a * n + b : b * n + a)
    const edge = (a, b) => {
      const k = key(a, b)
      if (!edges.has(k)) edges.set(k, [a, b])
    }
    const inside = (i, j) => {
      if (!mask) return true
      for (let sy = 0; sy < 3; sy++)
        for (let sx = 0; sx < 3; sx++)
          if (mask((i + sx / 2) / cols, (j + sy / 2) / rows)) return true
      return false
    }
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        if (!inside(i, j)) continue
        const a = j * nx + i
        const b = a + 1
        const c = a + nx
        const d = c + 1
        this.active[a] = this.active[b] = this.active[c] = this.active[d] = 1
        index.push(a, c, b, b, c, d)
        edge(a, b); edge(c, d); edge(a, c); edge(b, d); edge(a, d); edge(b, c)
      }
    }
    const has = (a, b) => edges.has(key(a, b))
    const pairs = [...edges.values()]
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = j * nx + i
        if (i + 2 < nx && has(a, a + 1) && has(a + 1, a + 2)) pairs.push([a, a + 2])
        if (j + 2 < ny && has(a, a + nx) && has(a + nx, a + 2 * nx)) pairs.push([a, a + 2 * nx])
      }
    }
    const m = pairs.length
    this.ca = new Uint32Array(m)
    this.cb = new Uint32Array(m)
    this.cr = new Float32Array(m)
    for (let c = 0; c < m; c++) {
      const [a, b] = pairs[c]
      this.ca[c] = a
      this.cb[c] = b
      this.cr[c] = Math.hypot(
        pos[a * 3] - pos[b * 3],
        pos[a * 3 + 1] - pos[b * 3 + 1],
      )
    }

    this.pins = []
    for (let k = 0; k < n; k++) this.w[k] = this.active[k]
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const k = j * nx + i
        if (!this.active[k]) continue
        const clip = pinRule ? pinRule(i, j, i / cols, j / rows) : -1
        if (clip >= 0) {
          this.pins.push({ k, clip })
          this.w[k] = 0
        }
        break
      }
    }

    const g = new THREE.BufferGeometry()
    this.attr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('position', this.attr)
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.setIndex(index)
    g.computeVertexNormals()
    this.mesh = new THREE.Mesh(g, material)
    this.mesh.frustumCulled = false

    this.gravity = 7
    this.damping = 0.985
    this.wind = 0
    this.windX = 0
    this.compress = 0.2
    this.frozen = false
    this.restoring = 0
  }

  release(clip) {
    for (const p of this.pins) if (p.clip === clip) this.w[p.k] = 1
  }

  /** Fly back to the rest pose and re-pin everything. */
  restore() {
    this.restoring = 1
    this.frozen = false
    for (const p of this.pins) this.w[p.k] = 0
  }

  /** Bunch the whole sheet up at its top edge so gravity unfurls it. */
  collapse() {
    const { pos, prev, rest, n, height } = this
    const top = height / 2
    for (let k = 0; k < n; k++) {
      if (!this.w[k]) continue
      const o = k * 3
      pos[o + 1] = top - (top - rest[o + 1]) * 0.04
      pos[o + 2] = Math.sin(k * 12.9898) * 0.05
      prev[o] = pos[o]
      prev[o + 1] = pos[o + 1]
      prev[o + 2] = pos[o + 2]
    }
  }

  /** Move free particles without adding velocity (used for drag inertia). */
  shift(dx, dy) {
    const { pos, prev, w, n } = this
    for (let k = 0; k < n; k++) {
      if (!w[k]) continue
      const o = k * 3
      pos[o] += dx; prev[o] += dx
      pos[o + 1] += dy; prev[o + 1] += dy
    }
  }

  push(mx, my, vx, vy, radius, strength) {
    const { pos, w, n } = this
    const r2 = radius * radius
    const speed = Math.hypot(vx, vy)
    for (let k = 0; k < n; k++) {
      if (!w[k]) continue
      const o = k * 3
      const dx = pos[o] - mx
      const dy = pos[o + 1] - my
      const d2 = dx * dx + dy * dy
      if (d2 > r2) continue
      const f = (1 - d2 / r2) * strength
      pos[o] += vx * f
      pos[o + 1] += vy * f
      pos[o + 2] -= speed * f * 1.4
    }
  }

  kick(strength) {
    const { pos, rest, w, n, height } = this
    for (let k = 0; k < n; k++) {
      if (!w[k]) continue
      const o = k * 3
      const depth = 0.5 - rest[o + 1] / height
      pos[o + 2] += strength * depth * (0.6 + 0.4 * Math.sin(rest[o] * 3.1))
    }
  }

  step(t) {
    if (this.frozen) return
    const { pos, prev, rest, w, n } = this

    if (this.restoring) {
      const last = ++this.restoring > 46
      for (let o = 0; o < n * 3; o++) {
        pos[o] = last ? rest[o] : pos[o] + (rest[o] - pos[o]) * 0.14
        prev[o] = pos[o]
      }
      if (last) this.restoring = 0
      return
    }

    const g = this.gravity * H2
    const wz = this.wind * H2
    const wx = this.windX * H2
    const damp = this.damping
    let lowest = -Infinity
    for (let k = 0; k < n; k++) {
      if (!w[k]) continue
      const o = k * 3
      const x = pos[o], y = pos[o + 1], z = pos[o + 2]
      const gust =
        Math.sin(x * 1.1 + t * 1.6) * Math.cos(y * 0.9 - t * 1.1) +
        0.6 * Math.sin(t * 0.6 + x * 0.35 + y * 0.2)
      pos[o] = x + (x - prev[o]) * damp + wx * (0.6 + 0.4 * gust)
      pos[o + 1] = y + (y - prev[o + 1]) * damp - g
      pos[o + 2] = z + (z - prev[o + 2]) * damp + wz * gust
      prev[o] = x; prev[o + 1] = y; prev[o + 2] = z
      if (pos[o + 1] > lowest) lowest = pos[o + 1]
    }
    // every particle has dropped far out of view: stop simulating
    if (lowest < -this.height * 5) {
      this.frozen = true
      return
    }

    const { ca, cb, cr, compress } = this
    const m = ca.length
    for (let it = 0; it < this.iterations; it++) {
      for (let c = 0; c < m; c++) {
        const a = ca[c], b = cb[c]
        const wa = w[a], wb = w[b]
        const ws = wa + wb
        if (!ws) continue
        const oa = a * 3, ob = b * 3
        const dx = pos[ob] - pos[oa]
        const dy = pos[ob + 1] - pos[oa + 1]
        const dz = pos[ob + 2] - pos[oa + 2]
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6
        let diff = (d - cr[c]) / d
        if (diff < 0) diff *= compress
        const fa = (diff * wa) / ws
        const fb = (diff * wb) / ws
        pos[oa] += dx * fa; pos[oa + 1] += dy * fa; pos[oa + 2] += dz * fa
        pos[ob] -= dx * fb; pos[ob + 1] -= dy * fb; pos[ob + 2] -= dz * fb
      }
    }
  }

  update() {
    this.attr.needsUpdate = true
    this.mesh.geometry.computeVertexNormals()
  }
}
