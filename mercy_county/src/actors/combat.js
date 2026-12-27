// Who gets hit by what. Bullets, blasts and bumpers.
import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { G, V, clamp, rnd, d2 } from '../core/g.js'
import { GUNS } from './guns.js'
import { props, removeProp } from '../world/world.js'
const a = V(), b = V(), c = V(), ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 })
export function castWorld(o, d, max, skip) { ray.origin = o; ray.dir = d; const h = G.world.castRayAndGetNormal(ray, max, true, undefined, 0xffff0007, undefined, undefined, skip && ((k) => !skip.includes(k.handle))); return h && { t: h.timeOfImpact, n: V(h.normal.x, h.normal.y, h.normal.z), handle: h.collider.handle } }
export const sees = (from, to, skip) => { const d = a.copy(to).sub(from), l = d.length(); d.divideScalar(l); return !castWorld(from, d.clone(), l - .3, skip) }
function raySeg(o, d, p, q, r) { // closest approach of a ray to a limb
  const u = b.copy(q).sub(p), w = c.copy(o).sub(p), B = d.dot(u), C = u.dot(u), D = d.dot(w), E = u.dot(w), den = C - B * B; let s = den > 1e-6 ? clamp((E - B * D) / den, 0, 1) : 0; const t = B * s - D; if (t < 0) return null; const dx = o.x + d.x * t - (p.x + u.x * s), dy = o.y + d.y * t - (p.y + u.y * s), dz = o.z + d.z * t - (p.z + u.z * s); return dx * dx + dy * dy + dz * dz < r * r ? t : null }
export function hitActor(o, d, max, me) { let best = null; for (const x of G.chars) { if (x === me || x.h.dead || x.ghost) continue; const p = x.h.pos; a.copy(p).sub(o); const t = a.dot(d); if (t < -1 || t > max + 2 || a.addScaledVector(d, -t).lengthSq() > 7) continue; const B = x.h.b, W = (n, y = 0) => { const v = V().setFromMatrixPosition(B[n].matrixWorld); v.y += y; return v }
    for (const [part, p1, p2, r] of [['head', W('Head', .03), W('Head', .13), .125], ['body', W('Pelvis'), W('Neck'), .22], ['legs', W('L_Calf'), W('L_Thigh'), .11], ['legs', W('R_Calf'), W('R_Thigh'), .11]]) { const h = raySeg(o, d, p1, p2, r); if (h !== null && h < max && (!best || h < best.t - (part === 'head' ? .15 : 0))) best = { t: h, x, part } } } return best }
export function fire(me, kind, from, dir, spread, by) {
  const g = GUNS[kind], mz = me.h.muzzle(V()); G.fx.muzzle(mz, dir, g.long); G.audio.shot(by === 'player' ? g.snd : kind === 'pistol' ? (Math.random() < .5 ? 'pistol2' : 'pistol3') : g.snd, mz, by === 'player'); me.h.recoil = g.kick; noise(mz, 75, by); let hits = 0, killed = false, head = false
  for (let i = 0; i < g.pellets; i++) { const d = dir.clone(); d.x += rnd(-spread, spread); d.y += rnd(-spread, spread); d.z += rnd(-spread, spread); d.normalize(); const skip = me.car?.cols.map((k) => k.handle), w = castWorld(from, d, g.range, skip); let t = w ? w.t : g.range; const h = hitActor(from, d, t, me); const end = from.clone().addScaledVector(d, h ? h.t : t); if (i < 2) G.fx.tracer(mz, end)
    if (h) { hits++; head ||= h.part === 'head'; G.fx.blood(end, d); G.audio.play('hit_03', { pos: end, v: .5, ref: 3 }); const dm = g.dmg * (h.part === 'head' ? 3 : h.part === 'legs' ? .65 : 1) * (by === 'player' ? 1.15 : .23); killed = h.x.hurt(dm, by, d.multiplyScalar(g.pellets > 1 ? 2.2 : 3.4), h.part) || killed }
    else if (w) { const o = G.byCollider.get(w.handle), n = w.n; G.fx.impact(end, n, G.surface.get(w.handle) || 'stone'); if (o?.car) { o.car.hurt(g.dmg * (by === 'player' ? .2 : .07), by); o.car.shotBy?.(by, from); hits += .01 } if (o?.prop) { o.prop.hp -= g.dmg; o.prop.body.applyImpulseAtPoint({ x: d.x * 14, y: d.y * 14 + 3, z: d.z * 14 }, end, true); if (o.prop.hp <= 0) burst(o.prop) } o?.target?.(g.dmg, end) } }
  return { hits, killed, head }
}
export function burst(p) { if (p.dead) return; const t = p.body.translation(), v = V(t.x, t.y, t.z); removeProp(p); G.fx.boom(v); blast(v, 7.5, 120) }
export function blast(p, r, dmg, except) { noise(p, 160, 'blast'); setTimeout(() => { for (const c2 of [...G.cars]) { if (c2 === except) continue; const d = c2.pos.distanceTo(p); if (d < r) { const k = 1 - d / r; c2.body.applyImpulse(V().copy(c2.pos).sub(p).normalize().setY(.7).multiplyScalar(c2.S.m * 7 * k), true); c2.hurt(dmg * k) } } for (const q of [...props]) { if (q.dead) continue; const t = q.body.translation(), d = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z); if (d < r * .8) burst(q) } for (const t of G.targets || []) if (!t.done && t.p.distanceTo(p) < r + 2) t.hit(dmg) }, 90)
  for (const x of G.chars) { if (x.h.dead || x.ghost) continue; const d = x.h.pos.distanceTo(p); if (d < r) { const k = 1 - d / r; x.hurt(dmg * k * (x.kind === 'player' ? .6 : 1.4), 'blast', V().copy(x.h.pos).sub(p).normalize().setY(.8).multiplyScalar(9 * k + 2), 'body') } } }
G.blast = blast; G.blastProp = burst
// anything loud: guards look round, townsfolk run
export function noise(p, r, by) { G.noise = { p: p.clone(), r, t: G.time, by }; for (const x of G.chars) if (!x.h.dead && x.hear && d2(x.h.pos, p) < r) x.hear(p, by) }
