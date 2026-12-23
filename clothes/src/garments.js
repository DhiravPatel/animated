// Garment images. Each piece is rendered per pixel as lit cloth (thickness at
// the edges, folds, knit ribs, denim wear) rather than drawn as line art, so it
// reads like a flat-lay photo. A piece with `item.photo` uses that instead.
const K = 1.5 // render scale
const cache = new Map()

const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255] }
const lum = (hex) => { const [r, g, b] = rgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255 }

/* ----------------------------------------------------------------- noise */
function hash(ix, iy, s) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(s, 1442695041)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}
function noise(x, y, s) {
  const ix = Math.floor(x), iy = Math.floor(y)
  let fx = x - ix, fy = y - iy
  fx = fx * fx * (3 - 2 * fx)
  fy = fy * fy * (3 - 2 * fy)
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s)
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
}
function fbm(x, y, s) {
  return noise(x, y, s) * 0.5 + noise(x * 2.1, y * 2.1, s + 1) * 0.27 + noise(x * 4.3, y * 4.3, s + 2) * 0.15 + noise(x * 8.7, y * 8.7, s + 3) * 0.08
}

function blur(src, W, H, r) {
  const tmp = new Float32Array(src.length)
  let a = src, b = tmp
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) {
      let acc = 0
      const row = y * W
      for (let x = -r; x <= r; x++) acc += a[row + Math.min(W - 1, Math.max(0, x))]
      for (let x = 0; x < W; x++) {
        b[row + x] = acc / (2 * r + 1)
        acc += a[row + Math.min(W - 1, x + r + 1)] - a[row + Math.max(0, x - r)]
      }
    }
    ;[a, b] = [b, a]
    for (let x = 0; x < W; x++) {
      let acc = 0
      for (let y = -r; y <= r; y++) acc += a[Math.min(H - 1, Math.max(0, y)) * W + x]
      for (let y = 0; y < H; y++) {
        b[y * W + x] = acc / (2 * r + 1)
        acc += a[Math.min(H - 1, y + r + 1) * W + x] - a[Math.max(0, y - r) * W + x]
      }
    }
    ;[a, b] = [b, a]
  }
  return a
}

/** Evaluate a smooth field on a coarse grid and return a bilinear sampler. */
function grid(W, H, step, fn) {
  const gw = Math.ceil(W / step) + 2, gh = Math.ceil(H / step) + 2
  const g = new Float32Array(gw * gh)
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) g[j * gw + i] = fn(i * step, j * step)
  return (x, y) => {
    const u = x / step, v = y / step
    const i = u | 0, j = v | 0
    const tx = u - i, ty = v - j
    const o = j * gw + i
    return (g[o] * (1 - tx) + g[o + 1] * tx) * (1 - ty) + (g[o + gw] * (1 - tx) + g[o + gw + 1] * tx) * ty
  }
}

/* ---------------------------------------------------------- shape layers */
const poly = (pts) => {
  const p = new Path2D()
  p.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1])
  p.closePath()
  return p
}
const mirror = (pts, w) => pts.map((v, i) => (i % 2 ? v : w - v))
const grey = (v) => `rgb(${v},${v},${v})` // height layer: 128 is level, brighter is raised

function makeLayers(w, h) {
  const mk = () => {
    const c = document.createElement('canvas')
    c.width = Math.round(w * K)
    c.height = Math.round(h * K)
    const ctx = c.getContext('2d', { willReadFrequently: true })
    ctx.scale(K, K)
    ctx.lineJoin = ctx.lineCap = 'round'
    return ctx
  }
  const L = { m: mk(), o: mk(), h: mk() }
  L.h.fillStyle = grey(128)
  L.h.fillRect(0, 0, w, h)
  L.m.fillStyle = '#fff'
  /** A panel of cloth: adds to the silhouette and sinks a seam around it. */
  L.part = (path, lift = 128) => {
    L.m.fill(path)
    L.h.save(); L.h.fillStyle = grey(lift); L.h.fill(path); L.h.strokeStyle = grey(84); L.h.lineWidth = 2.2; L.h.stroke(path); L.h.restore()
  }
  L.ribs = (path, box, angle, gap) => {
    const [x, y, bw, bh] = box
    L.h.save(); L.h.clip(path); L.h.translate(x + bw / 2, y + bh / 2); L.h.rotate(angle)
    const R = Math.max(bw, bh)
    L.h.lineWidth = gap * 0.5
    for (let i = -R; i < R; i += gap) {
      L.h.strokeStyle = grey(176); L.h.beginPath(); L.h.moveTo(i, -R); L.h.lineTo(i, R); L.h.stroke()
      L.h.strokeStyle = grey(86); L.h.beginPath(); L.h.moveTo(i + gap / 2, -R); L.h.lineTo(i + gap / 2, R); L.h.stroke()
    }
    L.h.restore()
  }
  L.groove = (d, width = 2, v = 78) => { L.h.save(); L.h.strokeStyle = grey(v); L.h.lineWidth = width; L.h.stroke(typeof d === 'string' ? new Path2D(d) : d); L.h.restore() }
  L.ridge = (d, width = 3, v = 178) => L.groove(d, width, v)
  L.ink = (d, style, width) => { L.o.save(); L.o.strokeStyle = style; L.o.lineWidth = width; L.o.stroke(typeof d === 'string' ? new Path2D(d) : d); L.o.restore() }
  L.dot = (x, y, r, style) => {
    L.o.fillStyle = style; L.o.beginPath(); L.o.arc(x, y, r, 0, 7); L.o.fill()
    L.h.fillStyle = grey(200); L.h.beginPath(); L.h.arc(x, y, r, 0, 7); L.h.fill()
  }
  return L
}

function shapeTop(L, item) {
  const { type } = item
  const W = 440
  const short = type === 'tee' || type === 'polo'
  const knit = type.startsWith('knit')
  const light = lum(item.color) > 0.5
  const gap = type === 'knit-zip' ? 6 : 4.4
  // a relaxed flat-lay pose: the two sleeves do not quite match
  const sl = short ? [110, 76, 28, 164, 76, 204, 126, 150] : [110, 76, 34, 318, 84, 332, 126, 166]
  const sr = short ? [330, 76, 408, 172, 358, 206, 314, 150] : [330, 76, 420, 300, 372, 322, 314, 166]
  const body = new Path2D('M122 160 L110 76 Q150 58 180 52 Q220 82 260 52 Q290 58 330 76 L318 160 L324 396 Q220 412 116 398 Z')
  const boxL = short ? [24, 70, 108, 140] : [28, 70, 104, 268]
  const boxR = short ? [308, 70, 104, 140] : [308, 70, 116, 256]
  const aL = short ? 0.75 : 0.3
  const aR = short ? -0.72 : -0.38

  if (type === 'hoodie') {
    L.part(new Path2D('M160 72 C146 -8 294 -8 280 72 Z'), 150)
    L.o.fillStyle = 'rgba(0,0,0,.6)'; L.o.beginPath(); L.o.ellipse(220, 52, 38, 26, 0, 0, 7); L.o.fill()
  }
  L.part(poly(sl)); L.part(poly(sr)); L.part(body, 134)
  if (knit) { L.ribs(poly(sl), boxL, aL, gap); L.ribs(poly(sr), boxR, aR, gap); L.ribs(body, [106, 48, 228, 366], 0, gap) }
  if (item.stripe) {
    for (const [path, box, a] of [[poly(sl), boxL, aL], [poly(sr), boxR, aR], [body, [106, 48, 228, 366], 0]]) {
      L.o.save(); L.o.clip(path); L.o.translate(box[0] + box[2] / 2, box[1] + box[3] / 2); L.o.rotate(a)
      L.o.strokeStyle = 'rgba(255,255,255,.5)'; L.o.lineWidth = 1.3
      for (let i = -300; i < 300; i += 6) { L.o.beginPath(); L.o.moveTo(i, -300); L.o.lineTo(i, 300); L.o.stroke() }
      L.o.restore()
    }
  }
  // hem and cuffs
  if (knit || type === 'hoodie') {
    const band = new Path2D('M114 368 L326 368 L324 396 Q220 412 116 398 Z')
    L.groove('M118 368 L323 368', 3)
    L.ribs(band, [110, 366, 220, 46], 0, 3)
    if (!short) { L.groove('M38 296 L88 312', 3); L.groove('M414 280 L366 302', 3) }
  } else {
    L.groove('M119 386 L322 386', 1.2, 104)
    if (short) { L.groove('M36 158 L82 194', 1.2, 104); L.groove('M402 166 L354 198', 1.2, 104) }
  }
  // inside of the neck
  L.o.fillStyle = 'rgba(0,0,0,.62)'; L.o.fill(new Path2D('M180 52 Q220 82 260 52 Q220 40 180 52 Z'))

  if (type === 'tee' || type === 'longsleeve' || type === 'knit') {
    L.ridge('M180 54 Q220 86 260 54', knit ? 10 : 6, 168)
    L.ink('M180 54 Q220 86 260 54', 'rgba(0,0,0,.16)', knit ? 10 : 6)
    L.o.fillStyle = 'rgba(240,238,230,.9)'; L.o.fillRect(213, 58, 14, 5)
  }
  if (type === 'knit-zip') {
    const collar = new Path2D('M174 58 L182 12 Q220 2 258 12 L266 58 Q220 90 174 58 Z')
    L.part(collar, 170)
    L.ribs(collar, [170, 2, 100, 88], 0, 5)
    L.o.fillStyle = 'rgba(0,0,0,.6)'; L.o.fill(new Path2D('M190 22 Q220 12 250 22 Q220 46 190 22 Z'))
    L.o.fillStyle = 'rgba(236,233,224,.95)'; L.o.fillRect(211, 24, 18, 6)
    L.groove('M220 42 L220 404', 5, 60)
    L.ink('M220 42 L220 404', 'rgba(0,0,0,.5)', 3.4)
    L.o.save(); L.o.setLineDash([1.6, 2.6]); L.o.strokeStyle = 'rgba(205,205,210,.75)'; L.o.lineWidth = 1.5; L.o.stroke(new Path2D('M220 42 L220 404')); L.o.restore()
  }
  if (type === 'polo' || type === 'knit-polo' || type === 'shirt' || type === 'overshirt') {
    const flap = [176, 50, 220, 78, 198, 114, 156, 70]
    for (const f of [flap, mirror(flap, W)]) {
      const p = poly(f)
      L.h.save(); L.h.fillStyle = grey(182); L.h.fill(p); L.h.strokeStyle = grey(70); L.h.lineWidth = 1.6; L.h.stroke(p); L.h.restore()
      L.o.fillStyle = light ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.14)'; L.o.fill(p)
    }
    const long = type === 'shirt' || type === 'overshirt'
    const end = long ? 400 : 158
    L.h.fillStyle = grey(158); L.h.fillRect(212, 82, 16, end - 82)
    L.groove(`M212 84 L212 ${end} M228 84 L228 ${end}`, 1.2, 92)
    for (let y = 100; y < end - 6; y += long ? 50 : 24) L.dot(220, y, 3.2, light ? 'rgba(250,250,250,.95)' : 'rgba(190,186,176,.9)')
    if (type === 'shirt') L.groove('M250 166 h46 v50 h-46 Z', 1.4, 96)
    if (type === 'overshirt') for (const x of [136, 254]) { L.h.fillStyle = grey(150); L.h.fillRect(x, 172, 50, 56); L.groove(`M${x} 172 h50 v56 h-50 Z M${x} 188 l25 9 l25 -9`, 1.5, 84) }
  }
  if (type === 'hoodie') {
    for (const d of ['M206 84 Q203 140 204 190', 'M234 84 Q240 130 238 176']) { L.ridge(d, 3.4, 200); L.ink(d, 'rgba(232,228,218,.92)', 2.6) }
    L.groove('M154 286 L286 286 L308 366 L132 366 Z', 2.2, 74)
  }
}

function shapeBottom(L, item) {
  const { type } = item
  const wide = type !== 'cargo'
  const o = wide ? 26 : 50
  const i = wide ? 168 : 160
  const light = lum(item.color) > 0.5
  const ll = [66, 54, 181, 54, 181, 198, i, 522, o, 518]
  const lr = [294, 54, 179, 54, 179, 198, 362 - i, 518, 336 - o, 524]
  L.part(poly(ll)); L.part(poly(lr))
  const band = poly([70, 22, 290, 22, 296, 58, 64, 58])
  L.part(band, 162)
  L.groove('M180 60 L180 196', 2.4, 70)
  L.groove('M180 62 Q206 122 184 178', 1.3, 96)
  L.groove('M78 62 Q88 120 62 142 M282 62 Q272 120 298 142', 1.5, 86)
  L.groove(`M${o + 3} 506 L${i - 3} 506 M${363 - i} 504 L${333 - o} 508`, 1.2, 100)

  if (type === 'easy') {
    L.ribs(band, [60, 20, 240, 40], 0.02, 5)
    for (const d of ['M172 46 Q166 70 160 98', 'M188 46 Q196 68 198 90']) { L.ridge(d, 3, 200); L.ink(d, 'rgba(230,226,216,.9)', 2.2) }
  } else {
    for (const x of [96, 150, 204, 258]) { L.h.fillStyle = grey(190); L.h.fillRect(x, 18, 7, 44); L.groove(`M${x} 18 v44 M${x + 7} 18 v44`, 1, 90) }
    L.dot(180, 40, 4.6, type === 'denim' ? 'rgba(196,158,92,.95)' : light ? 'rgba(90,86,80,.9)' : 'rgba(214,210,200,.9)')
  }
  if (type === 'trouser') {
    L.groove('M128 60 Q124 120 116 178 M232 60 Q236 120 244 178', 2.4, 72)
    L.ridge('M120 182 L98 512 M240 182 L264 512', 2, 164)
  }
  if (type === 'cargo') {
    for (const x of [56, 234]) { L.h.fillStyle = grey(160); L.h.fillRect(x, 236, 70, 92); L.groove(`M${x} 236 h70 v92 h-70 Z M${x} 258 h70`, 2, 74) }
    L.groove('M62 382 L170 380 M190 380 L298 382', 1.3, 98)
  }
  if (type === 'denim') {
    const st = 'rgba(206,148,72,.85)'
    for (const d of ['M66 55 L294 55', 'M183 62 Q209 122 187 178', 'M81 62 Q91 120 65 142 M279 62 Q269 120 295 142', `M${o + 3} 508 L${i - 3} 508 M${363 - i} 506 L${333 - o} 510`, 'M72 26 L288 26']) L.ink(d, st, 1.1)
    for (const [x, y] of [[80, 66], [280, 66], [64, 140], [296, 140]]) L.dot(x, y, 2.4, 'rgba(196,158,92,.95)')
  }
}

const FABRIC = {
  'knit-zip': { fold: 0.5, edge: 9, heather: 0.2, grain: 0.05 },
  knit: { fold: 0.55, edge: 8, heather: 0.14, grain: 0.05 },
  'knit-polo': { fold: 0.6, edge: 7, heather: 0.22, grain: 0.05 },
  shirt: { fold: 1.2, edge: 4, heather: 0.03, grain: 0.03, crisp: 0.6 },
  overshirt: { fold: 0.9, edge: 6, heather: 0.05, grain: 0.05, twill: 0.04 },
  tee: { fold: 1, edge: 5, heather: 0.05, grain: 0.04 },
  longsleeve: { fold: 1, edge: 5, heather: 0.05, grain: 0.04 },
  polo: { fold: 0.8, edge: 5, heather: 0.04, grain: 0.09 },
  hoodie: { fold: 0.85, edge: 9, heather: 0.07, grain: 0.05 },
  trouser: { fold: 0.8, edge: 6, heather: 0.04, grain: 0.04 },
  easy: { fold: 1.15, edge: 5, heather: 0.02, grain: 0.02, crisp: 0.8, sheen: 0.5 },
  cargo: { fold: 1, edge: 6, heather: 0.06, grain: 0.05, twill: 0.04 },
  denim: { fold: 0.9, edge: 7, heather: 0.1, grain: 0.06, twill: 0.07, denim: 1 },
}

function render(item, isTop, w, h) {
  const L = makeLayers(w, h)
  if (isTop) shapeTop(L, item)
  else shapeBottom(L, item)
  const W = L.m.canvas.width, H = L.m.canvas.height, N = W * H
  const md = L.m.getImageData(0, 0, W, H).data
  const od = L.o.getImageData(0, 0, W, H).data
  const hd = L.h.getImageData(0, 0, W, H).data
  const f = FABRIC[item.type] || FABRIC.tee
  const seed = [...(item.code || item.type)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) | 0
  const [br, bg, bb] = rgb(item.color)

  // 1. warp everything a little so the outline is not ruler-straight
  const alpha = new Float32Array(N), detail = new Float32Array(N), src = new Int32Array(N)
  const amp = 7 * K, wf = 1 / (95 * K)
  const warpX = grid(W, H, 8, (x, y) => (fbm(x * wf, y * wf, seed) - 0.5) * 2 * amp)
  const warpY = grid(W, H, 8, (x, y) => (fbm(x * wf + 40, y * wf + 17, seed + 9) - 0.5) * 2 * amp)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const sx = x + warpX(x, y)
      const sy = y + warpY(x, y)
      const x0 = Math.max(0, Math.min(W - 2, Math.floor(sx))), y0 = Math.max(0, Math.min(H - 2, Math.floor(sy)))
      const tx = Math.max(0, Math.min(1, sx - x0)), ty = Math.max(0, Math.min(1, sy - y0))
      const i0 = y0 * W + x0
      const i = y * W + x
      const a00 = md[i0 * 4 + 3], a10 = md[i0 * 4 + 7], a01 = md[(i0 + W) * 4 + 3], a11 = md[(i0 + W) * 4 + 7]
      if (!(a00 | a10 | a01 | a11)) { src[i] = i0; continue }
      alpha[i] = ((a00 * (1 - tx) + a10 * tx) * (1 - ty) + (a01 * (1 - tx) + a11 * tx) * ty) / 255
      src[i] = (tx > 0.5 ? i0 + 1 : i0) + (ty > 0.5 ? W : 0)
      detail[i] = hd[src[i] * 4] / 255 - 0.502
    }
  }
  const soft = blur(alpha, W, H, Math.round(f.edge * K))
  const fine = blur(detail, W, H, 1)
  const aa = alpha

  // 2. height field: rounded edges + stitched detail + folds
  const height = new Float32Array(N)
  const fx = 1 / (52 * K), fy = 1 / (135 * K)
  const folds = grid(W, H, 3, (x, y) => {
    const wx = x + (noise(x * fx * 0.6, y * fy * 0.6, seed + 20) - 0.5) * 70 * K
    const broad = fbm(wx * fx, y * fy, seed + 30) - 0.5
    const crease = 1 - Math.abs(noise(wx * fx * 1.7, y * fy * 1.3, seed + 40) * 2 - 1)
    const crinkle = f.crisp ? (noise(x / (11 * K), y / (17 * K), seed + 50) - 0.5) * f.crisp : 0
    return (broad * 17 + crease * crease * crease * 2.2 + crinkle * 1.3) * f.fold * K
  })
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      if (aa[i] < 0.01) continue
      const e = Math.max(0, Math.min(1, (soft[i] - 0.45) / 0.5))
      height[i] = e * e * (3 - 2 * e) * f.edge * 0.9 * K + fine[i] * 5.2 * K + folds(x, y)
    }
  }

  // 3. light it
  const out = L.o.createImageData(W, H)
  const px = out.data
  const lx = -0.46, ly = -0.58, lz = 0.67
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x
      const a = aa[i]
      if (a < 0.01) continue
      let nx = height[i - 1] - height[i + 1], ny = height[i - W] - height[i + W]
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + 4)
      nx *= inv; ny *= inv
      const nz = 2 * inv
      const diff = nx * lx + ny * ly + nz * lz
      let shade = 1 + (diff - lz) * 1.35
      const e = Math.max(0, Math.min(1, (soft[i] - 0.5) / 0.4))
      shade *= 0.66 + 0.34 * e
      // cloth colour
      const gx = x / K, gy = y / K
      let k = 1 + (hash(x, y, seed) - 0.5) * f.grain * 2 + (noise(x / (2.4 * K), y / (2.4 * K), seed + 60) - 0.5) * f.heather * 2
      if (f.twill) k += Math.sin((x + y) * 1.5 / K) * f.twill
      let r = br, g = bg, b = bb
      if (f.denim) {
        const streak = (noise(x / (2.2 * K), y / (150 * K), seed + 70) - 0.5) * 0.34
        const thigh = Math.exp(-(((gx - 118) / 62) ** 2 + ((gy - 250) / 150) ** 2)) + Math.exp(-(((gx - 242) / 62) ** 2 + ((gy - 250) / 150) ** 2))
        const wear = 0.2 + thigh * 0.55 + streak + (1 - e) * 0.35
        r += (150 - r) * wear * 0.5; g += (170 - g) * wear * 0.5; b += (215 - b) * wear * 0.5
      }
      const s = src[i] * 4
      const oa = od[s + 3] / 255
      r = (r * k) * (1 - oa) + od[s] * oa
      g = (g * k) * (1 - oa) + od[s + 1] * oa
      b = (b * k) * (1 - oa) + od[s + 2] * oa
      const spec = f.sheen ? Math.pow(Math.max(0, diff), 14) * f.sheen * 90 : 0
      const lift = (1 - Math.min(1, shade)) * 6 // keep very dark cloth from crushing to black
      const o4 = i * 4
      px[o4] = Math.max(0, Math.min(255, r * shade + spec + lift))
      px[o4 + 1] = Math.max(0, Math.min(255, g * shade + spec + lift))
      px[o4 + 2] = Math.max(0, Math.min(255, b * shade + spec + lift))
      px[o4 + 3] = Math.min(255, a * a * (3 - 2 * a) * 255)
    }
  }
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  canvas.getContext('2d').putImageData(out, 0, 0)
  return canvas
}

const SIZE = { true: [440, 420], false: [360, 540] }

const keyOf = (item, isTop) =>
  item.photo ? `photo|${item.code}|${item.photo.length}` : `${isTop}|${item.code}|${item.type}|${item.color}|${item.stripe ? 1 : 0}`

/** The image if it has already been painted, otherwise null (never blocks). */
export const peek = (item, isTop) => cache.get(keyOf(item, isTop)) || null

/** Returns a cached { canvas, url, w, h } image for a closet item, painting it if needed. */
export function garment(item, isTop) {
  const key = keyOf(item, isTop)
  if (cache.has(key)) return cache.get(key)
  const [w, h] = SIZE[isTop]
  let out
  if (item.photo) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(w * K)
    canvas.height = Math.round(h * K)
    const img = new Image()
    img.crossOrigin = 'anonymous'
    const ready = new Promise((done) => {
      img.onload = () => { canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height); done() }
      img.onerror = done
    })
    img.src = item.photo
    out = { canvas, url: item.photo, w, h, ready }
  } else {
    const canvas = render(item, isTop, w, h)
    out = { canvas, url: canvas.toDataURL('image/webp', 0.92), w, h }
  }
  cache.set(key, out)
  return out
}

/**
 * Turn an uploaded photo into a garment image: fit it to the standard frame
 * and, if asked, knock out a plain background by flooding in from the edges.
 * Resolves to { photo, color } where colour is the garment's average.
 */
export async function photoToGarment(file, isTop, cutout = true) {
  const bmp = await createImageBitmap(file)
  const [w, h] = SIZE[isTop]
  const W = Math.round(w * K), H = Math.round(h * K)
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d', { willReadFrequently: true })
  const s = Math.min(W / bmp.width, H / bmp.height)
  const dw = Math.round(bmp.width * s), dh = Math.round(bmp.height * s)
  const dx = Math.round((W - dw) / 2), dy = Math.round((H - dh) / 2)
  ctx.drawImage(bmp, dx, dy, dw, dh)
  const img = ctx.getImageData(0, 0, W, H)
  const d = img.data
  if (cutout) {
    // background colour = average of the photo's own border
    let r = 0, g = 0, b = 0, n = 0
    const sample = (x, y) => { const i = (y * W + x) * 4; if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++ } }
    for (let x = dx; x < dx + dw; x++) { sample(x, dy + 1); sample(x, dy + dh - 2) }
    for (let y = dy; y < dy + dh; y++) { sample(dx + 1, y); sample(dx + dw - 2, y) }
    r /= n; g /= n; b /= n
    const near = (i) => d[i + 3] > 0 && (d[i] - r) ** 2 + (d[i + 1] - g) ** 2 + (d[i + 2] - b) ** 2 < 46 * 46
    const seen = new Uint8Array(W * H)
    const stack = []
    const visit = (x, y) => { if (x < dx || y < dy || x >= dx + dw || y >= dy + dh) return; const p = y * W + x; if (seen[p]) return; seen[p] = 1; if (near(p * 4)) stack.push(p) }
    for (let x = dx; x < dx + dw; x++) { visit(x, dy); visit(x, dy + dh - 1) }
    for (let y = dy; y < dy + dh; y++) { visit(dx, y); visit(dx + dw - 1, y) }
    const cut = new Float32Array(W * H).fill(1)
    while (stack.length) {
      const p = stack.pop()
      cut[p] = 0
      const x = p % W, y = (p / W) | 0
      visit(x + 1, y); visit(x - 1, y); visit(x, y + 1); visit(x, y - 1)
    }
    const feather = blur(cut, W, H, 1)
    for (let p = 0; p < W * H; p++) d[p * 4 + 3] = d[p * 4 + 3] * Math.max(0, Math.min(1, (feather[p] - 0.35) / 0.5))
    ctx.putImageData(img, 0, 0)
  }
  let r = 0, g = 0, b = 0, n = 0
  for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++ }
  const hex = n ? '#' + [r, g, b].map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join('') : '#777777'
  return { photo: c.toDataURL('image/webp', 0.9), color: hex }
}

/** Alpha lookup used to cut the 3D cloth to the garment's outline. */
export function alphaMask(canvas) {
  const MW = 110
  const MH = Math.round((MW * canvas.height) / canvas.width)
  const c = document.createElement('canvas')
  c.width = MW
  c.height = MH
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(canvas, 0, 0, MW, MH)
  const data = ctx.getImageData(0, 0, MW, MH).data
  return (u, v) => {
    const x = Math.min(MW - 1, Math.max(0, Math.floor(u * MW)))
    const y = Math.min(MH - 1, Math.max(0, Math.floor(v * MH)))
    return data[(y * MW + x) * 4 + 3] > 90
  }
}
