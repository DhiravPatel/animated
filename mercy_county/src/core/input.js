import { G, clamp } from './g.js'
export const K = {}, hit = {}, M = { dx: 0, dy: 0, l: false, r: false, wheel: 0 }
export const I = { locked: false, enabled: false, pad: null, mx: 0, my: 0, thr: 0, steer: 0 }
const canvas = () => document.getElementById('view')
export function initInput() {
  addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; if (!e.repeat) hit[e.code] = true; K[e.code] = true; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Quote', 'Slash'].includes(e.code)) e.preventDefault() })
  addEventListener('keyup', (e) => (K[e.code] = false)); addEventListener('blur', () => { for (const k in K) K[k] = false; M.l = M.r = false })
  addEventListener('mousemove', (e) => { if (I.locked) { M.dx += clamp(e.movementX, -200, 200); M.dy += clamp(e.movementY, -200, 200) } })
  addEventListener('mousedown', (e) => { if (!I.locked) { if (I.enabled && e.target === canvas()) I.lock(); return } if (e.button === 0) { M.l = true; hit.Fire = true } if (e.button === 2) { M.r = true; hit.Aim = true } })
  addEventListener('mouseup', (e) => { if (e.button === 0) M.l = false; if (e.button === 2) M.r = false }); addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('wheel', (e) => { M.wheel += Math.sign(e.deltaY) }, { passive: true })
  document.addEventListener('pointerlockchange', () => { const was = I.locked; I.locked = document.pointerLockElement === canvas(); if (was && !I.locked) { M.l = M.r = false; I.onUnlock?.() } })
}
I.lock = () => { try { canvas().requestPointerLock()?.catch?.(() => {}) } catch {} }
I.unlock = () => document.exitPointerLock?.()
const prev = []
export function pollInput() {
  const p = navigator.getGamepads?.()[0]; I.pad = p && p.mapping === 'standard' ? p : null; const dz = (v) => (Math.abs(v) < .16 ? 0 : v * Math.abs(v))
  I.mx = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0); I.my = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0); I.thr = I.my; I.steer = -I.mx; I.sprint = K.ShiftLeft || K.ShiftRight; I.hand = K.Space; I.fire = M.l; I.aim = M.r; I.horn = K.KeyH
  if (I.pad) { const b = I.pad.buttons, a = I.pad.axes, map = { 0: 'Space', 1: 'KeyC', 2: 'KeyR', 3: 'KeyF', 5: 'Fire', 6: 'Aim', 8: 'KeyM', 9: 'Escape', 12: 'KeyE', 14: 'KeyQ', 15: 'KeyN' }; b.forEach((x, i) => { if (x.pressed && !prev[i]) { if (map[i]) hit[map[i]] = true; if (i === 7) hit.Fire = true } prev[i] = x.pressed }); const x = dz(a[0]), y = -dz(a[1]); if (x || y) { I.mx = x; I.my = y; I.steer = -x } M.dx += dz(a[2]) * 16; M.dy += dz(a[3]) * 11; if (b[7].value > .05 || b[6].value > .05) I.thr = b[7].value - b[6].value; I.sprint ||= b[0].pressed; I.hand ||= b[5].pressed || b[0].pressed; I.fire ||= b[7].pressed; I.aim ||= b[6].pressed; I.horn ||= b[10].pressed }
}
export function endInput() { for (const k in hit) hit[k] = false; M.dx = M.dy = M.wheel = 0 }
