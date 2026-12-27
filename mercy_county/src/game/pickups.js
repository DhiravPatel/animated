import * as THREE from 'three'
import { G, V, d2, rnd } from '../core/g.js'
import { model } from '../core/assets.js'
import { GUNS, makeGun } from '../actors/guns.js'
import { height, PLACES } from '../world/map.js'
// Things worth walking over: ammunition, bandages, money, and Earl Harlan's lost tapes.
export const TAPES = [[-73, -50], [22, -101], [-560, 190], [640, -332], [-802, -1002], [830, 692], [-60, -880], [300, 612], [1, 122], [-420, 28]]
export class Pickups {
  constructor() { this.L = [] }
  async add(kind, x, z, o = {}) { const g = new THREE.Group(); let m; if (kind === 'gun') m = makeGun(o.gun); else m = (await model({ med: 'p/medical_box', ammo: 'p/ammo_box', tape: 'p/cassette_player', cash: 'p/vintage_suitcase', suitcase: 'p/vintage_suitcase' }[kind])).clone(); const s = { cash: .32, tape: 1.6, ammo: 1.3 }[kind] || 1; m.scale.setScalar(s); if (kind === 'gun') { m.rotation.x = Math.PI / 2; m.position.y = .05 } if (kind === 'cash') m.rotation.x = -Math.PI / 2; g.add(m); g.position.set(x, (o.y ?? height(x, z)) + .03, z); g.rotation.y = rnd(6); G.scene.add(g); const p = { kind, g, o, p: g.position, t: G.time }; this.L.push(p); return p }
  drop(p, gun) { this.add('gun', p.x + rnd(-.6, .6), p.z + rnd(-.6, .6), { gun, y: p.y, ttl: 60 }) }
  cash(p, n) { this.add('cash', p.x + rnd(-.8, .8), p.z + rnd(-.8, .8), { n, y: p.y, ttl: 60 }) }
  remove(p) { p.g.removeFromParent(); this.L.splice(this.L.indexOf(p), 1) }
  clear() { for (const p of [...this.L]) if (p.kind !== 'tape' && !p.o.keep) this.remove(p) }
  async tapes(found) { for (const p of this.L.filter((x) => x.kind === 'tape')) this.remove(p); for (const [i, [x, z]] of TAPES.entries()) if (!found.includes(i)) await this.add('tape', x, z, { i }) }
  update(dt) { const P = G.player, pp = P.h.pos; if (P.h.dead) return; for (const p of [...this.L]) { if (p.o.ttl && G.time - p.t > p.o.ttl) { this.remove(p); continue } if (P.car || d2(p.p, pp) > 1.25 || Math.abs(p.p.y - pp.y) > 2) continue; if (p.kind === 'med') { if (P.hp >= 100) continue; P.hp = 100; G.ui.note('Patched up') } else if (p.kind === 'gun') { const S = GUNS[p.o.gun], had = P.guns[p.o.gun]; P.give(p.o.gun, p.o.ammo ?? (S.mag + ((rnd(S.mag)) | 0))); G.ui.note(had ? S.label + ' rounds' : S.label); if (!P.cur && !had) P.equip(p.o.gun) } else if (p.kind === 'ammo') { for (const k in P.guns) P.give(k, GUNS[k].pack); G.ui.note('Ammunition') } else if (p.kind === 'cash') { P.money += p.o.n; G.ui.note('$' + p.o.n) } else if (p.kind === 'tape') { G.save.tapes.push(p.o.i); P.money += 50; G.ui.note(`Earl’s tape ${G.save.tapes.length} of ${TAPES.length} · $50`); G.missions.persist() } G.audio.play(p.kind === 'cash' ? 'paper_01' : 'key_open_01', { v: .6 }); p.o.take?.(); this.remove(p) } }
}
