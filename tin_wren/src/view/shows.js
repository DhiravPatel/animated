// The pictures behind the menus: the bench where she stands, and the great dial that is the map.
import * as THREE from 'three'
import { build, warm, jewels } from './scene.js'
import { cast, light, picture, forget } from './load.js'
import { U, DEG } from './stage.js'
import { words } from '../input.js'
import { LEVELS } from '../levels/index.js'
import { save } from '../store.js'
const lerp = (a, b, t) => a + (b - a) * t, near = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)), ease = t => t * t * (3 - 2 * t), clamp = (v, a, b) => v < a ? a : v > b ? b : v
const pause = () => new Promise(r => document.hidden ? setTimeout(r, 16) : requestAnimationFrame(() => r()))
const REST = new Float64Array(64); REST[5] = 1; REST[6] = 0; REST[10] = 1; REST[11] = 1 // standing still, facing right, fully wound

export class Bench { // title, paint box, first and last scenes
  static async open(stage, wren, fx, progress, scene = 'title') {
    const b = new Bench(), level = (await SCENES[`../levels/${scene}.js`]()).default; Object.assign(b, { stage, wren, fx, level, t: 0, mode: 'title', cam: null }); b.world = await build(level, stage, { progress: p => progress(p * .9), words }); stage.scene.add(b.world.root); b.world.root.add(wren.group); wren.group.scale.setScalar(1); wren.group.rotation.set(0, 0, 0); wren.st.pose = undefined
    b.S = REST.slice(); b.S[1] = level.spawn[0]; b.S[2] = level.spawn[1]; b.frame(0); await warm(stage, b.world.root, pause); stage.draw(); await pause(); progress(1); return b }
  set(mode) { this.mode = mode; this.S[5] = 1; this.wren.st.pose = mode === 'paint' ? -.7 : undefined }
  frame(dt) { this.t += dt; const { stage, level } = this, L = stage.look, wide = clamp(stage.w / stage.h, .4, 2.2), s = { ...level.shots.title, ...level.shots[this.mode] }, tall = wide < 1, view = s.view * (tall ? 1.55 : 1), half = view * wide / 2, want = { x: this.S[1] + (tall ? 0 : -half * (s.side ?? .38)), y: this.S[2] + s.up + (tall ? view * (s.tall ?? .1) : 0), view, yaw: s.yaw ?? 0 }
    const c = this.cam ??= { ...want }; for (const k in want) c[k] = near(c[k], want[k], 2.4, dt); L.x = c.x + Math.sin(this.t * .11) * .22; L.y = c.y + Math.sin(this.t * .17) * .07; L.view = c.view; L.yaw = c.yaw + Math.sin(this.t * .09) * 1.6; L.roll = 0; U.uTime.value = this.t; U.uBall.value[0].set(this.S[1], this.S[2] + .62, 0, .5); this.S[0] = this.t * 120; this.wren.update(this.S, this.S[1], this.S[2], dt, this.t); this.fx.update(dt, L.x, L.y, this.t) }
  close() { this.stage.look.yaw = 0; this.fx.clear(); this.wren.group.removeFromParent(); this.wren.st.pose = undefined; this.world.dispose(); for (const b of U.uBall.value) b.w = 0 }
}
const SCENES = import.meta.glob('../levels/{title,ending}.js')

export class Dial { // the map: the hour hand points at the level, a ruby is set at each finished hour
  static async open(stage, wren, progress) {
    const d = new Dial(), rooms = (await import('../data/rooms.json')).default, r = rooms.clock; await forget('dial'); progress(.2); const [env, bg, dial, ruby] = await Promise.all([light('clock', stage.gl), picture(r.bg.replace(/^(public)?\/?/, ''), 'dial', { wrapX: true, mips: false }), cast('dial', 'dial'), cast('jewel')]); progress(.7); stage.room({ ...r, sun: { ...r.sun, dir: [-.5, .62, .75] } }, env, bg); U.uAir.value.set(-30, 40, -90, 1)
    const root = d.root = new THREE.Group(), m = dial.scene.clone(true), f = k => m.getObjectByName(k); root.add(m); d.hour = f('hand_hour'); d.minute = f('hand_minute'); m.traverse(n => { if (n.isMesh) n.castShadow = !!(n.parent === d.hour || n === d.hour || n.parent === d.minute || n === d.minute) }); d.R = 10; Object.assign(d, { stage, wren, t: 0, a: 0, idx: 0, sweep: 0, m: 0 })
    const done = LEVELS.slice(0, 12).map((l, i) => [l, i]).filter(([l]) => save.levels[l.id]?.done).map(([, i]) => { const a = (90 - (i + 1) * 30) * DEG; return [Math.cos(a) * d.R * .5, Math.sin(a) * d.R * .5] }); if (done.length) { const j = jewels(done, ruby); d.own = j.group.children; root.add(j.group); j.group.position.z = .35 }
    const shut = LEVELS.slice(0, 12).map((l, i) => i).filter(i => i && !save.levels[LEVELS[i - 1].id]?.done); if (shut.length) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), l = x.createRadialGradient(32, 32, 0, 32, 32, 32); l.addColorStop(0, '#fff'); l.addColorStop(.66, '#fff'); l.addColorStop(1, '#fff0'); x.fillStyle = l; x.fillRect(0, 0, 64, 64); const pale = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.5, 3.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: '#c6b698', transparent: true, opacity: .74, depthWrite: false }), shut.length), M = new THREE.Matrix4(); shut.forEach((i, k) => { const a = (90 - (i + 1) * 30) * DEG; pale.setMatrixAt(k, M.makeTranslation(Math.cos(a) * d.R * .755, Math.sin(a) * d.R * .755, .12)) }); root.add(pale); d.pale = pale } // hours not yet open are faded, like worn enamel
    root.add(wren.group); wren.st.pose = undefined; stage.scene.add(root); const b = new THREE.Box3().setFromObject(d.hour); d.long = Math.min(6.2, b.max.y * .96); d.S = REST.slice(); d.frame(0); await warm(stage, root, pause); stage.draw(); await pause(); progress(1); return d }
  point(i) { if (i === this.idx) return; this.idx = i; this.sweep = 1 }
  frame(dt) { this.t += dt; const { stage } = this, L = stage.look, w = stage.w / stage.h, tall = w <= 1; U.uTime.value = this.t
    const hour = this.idx < 12 ? this.idx + 1 : 12, target = -hour * 30 * DEG; let da = target - this.a; da = Math.atan2(Math.sin(da), Math.cos(da)); this.a += da * (1 - Math.exp(-6 * dt)); this.sweep = Math.max(0, this.sweep - dt * 1.1); this.m = -(1 - ease(1 - this.sweep)) * Math.PI * 2 * (this.sweep > 0 ? -1 : 0); this.hour.rotation.z = this.a; this.minute.rotation.z = -ease(1 - this.sweep) * Math.PI * 2 + Math.sin(this.t * 2) * .0015
    const moving = Math.abs(da) > .05, S = this.S, x = -Math.sin(this.a) * this.long, y = Math.cos(this.a) * this.long; S[0] = this.t * 120; const vx = (x - (this.px ?? x)) / Math.max(dt, .001); this.px = x; S[6] = moving ? -1 : 0; S[4] = moving ? 3 : 0; S[H_GLIDE] = moving ? 1 : 0; S[3] = clamp(vx, -8, 8); if (Math.abs(vx) > .5) S[5] = Math.sign(vx); else if (!moving) S[5] = x > .5 ? -1 : 1; if (!moving) S[3] = 0
    this.lift = near(this.lift ?? 0, moving ? .5 : 0, 7, dt); this.wren.update(S, x, y + this.lift, dt, this.t); this.wren.group.position.z = 1.05; this.wren.group.scale.setScalar(1.25)
    const view = tall ? Math.max(23.5 / w, 31) : Math.max(23.5, 37 / w); L.view = view; L.tilt = 0; L.yaw = 0; L.roll = 0; L.x = tall ? 0 : view * w * .5 - 12.2 - Math.max(0, (w - 1.9) * 5); L.y = tall ? -view * .5 + 12.3 : 0 }
  spots() { return LEVELS.map((_, i) => { const a = (90 - (i + 1) * 30) * DEG; return i < 12 ? this.stage.spot(Math.cos(a) * this.R * .755, Math.sin(a) * this.R * .755, .2) : this.stage.spot(0, 0, .2) }) }
  scale() { const a = this.stage.spot(0, 0), b = this.stage.spot(1, 0); return b[0] - a[0] }
  close() { this.stage.look.tilt = 8; this.wren.group.removeFromParent(); this.wren.group.scale.setScalar(1); this.root.removeFromParent(); this.pale?.material.map.dispose(); for (const m of [...this.own ?? [], ...this.pale ? [this.pale] : []]) { m.geometry.dispose(); m.material.dispose(); m.dispose() } }
}
import { H } from '../sim/sim.js'
const H_GLIDE = H.GLIDE
