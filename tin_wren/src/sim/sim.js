// The rules of the game with no pictures or sound in them: given a level and the buttons, what happens next.
// Everything that changes lives in one array (S), so a moment can be saved and restored; the level prover relies on that.
import { HZ, DT, BODY, RUN, JUMP, WING, PECK, DIVE, HURT, STEP, L, R, J, P, D, GIVE } from './tune.js'
import { KINDS } from './things.js'

// slots of the wren in S
let n = 0; export const H = Object.fromEntries('T X Y VX VY FACE GROUND COYOTE BUFFER HELD FLAPS CHARGE PECK DIVE SAFE DENTS MODE MT SX SY POST SX0 SPARE KEYS SLOPE REST FEATHERS WIND JUMPED STILL TIME FALLS GLIDE THROUGH STAND'.split(' ').map(k => [k, n++]))
export const PLAY = 0, FELL = 1, SPENT = 2, WON = 3, SLOTS = n
const { T, X, Y, VX, VY, FACE, GROUND, COYOTE, BUFFER, HELD, FLAPS, CHARGE, PECK: PK, DIVE: DV, SAFE, DENTS, MODE, MT, SX, SY, POST, SPARE, KEYS, SLOPE, REST, FEATHERS, WIND, JUMPED, STILL, TIME, FALLS, GLIDE, THROUGH, STAND } = H
const { hw: HW, h: HH, foot: FW } = BODY, CELL = 4

export function along(pts, x) { // height of an outline at x, or null beyond its ends
  const m = pts.length; if (x < pts[0][0] || x > pts[m - 1][0]) return null
  for (let i = 1; i < m; i++) if (x <= pts[i][0]) { const a = pts[i - 1], b = pts[i], w = b[0] - a[0]; return w < 1e-6 ? Math.max(a[1], b[1]) : a[1] + (b[1] - a[1]) * (x - a[0]) / w }
  return pts[m - 1][1]
}
// A body is something to stand on or bump into. box: { box:true, x0,y0,x1,y1 } about its place; top: { pts } outline; round: { r } wheel.
export function supportY(b, x, w = FW, X0 = b.x, Y0 = b.y, A = b.a) {
  if (b.box) return x + w > X0 + b.x0 && x - w < X0 + b.x1 ? Y0 + b.y1 : -1e9
  if (b.r) { const d = Math.abs(x - X0); return d > b.r * .86 ? -1e9 : Y0 + Math.sqrt(b.r * b.r - d * d) }
  let best = -1e9; const c = A ? Math.cos(A) : 1, s = A ? Math.sin(A) : 0, p = b.pts, lx = x - X0
  if (A) { // a turned outline: test its corners and where it crosses the feet
    for (let i = 0; i < p.length; i++) { const qx = p[i][0] * c - p[i][1] * s, qy = p[i][0] * s + p[i][1] * c; if (qx >= lx - w && qx <= lx + w && qy > best) best = qy
      if (i) { const rx = p[i - 1][0] * c - p[i - 1][1] * s, ry = p[i - 1][0] * s + p[i - 1][1] * c; for (const e of [lx - w, lx + w]) if ((e - rx) * (e - qx) < 0) { const y = ry + (qy - ry) * (e - rx) / (qx - rx); if (y > best) best = y } } }
  } else { if (lx + w < p[0][0] || lx - w > p[p.length - 1][0]) return -1e9
    for (const e of [Math.max(p[0][0], lx - w), Math.min(Math.max(lx, p[0][0]), p[p.length - 1][0]), Math.min(p[p.length - 1][0], lx + w)]) { const y = along(p, e); if (y !== null && y > best) best = y } }
  return best > -1e8 ? Y0 + best : best
}

export function createSim(level, opts = {}) {
  const S0 = [], things = [], bodies = [], cells = new Map(), signals = {}, sim = { level, things, bodies, signals, ev: [], quiet: !!opts.quiet, dents: opts.dents ?? HURT.dents }
  const slot = (v = 0) => S0.push(v) - 1
  for (let i = 0; i < SLOTS; i++) slot()
  sim.signal = id => signals[id] ??= slot()
  sim.slot = slot
  sim.body = b => { b.x ??= 0; b.y ??= 0; b.a ??= 0; b.px = b.x; b.py = b.y; b.pa = b.a; b.on ??= true; b.i = bodies.push(b) - 1; b.live ??= false; return b }
  // still things: the ground and the props
  const still = []
  for (const g of level.ground) if (!g.ghost) still.push(sim.body({ box: true, x0: g.x0, x1: g.x1, y0: g.bottom ?? g.top - 60, y1: g.top, slip: g.slip, belt: g.belt, mat: g.mat, ground: true, z: 0 }))
  for (const p of level.props) { if (p.hit === 'none') continue
    const o = { slip: p.slip, belt: p.belt, bounce: p.bounce, prop: p, z: p.stand ?? 0, mat: p.mat }
    if (p.hit === 'solid') for (const q of p.solid) still.push(sim.body({ box: true, x0: p.x + q[0], y0: p.y + q[1], x1: p.x + q[2], y1: p.y + q[3], ...o }))
    else still.push(sim.body({ pts: p.top.map(q => [p.x + q[0], p.y + q[1]]), ...o })) }
  for (const b of still) { const a = b.box ? b.x0 : b.pts[0][0], z = b.box ? b.x1 : b.pts.at(-1)[0]; for (let c = Math.floor((a - 1) / CELL); c <= Math.floor((z + 1) / CELL); c++) (cells.get(c) ?? cells.set(c, []).get(c)).push(b) }
  const none = []
  // moving things
  for (const d of level.things) { const K = KINDS[d.kind]; if (!K) throw new Error('unknown thing ' + d.kind); const e = { ...d, K, i: things.length, bodies: [] }; e.o = S0.length; things.push(e); K.make(e, sim); for (const b of e.bodies) { b.live = true; b.ent = e }; e.from ??= e.x - 30; e.to ??= e.x + 30 }
  const S = sim.S = Float64Array.from(S0), M = S.length, jewels = level.jewels, taken = sim.taken = new Uint8Array(jewels.length), order = jewels.map((_, i) => i).sort((a, b) => jewels[a][0] - jewels[b][0]); sim.got = 0
  const live = []; sim.active = live
  let list = [], cell = 1e9, zone = NaN; const wake = () => { live.length = 0; zone = Math.floor(S[X] / CELL); const x = (zone + .5) * CELL; for (let i = 0; i < things.length; i++) { const e = things[i]; if (x > e.from && x < e.to) live.push(e) } cell = 1e9 }
  const gather = () => { const c = Math.floor(S[X] / CELL); if (c === cell) return; cell = c; list = (cells.get(c) ?? none).slice(); for (const e of live) for (const b of e.bodies) list.push(b) } // everything we could touch from here
  const say = sim.say = (k, x, y, a) => { if (!sim.quiet) sim.ev.push({ k, x, y, a }) }
  S[X] = level.spawn[0]; S[Y] = level.spawn[1]; S[FACE] = 1; S[GROUND] = -1; S[CHARGE] = 1; S[FLAPS] = 1; S[SX] = S[X]; S[SY] = S[Y]; S[POST] = -1; S[THROUGH] = -1

  sim.hits = (x0, y0, x1, y1, pad = 0) => S[X] + HW - pad > x0 && S[X] - HW + pad < x1 && S[Y] + HH - pad > y0 && S[Y] + pad < y1

  sim.dent = (fromX, hard) => { if (S[SAFE] > 0 || S[MODE] !== PLAY) return false
    S[DENTS]++; S[SAFE] = HURT.safe; S[DV] = 0; S[PK] = 0; const d = S[X] >= fromX ? 1 : -1; S[VX] = d * HURT.vx; S[VY] = HURT.vy; S[GROUND] = -1; S[COYOTE] = 0; S[REST] = HURT.hold; say('dent', S[X], S[Y] + .7, S[DENTS])
    if (S[DENTS] >= sim.dents) { S[MODE] = SPENT; S[MT] = 0; say('spent', S[X], S[Y]) } return true }
  sim.fall = () => { if (S[MODE] !== PLAY) return; S[MODE] = FELL; S[MT] = 0; S[FALLS]++; say('fell', S[X], S[Y]) }
  sim.bounce = v => { if (S[PK] > 0 && S[PK] <= PECK.go) { S[PK] = PECK.go + 1; if (S[SPARE] < 2) S[VX] = S[FACE] * RUN.max * .8 } S[SPARE] = 0; S[VY] = v; S[GROUND] = -1; S[COYOTE] = 0; S[DV] = 0; S[FLAPS] = 1; S[CHARGE] = Math.max(S[CHARGE], .7); S[JUMPED] = 0 }
  sim.win = () => { if (S[MODE] !== PLAY) return; S[MODE] = WON; S[MT] = 0; say('goal', S[X], S[Y]) }
  const back = (x, y, spent) => { S[X] = x; S[Y] = y + .02; S[VX] = S[VY] = 0; S[GROUND] = -1; S[DV] = S[PK] = S[SPARE] = S[BUFFER] = S[COYOTE] = S[WIND] = 0; S[REST] = 0; S[CHARGE] = 1; S[FLAPS] = 1; S[MODE] = PLAY; S[MT] = 0; S[SAFE] = HURT.safe; S[THROUGH] = -1; wake(); for (const e of things) e.K.again?.(e, sim, x, y, spent) }

  function pose() { for (const e of live) e.K.pose?.(e, sim, S[T]) }
  sim.save = to => { (to ?? new Float64Array(M)).set(S); return to }
  sim.copy = () => S.slice()
  sim.load = from => { S.set(from); wake(); for (const e of live) e.K.pose?.(e, sim, S[T] - 1); for (const e of live) for (const b of e.bodies) { b.px = b.x; b.py = b.y; b.pa = b.a } pose() }
  sim.standing = () => S[GROUND] < 0 ? null : bodies[S[GROUND]]

  sim.step = keys => {
    S[T]++; if (Math.floor(S[X] / CELL) !== zone) wake()
    for (let i = 0; i < live.length; i++) { const e = live[i], bs = e.bodies; for (let k = 0; k < bs.length; k++) { const b = bs[k]; b.px = b.x; b.py = b.y; b.pa = b.a } if (e.K.tick) e.K.tick(e, sim, S[T]); if (e.K.pose) e.K.pose(e, sim, S[T]) }
    const press = keys & ~S[KEYS]; S[KEYS] = keys; S[MT]++
    if (S[MODE] === FELL) { S[Y] -= 9 * DT; if (S[MT] > 62) { S[DENTS]++; if (S[DENTS] >= sim.dents) { S[MODE] = SPENT; S[MT] = 0; S[REST] = -1; say('spent', S[X], S[Y]) } else { say('back', S[SX], S[SY]); back(S[SX], S[SY]) } } return }
    if (S[MODE] === SPENT) { if (S[MT] > 190) { S[DENTS] = 0; const p = S[POST] < 0 ? level.spawn : level.posts[S[POST]]; S[SX] = p[0]; S[SY] = p[1]; say('wake', p[0], p[1]); back(p[0], p[1], true); return } keys = 0; if (S[REST] < 0 || S[Y] < (level.fall ?? -6)) { S[VX] = S[VY] = 0; return } }
    if (press & GIVE && S[MODE] === PLAY) { S[MODE] = SPENT; S[MT] = 0; S[REST] = -1; S[DV] = S[PK] = 0; S[FALLS]++; say('spent', S[X], S[Y]); return } // stuck somewhere: wound up again at the last post
    if (S[MODE] === WON) keys = 0; else S[TIME]++
    if (S[SAFE] > 0) S[SAFE]--

    const grounded = S[GROUND] >= 0, on = grounded ? bodies[S[GROUND]] : null, busy = S[REST] > 0; if (busy) S[REST]--
    let dir = busy ? 0 : (keys & R ? 1 : 0) - (keys & L ? 1 : 0)
    // carried by what we stand on
    if (on && on.live) { S[X] += on.x - on.px; if (on.r) S[X] -= (on.spin ?? 0) * (S[Y] - on.y) * DT; const y = supportY(on, S[X]); if (on.on && y > -1e8) S[Y] = y; else { S[GROUND] = -1; S[COYOTE] = 6; S[VY] = 0 } }
    if (on?.belt) S[X] += on.belt * DT
    if (dir && !S[PK]) S[FACE] = dir
    // peck: the first one in the air holds the wren up and carries it; more in the same flight only hit
    if (S[GROUND] >= 0) S[SPARE] = 0
    if (press & P && !busy && S[PK] === 0 && !S[DV] && S[MODE] === PLAY) { S[PK] = 1; if (S[GROUND] < 0) S[SPARE]++; say('peck', S[X], S[Y] + .8, S[FACE]) }
    if (S[PK] > 0) { S[PK]++; if (S[SPARE] > 1) ; else if (S[PK] <= PECK.go) { S[VX] = S[FACE] * PECK.v; if (S[GROUND] < 0) S[VY] = Math.max(S[VY] * .8, -1.5) } else if (S[PK] === PECK.go + 1) S[VX] = S[FACE] * RUN.max * .8; if (S[PK] > PECK.wait) S[PK] = 0 }
    const lunge = S[PK] > 0 && S[PK] <= PECK.go && S[SPARE] < 2
    // run
    if (!lunge) { const slip = S[GROUND] >= 0 && bodies[S[GROUND]].slip, top = (S[GLIDE] ? WING.run : S[PK] ? RUN.max * .68 : RUN.max) * (S[GROUND] >= 0 ? 1 - Math.min(.45, Math.max(0, S[SLOPE] * dir) * .35) + Math.min(.25, Math.max(0, -S[SLOPE] * dir) * .25) : 1), want = S[DV] ? dir * 2.4 : dir * top
      const a = slip ? RUN.slip : S[GROUND] >= 0 ? (dir && dir * S[VX] >= 0 ? RUN.up : RUN.down) : busy ? 6 : dir ? RUN.air : RUN.airDrag, d = want - S[VX]; S[VX] += Math.sign(d) * Math.min(Math.abs(d), a * DT) }
    // jump, flap, glide, dive
    if (press & J) S[BUFFER] = JUMP.buffer; else if (S[BUFFER] > 0) S[BUFFER]--
    if (S[GROUND] < 0 && S[COYOTE] > 0) S[COYOTE]--
    if (S[GROUND] >= 0 && keys & D && S[BUFFER] > 0 && !bodies[S[GROUND]].box && !bodies[S[GROUND]].r) { S[THROUGH] = S[GROUND]; S[GROUND] = -1; S[BUFFER] = 0; S[COYOTE] = 0; S[VY] = -3; S[HELD] = 0 } // drop through thin things
    else if (S[BUFFER] > 0 && !busy && S[MODE] === PLAY && (S[GROUND] >= 0 || S[COYOTE] > 0)) { const b = S[GROUND] >= 0 ? bodies[S[GROUND]] : null; S[VY] = JUMP.v + (b?.live ? Math.max(0, Math.min(6, (b.y - b.py) * HZ)) : 0); if (b?.live) S[VX] += Math.max(-4, Math.min(4, (b.x - b.px) * HZ)); S[GROUND] = -1; S[COYOTE] = 0; S[BUFFER] = 0; S[HELD] = 1; S[JUMPED] = 1; S[DV] = 0; if (lunge) S[PK] = PECK.go; say('jump', S[X], S[Y]) }
    else if (press & J && !busy && S[GROUND] < 0 && S[FLAPS] > 0 && S[CHARGE] >= WING.cost && S[MODE] === PLAY && !S[DV]) { S[FLAPS]--; S[CHARGE] -= WING.cost; S[VY] = Math.max(S[VY], WING.flap); S[HELD] = 1; S[JUMPED] = 0; S[BUFFER] = 0; if (lunge) S[PK] = PECK.go; say('flap', S[X], S[Y] + .6) }
    if (!(keys & J)) S[HELD] = 0
    if (press & D && S[GROUND] < 0 && !busy && !S[DV] && S[THROUGH] < 0 && S[MODE] === PLAY) { S[DV] = 1; S[PK] = 0; S[VY] = Math.min(S[VY], 0) * .2 + 5; say('dive', S[X], S[Y] + .6) }
    if (S[DV]) S[DV]++
    S[GLIDE] = 0; let lift = 0
    if (S[GROUND] < 0) {
      for (const e of live) if (e.K.lift) lift = Math.max(lift, e.K.lift(e, sim, S[T], keys & J ? 1 : 0))
      if (S[DV] > 8) S[VY] = -DIVE.v
      else if (lift > 0 && !S[DV]) { S[VY] += Math.sign(lift - S[VY]) * Math.min(Math.abs(lift - S[VY]), 70 * DT); S[GLIDE] = keys & J ? 1 : 0; S[FLAPS] = 1; S[CHARGE] = Math.min(1, S[CHARGE] + 1.5 * DT) }
      else if (keys & J && S[VY] < 0 && S[CHARGE] > 0 && !S[DV] && !busy && !lunge) { S[GLIDE] = 1; S[CHARGE] = Math.max(0, S[CHARGE] - WING.drain * DT); S[VY] += S[VY] < -WING.fall ? Math.min(-WING.fall - S[VY], (WING.settle + JUMP.fall) * DT) : -Math.min(S[VY] + WING.fall, 30 * DT) }
      else S[VY] -= (S[VY] > 0 ? (S[JUMPED] && !S[HELD] && S[VY] > 3 ? JUMP.cut : JUMP.rise) : lunge ? 0 : JUMP.fall) * DT
      if (S[VY] < -JUMP.max && !S[DV]) S[VY] = -JUMP.max
      S[VX] += S[WIND] * DT
    } else { S[CHARGE] = Math.min(1, S[CHARGE] + WING.refill * DT); S[FLAPS] = 1 }
    S[WIND] = 0

    // sideways
    const ox = S[X], oy = S[Y], low = S[GROUND] >= 0 ? STEP + .02 : .06; S[X] += S[VX] * DT; let wall = 0, squeeze = 0, by = false; gather()
    for (let i = 0; i < list.length; i++) { const b = list[i]; if (!b.box || !b.on) continue; const bx0 = b.x + b.x0, bx1 = b.x + b.x1, by0 = b.y + b.y0, by1 = b.y + b.y1
      if (S[X] + HW <= bx0 || S[X] - HW >= bx1 || S[Y] + HH - .06 <= by0 || S[Y] + low >= by1) continue
      const l = S[X] + HW - bx0, r = bx1 - S[X] + HW, u = by1 - S[Y]; if (u < .45 && S[VY] <= 0 && S[GROUND] < 0) continue // about to land on it
      if (l < r) { if (l < 1.2) { S[X] -= l; wall = 1; by ||= b.live && (b.x !== b.px || b.y !== b.py); if (S[VX] > 0) S[VX] = 0 } } else if (r < 1.2) { S[X] += r; wall = -1; by ||= b.live && (b.x !== b.px || b.y !== b.py); if (S[VX] < 0) S[VX] = 0 } }
    if (S[X] < level.x0 + HW) { S[X] = level.x0 + HW; if (S[VX] < 0) S[VX] = 0 } if (S[X] > level.x1 - HW) { S[X] = level.x1 - HW; if (S[VX] > 0) S[VX] = 0 }
    if (by && S[MODE] === PLAY) for (const b of list) { if (b.box && b.on && !(S[GROUND] < 0 && S[VY] <= 0 && b.y + b.y1 - S[Y] < .45) && S[X] + HW - .1 > b.x + b.x0 && S[X] - HW + .1 < b.x + b.x1 && S[Y] + HH - .12 > b.y + b.y0 && S[Y] + low + .1 < b.y + b.y1) squeeze = 1 }
    if (squeeze) { if (S[SAFE] < HURT.safe - 20) { sim.dent(S[X] + 1); if (S[MODE] === PLAY) back(S[SX], S[SY]); return } }

    // up and down
    const dx = Math.abs(S[X] - ox), was = S[GROUND]
    if (was >= 0) {
      let best = -1e9, who = null
      for (let i = 0; i < list.length; i++) { const b = list[i]; if (!b.on || b.i === S[THROUGH]) continue; const y = supportY(b, S[X]); if (y < -1e8) continue; const up = y - S[Y]; if (up < -STEP - .02) continue
        if (up > STEP + .02) continue; if (y > best + 1e-6 || (b.i === was && y > best - 1e-6)) { best = y; who = b } }
      if (!who && bodies[was].pts && supportY(bodies[was], S[X]) > S[Y]) { S[X] = ox; S[VX] = 0; best = supportY(bodies[was], ox); who = bodies[was] } // too steep: stop
      if (who) { S[SLOPE] = S[SLOPE] * .8 + (dx > .004 && S[X] !== ox ? Math.max(-2, Math.min(2, (best - S[Y]) / (S[X] - ox))) : 0) * .2; S[Y] = best; S[GROUND] = who.i; S[VY] = 0 }
      else { S[GROUND] = -1; S[COYOTE] = JUMP.coyote; S[VY] = Math.min(0, S[SLOPE] * S[VX]); S[SLOPE] = 0; S[JUMPED] = 0 }
    } else {
      const ny = S[Y] + S[VY] * DT; let best = -1e9, who = null
      if (S[VY] <= 0) for (let i = 0; i < list.length; i++) { const b = list[i]; if (!b.on || b.i === S[THROUGH]) continue; const y = supportY(b, S[X]); if (y < -1e8 || ny > y) continue; const y0 = b.live ? supportY(b, S[X], FW, b.px, b.py, b.pa) : y; if (oy < (y0 < -1e8 ? y : y0) - (b.box ? .5 : .16)) continue; if (y > best) { best = y; who = b } }
      if (who) { const v = S[VY], dive = S[DV] > 8; S[Y] = best; S[SLOPE] = 0
        if (who.ent?.K.land && who.ent.K.land(who.ent, sim, dive, who)) { if (S[GROUND] === -1 && S[VY] > 0) return finish(keys) }
        if (who.bounce) { sim.bounce(who.bounce * (dive ? 1.18 : 1)); say('bounce', S[X], S[Y], who.bounce) }
        else { S[GROUND] = who.i; S[VY] = 0; S[JUMPED] = 0; if (dive) { S[REST] = DIVE.rest; S[VX] = 0; say('slam', S[X], S[Y]); for (const e of live) e.K.shock?.(e, sim) } else if (v < -5) say('land', S[X], S[Y], -v) }
        S[DV] = 0
      } else { S[Y] = ny
        if (S[VY] > 0) for (let i = 0; i < list.length; i++) { const b = list[i]; if (!b.box || !b.on) continue; const by0 = b.y + b.y0; if (S[Y] + HH <= by0 || oy + HH > by0 + .12 || S[X] + HW - .05 <= b.x + b.x0 || S[X] - HW + .05 >= b.x + b.x1) continue
          const l = S[X] + HW - (b.x + b.x0), r = b.x + b.x1 - (S[X] - HW); if (l < .34 && S[VX] >= -1) { S[X] -= l; continue } if (r < .34 && S[VX] <= 1) { S[X] += r; continue } // clip the corner
          S[Y] = by0 - HH; S[VY] = 0; S[JUMPED] = 0; say('bump', S[X], by0) } }
    }
    if (S[THROUGH] >= 0) { const y = supportY(bodies[S[THROUGH]], S[X]); if (y < -1e8 || S[Y] < y - .3 || S[GROUND] >= 0) S[THROUGH] = -1 }
    // remember firm ground
    const g = S[GROUND] >= 0 ? bodies[S[GROUND]] : null
    if (g && !g.live && !g.bounce && !g.hot && S[SAFE] < 60) { S[STILL]++; if (S[STILL] > 14 && supportY(g, S[X] - .6, .01) > S[Y] - .3 && supportY(g, S[X] + .6, .01) > S[Y] - .3) { S[SX] = S[X]; S[SY] = S[Y] } } else S[STILL] = 0
    finish(keys)
  }
  function finish(keys) {
    if (S[Y] < (level.fall ?? -6)) sim.fall()
    for (const e of live) if (S[MODE] === PLAY) e.K.touch?.(e, sim, S[T], keys)
    if (!sim.quiet && S[MODE] === PLAY) for (let k = near2(S[X] - 1.1); k < order.length; k++) { const i = order[k], q = jewels[i]; if (q[0] > S[X] + 1.1) break; if (!taken[i] && Math.abs(q[1] - S[Y] - .65) < 1.05 && Math.abs(q[0] - S[X]) < .85) { taken[i] = 1; sim.got++; say('jewel', q[0], q[1], i) } }
    // posts
    if (S[MODE] === PLAY) for (let i = S[POST] + 1; i < level.posts.length; i++) { const p = level.posts[i]; if (Math.abs(p[0] - S[X]) < 1.1 && S[Y] > p[1] - 1 && S[Y] < p[1] + 3.2) { S[POST] = i; S[DENTS] = 0; S[CHARGE] = 1; say('post', p[0], p[1], i) } }
    const G = level.goal; if (G && !level.boss && Math.abs(G[0] - S[X]) < 1.3 && S[Y] > G[1] - 1.4 && S[Y] < G[1] + 2.6) sim.win()
  }
  const near2 = x => { let a = 0, b = order.length; while (a < b) { const m = a + b >> 1; jewels[order[m]][0] < x ? a = m + 1 : b = m } return a }
  // is the beak or the falling body striking this box now?
  sim.strikes = (x0, y0, x1, y1) => { if (S[DV] > 8 && S[X] + .5 > x0 && S[X] - .5 < x1 && S[Y] < y1 + .25 && S[Y] > y0 - .6) return 2
    if (S[PK] > 0 && S[PK] <= PECK.hit) { const a = S[X] + S[FACE] * .1, b = S[X] + S[FACE] * PECK.reach; if (Math.max(a, b) > x0 && Math.min(a, b) < x1 && S[Y] + 1.15 > y0 && S[Y] + .15 < y1) return 1 } return 0 }
  wake(); pose(); return sim
}
