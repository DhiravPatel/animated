// node tools/clock/fight.mjs [--keep]   (--keep saves climb + fight as the run of l13)
// plays the fight on the real level: from the last post, down onto the floor, with a delay between seeing and doing. Decides every 10 steps, so the run can be kept in the same form as a proof.
import fs from 'fs'
import path from 'path'
const HERE = import.meta.dirname, R = path.resolve(HERE, '../..')
const { createSim, H, WON, PLAY, SPENT } = await import(R + '/src/sim/sim.js'); const lv = (await import(R + '/src/levels/l13.js')).default
const L = 1, RR = 2, J = 4, P = 8, D = 16, boss = lv.things.find(t => t.kind === 'cuckoo'), C = boss.x, F = boss.y
const start = JSON.parse(fs.readFileSync(path.join(HERE, 'climb.json')))
export function fight({ lag = 24, seed = 1, slip = .1, from = null, max = 120, quiet = true, sleepy = false, clumsy = 0 }) {
  const s = createSim(lv, { quiet: false }), S = s.S, e = s.things.find(t => t.kind === 'cuckoo'), o = e.o; let r = seed * 7919 % 2147483647; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647
  s.step(0); const keys = []; if (from) { for (const a of from) { for (let k = 0; k < 10; k++) s.step(a); keys.push(a) } } else { S[H.X] = lv.posts.at(-1)[0]; S[H.Y] = lv.posts.at(-1)[1]; S[H.POST] = lv.posts.length - 1; s.load(S.slice()) } s.ev.length = 0
  const t0 = S[H.T], past = [], log = [], c = { hits: 0, dents: 0, spent: 0, falls: 0, dashes: 0, lunges: 0, keys: 0 }; let side = 1, k = 0, hold = 0, landed = 0, bossAt = null, over = null
  for (let n = 0; n < max * 12; n++) { past.push(S.slice()); if (past.length > 30) past.shift(); const V = past[Math.max(0, past.length - 1 - Math.round(lag / 10))], st = V[o + 1], x = S[H.X], y = S[H.Y], gr = S[H.GROUND] >= 0, cx = V[o + 5]; k = 0
    const go = to => Math.abs(to - x) < .7 ? 0 : to > x ? RR : L
    if (x < C - 9 && y > F + 3) k = RR // off the ledge
    else if (sleepy) k = 0
    else if (st === 4 && V[o + 2] > 4) { const d = cx - x; if (Math.abs(d) > 1.6) k = go(cx); else k = 0; if (gr && Math.abs(d) < 5.2) { k |= J; hold = 3 } else if (hold > 0) { k |= J; hold-- } if (!gr && Math.abs(d) < 1.3 && y > F + 1.7) { k = D } }
    else if (st === 2 || st === 3) { const p = V[o] > 4 ? 0 : V[o] > 2 ? 1 : 2, call = [130, 112, 98][p]; if (st === 2 && V[o + 2] < call - 62) { side = x > C ? 1 : -1; k = go(C + side * 8.6) } else { const stop = C - side * 9; k = (stop - x) * side < 0 ? go(stop) : 0; if (rnd() < slip) k = 0 } if (st === 3 && Math.abs(V[o + 4] - x) < 3 && gr && V[o + 2] > 8) { k |= J; hold = 3 } else if (hold > 0) { k |= J; hold-- } }
    else if (st === 8) { const Q = past[Math.max(0, past.length - 2 - Math.round(lag / 10))][o + 5], v = (cx - Q) / 10, now = cx + v * lag, tt = v ? (x - now) / v : 999; k = go(C); if (V[o + 2] > 82 && tt > 0 && tt < 46 && gr) { k |= J; hold = 4 } else if (hold > 0) { k |= J; hold-- } }
    else if (st === 7) { const under = y < F + .3 && V[o + 2] > 330; if (V[o + 2] < 200) k = go(C + 5); else if (V[o + 2] < 330) k = 0; else if (under) { k = x > C - 2 ? L : 0; if (x < C + 1) { k |= gr || hold > 0 ? J : 0; hold = gr ? 3 : hold - 1 } } else k = RR }
    else k = go(C + (x > C ? 2 : -2))
    if (rnd() < clumsy) k = [L, RR, RR | J, L | J, 0, P][Math.floor(rnd() * 6)]
    keys.push(k); for (let q = 0; q < 10; q++) { s.step(k); if (S[H.MODE] === WON) break }
    for (const v of s.ev.splice(0)) { if (v.k === 'boss' && bossAt === null) bossAt = S[H.T]; if (v.k === 'cuckoo_hit') { c.hits++; if (v.a === 0) over = S[H.T] } if (v.k === 'dent') { c.dents++; log.push(`dent in state ${S[o + 1]} with ${S[o]} left`) } if (v.k === 'spent') { c.spent++; log.push(`spent at ${((S[H.T] - t0) / 120).toFixed(1)} with ${S[o]} left`) } if (v.k === 'wake') log.push(`woke at ${v.x},${v.y}: hits left ${S[o]}, state ${S[o + 1]}, dents ${S[H.DENTS]}`) ; if (v.k === 'fell') { c.falls++; log.push('fell at ' + S[H.X].toFixed(1)) } if (v.k === 'back') log.push(`back at ${v.x.toFixed(1)},${v.y.toFixed(1)} state ${S[o + 1]} left ${S[o]}`); if (v.k === 'cuckoo_dash') c.dashes++; if (v.k === 'cuckoo_lunge') c.lunges++; if (v.k === 'mended') c.keys++ }
    if (S[H.MODE] === WON) return { won: +((S[H.T] - t0) / 120).toFixed(1), fight: over && +((over - bossAt) / 120).toFixed(1), after: +((S[H.T] - over) / 120).toFixed(1), ...c, log, keys, time: S[H.TIME] / 120 } }
  return { won: false, left: S[o], at: [S[1].toFixed(1), S[2].toFixed(1)], state: S[o + 1], ...c, log, keys } }
if (process.argv[1].endsWith('fight.mjs')) { const A = process.argv.slice(2)
  const show = r => { const { keys, log, ...q } = r; return JSON.stringify(q) + (log.length ? '\n     ' + log.slice(0, 6).join('; ').slice(0, 420) : '') }
  for (const [lag, slip, clumsy] of [[10, 0, 0], [24, .1, 0], [30, .1, 0], [36, .2, .05]]) { console.log(`delay ${(lag / 120).toFixed(2)} s, slips ${slip}, clumsy ${clumsy}`); for (const seed of [1, 2, 3, 4, 5]) console.log('  ', show(fight({ lag, slip, seed, clumsy }))) }
  console.log('standing still:', show(fight({ sleepy: true, max: 60 })))
  if (A.includes('--keep')) { let best = null; for (let seed = 1; seed < 30; seed++) { const r = fight({ lag: 24, slip: .05, seed, from: start.keys }); if (r.won && (!best || r.dents < best.dents || r.dents === best.dents && r.time < best.time)) best = r } console.log('whole run', best && best.time, best && show(best)); if (best) fs.writeFileSync(path.join(R, 'tools/runs/l13.json'), JSON.stringify({ id: 'l13', hold: 10, keys: best.keys, time: best.time })) } }
