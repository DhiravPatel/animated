// Plays levels by itself to prove they can be finished.
//   node tools/prove.mjs [level id ...] [--feathers] [--nodes 400000] [--secs 50]
// Finds a run from start to finish (and, with --feathers, a way to touch each hidden feather), and keeps the run in tools/runs/<id>.json.
import fs from 'fs'; import path from 'path'
import { createSim, H, PLAY, WON, along } from '../src/sim/sim.js'
import { L, R, J, P, D } from '../src/sim/tune.js'
const ROOT = path.resolve(import.meta.dirname, '..'), HOLD = 10
class Heap { constructor() { this.a = []; this.k = [] } get size() { return this.a.length }
  push(v, k) { const a = this.a, q = this.k; let i = a.length; a.push(v); q.push(k); while (i) { const p = i - 1 >> 1; if (q[p] <= k) break; a[i] = a[p]; q[i] = q[p]; i = p } a[i] = v; q[i] = k }
  pop() { const a = this.a, q = this.k, top = a[0], v = a.pop(), k = q.pop(), n = a.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && q[c + 1] < q[c]) c++; if (q[c] >= k) break; a[i] = a[c]; q[i] = q[c]; i = c } a[i] = v; q[i] = k } return top } }
const guide = route => { const c = [0]; for (let i = 1; i < route.length; i++) c.push(c[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], (route[i][1] - route[i - 1][1]) * 1.3)); return c }
function left(route, cum, x, y, seg) { // distance still to go along the route, never slipping back more than one stretch
  let best = 1e9, bi = seg; for (let i = Math.max(0, seg - 1); i < Math.min(route.length - 1, seg + 2); i++) { const a = route[i], b = route[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)), ox = x - a[0] - dx * t, oy = y - a[1] - dy * t, off = Math.hypot(ox, oy), d = cum.at(-1) - cum[i] - t * (cum[i + 1] - cum[i]) + off * 1.15; if (d < best) { best = d; bi = i } } return [best, bi] }

export function solve(level, { from, route = level.route, done, nodes = 400000, secs = 50, greed = 1.5, pecks = true, careful = true } = {}) {
  const sim = createSim(level, { quiet: true }), S = sim.S; if (from) sim.load(from); else sim.step(0)
  const cum = guide(route), N = S.length, keep = [], parent = [], act = [], cost = [], segs = [], heap = new Heap(), seen = new Map(), t0 = performance.now(), sig = Object.values(sim.signals), turned = sim.things.filter(t => t.kind === 'screw').map(t => t.o)
  const moves = [R | J, R, J, L | J, 0, L, D, R | P, L | P].filter(k => pecks || !(k & P)), dents0 = S[H.DENTS]
  const add = (p, a, g, seg) => { const [d, s] = left(route, cum, S[H.X], S[H.Y], seg); let q = 0; for (const i of sig) q = q * 2 + S[i]; let w = 0; for (const i of turned) w += S[i]
    const key = Math.round(S[H.X] * 2.2) + ',' + Math.round(S[H.Y] * 2.2) + ',' + Math.round(S[H.VX] / 4) + ',' + Math.round(S[H.VY] / 6) + ',' + (S[H.GROUND] >= 0 ? 1 : 0) + S[H.FLAPS] + Math.round(S[H.CHARGE] * 2) + (S[H.DIVE] ? 1 : 0) + ',' + q + ',' + w + ',' + (S[H.DENTS] - dents0), n = seen.get(key) ?? 0; if (n > 5) return
    seen.set(key, n + 1); const i = keep.length; keep.push(sim.copy()); parent.push(p); act.push(a); cost.push(g); segs.push(s); heap.push(i, g - w * .6 + (d / 8.5 * greed + n * .25 + (S[H.DENTS] - dents0) * 2.5)) }
  add(-1, 0, 0, 0); let far = -1e9, at = null, count = 0, end = -1
  while (heap.size && count < nodes) { if (!(count & 255) && performance.now() - t0 > secs * 1000) break
    const i = heap.pop(), base = keep[i]; if (!base) continue; count++
    for (const a of moves) { sim.load(base); let ok = true, fin = false; for (let k = 0; k < HOLD; k++) { sim.step(a); if (S[H.MODE] !== PLAY) { fin = S[H.MODE] === WON; ok = fin; break } if (done && done(sim)) { fin = true; break } }
      if (!ok) continue; if (fin && (!done || done(sim) || S[H.MODE] === WON)) { if (done && !done(sim)) continue; keep.push(sim.copy()); parent.push(i); act.push(a); end = keep.length - 1; break }
      if (careful && S[H.DENTS] > dents0 + 1) continue
      const before = segs[i]; add(i, a, cost[i] + HOLD / 120, before); const [d] = left(route, cum, S[H.X], S[H.Y], segs[i]); if (cum.at(-1) - d > far) { far = cum.at(-1) - d; at = [S[H.X], S[H.Y]] } }
    if (end >= 0) break; keep[i] = null }
  const info = { nodes: count, ms: Math.round(performance.now() - t0) }; if (end < 0) return { ok: false, stuck: at?.map(v => +v.toFixed(1)), left: +(cum.at(-1) - far).toFixed(1), ...info }
  const keys = []; for (let i = end; i > 0; i = parent[i]) keys.push(act[i]); keys.reverse(); return { ok: true, keys, state: keep[end], ...info }
}
// replay: the run again from the very start, step by step; says whether it truly finishes
export function replay(level, keys, watch) { const sim = createSim(level, {}), S = sim.S; sim.step(0); for (const a of keys) for (let k = 0; k < HOLD; k++) { sim.step(a); watch?.(sim, a); if (S[H.MODE] === WON) return { won: true, time: S[H.TIME] / 120, dents: S[H.DENTS], falls: S[H.FALLS], got: sim.got } } return { won: S[H.MODE] === WON, time: S[H.TIME] / 120, x: S[H.X], y: S[H.Y], got: sim.got } }

if (process.argv[1]?.endsWith('prove.mjs')) {
  const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : +A.splice(i, 2)[1] }, nodes = opt('nodes', 400000), secs = opt('secs', 50), greed = opt('greed', 1.5), fi = A.indexOf('--feathers'), wantF = fi >= 0; if (wantF) A.splice(fi, 1)
  const all = fs.readdirSync(`${ROOT}/src/levels`).filter(f => /^l\d\d/.test(f)).sort(), pick = all.filter(f => !A.length || A.some(a => f.includes(a))); let bad = 0
  for (const f of pick) { const lv = (await import(`${ROOT}/src/levels/${f}`)).default, id = lv.id
    const r = solve(lv, { nodes, secs, greed }); if (!r.ok) { bad++; console.log(`${id.padEnd(10)} ${r.nodes < nodes && r.ms >= secs * 1000 ? 'OUT OF TIME, try a larger --secs ' : 'NOT FINISHED'}  got as far as ${r.stuck} with ${r.left} to go  (${r.nodes} tries, ${r.ms} ms)`); continue }
    const e = replay(lv, r.keys); fs.mkdirSync(`${ROOT}/tools/runs`, { recursive: true }); fs.writeFileSync(`${ROOT}/tools/runs/${id}.json`, JSON.stringify({ id, hold: HOLD, keys: r.keys, time: e.time })); if (!e.won) bad++
    console.log(`${id.padEnd(10)} ${e.won ? 'finished' : 'REPLAY FAILED'} in ${e.time.toFixed(1)} s, dents ${e.dents}, jewels on the way ${e.got}/${lv.total}, feathers ${lv.feathers}, posts ${lv.posts.length}  (${r.nodes} tries, ${r.ms} ms)`)
    if (wantF) for (const t of lv.things.filter(t => t.kind === 'feather')) { // start from the moment of the run that came nearest before it
      const sim = createSim(lv, { quiet: true }), S = sim.S; sim.step(0); const snaps = []; for (const a of r.keys) { for (let k = 0; k < HOLD; k++) sim.step(a); if (S[H.MODE] !== PLAY) break; snaps.push([Math.hypot(S[H.X] - t.x, (S[H.Y] - t.y) * 1.2), sim.copy()]) }
      const best = snaps.map((s, i) => [s[0], i]).sort((a, b) => a[0] - b[0])[0][1]; let got = null; for (const back of [0, 8, 20, 40, 70]) { const s = snaps[Math.max(0, best - back)]; const q = solve(lv, { from: s[1], route: [[s[1][H.X], s[1][H.Y]], ...(t.way ?? []), [t.x, t.y - .5]], done: m => m.S[H.FEATHERS] >> t.n & 1, nodes: 60000, secs: 9, greed: 1.3 }); if (q.ok) { got = q; break } }
      if (!got) bad++; console.log(`   feather ${t.n + 1} at ${t.x},${t.y}: ${got ? 'can be reached' : 'NOT REACHED'}`) } }
  if (bad) process.exitCode = 1
}
