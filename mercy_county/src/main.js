import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import '@fontsource-variable/oswald'; import '@fontsource-variable/archivo'
import { G, V, clamp, damp, d2 } from './core/g.js'
import { createRender, patch } from './core/render.js'
import { texture, model, progress } from './core/assets.js'
import { buildTerrain } from './world/terrain.js'
import { buildWorld, updateLights, updateProps } from './world/world.js'
import { initInput, pollInput, endInput, I, hit } from './core/input.js'
import { Audio } from './core/audio.js'
import { Fx } from './core/fx.js'
import { loadAnims, clip, Human, CAST, THUGS, COPS, FOLK } from './actors/human.js'
import { loadGuns } from './actors/guns.js'
import { CARS, Car } from './actors/car.js'
import { Player } from './actors/player.js'
import { Folk, Traffic, Police } from './actors/npc.js'
import { Pickups } from './game/pickups.js'
import { Missions } from './game/missions.js'
import { UI } from './game/ui.js'

const TIPS = ['Pull the handbrake into a corner and let go before you think you should.', 'Deputies lose interest once they lose sight of you. Get behind something.', 'Fuel drums and gas bottles do not care whose side you are on.', 'Earl Harlan left ten tapes around the county. Each one is worth fifty dollars.', 'A rifle shot carries. So does the news of it.', 'The Phoenix is the fastest thing in Mercy. Dale made sure of that.']
{ const s = JSON.parse(localStorage.getItem('mercy.settings') || '{}'); if (s.v !== 2) delete s.quality; Object.assign(G.settings, { auto: true, quality: 'medium' }, s, { v: 2 }) }
G.save = { mission: 1, tapes: [], money: 40, guns: {}, started: false, ...JSON.parse(localStorage.getItem('mercy.save') || '{}') }; G.stats = { kills: G.save.kills || 0 }
const ui = (G.ui = new UI()); G.say = (...a) => ui.say(...a); G.repatch = patch; ui.slides(TIPS)
const game = (G.game = { playing: false, paused: true, mode: 'load' })

async function boot() {
  const tick = () => ui.loading(clamp(progress.done / Math.max(progress.total, 150), 0, .97)); const it = setInterval(tick, 120)
  await RAPIER.init(); await document.fonts.load('800 40px "Oswald Variable"'); G.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); G.byCollider = new Map(); G.events = new RAPIER.EventQueue(true)
  const skies = {}, people = [...new Set([...Object.values(CAST), ...THUGS, ...COPS, ...FOLK])]
  const early = [loadAnims(), ...people.map((n) => model('h/' + n)), ...Object.keys(CARS).map((k) => model('c/' + k)), ...['medical_box', 'ammo_box', 'cassette_player', 'vintage_suitcase'].map((k) => model('p/' + k))]
  await Promise.all(['dawn', 'morning', 'noon', 'gold', 'sunset', 'dusk'].map(async (k) => (skies[k] = await texture('sky/' + k + '.webp', false, false))))
  const R = createRender(document.getElementById('view'), skies); await buildTerrain(); await buildWorld(); await Promise.all(early); await loadGuns(); G.audio = new Audio(); await G.audio.load(); G.fx = new Fx()
  updateProps(true); const loose = new Set(); for (const p of (await import('./world/world.js')).props) p.m.traverse((o) => loose.add(o)); R.settle((o) => loose.has(o) || !o.geometry.attributes.position || o.geometry.attributes.a || o === G.fx.skid || o === G.fx.holes || G.fx.tr.some((t) => t.l === o))
  // buildings, ground and rocks never move, so stop recomputing where they are
  for (const o of G.scene.children) if ((o.isMesh || o.isLOD || o.isGroup || o.isLineSegments) && !loose.has(o) && !G.fx.tr.some((t) => t.l === o) && !o.geometry?.attributes.a) { o.updateMatrixWorld(true); o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false }
  ui.buildMap(); G.world.step(); // a few of Wade's hair strips sample a blank white corner of their texture; drop those pixels
  (await model('h/' + CAST.wade)).traverse((o) => { const m = o.material; if (!o.isMesh || m.name !== 'opacity') return; const b = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { b.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', 'if (dot(diffuseColor.rgb, vec3(.333)) > .22) discard;\n#include <alphatest_fragment>') }; m.customProgramCacheKey = () => 'mchair'; m.needsUpdate = true })
  const h = await Human.make(CAST.wade); G.player = new Player(h); G.player.put(-60, -7.4, Math.PI / 2); G.player.guns = G.save.guns; G.player.money = G.save.money
  G.head = new THREE.SpotLight(0xffe6bd, 0, 75, .5, .75, 1.35); G.scene.add(G.head, G.head.target);
  G.police = new Police(); G.pickups = new Pickups(); G.missions = new Missions(); G.folk = new Folk(); G.traffic = new Traffic(); await G.pickups.tapes(G.save.tapes); await G.missions.june(); await G.missions.dale(); initInput(); I.onUnlock = () => { if (game.playing && !game.paused && game.mode !== 'map') game.pause() }
  // push every texture and shader to the card now, so nothing stutters later
  const warm = []; for (const n of [...people.map((n) => 'h/' + n), ...Object.keys(CARS).map((k) => 'c/' + k)]) (await model(n)).traverse((o) => o.isMesh && [].concat(o.material).forEach((m) => { for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'emissiveMap']) if (m[k]) R.r.initTexture(m[k]) }))
  for (const k of Object.keys(CARS)) { const c = await Car.spawn(k, 0, 0, 0, { y: -60 }); warm.push(c) } G.camera.position.set(4, -57, 8); G.camera.lookAt(0, -59, 0); R.setTime(true); R.r.compile(G.scene, G.camera); warm.forEach((c) => c.remove())
  for (const n of ['idle_neutral_01', 'walk_neutral_01', 'run_slow_01', 'run_fast_01']) clip('m_' + n)
  clearInterval(it); ui.loading(1, 'Ready'); game.title(true); requestAnimationFrame(frame); setTimeout(() => ui.loaded(), 400); window.ready = 1
}
// ---- states
const FLY = [[[-240, 14, 46], [-150, 11, 30], [-20, 6, -6], 17.7], [[640, 74, -318], [668, 78, -300], [980, 40, -480], 18.4], [[118, 3, 10], [96, 2.4, 9.6], [20, 5, -4], 21.6], [[-150, 40, -760], [-200, 36, -790], [-170, 8, -885], 6.6], [[-690, 26, -180], [-700, 22, -260], [-660, 30, -470], 9]]
let fly = 0, flyT = 0
game.title = async (first) => { if (!first) { await ui.fade(true, .4); if (G.missions.active) { G.missions.active.end(); G.missions.outOfCar(); G.missions.drop(G.missions.active) } else G.missions.persist() } game.playing = false; game.paused = false; game.mode = 'title'; I.enabled = false; I.unlock(); ui.map(false); ui.card(null); ui.menu('main'); G.score = null; flyT = 0; G.audio.music('desert_city', { v: .8 }); ui.fade(false, .8) }
game.start = async (fresh) => {
  await G.audio.c.resume(); I.lock(); I.enabled = true; await ui.fade(true, .7); ui.menu(null); G.audio.music(null, { fade: 1 }); G.police.clear(true); G.traffic.clear(); G.folk.clear(); G.pickups.clear(); for (const c of [...G.cars]) c.remove(); G.missions.phoenix = null; G.missions.stale = []
  if (fresh) { G.save = { mission: 1, tapes: [], money: 40, guns: {}, started: true }; G.stats.kills = 0; await G.pickups.tapes([]) } G.player.guns = JSON.parse(JSON.stringify(G.save.guns)); G.player.money = G.save.money; G.missions.rise(-45, -8.6, 0); await G.missions.home('june', true); await G.missions.june(); await G.missions.dale(); game.playing = true; game.mode = 'play'; game.paused = false
  if (G.save.mission === 1) { G.missions.start(1); return } G.hour = G.save.hour ?? 9; G.render.setTime(true); await parkPhoenix(); G.save.started = true; await ui.fade(false, .8) }
async function parkPhoenix() { const c = await Car.spawn('phoenix', -33.5, -12.2, 0, { armor: .55 }); c.owned = true; G.missions.phoenix = c }
game.pause = () => { if (!game.playing || game.paused) return; game.paused = true; game.mode = 'pause'; game.at = performance.now(); I.unlock(); ui.menu('pause'); G.audio.c.suspend() }
game.resume = () => { game.paused = false; game.mode = 'play'; ui.p?.remove(); ui.menu(null); G.audio.c.resume(); I.lock() }
game.map = (on) => { if (!game.playing || ui.cut) return; game.mode = on ? 'map' : 'play'; game.paused = on; ui.map(on); if (on) I.unlock(); else I.lock() }
document.addEventListener('visibilitychange', () => document.hidden && game.pause())

// ---- the world turns
let last = 0, slow = 0, good = 0, wait = 6, even = 1 / 60, debt = 0, fovN = 0, ticks = 0
function crashes(dt) { G.events.drainContactForceEvents((e) => { const h1 = e.collider1(), h2 = e.collider2(), F = e.totalForceMagnitude(), d = e.maxForceDirection(); for (const [a, b] of [[h1, h2], [h2, h1]]) { const o = G.byCollider.get(a), c = o?.car; if (!c || c.dead || c.crashT > G.time) continue; const acc = F / c.S.m; if (acc < 70 || Math.abs(d.y) > .8) continue; c.crashT = G.time + .14; const t = clamp((acc - 70) / 900, 0, 1), other = G.byCollider.get(b), at = V(); let got = false; const c1 = G.world.getCollider(a), c2 = G.world.getCollider(b); if (c1 && c2) G.world.contactPair(c1, c2, (m) => { if (!got && m.numSolverContacts()) { const p = m.solverContactPoint(0); at.set(p.x, p.y, p.z); got = true } }); if (!got) at.copy(c.pos).addScaledVector(c.fwd, Math.sign(c.speed || 1) * c.S.l * .48).add(V(0, .6, 0)); const mine = G.player.car === c, theirs = other?.car && other.car === G.player.car && other.car.vel.length() > c.vel.length() + 2; c.hurt(t * 34 * (c.kind === 'boxtruck' ? .8 : 1), theirs ? 'player' : null); if (t > .05) c.dent(at, .3 + t); G.audio.play(t > .45 ? 'slam_01' : t > .18 ? 'slam_03' : 'slam_05', { pos: mine ? null : at, v: .3 + t * .8 }); if (t > .3) G.audio.play('glass_01', { pos: mine ? null : at, v: .5 }); G.fx.sparks(at, (6 + t * 24) | 0); if (mine) { G.shake = Math.max(G.shake || 0, .2 + t); if (t > .42) G.player.hurt((t - .42) * 60, 'crash', V(), 'body') } if (theirs && c.kind === 'cop' && c.driver) G.police.crime(2, c.pos); if (theirs && c.ai?.mode === 'cruise' && t > .1) G.police.crime(.5, c.pos); if (other?.prop && t > .1) { other.prop.hp -= 40; if (other.prop.hp <= 0) G.blastProp(other.prop) } } }) }
function step(dt) {
  G.time += dt; G.dt = dt; if (!ui.cut) G.hour = (G.hour + dt * G.dayRate) % 24
  const n = Math.max(1, Math.ceil(dt / .0175)); G.world.timestep = dt / n; for (let i = 0; i < n; i++) { for (const c of G.cars) c.physics(dt / n); G.world.step(G.events); crashes(dt) }
  for (const c of G.cars) c.sync(dt); G.missions.update(dt); G.player.update(dt); for (const x of [...G.chars]) if (x !== G.player) x.update(dt); G.traffic.update(dt); G.folk.update(dt); G.police.update(dt); G.pickups.update(dt); updateProps(); G.fx.update(dt)
}
function frame(t) {
  requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; // screens tick evenly even when our timestamps do not: move the world by a steady step and pay back the difference slowly
  if (raw > .12) { even = 1 / 60; debt = 0 } else { even += (raw - even) * .12; debt += raw - even } const pay = clamp(debt * .1, -.002, .002); debt -= pay; const dt = clamp(even + pay, .004, .05); pollInput()
  if (game.playing) { if (hit.Escape) { if (game.mode === 'map') game.map(false); else if (game.paused) { if (performance.now() - game.at > 300) game.resume() } else game.pause() } if (hit.KeyM && !G.missions.over && (game.mode === 'map' || game.mode === 'play')) game.map(game.mode !== 'map') }
  if (game.mode === 'title') { flyT += dt; const F = FLY[fly % FLY.length]; if (flyT === dt || G.titleHour !== F[3]) { G.titleHour = G.hour = F[3]; G.render.setTime(true) } const k = clamp(flyT / 13, 0, 1), c = G.camera; c.position.set(...F[0]).lerp(V(...F[1]), k); c.lookAt(...F[2]); if (c.fov !== 44) { c.fov = 44; c.updateProjectionMatrix() } if (flyT > 13) { fly++; flyT = 0 } G.time += dt; for (const x of G.chars) x.h.update(dt); G.fx.update(dt); updateProps() } else if (!game.paused) step(dt)
  finish(dt, raw)
}
function finish(dt, raw) {
  const c = G.camera; if (Math.abs(c.fov - fovN) > .7) { fovN = c.fov; G.render.csm.updateFrustums() } c.updateMatrixWorld(); if (!(ticks++ % 6)) G.render.setTime(); G.updatePlants(); G.updateFields(); updateLights(dt); const pc = G.player.car, hl = G.head; hl.intensity = pc?.on && !pc.dead ? clamp(G.render.night * 1.6, 0, 1) * 1100 : 0; if (hl.intensity) { hl.position.set(0, 1.9, pc.S.l * .45).applyQuaternion(pc.root.quaternion).add(pc.pos); hl.target.position.set(0, 0, 24).applyQuaternion(pc.root.quaternion).add(pc.pos) } G.audio.update(); ui.update(dt); const g = G.render.grade.uniforms, d = g.get('dead'); d.value = damp(d.value, G.player.h.dead && game.playing ? .85 : 0, 1.6, dt)
  G.render.render(dt); endInput()
  // hold the frame rate by trading a little sharpness
  if (!G.settings.auto || game.paused || raw > .2) return; const R = G.render; slow = damp(slow || raw, raw, 1.1, dt); if ((G.scaleT = (G.scaleT ?? 2.5) - dt) > 0) return; G.scaleT = 1.4
  if (slow > .0205) { good = 0; if (R.scale > .8) { R.scale = Math.max(.8, R.scale - .1); R.resize() } else if (!R.saver) R.save(1); else if (R.scale > .62) { R.scale = Math.max(.62, R.scale - .09); R.resize() } else if (R.saver < 2) R.save(2); wait = Math.min(wait * 1.6, 60); G.scaleT = 2.2; slow = .017 }
  else if (slow < .0175 && (good += 1.4) > wait) { good = 0; if (R.saver) R.save(R.saver - 1); else if (R.scale < 1) { R.scale = Math.min(1, R.scale + .1); R.resize() } }
}
if (import.meta.env.DEV) { window.G = G; window.STEP = step; window.CarC = Car; window.FIN = finish; window.HIT = hit; window.INP = I; window.ENDI = endInput }
boot().catch((e) => { console.error(e); ui.loading(0, 'Could not load the game: ' + e.message) })
