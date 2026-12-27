// Everything in a level that moves or reacts. Each kind says how to set itself up, where it is at a moment, and what it does to the wren.
import { HZ, DT, JUMP, DIVE, PECK } from './tune.js'
import { H } from './sim.js'
const { X, Y, VX, VY, FACE, PK, CHARGE, FLAPS, DENTS, SAFE, FEATHERS, WIND, GROUND, T: TT } = { X: 1, Y: 2, VX: 3, VY: 4, FACE: 5, PK: 12, GROUND: 6, FLAPS: 10, CHARGE: 11, SAFE: 14, DENTS: 15, FEATHERS: 26, WIND: 27, T: 0 }
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = t => t * t * (3 - 2 * t), mod = (a, b) => (a % b + b) % b
export const slotsAgree = () => H.X === X && H.Y === Y && H.VX === VX && H.VY === VY && H.FACE === FACE && H.PECK === PK && H.GROUND === GROUND && H.FLAPS === FLAPS && H.CHARGE === CHARGE && H.SAFE === SAFE && H.DENTS === DENTS && H.FEATHERS === FEATHERS && H.WIND === WIND

// a prop's own boxes or outline, as moving bodies
const shape = (e, sim, o = {}) => { if (e.hit === 'solid') for (const q of e.solid) e.bodies.push(sim.body({ box: true, x0: q[0], y0: q[1], x1: q[2], y1: q[3], ...o })); else if (e.hit === 'top') e.bodies.push(sim.body({ pts: e.top, ...o })) }
const put = (e, x, y, a = 0) => { for (const b of e.bodies) { b.x = x; b.y = y; b.a = a } }
// what happens between the wren and a toy whose box this is
const clash = (sim, x0, y0, x1, y1) => { const S = sim.S, k = sim.strikes(x0, y0, x1, y1); if (k) return k === 2 ? 'dive' : 'peck'; if (!sim.hits(x0, y0, x1, y1, .12)) return null; return S[VY] < -1 && S[Y] > y1 - .55 ? 'stomp' : 'touch' }
const spotOf = pts => { let s = 0; const c = [0]; for (let i = 1; i < pts.length; i++) c.push(s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return c }
export const onLine = (pts, cum, d) => { let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const w = cum[i] - cum[i - 1], t = w ? clamp((d - cum[i - 1]) / w, 0, 1) : 0; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t, i, t] }
const span = (e, pts, m = 30) => { const x = pts.map(p => p[0]); e.from = Math.min(...x) - m; e.to = Math.max(...x) + m }
// on for `on` seconds, off for `off` seconds; how far through the present half
export const cycle = (e, T) => { if (!e.off) return { on: true, t: 1e3, left: 1e3 }; const p = mod(T / HZ + (e.phase ?? 0), e.on + e.off); return p < e.on ? { on: true, t: p, left: e.on - p } : { on: false, t: p - e.on, left: e.on + e.off - p } }

const toy = { // the shared life of a small walking toy: slots o = dead since, o+1 = stunned for
  struck(e, sim, k, x, y, h) { const S = sim.S, o = e.o; if (!k) return
    if (k === 'peck' || k === 'dive') { S[o] = S[TT]; sim.say('pop', x, y + h / 2, e.i); if (k === 'dive') sim.bounce(DIVE.bounce) }
    else if (k === 'stomp') { sim.bounce(JUMP.bounce); S[o + 1] = 380; sim.say('stun', x, y + h, e.i) }
    else if (!S[o + 1]) sim.dent(x) } }

export const KINDS = {
  // a prop that travels. path of points; speed; wait at the ends; loop; ride (moves only while stood on); signal (moves when a screw has been turned)
  mover: {
    make(e, sim) { e.path ??= [[e.x, e.y], [e.x, e.y]]; e.cum = spotOf(e.path); const len = e.cum.at(-1); e.speed ??= 3; e.wait ??= .6; e.leg = len / e.speed; e.cyc = e.loop ? e.leg : 2 * (e.leg + e.wait); e.p = e.o; sim.slot(0); sim.slot(0); if (e.signal) e.sg = sim.signal(e.signal); span(e, e.path); shape(e, sim, { slip: e.slip, bounce: e.bounce }); e.still = !e.ride && !e.signal },
    tick(e, sim) { if (e.still) return; const S = sim.S, o = e.o
      if (e.signal) { const v = S[e.sg] ? 1 : e.stay ? 0 : -1, was = S[o]; S[o] = clamp(S[o] + v * DT, 0, e.leg); if (was === 0 && S[o] > 0) sim.say('gate', e.path[0][0], e.path[0][1]) }
      else { const up = sim.standing()?.ent === e; if (up) S[o + 1] = 0; else S[o + 1]++; S[o] = clamp(S[o] + (up ? DT : S[o + 1] > 150 ? -DT : 0), 0, e.leg) } },
    at(e, sim, T) { let d; if (!e.still) d = ease(sim.S[e.o] / (e.leg || 1)) * e.cum.at(-1); else { const t = mod(T / HZ + (e.phase ?? 0), e.cyc); d = e.loop ? t * e.speed : (t < e.leg ? ease(t / e.leg) : t < e.leg + e.wait ? 1 : t < 2 * e.leg + e.wait ? 1 - ease((t - e.leg - e.wait) / e.leg) : 0) * e.cum.at(-1) } return onLine(e.path, e.cum, d) },
    pose(e, sim, T) { const p = this.at(e, sim, T); e.px = p[0]; e.py = p[1]; put(e, p[0], p[1]) },
  },
  // a ruler on a pivot
  seesaw: {
    make(e, sim) { sim.slot(e.rest ?? 0); sim.slot(0); e.half ??= 3; e.max ??= .38; e.stiff ??= .5; e.bodies.push(sim.body({ pts: [[-e.half, 0], [e.half, 0]], slip: e.slip })) },
    tick(e, sim) { const S = sim.S, o = e.o, on = sim.standing()?.ent === e, d = on ? clamp((S[X] - e.x) / e.half, -1, 1) : 0; S[o + 1] += (-d * 9 * (e.swing ?? 1) - (S[o] - (e.rest ?? 0)) * (on ? .4 : e.stiff * 6) - S[o + 1] * 3.2) * DT; S[o] += S[o + 1] * DT; if (Math.abs(S[o]) > e.max) { S[o] = Math.sign(S[o]) * e.max; S[o + 1] *= -.18 } },
    land(e, sim, dive) { const S = sim.S; S[e.o + 1] -= clamp((S[X] - e.x) / e.half, -1, 1) * (dive ? 5 : 1.6); return false },
    pose(e, sim) { put(e, e.x, e.y, sim.S[e.o]) },
  },
  // a biscuit that gives way
  crumble: {
    make(e, sim) { sim.slot(0); e.hold ??= .55; e.gone ??= 2.6; shape(e, sim) },
    tick(e, sim) { const S = sim.S, o = e.o; if (S[o]) { S[o]++; if (S[o] === Math.round(e.hold * HZ) + 1) sim.say('crumble', e.x, e.y, e.i); if (S[o] > (e.hold + e.gone) * HZ) { if (e.hit === 'solid' && this.under(e, S)) S[o]--; else { S[o] = 0; sim.say('mend', e.x, e.y, e.i) } } } else if (sim.standing()?.ent === e) { S[o] = 1; sim.say('crack', e.x, e.y, e.i) } },
    under(e, S) { return e.solid.some(q => { const m = S[Y] < e.y + q[1] - .02 ? 1.6 : -.6; return S[X] > e.x + q[0] - m && S[X] < e.x + q[2] + m && S[Y] < e.y + q[3] && S[Y] > e.y + q[1] - 9 }) }, // never mend over her head and shut her in
    again(e, sim) { if (e.hit !== 'solid' || !this.under(e, sim.S)) sim.S[e.o] = 0 }, // whole again when she is put back
    pose(e, sim) { put(e, e.x, e.y); const on = sim.S[e.o] <= e.hold * HZ; for (const b of e.bodies) b.on = on },
  },
  spring: {
    make(e, sim) { sim.slot(-1e4); e.power ??= 25; e.bodies.push(sim.body({ pts: [[-.72, 1.15], [.72, 1.15]] })) },
    land(e, sim, dive) { const S = sim.S; S[e.o] = S[TT]; sim.bounce(e.power * (dive ? 1.12 : 1)); if (e.push) S[VX] = e.push; sim.say('spring', e.x, e.y + 1, e.i); return true },
    pose(e) { put(e, e.x, e.y) },
  },
  // a mousetrap: a moment after you step on it, it shuts
  trap: {
    make(e, sim) { sim.slot(0); e.delay ??= .42; e.rearm ??= 3.4; e.bodies.push(sim.body({ box: true, x0: -1, y0: 0, x1: 1, y1: .22 })) },
    tick(e, sim) { const S = sim.S, o = e.o, k = Math.round(e.delay * HZ); if (S[o]) { S[o]++; if (S[o] === k) { sim.say('trap', e.x, e.y, e.i); if (sim.hits(e.x - 1, e.y, e.x + 1, e.y + 1.05)) sim.dent(e.x + (S[X] > e.x ? -1 : 1)) } if (S[o] > k + e.rearm * HZ) { S[o] = 0; sim.say('rearm', e.x, e.y, e.i) } } else if (sim.standing()?.ent === e) { S[o] = 1; sim.say('trip', e.x, e.y, e.i) } },
    pose(e) { put(e, e.x, e.y) },
  },
  beetle: {
    make(e, sim) { sim.slot(0); sim.slot(0); sim.slot(e.x); sim.slot(e.dir ?? -1); e.a ??= e.x - 3; e.b ??= e.x + 3; e.speed ??= 2.3 },
    tick(e, sim) { const S = sim.S, o = e.o; if (S[o]) return; if (S[o + 1] > 0) { S[o + 1]--; return } S[o + 2] += S[o + 3] * e.speed * DT; if (S[o + 2] < e.a) { S[o + 2] = e.a; S[o + 3] = 1 } if (S[o + 2] > e.b) { S[o + 2] = e.b; S[o + 3] = -1 } },
    touch(e, sim) { const S = sim.S, x = S[e.o + 2]; if (!S[e.o]) toy.struck(e, sim, clash(sim, x - .72, e.y, x + .72, e.y + .85), x, e.y, .85) },
    shock(e, sim) { const S = sim.S; if (!S[e.o] && Math.abs(S[X] - S[e.o + 2]) < 2 && Math.abs(S[Y] - e.y) < .6) { S[e.o + 1] = 380; sim.say('stun', S[e.o + 2], e.y + .8, e.i) } },
  },
  frog: {
    make(e, sim) { sim.slot(0); sim.slot(0); sim.slot(e.x); sim.slot(e.y); sim.slot(0); sim.slot(e.dir ?? -1); sim.slot(60); e.a ??= e.x - 4; e.b ??= e.x + 4; e.every ??= 1.1; e.hop ??= 12.5; e.reach ??= 4.6 },
    tick(e, sim) { const S = sim.S, o = e.o; if (S[o]) return; if (S[o + 1] > 0) { S[o + 1]--; if (S[o + 3] > e.y) { S[o + 4] -= 44 * DT; S[o + 3] = Math.max(e.y, S[o + 3] + S[o + 4] * DT) } return }
      if (S[o + 3] > e.y || S[o + 4] > 0) { S[o + 4] -= 44 * DT; S[o + 3] += S[o + 4] * DT; S[o + 2] = clamp(S[o + 2] + S[o + 5] * e.reach * DT, e.a, e.b); if (S[o + 3] <= e.y) { S[o + 3] = e.y; S[o + 4] = 0; S[o + 6] = e.every * HZ; sim.say('frog_land', S[o + 2], e.y, e.i) } }
      else { const d = S[X] - S[o + 2]; if (S[o + 6] > 0) S[o + 6]--; else if (Math.abs(d) < 13) { S[o + 5] = S[o + 2] <= e.a + .1 ? 1 : S[o + 2] >= e.b - .1 ? -1 : Math.sign(d) || 1; S[o + 4] = e.hop; sim.say('frog_jump', S[o + 2], e.y, e.i) } } },
    touch(e, sim) { const S = sim.S, x = S[e.o + 2], y = S[e.o + 3]; if (!S[e.o]) toy.struck(e, sim, clash(sim, x - .62, y, x + .62, y + .85), x, y, .85) },
    shock(e, sim) { const S = sim.S; if (!S[e.o] && Math.abs(S[X] - S[e.o + 2]) < 2 && S[e.o + 3] - S[Y] < .4) { S[e.o + 1] = 380; sim.say('stun', S[e.o + 2], e.y + .8, e.i) } },
  },
  // hangs on a thread from (x, y), goes down `len` and up again
  spider: {
    make(e, sim) { sim.slot(0); sim.slot(0); e.len ??= 5; e.period ??= 3.2 },
    at(e, T) { return e.y - e.len * (.5 - .5 * Math.cos(TAU * (T / HZ / e.period + (e.phase ?? 0)))) },
    tick(e, sim) { const S = sim.S; if (S[e.o + 1] > 0) S[e.o + 1]-- },
    touch(e, sim, T) { const S = sim.S; if (S[e.o]) return; const y = this.at(e, T); toy.struck(e, sim, clash(sim, e.x - .8, y - .55, e.x + .8, y + .55), e.x, y - .55, 1.1) },
  },
  moth: {
    make(e, sim) { sim.slot(0); sim.slot(0); sim.slot(0); sim.slot(0); e.rx ??= 3; e.ry ??= 1.2; e.period ??= 4 },
    at(e, sim, T) { const a = TAU * (T / HZ / e.period + (e.phase ?? 0)), S = sim.S; return [e.x + e.rx * Math.sin(a) + S[e.o + 2], e.y + e.ry * Math.sin(2 * a + .6) + .25 * Math.sin(a * 5.3) + S[e.o + 3]] },
    tick(e, sim, T) { const S = sim.S, o = e.o; if (S[o]) return; if (S[o + 1] > 0) S[o + 1]--; const near = Math.abs(S[X] - e.x) < 9 && Math.abs(S[Y] - e.y) < 7 && !S[o + 1]; const gx = near ? clamp((S[X] - e.x) * .5, -2.4, 2.4) : 0, gy = near ? clamp((S[Y] + .6 - e.y) * .5, -1.8, 1.8) : 0; S[o + 2] += (gx - S[o + 2]) * .9 * DT; S[o + 3] += (gy - S[o + 3]) * .9 * DT },
    touch(e, sim, T) { const S = sim.S; if (S[e.o]) return; const [x, y] = this.at(e, sim, T); toy.struck(e, sim, clash(sim, x - .7, y - .4, x + .7, y + .45), x, y - .4, .85) },
  },
  // glass marbles let go one after another along a path; steep falls speed up
  marbles: {
    make(e) { e.r ??= .45; e.speed ??= 6; e.every ??= 2.6; e.tm = [0]; for (let i = 1; i < e.path.length; i++) { const dx = Math.abs(e.path[i][0] - e.path[i - 1][0]), dy = e.path[i][1] - e.path[i - 1][1]; e.tm.push(e.tm[i - 1] + (dy < 0 && -dy > 2 * dx ? Math.sqrt(-2 * dy / 46) : Math.hypot(dx, dy) / e.speed)) } e.total = e.tm.at(-1); e.count = Math.ceil(e.total / e.every) + 1; span(e, e.path) },
    // the k-th marble on its way at this moment: [x, y, distance rolled] or null
    at(e, T, k) { const t = T / HZ + (e.phase ?? 0), born = Math.floor(t / e.every) - k, age = t - born * e.every; if (age > e.total || age < 0) return null; let i = 1; while (i < e.tm.length - 1 && e.tm[i] < age) i++; const a = e.path[i - 1], b = e.path[i], u = (age - e.tm[i - 1]) / (e.tm[i] - e.tm[i - 1] || 1), fall = b[1] < a[1] && a[1] - b[1] > 2 * Math.abs(b[0] - a[0]); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * (fall ? u * u : u), born, i] },
    touch(e, sim, T) { const S = sim.S; for (let k = 0; k < e.count; k++) { const p = this.at(e, T, k); if (!p) continue; const c = clash(sim, p[0] - e.r, p[1], p[0] + e.r, p[1] + e.r * 2); if (c === 'stomp' || c === 'dive') { sim.bounce(13.5); sim.say('marble', p[0], p[1] + .5) } else if (c === 'touch') sim.dent(p[0]) } },
  },
  // water drops: they knock you down and wet the spring for a moment
  drip: {
    make(e) { e.every ??= 1.9; e.bottom ??= e.y - 12; e.fallT = Math.sqrt(2 * (e.y - e.bottom) / 44) },
    at(e, T) { const t = mod(T / HZ + (e.phase ?? 0), e.every), g = t - .55; if (g < 0) return { y: e.y, grow: t / .55 }; if (g > e.fallT) return { y: e.bottom, gone: g - e.fallT }; return { y: e.y - 22 * g * g, falling: true } },
    touch(e, sim, T) { const d = this.at(e, T), S = sim.S; if (d.falling && sim.hits(e.x - .22, d.y - .3, e.x + .22, d.y + .3) && S[SAFE] < 1) { S[CHARGE] = 0; S[FLAPS] = 0; S[VY] = Math.min(S[VY], -5); S[SAFE] = 24; sim.say('soak', e.x, d.y) } },
  },
  burner: {
    make(e, sim) { e.on ??= 2; e.off ??= 2.4; e.half ??= 1.8; e.bodies.push(sim.body({ box: true, x0: -e.half, y0: 0, x1: e.half, y1: e.high ?? .3, hot: true })) },
    heat(e, T) { const c = cycle(e, T); return c.on ? Math.min(1, .55 + c.t * 1.8) : Math.max(c.left < .8 ? (.8 - c.left) * .55 : 0, 1 - c.t * 2.4) },
    hot(e, T) { return cycle(e, T).on },
    touch(e, sim, T) { const S = sim.S; if (this.hot(e, T) && sim.standing()?.ent === e) { if (sim.dent(e.x + (S[X] > e.x ? -1 : 1))) { S[VY] = 14; sim.say('sizzle', S[X], S[Y]) } } },
    pose(e) { put(e, e.x, e.y) },
  },
  // rising warm air: hold the wings open to be carried. box x0..x1, y0..y1
  draft: {
    make(e) { e.power ??= 8; e.on ??= 1; e.off ??= 0; e.x = (e.x0 + e.x1) / 2; e.y = e.y0; e.from = e.x0 - 30; e.to = e.x1 + 30 },
    blowing(e, T) { return cycle(e, T).on },
    lift(e, sim, T, open) { const S = sim.S; return open && S[X] > e.x0 && S[X] < e.x1 && S[Y] > e.y0 - .5 && S[Y] < e.y1 && this.blowing(e, T) ? e.power * Math.min(1, (e.y1 - S[Y]) / 1.5 + .12) : 0 },
  },
  wind: {
    make(e) { e.on ??= 1; e.off ??= 0; e.x = (e.x0 + e.x1) / 2; e.y = e.y0; e.from = e.x0 - 30; e.to = e.x1 + 30 },
    tick(e, sim, T) { const S = sim.S; if (S[X] > e.x0 && S[X] < e.x1 && S[Y] > e.y0 && S[Y] < e.y1 && cycle(e, T).on) S[WIND] += e.fx * (S[GROUND] < 0 ? 1 : 0) },
  },
  // hangs from (x, y); ride: a shelf to stand on at its foot; otherwise it knocks you
  pendulum: {
    make(e, sim) { e.len ??= 8; e.amp ??= .6; e.period ??= 3; e.r ??= 1; if (e.ride) e.bodies.push(sim.body(e.half ? { box: true, x0: -e.half, y0: -(e.thick ?? .5), x1: e.half, y1: 0 } : { pts: [[-e.r * .8, 0], [e.r * .8, 0]] })); e.from = e.x - e.len - 30; e.to = e.x + e.len + 30 },
    angle(e, T) { return e.amp * Math.sin(TAU * (T / HZ / e.period + (e.phase ?? 0))) },
    pose(e, sim, T) { const a = e.angle = this.angle(e, T); e.bx = e.x + e.len * Math.sin(a); e.by = e.y - e.len * Math.cos(a); put(e, e.bx, e.by + (e.deck ?? 0)) },
    touch(e, sim, T) { if (e.ride) return; const S = sim.S, dx = S[X] - e.bx, dy = S[Y] + .62 - e.by; if (dx * dx + dy * dy < (e.r + .45) ** 2) sim.dent(e.bx) },
  },
  // a clock wheel to run on; turn: turns per second (positive is anticlockwise); tick: moves in steps like a real clock
  gear: {
    make(e, sim) { e.r ??= 3; e.turn ??= .05; if (!e.ghost) e.bodies.push(sim.body({ r: e.r, x: e.x, y: e.y })); e.from = e.x - e.r - 30; e.to = e.x + e.r + 30 },
    angle(e, T) { const t = T / HZ + (e.phase ?? 0), a = e.a0 ?? 0; if (!e.tick) return a + TAU * e.turn * t; const k = Math.floor(t / e.tick), u = clamp((t / e.tick - k) / .28, 0, 1); return a + TAU * e.turn * e.tick * (k + ease(u)) },
    pose(e, sim, T) { e.angle = this.angle(e, T); const b = e.bodies[0]; if (!b) return; b.x = e.x; b.y = e.y; b.spin = (e.angle - this.angle(e, T - 1)) * HZ },
  },
  // peck it `turns` times and its signal goes on
  screw: {
    make(e, sim) { sim.slot(0); sim.slot(0); e.turns ??= 3; e.sg = sim.signal(e.id) },
    touch(e, sim) { const S = sim.S, o = e.o; if (S[o + 1] > 0) { S[o + 1]--; return } const k = S[o] < e.turns ? sim.strikes(e.x - .5, e.y - .5, e.x + .5, e.y + .5) : 0; if (k) { if (k === 1) { S[PK] = Math.max(S[PK], PECK.go + 1); S[VX] = -S[FACE] * 2 } /* the beak bites: no lunge past the screw */ S[o]++; S[o + 1] = 26; const done = S[o] >= e.turns; if (done) S[e.sg] = 1; sim.say('screw', e.x, e.y, done ? 1 : 0) } },
  },
  // a pad that keeps its signal on while something stands on it, and `hold` seconds after
  pad: {
    make(e, sim) { sim.slot(0); e.hold ??= .1; e.sg = sim.signal(e.id); e.bodies.push(sim.body({ box: true, x0: -(e.half ?? .9), y0: 0, x1: e.half ?? .9, y1: .2 })) },
    tick(e, sim) { const S = sim.S; if (sim.standing()?.ent === e) { if (!S[e.o]) sim.say('pad', e.x, e.y); S[e.o] = Math.round(e.hold * HZ) + 1 } else if (S[e.o] > 0) S[e.o]--; S[e.sg] = S[e.o] > 0 ? 1 : 0 },
    pose(e) { put(e, e.x, e.y) },
  },
  // something that breaks when struck; may hold jewels
  box: {
    make(e, sim) { sim.slot(0); e.half ??= .55; e.high ??= .8; e.bodies.push(sim.body({ box: true, x0: -e.half, y0: 0, x1: e.half, y1: e.high })) },
    touch(e, sim) { const S = sim.S; if (S[e.o]) return; const k = sim.strikes(e.x - e.half, e.y, e.x + e.half, e.y + e.high); if (k) { S[e.o] = S[TT]; e.bodies[0].on = false; if (S[GROUND] === e.bodies[0].i) S[GROUND] = -1; if (k === 2) sim.bounce(11); if (!sim.quiet && e.n) sim.got += e.n; sim.say('break', e.x, e.y + e.high / 2, e.i) } },
    land(e, sim, dive) { if (!dive) return false; this.touch(e, sim); return true },
    pose(e, sim) { put(e, e.x, e.y); e.bodies[0].on = !sim.S[e.o] },
  },
  feather: { make(e, sim) { sim.slot(0) }, touch(e, sim) { const S = sim.S; if (!S[e.o] && sim.hits(e.x - .55, e.y - .55, e.x + .55, e.y + .55)) { S[e.o] = 1; S[FEATHERS] = S[FEATHERS] | 1 << e.n; sim.say('feather', e.x, e.y, e.n) } } },
  sparekey: { make(e, sim) { sim.slot(0) }, touch(e, sim) { const S = sim.S; if (!S[e.o] && S[DENTS] > 0 && sim.hits(e.x - .5, e.y - .5, e.x + .5, e.y + .5)) { S[e.o] = 1; S[DENTS]--; sim.say('mended', e.x, e.y) } }, again(e, sim, x, y, spent) { if (spent) sim.S[e.o] = 0 } },
  water: { make(e) { e.x = (e.x0 + e.x1) / 2; e.from = e.x0 - 30; e.to = e.x1 + 30 }, touch(e, sim) { const S = sim.S; if (S[X] > e.x0 && S[X] < e.x1 && S[Y] < e.y - .55 && S[Y] > e.y - 4) { sim.say('splash', S[X], e.y); sim.fall() } } },
  // something large that follows you along a path: the floor sweeper, or the rat
  chaser: {
    make(e, sim) { sim.slot(0); sim.slot(0); e.cum = spotOf(e.path); e.speed ??= 7.2; e.lead ??= 12; e.high ??= 2; e.reach ??= e.skin === 'rat' ? 2.3 : 3.5; e.trigger ??= e.path[0][0] + e.lead; e.from = e.path[0][0] - 60; e.to = e.path.at(-1)[0] + 60; [e.x, e.y] = e.path[0]; e.stop ??= e.cum.at(-1) },
    tick(e, sim) { const S = sim.S, o = e.o; if (!S[o]) { if (S[X] > e.trigger) { S[o] = 1; sim.say('chase', e.path[0][0], e.path[0][1], e.i) } return } if (S[o] === 2) return; const gap = S[X] - e.x, v = e.speed * (gap > e.lead * 1.5 ? 1.7 : gap > e.lead ? 1.2 : gap < 5.5 ? .93 : 1); S[o + 1] = Math.min(e.stop, S[o + 1] + v * DT); if (S[o + 1] >= e.stop) { S[o] = 2; sim.say('chase_end', e.x, e.y, e.i) } },
    pose(e, sim) { const p = onLine(e.path, e.cum, sim.S[e.o + 1]); e.x = p[0]; e.y = p[1]; e.seg = p[2] },
    touch(e, sim) { const S = sim.S; if (S[e.o] === 1 && S[X] < e.x + e.reach && S[X] > e.x - e.reach * 1.6 && S[Y] < e.y + e.high && S[Y] > e.y - 3) { sim.say('caught', e.x, e.y, e.i); sim.fall() } },
    again(e, sim, x) { const S = sim.S; if (!S[e.o] || S[e.o] === 2 && x > onLine(e.path, e.cum, e.stop)[0] - e.lead) return; S[e.o] = 1; let d = 0; for (let k = 0; k <= 400; k++) { const q = e.cum.at(-1) * k / 400; if (onLine(e.path, e.cum, q)[0] <= x - e.lead) d = q; else break } S[e.o + 1] = d; if (x < e.trigger) S[e.o] = 0; this.pose(e, sim) },
  },
  // the rat bolting along its run: it warns, then comes through
  ratrun: {
    make(e, sim) { sim.slot(0); e.warn ??= 1; e.speed ??= 18; e.rest ??= 2.4; e.y ??= 0; e.dir ??= -1; e.x = (e.x0 + e.x1) / 2; e.a ??= e.x0; e.b ??= e.x1; e.from = e.x0 - 34; e.to = e.x1 + 34; e.run = (e.x1 - e.x0) / e.speed },
    at(e, S) { const t = S[e.o] / HZ - e.warn; return S[e.o] && t >= 0 && t <= e.run ? (e.dir < 0 ? e.x1 - t * e.speed : e.x0 + t * e.speed) : null },
    tick(e, sim) { const S = sim.S, o = e.o; if (!S[o]) { if (S[X] > e.a && S[X] < e.b) { S[o] = 1; sim.say('rat_warn', e.dir < 0 ? e.x1 : e.x0, e.y, e.i) } } else { S[o]++; if (S[o] === Math.round(e.warn * HZ)) sim.say('rat_run', e.dir < 0 ? e.x1 : e.x0, e.y, e.i); if (S[o] > (e.warn + e.run + e.rest) * HZ) S[o] = 0 } },
    touch(e, sim) { const x = this.at(e, sim.S); if (x !== null && sim.hits(x - 2.4, e.y, x + 2.4, e.y + 1.7)) sim.dent(x) },
  },
  // the wooden Cuckoo. o: hits left, state, time in state, door, target x, head x, head y, turn count, dir
  cuckoo: {
    make(e, sim) { for (const v of [6, 0, 0, 1, e.x, e.x, e.y + 10, 0, 1]) sim.slot(v); e.half ??= 12; e.doors ??= [[-8.5, 8], [0, 9.6], [8.5, 8]]; e.trigger ??= e.x - e.half + 1; e.from = e.x - 60; e.to = e.x + 60; e.sg = sim.signal(e.id ?? 'clock') },
    door(e, S) { const d = e.doors[S[e.o + 3]]; return [e.x + d[0], e.y + d[1]] },
    phase(S, o) { return S[o] > 4 ? 0 : S[o] > 2 ? 1 : 2 },
    go(e, S, st) { S[e.o + 1] = st; S[e.o + 2] = 0 },
    tick(e, sim) { const S = sim.S, o = e.o, st = S[o + 1], p = this.phase(S, o); let t = ++S[o + 2]; const [dx, dy] = this.door(e, S), call = [130, 116, 108][p], lunge = [42, 40, 38][p], stuck = [210, 190, 172][p]
      if (st === 0) { if (S[X] > e.trigger) { this.go(e, S, 1); sim.say('boss', e.x, e.y, S[o]) } }
      else if (st === 1) { if (t === 1) { S[o + 7]++; const r = (S[o + 7] * 7 + S[o] * 5 + Math.floor(Math.abs(S[X] * 3))) % 3; S[o + 3] = r } [S[o + 5], S[o + 6]] = this.door(e, S); if (t > [110, 80, 58][p]) { const dash = p > 0 && S[o + 7] % (4 - p) === 0; this.go(e, S, dash ? 8 : 2); sim.say(dash ? 'cuckoo_dash' : 'cuckoo_call', S[o + 5], S[o + 6], p) } }
      else if (st === 2) { S[o + 5] = dx; S[o + 6] = dy + Math.sin(t * .12) * .12; if (t < call - 30) S[o + 4] = clamp(S[X] + S[VX] * .12, e.x - e.half + 1, e.x + e.half - 1); if (t > call) { this.go(e, S, 3); sim.say('cuckoo_lunge', dx, dy) } }
      else if (st === 3) { const u = Math.min(1, t / lunge), q = u * u; S[o + 5] = dx + (S[o + 4] - dx) * q; S[o + 6] = dy + (e.y + .7 - dy) * q; if (t >= lunge) { this.go(e, S, 4); sim.say('cuckoo_stuck', S[o + 5], e.y, p); if (p > 0 && S[GROUND] >= 0 && S[Y] < e.y + .3 && Math.abs(S[X] - S[o + 5]) < 2.5) sim.dent(S[o + 5]) } }
      else if (st === 4) { if (t > stuck) this.go(e, S, 5) }
      else if (st === 5 || st === 6) { const n = st === 5 ? 60 : 84, u = ease(Math.min(1, Math.max(0, (t - (st === 6 ? 30 : 0)) / (n - (st === 6 ? 30 : 0))))); if (t === 1) { S[o + 4] = S[o + 5]; S[o + 8] = S[o + 6] } S[o + 5] = S[o + 4] + (dx - S[o + 4]) * u; S[o + 6] = S[o + 8] + (dy - S[o + 8]) * u; if (t >= n) this.go(e, S, 1) }
      else if (st === 8) { const n = [0, 240, 226][p], side = S[X] > e.x ? 1 : -1; if (t === 1) S[o + 8] = [-1, side, 1][S[o + 3]]; const s = S[o + 8], a = e.x + s * (e.half + 7), b = e.x - s * (e.half + 7), u = clamp((t - 80) / (n - 80), 0, 1); if (t < 80) { S[o + 5] = a - s * 4.4 * ease(clamp(t / 24, 0, 1)) * (1 - ease(clamp((t - 56) / 24, 0, 1))); S[o + 6] = e.y + 1.35 } else { S[o + 5] = a + (b - a) * u; S[o + 6] = e.y + 1.3 + Math.sin(u * 9) * .12 } if (t === 80) sim.say('cuckoo_lunge', a, e.y + 2); if (t >= n) this.go(e, S, 1) }
      else if (st === 7) { if (t === 1) sim.say('boss_done', S[o + 5], S[o + 6]); if (t === 130) { S[e.sg] = 1 } } },
    touch(e, sim) { const S = sim.S, o = e.o, st = S[o + 1], x = S[o + 5], y = S[o + 6]; if (st !== 7 && S[GROUND] >= 0 && Math.abs(S[X] - e.goal[0]) < 1.6 && Math.abs(S[Y] - e.goal[1]) < 2.4 && S[TT] % 360 === 0) sim.say('held', x, y); if (st === 7) { if (S[o + 2] > 200 && Math.abs(S[X] - e.goal[0]) < 1.6 && Math.abs(S[Y] - e.goal[1]) < 2.4) sim.win(); return } if (st < 2 || st === 5 || st === 6) return
      if (st === 4 || st === 8) { const k = sim.strikes(x - 1.5, y - 1, x + 1.5, y + 1.5); if (k === 2 || (k === 1 && st === 4)) { S[o]--; sim.say('cuckoo_hit', x, y + .5, S[o]); this.go(e, S, S[o] <= 0 ? 7 : 6); if (S[o] > 0 && S[o] % 2 === 0) sim.say('phase', e.x, e.y, S[o]); sim.bounce(k === 2 ? DIVE.bounce : 10); S[VX] = (S[X] > x ? 1 : -1) * 6; S[SAFE] = Math.max(S[SAFE], 60); return } }
      if ((st === 3 || st === 8) && sim.hits(x - 1.2, y - .9, x + 1.2, y + .95, .1)) sim.dent(x) },
    again(e, sim, x, y, spent) { const S = sim.S, o = e.o; if (!spent || S[o + 1] === 7) return; S[o] = S[o] > 4 ? 6 : S[o] > 2 ? 4 : 2; S[o + 1] = S[X] > e.trigger ? 1 : 0; S[o + 2] = 0 },
  },
}
