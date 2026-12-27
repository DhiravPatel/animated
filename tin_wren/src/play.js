// One visit to a level: the rules run at their own fixed pace, the pictures follow.
import * as THREE from 'three'
import { createSim, H, FELL, WON } from './sim/sim.js'
import { HZ, DT, GIVE } from './sim/tune.js'
import { build, warm } from './view/scene.js'
import { dressThings } from './view/cast.js'
import { cast } from './view/load.js'
import { makeWren } from './view/wren.js'
import { U, BALLS, LAMPS } from './view/stage.js'
import { buttons, words, release } from './input.js'
import * as snd from './sound.js'
import { save } from './store.js'
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v, near = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)), ease = t => t * t * (3 - 2 * t)
const S_WON = v => v.S[H.MODE] === WON
const STEPS = { soil: 'step_soil', turf: 'step_soil', paving: 'step_stone', counter: 'step_stone', lino: 'step_stone', hob: 'step_stone' }, BALL = { beetle: .5, frog: .5, spider: .55, moth: .4, box: .55, spring: .6, chaser: 1.7, sparekey: .3 }
const CHIPS = { matchbox: ['#b08a5a', '#8a2f22', '#d8c08a'], sugar: ['#f3ede2', '#fffaf0'], clod: ['#5a4632', '#73593e', '#48382a'], tin: ['#a9a49a', '#8c6a3a', '#6f2a22'], crumb: ['#c08a4c', '#d6a86b', '#8e5a2c'] }
// a run is kept as pairs: buttons, and for how many steps
const pack = r => r.map(([k, n]) => k.toString(36) + '.' + n.toString(36)).join(','), unpack = s => s.split(',').map(q => q.split('.').map(v => parseInt(v, 36)))
const mark = l => [l.things.length, l.props.length, l.x1, l.total].join('-') // a level that has changed since does not get the old ghost
// the ghost bird is made once, behind the first curtain, so that racing it never has to wait for anything; her paint may come later
let shadow = null; const tin = () => shadow ? null : makeWren().then(w => { w.paint('tin').catch(() => {}); w.group.traverse(n => { if (n.isMesh) { n.castShadow = false; n.renderOrder = 6; const m = n.material; m.transparent = true; m.opacity = .3; m.depthWrite = false } }); w.group.visible = false; shadow = w })
function ghostOf(level) { const g = save.levels[level.id]?.ghost; if (!shadow || !save.set.ghost || !g || g.mark !== mark(level)) return null; const sim = createSim(level, { quiet: true, dents: g.dents }); return { w: shadow, sim, B: sim.S.slice(), run: g.run, keys: unpack(g.run), at: 0, n: 0, start: sim.S.slice() } }
const pause = () => new Promise(r => document.hidden ? setTimeout(r, 16) : requestAnimationFrame(() => r()))

export class Visit {
  static async open(stage, level, wren, fx, ui, progress) {
    const v = new Visit(); Object.assign(v, { stage, level, wren, fx, ui, T: 0 }); const sim = v.sim = createSim(level, { dents: save.set.easy ? 5 : 3 })
    v.world = await build(level, stage, { progress: p => progress(p * .8), words }); v.draws = await dressThings(sim, level); for (const d of v.draws) v.world.root.add(d.o)
    const post = await cast('post'), find = (o, k) => o.getObjectByName(k); v.posts = level.posts.map(([x, y]) => { const o = post.scene.clone(true); o.position.set(x, y, -.95); o.rotation.y = -.35; v.world.root.add(o); return { o, key: find(o, 'key'), a: 0, v: 0, x, y } })
    if (level.goal) { const w = await cast('wheel_' + (level.wheel ?? 1)), o = new THREE.Group(), m = w.scene.clone(true), b = new THREE.Box3().setFromObject(m), c = b.getCenter(new THREE.Vector3()); m.position.sub(c); o.add(m); o.position.set(level.goal[0], level.goal[1] + 1.7, -.1); v.world.root.add(o); v.wheel = o }
    await tin()?.catch(() => null); if (shadow) v.world.root.add(shadow.group); v.ghost = ghostOf(level)
    for (const d of v.draws) if (d.water) { const img = stage.back.material.uniforms.map.value; d.water.material.uniforms.env.value = img }
    v.world.root.add(wren.group); stage.scene.add(v.world.root); v.S = sim.S; v.B = sim.S.slice(); v.start = sim.S.slice(); v.hurts = 0; v.tune = level.music ?? level.world; v.reset(); v.move(0); await warm(stage, v.world.root, pause); progress(.96)
    const was = []; v.world.root.traverse(o => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false }); stage.draw(); for (const [o, a, b] of was) { o.visible = a; o.frustumCulled = b } // everything once, behind the curtain: shapes, shadows and all
    if (shadow && !v.ghost) shadow.group.visible = false; await pause(); stage.draw(); await pause(); progress(1); return v }
  reset() { this.tape = []; this.give = false; if (this.ghost) { const g = this.ghost; g.sim.load(g.start); g.B.set(g.start); g.at = g.n = 0 } this.acc = 0; this.alpha = 0; this.stop = 0; this.shake = 0; this.time = 0; this.T = 0; this.stepD = 0; this.finish = 0; this.ended = this.kept = false; this.gy = this.level.spawn[1]; this.cam = { x: this.level.spawn[0] + 3, y: this.gy, view: 13, up: 0, dark: 1, look: 2.4 }; this.wren.st.spin = 0; this.wren.st.pose = undefined; this.wren.group.rotation.set(0, 0, 0); this.wren.group.scale.setScalar(1); this.quietEnemies = {}; this.place(true) }
  place(now) { const S = this.S, c = this.cam, x = lerp(this.B[1], S[1], this.alpha), y = lerp(this.B[2], S[2], this.alpha), w = this.stage.w / this.stage.h, z = this.level.zones.find(q => S[1] >= q.x0 && S[1] < q.x1) ?? {}, dt = now ? 1 : this.dt ?? 0
    const base = (z.view ?? this.level.view ?? 13), view = w < 1 ? clamp(11.5 / w, base, 24) : w < 1.5 ? base * lerp(1.18, 1, (w - 1) / .5) : base * (this.stage.phone ? .9 : 1), k = now ? 1e3 : 1.6
    c.view = near(c.view, view, k, dt); c.up = near(c.up, z.up ?? 0, k, dt); c.dark = near(c.dark, z.dark ?? this.level.dim ?? 1, k, dt); if (Math.abs(c.dark - (this.dark ?? -1)) > .002) { this.dark = c.dark; this.stage.shade(c.dark) }
    c.look = near(c.look, S[H.FACE] * 1.9 + S[H.VX] * .2, now ? 1e3 : 2.6, dt); if (S[H.GROUND] >= 0 || y < this.gy) this.gy = y; const goalY = this.gy + c.view * (w < 1 ? .13 : .275) + c.up
    let tx = x + c.look, ty = goalY; if (z.fix) { tx = z.fix[0] + (x - z.fix[0]) * (z.follow ?? .15); ty = z.fix[1]; const h = Math.max(1, c.view * w / 2 - 3.2); tx = clamp(tx, x - h, x + h) } c.x = near(c.x, tx, now ? 1e3 : 7, dt); c.y = near(c.y, ty, now ? 1e3 : Math.abs(ty - c.y) > 3 ? 5 : 3.2, dt)
    if (!z.fix) { const top = c.view * .27, low = c.view * .3; if (y + 1 - c.y > top) c.y = y + 1 - top; if (c.y - y > low + Math.max(0, c.up)) c.y = y + low + Math.max(0, c.up) } const half = c.view * w / 2, a = this.level.x0 + half, b = this.level.x1 - half; const cx = z.fix ? c.x : a < b ? clamp(c.x, a, b) : (this.level.x0 + this.level.x1) / 2
    const L = this.stage.look, sh = this.shake * this.shake * (save.set.shake ? 1 : 0); L.x = cx + Math.sin(this.time * 71) * sh * .28; L.y = c.y + Math.sin(this.time * 83 + 1) * sh * .28; L.view = c.view; L.roll = Math.sin(this.time * 59) * sh * .008; snd.listen(cx, c.view * w); this.cx = cx }
  frame(dt) { // dt: seconds since the last picture
    if (Math.abs(dt - 1 / 60) < .0008) dt = 1 / 60; dt = Math.min(dt, .1); this.dt = dt; const S = this.S, sim = this.sim; this.time += dt; U.uTime.value = this.time
    if (this.stop > 0) this.stop -= dt; else { this.acc += dt; let n = 0; const k = this.acc >= DT - 1e-9 ? buttons() : 0; while (this.acc >= DT - 1e-9 && n++ < 14) { this.acc -= DT; this.B.set(S); this.preX = S[1]; const q = this.give ? k | GIVE : k; this.give = false; sim.step(q); this.note(q); if (sim.ev.length) this.hear(); if (this.stop > 0) { this.acc = 0; break } } if (n >= 14) this.acc = 0; this.alpha = clamp(this.acc / DT, 0, 1) }
    if (Math.abs(S[1] - this.B[1]) > 1.5 || Math.abs(S[2] - this.B[2]) > 1.5) this.B.set(S)
    this.shake = Math.max(0, this.shake - dt * 2.6); this.place(false); this.move(dt); this.fx.update(dt, this.cx, this.cam.y, this.time)
    if (S[H.MODE] === WON) { if (!this.kept) { this.kept = true; this.news = this.ui.goes.record?.(this.result(), this.tapeFor()) } this.finish += dt; if (this.finish > 2.5 && !this.ended) { this.ended = true; release(); this.ui.finished(this.result(), this.news) } } // kept at once, shown after the cheer
    this.ui.hud(S, sim, this.level, dt) }
  note(k) { const r = this.tape, l = r.at(-1), g = this.ghost; if (S_WON(this)) { /* the tape ends at the goal */ } else if (l && l[0] === k) l[1]++; else r.push([k, 1]); if (g && g.at < g.keys.length) { const q = g.keys[g.at]; g.B.set(g.sim.S); g.sim.step(q[0]); if (++g.n >= q[1]) { g.at++; g.n = 0 } } }
  tapeFor() { return this.tape.mixed ? null : { mark: mark(this.level), dents: this.sim.dents, run: pack(this.tape) } }
  result() { const S = this.S; let f = 0; for (let b = S[H.FEATHERS]; b; b >>= 1) f += b & 1; return { id: this.level.id, time: S[H.TIME] / HZ, jewels: this.sim.got, total: this.level.total, dents: this.hurts ?? 0, falls: S[H.FALLS], feathers: S[H.FEATHERS], featherN: f, par: this.level.par } }
  move(dt) { const S = this.S, B = this.B, a = this.alpha, g = i => { const u = B[i], v = S[i]; return Math.abs(v - u) > 2 ? v : u + (v - u) * a }, x = lerp(B[1], S[1], a), y = lerp(B[2], S[2], a), T = S[0] - 1 + a; this.now = [x, y]
    const c = this.ctx ??= { S, B, sim: this.sim, fx: this.fx, rnd: Math.random, g }; Object.assign(c, { g, T, dt, time: this.time, gust: 0 }); const reach = this.cam.view * this.stage.w / this.stage.h / 2 + 8, near = []
    for (const d of this.draws) { const e = d.e, on = Math.abs(this.cx - clamp(this.cx, e.from + 30, e.to - 30)) < reach || d.e.kind === 'cuckoo'; if (d.o.visible !== on && !on) d.o.visible = false; if (!on) { d.off = true; continue } if (d.off) { d.off = false; d.o.visible = true } d.move(c); const r = BALL[e.kind], q = d.ball ?? d.o; if (r && d.o.visible && q.visible) { const p = q.position; near.push([Math.abs(p.x - x), p.x, p.y + (e.kind === 'spider' ? .4 : r * .85), p.z, r]) } }
    U.uWind.value = lerp(U.uWind.value, c.gust * .6, 1 - Math.exp(-3 * dt)); this.wren.update(S, x, y, dt, this.time); const gh = this.ghost; if (gh) { const u = gh.B, v = gh.sim.S, gx = lerp(u[1], v[1], a), gy = lerp(u[2], v[2], a); gh.w.update(v, gx, gy, dt, this.time); gh.w.group.position.z = -.5; if (gh.at >= gh.keys.length || Math.hypot(gx - x, gy - y) < .5 || S[0] < 40) gh.w.group.visible = false } near.sort((p, q) => p[0] - q[0]); const ball = U.uBall.value; ball[0].set(x, y + .62, 0, S[H.MODE] === FELL ? 0 : .5); for (let i = 1; i < BALLS; i++) { const n = near[i - 1]; if (n) ball[i].set(n[1], n[2], n[3], n[4]); else ball[i].w = 0 }
    this.world.jewels.see(this.cx, reach - 8); const lamps = this.world.lamps; if (lamps.length) { lamps.sort((p, q) => Math.abs(p[0] - this.cx) - Math.abs(q[0] - this.cx)); for (let i = 0; i < LAMPS; i++) { const l = lamps[i], u = U.uLamp.value[i]; if (l) u.set(l[0], l[1], l[2], l[3] * (1 + Math.sin(this.time * 9.1 + l[0]) * .035 + Math.sin(this.time * 23.7 + l[0] * 3) * .025)); else u.w = 0 } }
    for (let i = 0; i < this.posts.length; i++) { const p = this.posts[i]; if (S[H.POST] >= i && !p.done) { p.done = true; p.v = 26 } p.v *= Math.exp(-1.5 * dt); p.a += (p.v + (p.done ? .5 : 0)) * dt; if (p.key) p.key.rotation.y = p.a }
    if (this.wheel) { const w = this.wheel, G = this.level.goal; if (S[H.MODE] === WON) { const t = this.finish, u = ease(clamp((t - .15) / .9, 0, 1)); w.position.set(lerp(G[0], x, u), lerp(G[1] + 1.7, y + 2.5, u) + Math.sin(u * Math.PI) * 1.2, lerp(-.1, .3, u)); w.rotation.z += dt * (3 + 14 * u * (1 - u)); w.scale.setScalar(1 - .35 * u); if (this.wren.st.act !== 'cheer' && !this.cheered) { this.cheered = true; this.wren.act('cheer'); this.wren.st.pose = -1.15 } } else { this.cheered = false; w.rotation.z = this.time * .5; w.rotation.y = Math.sin(this.time * .8) * .35; w.position.set(G[0], G[1] + 1.7 + Math.sin(this.time * 1.5) * .1, -.1) } }
    // feet: a tap for each half stride
    if (S[H.GROUND] >= 0 && Math.abs(S[H.VX]) > 1.2) { this.stepD += Math.abs(S[H.VX]) * dt; if (this.stepD > 1.5) { this.stepD = 0; const b = this.sim.bodies[S[H.GROUND]], mat = b.mat ?? this.level.mat; snd.play(STEPS[mat] ?? 'step_tin', { x, gain: .5 + Math.abs(S[H.VX]) * .05 }) } }
    snd.hold('glide', 'glide', S[H.GLIDE] ? 1 : 0, .8 + S[H.CHARGE] * .5); this.drone(x, y) }
  drone(x, y) { // the nearest of each humming thing
    const best = {}, S = this.S, put = (k, name, d, r, rate) => { const g = clamp(1 - d / r, 0, 1) ** 1.5; if (g > (best[k]?.[1] ?? 0)) best[k] = [name, g, rate ?? 1] }
    for (const e of this.sim.active) { if (e.kind === 'beetle' && !S[e.o] && !S[e.o + 1]) put('tick', 'enemy_tick', Math.hypot(S[e.o + 2] - x, e.y - y), 9); else if (e.kind === 'moth' && !S[e.o]) put('moth', 'moth', Math.hypot(e.x - x, e.y - y), 9); else if (e.kind === 'marbles') { for (let k = 0; k < e.count; k++) { const p = e.K.at(e, S[0], k); if (p) put('roll', 'marble_roll', Math.hypot(p[0] - x, p[1] - y), 11) } } else if (e.kind === 'chaser' && S[e.o] === 1) { if (e.skin === 'rat') put('chase', 'rat_run', Math.max(0, x - e.x), 24); else put('chase', 'sweeper', Math.max(0, x - e.x - 2), 30) } else if (e.kind === 'burner' && e.K.hot(e, S[0])) put('hot', 'steam', Math.hypot(e.x - x, e.y - y), 8, .8); else if (e.kind === 'draft' && e.K.blowing(e, S[0])) put('steam', 'steam', Math.hypot(clamp(x, e.x0, e.x1) - x, 0) + Math.max(0, y - e.y1), 10); else if (e.kind === 'gear' || e.kind === 'cuckoo') put('gears', 'gears', Math.hypot(e.x - x, e.y - y) - (e.r ?? 6), 12) }
    for (const k of ['tick', 'moth', 'roll', 'chase', 'hot', 'steam', 'gears']) { const b = best[k]; snd.hold(k, b?.[0] ?? '', b?.[1] ?? 0, b?.[2] ?? 1) } }
  hear() { const { sim, fx, S, wren } = this, ev = sim.ev.splice(0)
    for (const { k, x, y, a } of ev) { const s = (n, o = {}) => snd.play(n, { x, ...o }); switch (k) {
      case 'jump': s('jump'); fx.dust(x, y, 3, .5); wren.hop(2.2); break
      case 'flap': s('flap'); for (let i = 0; i < 3; i++) fx.puff(x + (i - 1) * .5, y - .3, (i - 1) * 1.5, -2.5, .24, .2); break
      case 'land': s('land', { gain: clamp(a / 18, .3, 1) }); if (a > 9) fx.dust(x, y, 5, clamp(a / 20, .4, 1)); wren.hop(-a * .16); break
      case 'peck': s('flap', { gain: .5, rate: 1.4 }); break
      case 'dive': s('dive'); break
      case 'slam': s('slam'); fx.dust(x, y, 9, 1.3); this.jolt(.55); wren.hop(-3.4); break
      case 'bounce': s('spring', { gain: .7 }); break
      case 'bump': s('peck', { gain: .5 }); break
      case 'dent': this.hurts = (this.hurts ?? 0) + 1; s('dent'); this.jolt(.7); this.stop = .07; fx.chip(x, y, 7, CHIPS.tin, .8, .09, y - 1); this.ui.dent(a); break
      case 'spent': s('run_down'); this.ui.spent(); snd.musicDip(.12, 2200); break
      case 'wake': { this.B.set(S); this.gy = y; this.place(true); s('wake'); this.ui.wink(); this.ui.woken(S[H.POST] >= 0); const q = sim.things.find(e => e.kind === 'cuckoo'); if (q) { const on = S[q.o + 1]; this.ui.boss?.(on ? S[q.o] : null); if (!on) snd.music(this.tune) } break }
      case 'fell': s('dive', { gain: .6, rate: .8 }); this.ui.dent(); break
      case 'back': s('wake', { gain: .7 }); this.ui.wink(); break
      case 'jewel': this.runT = S[0] - (this.runAt ?? -999) < 90 ? Math.min(7, (this.runT ?? 0) + 1) : 0; this.runAt = S[0]; s('jewel', { rate: 1 + this.runT * .045, gap: .02 }); this.world.jewels.set(a, 0); fx.puff(x, y, 0, .6, .26, .4, 1, .3, .25); this.ui.jewel(); break
      case 'feather': s('feather'); this.ui.feather(a); for (let i = 0; i < 6; i++) fx.puff(x, y, Math.cos(i) * 3, Math.sin(i) * 3, .2, .4, 1, .3, .5); break
      case 'mended': s('spare_key'); this.ui.mended(); break
      case 'post': s('wind_up'); this.ui.post(); break
      case 'goal': s('goal'); this.ui.quiet?.(); snd.musicDip(.2, 2600); fx.dust(x, y, 6, .6); break
      case 'pop': s('enemy_pop'); this.stop = .06; this.jolt(.35); fx.chip(x, y, 10, CHIPS.tin, 1, .11, y - 1.2); break
      case 'stun': s('stun'); fx.puff(x, y, 0, 1, .4, .35); break
      case 'trip': s('hob_tick', { rate: 1.5 }); break
      case 'trap': s('trap'); this.jolt(.3); fx.dust(x, y + .2, 4, .7); break
      case 'rearm': s('hob_tick', { gain: .5 }); break
      case 'spring': s('spring'); break
      case 'screw': s('screw', { rate: 1 + a * .1 }); fx.chip(x, y, 4, ['#c9a75e', '#8d8880'], .5, .07, y - 2); if (a) snd.play('gate', { x, delay: .25 }); break
      case 'gate': s('gate'); break
      case 'pad': s('ui_pick'); break
      case 'crack': s('crumble', { gain: .5, rate: 1.3 }); fx.chip(x, y, 4, CHIPS.crumb, .3, .08, y - 9); break
      case 'crumble': s('crumble'); fx.chip(x, y, 16, CHIPS.crumb, .6, .2, y - 12); break
      case 'mend': fx.puff(x, y + .3, 0, .4, .6, .2); break
      case 'break': { const e = sim.things[a]; s(e.skin === 'matchbox' ? 'break_wood' : 'break_soft'); this.stop = .03; fx.chip(x, y, 12, CHIPS[e.skin] ?? CHIPS.crumb, .8, .12, e.y); fx.dust(x, e.y, 4, .6); if (e.n) for (let i = 0; i < Math.min(5, e.n); i++) snd.play('jewel', { x, delay: i * .06, gap: 0 }); if (e.n) this.ui.jewel(e.n, [x, y]); break }
      case 'marble': s('marble_hit'); break
      case 'soak': s('drip'); fx.splash(x, y, 1); this.ui.wet(); break
      case 'splash': s('splash'); fx.splash(x, y, 2.4); for (const d of this.draws) if (d.hit && Math.abs(d.o.position.x - x) < 60) d.hit(x, this.time); break
      case 'sizzle': s('hot'); for (let i = 0; i < 6; i++) fx.steam(x + (i - 3) * .2, y, .5); break
      case 'frog_jump': s('jump', { gain: .55, rate: .8 }); break
      case 'frog_land': s('land', { gain: .35, rate: 1.2 }); break
      case 'chase': s(sim.things[a].skin === 'rat' ? 'rat_squeak' : 'gate'); this.jolt(.4); break
      case 'caught': this.jolt(.9); s('dent'); break
      case 'rat_warn': s('rat_squeak'); break
      case 'rat_run': s('rat_run'); this.jolt(.45); break
      case 'boss': snd.music('boss', .4); s('cuckoo_creak'); this.ui.boss?.(a); break
      case 'cuckoo_call': s('cuckoo_call'); break
      case 'cuckoo_dash': s('cuckoo_creak'); break
      case 'cuckoo_lunge': s('cuckoo_creak', { rate: 1.4 }); s('dive', { rate: .7 }); break
      case 'cuckoo_stuck': s('slam', { rate: .7 }); this.jolt(1); fx.dust(x, y, 12, 1.8); if (a) for (const d of [-2.3, -1.6, 1.6, 2.3]) fx.dust(x + d, y, 9, .9); fx.chip(x, y + .2, 10, ['#8a6a3e', '#5e4526'], 1, .16, y); break
      case 'cuckoo_hit': s('cuckoo_hit'); this.stop = .09; this.jolt(.8); fx.chip(x, y, 16, ['#a07a48', '#6e5230', '#7a2f22'], 1.2, .18, y - 2); this.ui.boss?.(a); break
      case 'held': this.ui.held(); break
      case 'phase': s('bell', { delay: .3 }); break
      case 'boss_done': snd.music(null, .5); s('bell'); s('cuckoo_call', { rate: .8, delay: .4 }); this.ui.boss?.(0); break
    } } }
  jolt(v) { this.shake = Math.max(this.shake, v) }
  // settings changed on the way, and the ghost of a run just made, count from the next start
  renew() { this.sim.dents = save.set.easy ? 5 : 3; const g = save.set.ghost ? save.levels[this.level.id]?.ghost?.run : undefined; if (g === this.ghost?.run) return; this.ghost = ghostOf(this.level); if (shadow) shadow.group.visible = false }
  retry() { const { sim } = this; for (const d of this.draws) d.hit?.(0, -9); sim.load(this.start); sim.taken.fill(0); sim.got = 0; sim.ev.length = 0; this.B.set(this.S); this.hurts = 0; this.level.jewels.forEach((_, i) => this.world.jewels.set(i, 1)); for (const p of this.posts) { p.done = false; p.v = 0 } this.fx.clear(); this.wren.st.act = null; this.cheered = false; if (this.wheel) this.wheel.scale.setScalar(1); release(); this.reset(); snd.music(this.tune) }
  // runs a recorded set of buttons at once and leaves the picture where it ends (used for testing and pictures)
  drive(keys, hold, from = 0, to = keys.length) { for (let i = from; i < Math.min(to, keys.length); i++) { for (let k = 0; k < hold; k++) { this.B.set(this.S); this.sim.step(keys[i]); if (this.sim.ev.length) this.hear() } this.stop = 0; this.dt = hold / 120; this.time += this.dt; this.place(false); this.move(this.dt); this.fx.update(this.dt, this.cx, this.cam.y, this.time) } return [this.S[1], this.S[2], this.S[H.MODE]] }
  close() { shadow?.group.removeFromParent(); snd.stopLoops(); this.fx.clear(); this.wren.group.removeFromParent(); this.wren.group.visible = true; this.wren.st.pose = undefined; for (const d of this.draws) d.o.traverse(n => { if (n.isSkinnedMesh) n.skeleton.dispose(); if (n.geometry && n.geometry.type !== 'BufferGeometry') n.geometry.dispose() }); this.world.dispose(); for (const b of U.uBall.value) b.w = 0 }
}
