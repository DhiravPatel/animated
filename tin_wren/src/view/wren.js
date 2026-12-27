// The tin wren, moved part by part. She is clockwork: quick, a little stiff, never rubbery.
import * as THREE from 'three'
import { cast, picture } from './load.js'
import { rig } from './rig.js'
import { H, FELL, SPENT, WON } from '../sim/sim.js'
import { RUN, PECK, DIVE, HURT } from '../sim/tune.js'
const lerp = (a, b, t) => a + (b - a) * t, near = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)), clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = t => t * t * (3 - 2 * t)
export const PAINTS = ['wren', 'robin', 'kingfisher', 'goldfinch', 'bullfinch', 'tin']

export async function makeWren(paint = 'wren') {
  const g = await cast('wren'), me = new THREE.Group(), tip = new THREE.Group(), yaw = new THREE.Group(), body = rig(g.scene.clone(true)), P = {}; body.traverse(n => { if (n.name) P[n.name] = n }); me.add(tip); tip.add(yaw); yaw.add(body)
  const MID = .66; tip.position.y = MID; yaw.position.y = -MID
  const own = new Map(); body.traverse(n => { if (n.isMesh) { const m = own.get(n.material) ?? own.set(n.material, Object.assign(n.material.clone(), { onBeforeCompile: n.material.onBeforeCompile, customProgramCacheKey: n.material.customProgramCacheKey })).get(n.material); n.material = m; n.castShadow = true; n.frustumCulled = false } }) // its own coat of paint
  const litho = [...own.values()].filter(m => m.name === 'litho'), first = litho[0]?.map, rough = litho[0]?.roughnessMap, metal = litho[0]?.metalnessMap
  const home = Object.fromEntries(Object.entries(P).map(([k, n]) => [k, n.position.clone()]))
  const set = (n, x = 0, y = 0, z = 0) => P[n]?.rotation.set(x, y, z)
  const st = { yaw: -.32, phase: 0, lean: 0, bob: 0, wing: 0, glide: 0, key: 0, head: 0, nod: 0, jaw: 0, tail: 0, tilt: 0, beat: 0, sq: 0, sqv: 0, blink: 0, air: 0, wound: 1, idle: 0, look: 0, lookT: 0, act: null, actT: 0, spin: 0, hx: 0 }
  let seed = 17; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const w = { group: me, parts: P, st,
    async paint(name) { st.coat = name; const o = { flip: false, wrap: true, aniso: 4 }, [t, bare] = await Promise.all([name === 'wren' ? first : picture(`a/c/wren_${name}.webp`, 'always', o), name === 'tin' ? picture('a/c/wren_tin_r.webp', 'always', { ...o, data: true }) : null]); if (st.coat !== name) return; for (const m of litho) { m.map = t; m.roughnessMap = bare ?? rough; m.metalnessMap = bare ?? metal; m.needsUpdate = true } },
    act(name) { st.act = name; st.actT = 0 }, hop(v) { st.sqv += v },
    // S: the rules' state, x y: where to draw her, dt: seconds since the last picture
    update(S, x, y, dt, time) {
      const mode = S[H.MODE], ground = S[H.GROUND] >= 0, vx = S[H.VX], vy = S[H.VY], sp = Math.abs(vx), face = S[H.FACE], pk = S[H.PECK], dv = S[H.DIVE], hurt = S[H.REST] > 0 && S[H.SAFE] - S[H.REST] === HURT.safe - HURT.hold && !dv, moving = ground && sp > .6
      me.position.set(x, y, 0); st.idle = moving || !ground || pk || dv ? 0 : st.idle + dt
      const want = st.pose ?? (face > 0 ? -.3 : .3 - Math.PI); st.yaw = near(st.yaw, want, 19, dt); yaw.rotation.y = st.yaw; const fs = Math.cos(st.yaw), glide = S[H.GLIDE] // she turns past you, never away
      // legs: the stride follows the ground covered, so the feet do not slide
      if (moving) st.phase += sp * dt * 2.05; else st.phase = near(st.phase, Math.round(st.phase / Math.PI) * Math.PI, 14, dt)
      const amp = clamp(sp / RUN.max, 0, 1), sl = Math.sin(st.phase), stride = .78 * amp; st.air = near(st.air, ground ? 0 : 1, 18, dt); const tuck = glide ? -.82 : clamp(.25 - vy * .045, -.87, .7)
      const la = lerp(sl * stride, tuck, st.air), ra = lerp(-sl * stride, tuck * .75 + .12, st.air); set('leg_l', 0, 0, la); set('leg_r', 0, 0, ra)
      const lift = (a, c) => clamp(lerp(-a * .75 + Math.max(0, c) * .5 * amp, -a * .3 - .5, st.air), -.7, .7); set('foot_l', 0, 0, lift(la, Math.cos(st.phase))); set('foot_r', 0, 0, lift(ra, -Math.cos(st.phase)))
      const step = Math.abs(sl); st.bob = near(st.bob, moving ? step * .085 * amp : 0, 30, dt)
      // body
      let lean = ground ? -clamp(vx * face / RUN.max, -1, 1) * .17 + Math.sin(st.phase * 2) * .035 * amp : clamp(vy * .018, -.32, .24), roll = 0
      const push = (vx * face - st.hx) / Math.max(dt, .001); st.hx = vx * face; if (ground) lean -= clamp(push * .0022, -.12, .16)
      let jab = 0; if (pk > 0) { const t = pk / 120; jab = pk < 5 ? -.35 * (pk / 5) : pk <= PECK.go + 4 ? 1 : 1 - ease(clamp((pk - PECK.go - 4) / 18, 0, 1)); lean -= jab * .5 }
      let turn = 0; if (dv) turn = -Math.PI / 2 * ease(clamp(dv / 9, 0, 1)); else if (S[H.REST] > 0 && !hurt && ground) turn = -Math.PI / 2 * ease(clamp((S[H.REST] - 4) / 8, 0, 1))
      if (hurt) st.spin = S[H.REST] / 26 * Math.PI * 2 * -Math.sign(vx || 1) * face; else st.spin = near(st.spin, 0, 20, dt)
      if (mode === SPENT) { const t = S[H.MT] / 120; lean += -.12 * Math.min(1, t * 2); roll = Math.min(1, Math.max(0, t - .25) * 2.6) ** 2 * 1.38 }
      const slope = ground ? Math.atan(clamp(S[H.SLOPE], -1, 1)) * .8 : 0; st.tilt = near(st.tilt, slope, 16, dt); st.lean = near(st.lean, lean, hurt ? 40 : 20, dt)
      tip.rotation.z = st.tilt + (st.lean + turn + st.spin) * fs; tip.rotation.x = roll + st.glide * (.42 + Math.sin(time * 2.3) * .05) + st.beat * .2 // wings out, she banks a little so you see their backs
      // landing gives: a stiff little spring, squashing less than rubber would
      for (let h = dt; h > 1e-9; h -= .02) { const u = Math.min(h, .02); st.sqv += (-st.sq * 420 - st.sqv * 22) * u; st.sq += st.sqv * u } const q = clamp(st.sq, -.16, .16); tip.scale.set(1 - q * .5, 1 + q, 1 - q * .5); tip.position.y = MID * (1 + q) + st.bob + (mode === SPENT ? -.12 * Math.min(1, roll) : 0)
      // wings
      const flap = vy > 1.5 && !ground && S[H.FLAPS] < 1; const beat = glide ? Math.sin(time * 58) * .16 : flap ? Math.sin(time * 40) * .8 : moving ? Math.sin(st.phase * 2) * .04 : 0
      st.wing = near(st.wing, glide ? 1.95 : flap ? 1.8 : ground ? .02 + amp * .07 : dv ? 0 : .5, 24, dt); st.glide = near(st.glide, glide ? 1 : 0, 16, dt); st.beat = near(st.beat, flap ? 1 : 0, 14, dt); const up = Math.max(0, st.wing + (dv ? 0 : beat))
      set('wing_l', up, -.244 * st.glide, 0); set('wing_r', -up, .244 * st.glide, 0) // 0 folded, 1.05 hanging, 1.95 held out, 2.6 straight up
      // tail: cocked, pumping with every stop and start
      const pump = st.idle > .02 && st.idle < .7 ? Math.sin(st.idle * 26) * .22 * (1 - st.idle / .7) : 0; st.tail = near(st.tail, ground ? .02 + amp * -.1 : glide ? .45 : clamp(-vy * .03, -.2, .4), 14, dt); set('tail', 0, 0, st.tail + pump + (dv ? -.18 : 0))
      // head: steadier than the body, as with real birds, and curious when there is time
      if (st.idle > 1.3) { st.lookT -= dt; if (st.lookT <= 0) { st.lookT = .5 + R() * 1.6; st.look = [0, -.75, .55, -.35, 0, -1.05][Math.floor(R() * 6)]; if (R() < .22 && !st.act) w.act(R() < .5 ? 'chirp' : 'peck') } } else { st.look = 0; if (st.idle === 0 && st.act === 'peck') st.act = null }
      st.head = near(st.head, st.look, 26, dt); let nod = -(st.lean + st.tilt) * .55 + (moving ? Math.cos(st.phase * 2) * .06 : 0) - jab * .12, jaw = 0
      if (st.act) { st.actT += dt; const t = st.actT; if (st.act === 'chirp') { jaw = Math.max(0, Math.sin(t * 30)) * .4; nod += .2; if (t > .55) st.act = null } else if (st.act === 'peck') { const k = Math.max(0, Math.sin(t * 9)); tip.rotation.z -= k * .62 * fs; jaw = k * .15; if (t > .7) st.act = null } else if (st.act === 'cheer') { const k = Math.abs(Math.sin(t * 7)); tip.position.y += k * .5; set('wing_l', .5 + k * 1.9); set('wing_r', -.5 - k * 1.9); jaw = k * .35; if (t > 2.6) st.act = null } }
      if (pk > 0) jaw = pk < 6 ? .35 : 0; if (hurt) jaw = .4; st.nod = near(st.nod, nod, 24, dt); st.jaw = near(st.jaw, jaw, 40, dt); set('head', 0, st.head, st.nod); set('jaw', 0, 0, -Math.min(.49, st.jaw))
      // the key turns as the spring runs; it slows when she is nearly run down
      const run = mode === SPENT ? Math.max(0, 1 - S[H.MT] / 90) * 3 : 1.6 + amp * 5 + (glide ? 9 : 0); st.key += run * dt; if (P.key) { P.key.quaternion.setFromAxisAngle(KEY, st.key) }
      // a moment of grace after a knock: she flickers in the light, not out of sight
      const safe = S[H.SAFE] > 0 && mode === 0 && S[H.SAFE] < 126; me.visible = !(safe && S[H.SAFE] % 16 < 5) && !(mode === FELL && S[H.MT] > 40)
    } }
  if (paint !== 'wren') await w.paint(paint).catch(() => {}); return w
}
export const KEY = new THREE.Vector3(-.1961, .9806, 0)
