import * as THREE from 'three'
import { model } from '../core/assets.js'
import { V } from '../core/g.js'
// Each gun is re-seated so its grip is at the origin and its barrel points down +X.
export const GUNS = {
  pistol: { label: 'P38 pistol', src: 'p/service_pistol', grip: [-.052, .045, 0], rot: 0, muzzle: [.165, .045, 0], long: false, dmg: 34, rate: .2, mag: 8, reload: 1.5, spread: .012, range: 130, kick: 1, snd: 'pistol', pellets: 1, cost: 40, pack: 24 },
  shotgun: { label: 'Pump shotgun', src: 'b/shotgun', grip: [0, .06, .17], rot: -Math.PI / 2, muzzle: [.68, .06, 0], long: true, fore: .38, dmg: 19, rate: .85, mag: 6, reload: 2.4, spread: .05, range: 45, kick: 2.6, snd: 'shotgun', pellets: 8, cost: 60, pack: 12 },
  rifle: { label: 'Hunting rifle', src: 'p/bolt_action_rifle_7_62', grip: [-.255, .085, 0], rot: 0, muzzle: [.88, .035, 0], long: true, fore: .36, dmg: 110, rate: 1.15, mag: 5, reload: 2.6, spread: .0015, range: 420, kick: 3, snd: 'rifle', pellets: 1, cost: 70, pack: 10, zoom: 2.4 },
}
const src = {}
export const loadGuns = () => Promise.all(Object.entries(GUNS).map(async ([k, g]) => { const m = (await model(g.src)).clone(), h = new THREE.Group(); m.position.set(-g.grip[0], -g.grip[1], -g.grip[2]); const r = new THREE.Group(); r.add(m); r.rotation.y = g.rot; h.add(r); src[k] = h }))
export function makeGun(k) { const g = src[k].clone(); g.userData = { kind: k, long: GUNS[k].long, fore: GUNS[k].fore, muzzle: V(...GUNS[k].muzzle) }; return g }
