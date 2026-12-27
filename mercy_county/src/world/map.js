// The lie of the land: heights, road network and named places. Pure data and maths, no rendering.
import { clamp, lerp, smooth } from '../core/g.js'
export const SIZE = 2560, CELL = 4, N = SIZE / CELL + 1, HALF = SIZE / 2
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b) }
export const fbm = (x, y, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5 } return s }

export const PLACES = {
  town: { x: 0, z: 0, r: 175, h: 0, name: 'Mercy' }, trailers: { x: 262, z: 585, r: 62, name: 'Pell Trailer Court' }, oil: { x: -170, z: -885, r: 120, name: 'Crane Oil Field' },
  mill: { x: 505, z: 1030, r: 90, name: 'Harlan Mill' }, radio: { x: -790, z: -1010, r: 48, name: 'KMRC Mast' }, strip: { x: 790, z: 690, r: 120, name: 'County Airstrip' },
  ghost: { x: -560, z: 190, r: 55, name: 'Old Mercy' }, lookout: { x: 640, z: -330, r: 40, name: 'Widow’s Lookout' },
}
const MESAS = [[-380, -420, 120, 95], [330, -520, 150, 120], [-930, -330, 130, 110], [980, -480, 170, 135], [-420, 640, 160, 105], [-900, 620, 190, 140], [120, 1090, 90, 62], [1030, 260, 100, 80], [-60, 860, 70, 58], [560, 330, 75, 52], [-560, -1120, 110, 90], [420, -1050, 170, 125], [830, 1090, 150, 110], [-1010, 160, 70, 60]]
export function natural(x, z) {
  let h = (fbm(x * .0021 + 5, z * .0021 + 3, 4) - .47) * 46 + (fbm(x * .013, z * .013, 3) - .44) * 5
  h *= smooth(120, 420, Math.hypot(x, z)) * .85 + .15
  const wx = x + (fbm(x * .016, z * .016, 3) - .45) * 60, wz = z + (fbm(x * .016 + 40, z * .016 + 9, 3) - .45) * 60
  for (const [mx, mz, r, H] of MESAS) { const d = Math.hypot(wx - mx, wz - mz) / r; if (d > 1.9) continue
    const top = .93 + .07 * noise(x * .03, z * .03); h += H * (smooth(1.9, 1, d) ** 2 * .3 + smooth(1.05, .86, d) * .42 + smooth(.82, .68, d) * .28 * top) }
  const e = Math.max(Math.abs(x), Math.abs(z)) + (fbm(x * .004, z * .004, 3) - .5) * 190
  h += smooth(1120, 1330, e) * (90 + 70 * noise(x * .004 + 8, z * .004)) + smooth(1170, 1215, e) * 26
  return h
}
// Roads: name, half width, surface, control points
const RAW = {
  hwy: { w: 4.6, pave: 1, p: [[-1280, 150], [-1040, 110], [-800, 60], [-520, -10], [-300, -14], [-140, 0], [0, 0], [140, 0], [320, 22], [560, 10], [800, -60], [1040, -80], [1280, -30]] },
  north: { w: 4, pave: 1, p: [[0, 0], [0, -90], [0, -180], [48, -330], [70, -480], [-10, -640], [-90, -770], [-280, -800], [-440, -780], [-600, -760]] },
  west: { w: 4, pave: 1, p: [[-600, -760], [-720, -640], [-700, -470], [-640, -300], [-700, -120], [-800, 60]] },
  south: { w: 4, pave: 1, p: [[0, 0], [0, 90], [0, 170], [50, 330], [150, 450], [230, 520], [340, 545], [470, 590], [650, 610]] },
  east: { w: 4, pave: 1, p: [[650, 610], [800, 590], [905, 480], [880, 330], [780, 170], [760, 60], [800, -60]] },
  millrd: { w: 3, pave: 0, p: [[650, 610], [640, 740], [560, 830], [470, 900], [500, 985]] },
  mastrd: { w: 3, pave: 0, p: [[-600, -760], [-640, -860], [-720, -910], [-780, -970]] },
  oilrd: { w: 3, pave: 0, p: [[-170, -792], [-160, -830], [-165, -880]] },
  lookrd: { w: 3, pave: 0, p: [[800, -60], [760, -170], [700, -260], [645, -325]] },
}
const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
export const roads = {}
for (const [name, r] of Object.entries(RAW)) {
  const P = r.p, raw = []
  for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 2); for (let k = 0; k < n; k++) raw.push([cr(a[0], b[0], c[0], d[0], k / n), cr(a[1], b[1], c[1], d[1], k / n)]) }
  raw.push(P.at(-1)); const pts = [{ x: raw[0][0], z: raw[0][1], s: 0 }]; let last = raw[0], s = 0
  for (const q of raw) { const d = Math.hypot(q[0] - last[0], q[1] - last[1]); if (d >= 4) { s += d; pts.push({ x: q[0], z: q[1], s }); last = q } }
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; p.dx = (b.x - a.x) / l; p.dz = (b.z - a.z) / l })
  roads[name] = { name, w: r.w, pave: r.pave, pts, len: s }
}
// gentle road grades: heavily smoothed ground height, pinned flat in town and at junctions
const ground0 = (x, z) => { let s = 0; for (let i = 0; i < 9; i++) s += natural(x + ((i % 3) - 1) * 24, z + (((i / 3) | 0) - 1) * 24); return Math.min(s / 9, 34) }
const node = {}, nk = (p) => Math.round(p.x / 12) + ',' + Math.round(p.z / 12)
for (const r of Object.values(roads)) { let h = r.pts.map((p) => (Math.hypot(p.x, p.z) < 200 ? 0 : ground0(p.x, p.z))); for (let k = 0; k < 60; k++) h = h.map((v, i) => (h[Math.max(0, i - 3)] + v + h[Math.min(h.length - 1, i + 3)]) / 3); r.pts.forEach((p, i) => (p.y = Math.hypot(p.x, p.z) < 190 ? h[i] * smooth(150, 190, Math.hypot(p.x, p.z)) : h[i])) }
export const nearest = (r, x, z) => { let b = 0, bd = 1e9; for (let i = 0; i < r.pts.length; i++) { const p = r.pts[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = i } } return [b, Math.sqrt(bd)] }
const pin = (name, end, to) => { const r = roads[name], p = end ? r.pts.at(-1) : r.pts[0], t = roads[to], q = t.pts[nearest(t, p.x, p.z)[0]], dh = q.y - p.y; r.pts.forEach((a) => { const s = end ? r.len - a.s : a.s; a.y += dh * smooth(110, 0, s) }) }
pin('north', 0, 'hwy'); pin('south', 0, 'hwy'); pin('west', 0, 'north'); pin('west', 1, 'hwy'); pin('east', 0, 'south'); pin('east', 1, 'hwy'); pin('millrd', 0, 'south'); pin('mastrd', 0, 'north'); pin('oilrd', 0, 'north'); pin('lookrd', 0, 'hwy')
for (const [k, p] of Object.entries(PLACES)) if (p.h === undefined) { let b = null, bd = 1e9; for (const r of Object.values(roads)) { const [i, d] = nearest(r, p.x, p.z); if (d < bd) { bd = d; b = r.pts[i] } } p.h = b.y }

// height grid, with a cut-and-fill bed under every road and a level pad under every place
export const H = new Float32Array(N * N), NEAR = new Float32Array(N * N).fill(99)
{ const RH = new Float32Array(N * N), W = new Float32Array(N * N)
  for (const r of Object.values(roads)) for (const p of r.pts) { const R = 34, ci = (p.x + HALF) / CELL, cj = (p.z + HALF) / CELL, k = Math.ceil(R / CELL)
    for (let j = Math.max(0, Math.floor(cj - k)); j <= Math.min(N - 1, cj + k); j++) for (let i = Math.max(0, Math.floor(ci - k)); i <= Math.min(N - 1, ci + k); i++) { const d = Math.hypot(i * CELL - HALF - p.x, j * CELL - HALF - p.z); if (d > R) continue; const o = j * N + i, w = 1 / (d * d * d * d + 8); RH[o] += p.y * w; W[o] += w; NEAR[o] = Math.min(NEAR[o], d - r.w) } }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * CELL - HALF, z = j * CELL - HALF, o = j * N + i; let h = natural(x, z)
    for (const p of Object.values(PLACES)) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r * 1.7) h = lerp(p.h, h, smooth(p.r * .92, p.r * 1.7, d)) }
    if (W[o]) h = lerp(RH[o] / W[o], h, smooth(3.5, 30, NEAR[o])); H[o] = h } }
export function height(x, z) {
  const u = (x + HALF) / CELL, v = (z + HALF) / CELL; if (u < 0 || v < 0 || u >= N - 1 || v >= N - 1) return natural(x, z)
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * N + i, h00 = H[o], h10 = H[o + 1], h01 = H[o + N], h11 = H[o + N + 1]
  return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b)
}
export function normal(x, z, out) { const e = 2, a = height(x - e, z) - height(x + e, z), b = height(x, z - e) - height(x, z + e); return out.set(a, 2 * e, b).normalize() }
export const roadDist = (x, z) => { const i = Math.round((x + HALF) / CELL), j = Math.round((z + HALF) / CELL); return i < 0 || j < 0 || i >= N || j >= N ? 99 : NEAR[j * N + i] }

// driving graph: edges between junctions, each a list of points
const J = { A: [-1240, 143], B: [-800, 60], C: [0, 0], D: [800, -60], E: [1240, -40], F: [-600, -760], K: [650, 610] }
const cut = (r, a, b) => { const i = nearest(roads[r], ...J[a])[0], j = nearest(roads[r], ...J[b])[0]; return i < j ? roads[r].pts.slice(i, j + 1) : roads[r].pts.slice(j, i + 1).reverse() }
export const edges = [['hwy', 'A', 'B'], ['hwy', 'B', 'C'], ['hwy', 'C', 'D'], ['hwy', 'D', 'E'], ['north', 'C', 'F'], ['west', 'F', 'B'], ['south', 'C', 'K'], ['east', 'K', 'D']].flatMap(([r, a, b]) => { const p = cut(r, a, b); const mk = (pts, a, b) => ({ road: r, a, b, w: roads[r].w, pts: pts.map((q, i) => { const n = pts[Math.min(pts.length - 1, i + 1)], m = pts[Math.max(0, i - 1)], l = Math.hypot(n.x - m.x, n.z - m.z) || 1; return { x: q.x, y: q.y, z: q.z, dx: (n.x - m.x) / l, dz: (n.z - m.z) / l } }) }); return [mk(p, a, b), mk([...p].reverse(), b, a)] })
export function nearestEdge(x, z) { let be = null, bi = 0, bd = 1e9; for (const e of edges) for (let i = 0; i < e.pts.length; i += 2) { const p = e.pts[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; be = e; bi = i } } return { e: be, i: bi, d: Math.sqrt(bd) } }
// shortest way by road, for the map line and for drivers who know where they are going
export function route(from, to) {
  const s = nearestEdge(from.x, from.z), t = nearestEdge(to.x, to.z), L = (p) => p.length * 4; const out = []
  if (s.e.road === t.e.road && new Set([s.e.a, s.e.b, t.e.a, t.e.b]).size === 2) { const p = s.e.a === t.e.a ? s.e.pts : [...s.e.pts].reverse(); const i = s.e.a === t.e.a ? s.i : p.length - 1 - s.i, j = t.i, q = t.e.a === s.e.a ? p : t.e.pts; const a = nearIdx(q, from), b = nearIdx(q, to); out.push(...(a < b ? q.slice(a, b + 1) : q.slice(b, a + 1).reverse())) }
  else { const D = { [s.e.a]: s.i * 4, [s.e.b]: (s.e.pts.length - s.i) * 4 }, prev = {}, Qn = new Set(Object.keys(D)), done = new Set()
    while (Qn.size) { let u = null; for (const n of Qn) if (u === null || D[n] < D[u]) u = n; Qn.delete(u); done.add(u); for (const e of edges) if (e.a === u && !done.has(e.b)) { const nd = D[u] + L(e.pts); if (nd < (D[e.b] ?? 1e9)) { D[e.b] = nd; prev[e.b] = e; Qn.add(e.b) } } }
    const da = (D[t.e.a] ?? 1e9) + t.i * 4, db = (D[t.e.b] ?? 1e9) + (t.e.pts.length - t.i) * 4; let n = da < db ? t.e.a : t.e.b; const chain = []; while (prev[n]) { chain.unshift(prev[n]); n = prev[n].a }
    out.push(...(n === s.e.b ? s.e.pts.slice(s.i) : s.e.pts.slice(0, s.i + 1).reverse())); chain.forEach((e) => out.push(...e.pts)); out.push(...(da < db ? t.e.pts.slice(0, t.i + 1) : t.e.pts.slice(t.i).reverse())) }
  // spurs that are not part of the traffic graph
  for (const n of ['millrd', 'mastrd', 'oilrd', 'lookrd']) { const r = roads[n]; const [ti, td] = nearest(r, to.x, to.z), [fi, fd] = nearest(r, from.x, from.z); if (td < t.d - 12) out.push(...r.pts.slice(0, ti + 1)); if (fd < s.d - 12) out.unshift(...r.pts.slice(0, fi + 1).reverse()) }
  return out
}
function nearIdx(p, q) { let b = 0, d = 1e9; p.forEach((a, i) => { const k = (a.x - q.x) ** 2 + (a.z - q.z) ** 2; if (k < d) { d = k; b = i } }); return b }
