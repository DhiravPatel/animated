// Shared game state and small maths helpers.
import * as THREE from 'three'
export const G = {
  time: 0, dt: 0, hour: 17.2, dayRate: 1 / 100, // game hours per real second
  scene: null, camera: null, world: null, player: null, chars: [], cars: [], missions: null, ui: null, audio: null, fx: null,
  settings: { quality: 'high', volume: 0.8, music: 0.6, sens: 1, invert: false, subs: true },
}
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt))
export const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }
export const dampAngle = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt))
export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a))
export const pick = (a) => a[(Math.random() * a.length) | 0]
export const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export function seeded(s) { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
