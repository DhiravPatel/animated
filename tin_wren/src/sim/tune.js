// How the wren moves. One unit is 5 cm, one step is 1/120 s.
export const HZ = 120, DT = 1 / HZ
export const BODY = { hw: .42, h: 1.25, foot: .24 }
export const RUN = { max: 8.5, up: 62, down: 78, air: 44, airDrag: 16, slip: 9 }
export const JUMP = { v: 17.8, rise: 49.4, cut: 118, fall: 62, max: 23, coyote: 11, buffer: 14, bounce: 15.5 }
export const WING = { flap: 13.7, cost: .34, fall: 3, drain: 1 / .95, settle: 46, refill: 4.5, run: 7.6 }
export const PECK = { v: 15.5, go: 15, hit: 20, wait: 40, reach: 1.15 }
export const DIVE = { v: 27, bounce: 16.5, rest: 13, wide: .95 }
export const HURT = { dents: 3, safe: 150, vx: 7, vy: 10.5, hold: 26 }
export const STEP = .3
// buttons
export const L = 1, R = 2, J = 4, P = 8, D = 16, GIVE = 32 // GIVE: chosen in the pause menu, back to the last post
