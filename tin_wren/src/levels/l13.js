import { level } from './kit.js'
// The Great Clock. In at the foot of the case, up through the wheels and the weights, past the pendulum and the ticking train,
// down with a loose wheel, up again on the warm air of a lamp somebody left burning, and out on the Cuckoo's own floor.
export default level({ id: 'l13', name: 'The Great Clock', world: 'clock', mat: 'oak', front: 'oak', x0: -8, x1: 228, fall: -7, par: 110, room: { sweep: [-75, -22], exposure: 1.28 } }, b => {
  const shelf = (x0, x1, y, o = {}) => b.ground(x0, x1, y, { bottom: y - 1.6, shelf: true, ...o }) // a floor you can also go under
  const wall = (x0, x1, y0, y1, o = {}) => b.ground(x0, x1, y1, { bottom: y0, thick: y1 - y0, ...o }) // an upright board or block
  const frame = (x, y = -10, z = -6, o = {}) => b.dress('beam_long_post', x, y, z, o) // the posts of the case
  const wheel = (x, y, r, turn, z = -8, o = {}) => b.gear(x, y, r, { turn, ghost: true, z, skin: 'escape', ...o }) // a wheel that is only seen
  const weight = (x, lo, hi, o) => { const path = o.down ? [[x, hi], [x, lo]] : [[x, lo], [x, hi]], q = { speed: o.speed, wait: o.wait, phase: o.phase }; b.mover('weight_still', { path, ...q }); for (const k of [0, 12.2, 24.4]) b.mover('steel_chain', { z: -.5, path: path.map(([a, c]) => [a, c + 3.95 + k]), ...q }) } // foot between lo and hi, with its chain

  const feather = (x, y, ...way) => { b.feather(x, y).way = way } // way: how to get there, for the prover

  // 1. the foot of the case: quiet, and the wheels she has brought back
  b.spawn(0); b.ground(-24, 26.6, 0)
  const big = b.prop('gear_l_flat', 9.4, 0, { ry: 8 }); b.on(big, 'gear_s_flat', 1.9)
  b.dress('escape_still', 3.4, 0, -4.4, { ry: 14 }); b.dress('oil_can', -3.4, 0, -4.2, { ry: 16 }); b.dress('screwdriver_long', 1.5, 0, -2.1, { ry: 12 })
  b.beetle(17, 0, 14.9, 18.4);
  b.note(3.2, 4.7, 'One last wheel, up top')
  frame(-5.4, 0, -4.6); frame(20.3, 0, -1.65)
  // the way in is shut by a weight; the screw lets it up
  b.screw('latch', 20.3, 1.15, { turns: 3 }); b.mover('weight_still', { path: [[23, 0], [23, 4.5]], signal: 'latch', speed: 4 }); b.mover('steel_chain', { z: -.5, path: [[23, 3.95], [23, 8.45]], signal: 'latch', speed: 4 }); b.prop('beam_long_post', 23, 4.3, { hit: 'solid', z: -2.2 }); b.dress('beam_long', 14, 4.1, -4.7)
  b.row(6.4, 9, 1.9, 2); b.arc(14.8, 1.2, 18.6, 1.2, 2.4, 3)

  // 2. the great wheel and its train: run on them, one with you, one against you
  b.train({ x: 32.5, y: -3.3, size: 'l', turn: -.05 }, { size: 'm', at: 22 }, { size: 's', at: 48 }, { size: 'm', at: 30 })
  b.note(27.6, 5.4, 'Wheels carry you along')
  wheel(36, 10.5, 7.6, .014, -11)
  b.arc(29.6, 2.6, 35.4, 2.9, 1.1, 3); b.jewel([40.3, 4.1], [43.2, 5.9], [44.9, 8.6], [47, 9.7])
  frame(50, -16, -3.4)

  // 3. the weights: they go up and down for ever, and one goes down to a quiet corner
  shelf(50.6, 62, 8, { z0: -14 }); wall(50.9, 52.6, -14, 6.5); b.post(54.6, 8)
  b.ground(52.6, 78, -1); wall(76, 81, -14, 18.4)
  weight(65.6, -.9, 8.4, { speed: 3.2, wait: .9 }); weight(70.6, 6.6, 15.9, { speed: 3.2, wait: .9, down: true })
  b.dress('hook_block', 58.6, 8, -3.2, { ry: 20 }); b.prop('gear_s_flat', 73, -1); b.box('matchbox', 73, -.05, 4); b.dress('brass_candlestick', 56.6, -1, -3.2)
  feather(55, .4, [61.6, 8], [63.6, -1], [59, -1]); b.jewel([63.4, 6], [63.4, 3.4]); b.row(57.6, 60.4, -.3, 2); b.column(65.6, 11, 14, 2); b.column(70.6, 15.5, 20.5, 3)

  // 4. the pendulum hall
  shelf(74.2, 100, 20); b.post(76.8, 20)
  b.pendulum(88.4, 36.2, { len: 14, r: 1.55, amp: .5, period: 4.2 })
  wheel(83, 30, 8.2, -.0125, -12, { tick: 1 }); wheel(95.6, 24.8, 4.4, .0233, -12, { tick: 1, skin: 'gear_s' })
  b.row(84.4, 92.4, 20.8, 4); b.dress('striker_still', 79.4, 20, -3.4, { ry: 15 }); b.dress('bell_still', 97.2, 20, -4.6, { ry: -10 })
  // the board on its long rod, over nothing
  b.pendulum(107, 32.4, { len: 12.9, r: 1, amp: .47, period: 4, ride: true, half: 1.75, deck: 1.1 }); b.water(100, 114.2, 5); b.arc(103, 23.2, 111, 23.2, -1, 3)
  shelf(114, 119.2, 20); b.post(116.4, 20); wall(114.8, 118.4, 2, 18.4)

  // 5. the ticking train: it jumps once a second, and the last wheel goes against her
  b.train({ x: 125, y: 16.6, size: 'l', turn: -.045, tick: 1 }, { size: 'm', at: 40 }, { size: 's', at: 62 }, { size: 'l', at: -5 })
  b.water(119, 146.3, 5); b.jewel([122.6, 23.2], [125.6, 23.4], [130.4, 26.4], [133.4, 28.8]); b.arc(137.4, 31.4, 143.2, 31.4, 1, 3)
  // above it, for the curious: the beam the board hangs from
  b.prop('hook_block', 130, 27.4); b.dress('steel_chain', 130, 30.8, 0); const over = b.prop('beam', 113.6, 32.2, { s: .86 }); feather(101.6, over.top + 1, [130, 31], [126, 33.8], [112, 33.8]); b.row(108, 120, over.top + .8, 3)

  // 6. a loose wheel on its shaft: it does not hold, and down she goes
  shelf(147.1, 157, 29); b.post(149.8, 29); wall(146.3, 148.4, 5, 27.4)
  b.mover('gear_l_flat', { path: [[163, 28.05], [163, 8]], ride: true, speed: 13 }); frame(163, 7, -7.4)
  wheel(168, 16.4, 5.52, -.03, -9.2, { skin: 'gear_m' })
  b.column(163, 15, 26, 4)
  b.ground(147.4, 182.6, 8); shelf(148, 156.2, 16.4, { z0: -9 }); feather(150, 17.5, [158.6, 16.4], [154.6, 16.4]); b.spring(154, 8); b.box('matchbox', 150.8, 8, 4); b.jewel([153.6, 17.2])
  // under the post and up on the warm air
  b.prop('beam_long_post', 170.2, 13, { hit: 'solid' }); b.spider(170.2, 14, 4.6, { period: 3.4 })
  b.dress('oil_lamp', 176.8, 8, -4.2); b.draft(173, 180.2, 8, 39.4, { power: 9.5 }); wall(180.4, 182.4, 8, 35.4, { z1: -.6 }); b.lamp(176.8, 18.4, -3.6, 2.4); b.note(174.4, 18.6, 'Hold {jump} in warm air'); wheel(174.6, 31, 6.4, .02, -9)
  for (let i = 0; i < 8; i++) b.jewel([176.6 + Math.sin(i * .9) * 1.9, 12 + i * 3.3])

  // 7. the bell loft: the last post
  shelf(180.4, 195.2, 37); b.post(188, 37); b.dress('bell_still', 184, 37, -3.6, { ry: 10 }); b.dress('striker_still', 186.6, 37, -4.4); b.sparekey(184.8, 38.2); b.box('matchbox', 182, 37, 4); b.note(185.6, 42.7, 'Beak stuck? Strike it')

  // 8. the Cuckoo's floor
  const C = 205.6, F = 30.5
  shelf(C - 11.4, C + 11.4, F, { mat: 'felt', front: 'oak', z0: -5.6 }); shelf(C + 11.6, 228, F + 5.6, { z0: -9 }); for (const [x0, x1] of [[182.4, C - 11.6], [C + 11.6, 228]]) { b.ground(x0, x1, F - 9.6, { bottom: F - 13 }); wall(x0, x0 + .8, F - 13, F - 8); wall(x1 - .8, x1, F - 13, F - 8); b.water(x0 + .8, x1 - .8, F - 8.7); b.ground(x0, x1, F - 8.45, { bottom: F - 13, thick: 4.55, ghost: true, z0: 2.5, z1: 3.1 }) } // two trays of old oil under the edges
  for (const s of [-1, 1]) b.ground(C + s * 11.2 - .2, C + s * 11.2 + .2, F + .6, { bottom: F, thick: .6, z0: -5.6 }) // a low edge, so that nobody runs off in the joy of winning
  b.cuckoo(C, F, { half: 11, trigger: C - 9, doors: [[-7.4, 8.2], [0, 9.8], [7.4, 8.2]], goal: [C + 13, F + 5.6] }); b.goal(C + 13, F + 5.6, 4)
  b.mover('plank_ramp', { s: .85, path: [[C + 1, F + 17], [C + 1, F - .3]], signal: 'clock', stay: true, speed: 12 })
  wall(C - 10.4, C + 10.4, F + 5.2, F + 13.6, { ghost: true, z0: -5.4, z1: -3.7 }); b.dress('beam_long', C, F + 3.4, -4.2)
  wheel(C - 5.4, F + .6, 6.6, .02, -10.5); wheel(C + 6.2, F - .6, 6.6, -.02, -12); frame(C - 12.4, F - 12, -5); frame(C + 12.4, F - 12, -5)
  b.sparekey(C - 8, F + 3.6); b.sparekey(C + 8, F + 3.6)

  // where the camera stands
  b.zone(26, 50.4, { view: 14, up: .6 }); b.zone(62, 75, { view: 15.5, up: 1.2 }); b.zone(75, 100, { view: 14.5, up: .8 }); b.zone(100, 114, { view: 15, up: .6 }); b.zone(119, 147, { view: 14.5, up: 1.2 })
  b.zone(157, 169, { view: 15, up: -1.6 }); b.zone(169, 180.4, { view: 15, up: 2 }); b.zone(194, 228, { view: 17, fix: [C, F + 5.9], follow: .15, dark: 1.15 })

  // out of focus, behind and in front
  b.card('great', -2); b.card('posts', 15); b.card('pair', 31, { y: 3 }); b.card('hoist', 62, { y: 8 }); b.card('sill', 87, { y: -1 }); b.card('great', 78, { y: 20 }); b.card('ladder', 104, { y: 17 }); b.card('hoist', 102, { y: 35 }); b.card('pair', 124, { y: 18 }); b.card('great', 141, { y: 16, flip: true }); b.card('sill', 152, { y: 8 }); b.card('posts', 170, { y: 9 }); b.card('hoist', 183, { y: 35 }); b.card('great', 206, { y: 28 })
  b.card('drum', 6); b.card('weights', 47, { y: 13 }); b.card('stack', 92, { y: 20 }); b.card('stack', 21, { y: 0, flip: true }); b.card('drum', 57, { y: 8, flip: true }); b.card('bell', 67.6, { y: -1 }); b.card('bell', 119, { y: 35.4 }); b.card('stand', 152.4, { y: 29 }); b.card('weights', 186, { y: 16 })
  b.card('cog', 10, { y: -.9 }); b.card('links', 57, { y: 8.6 }); b.card('rim', 166, { y: 5.6 }); b.card('plumb', 182.4, { y: 38.2 })
  b.strew('filings', -6, 25, 0, .3); b.strew('screws', -4, 24, 0, .6); b.strew('dust', -6, 25, 0, .3); b.strew('dust', 75, 99, 20, .3); b.strew('filings', 75, 99, 20, .25); b.strew('screws', 52, 61, 8, .7); b.strew('dust', 148, 172, 8, .3); b.strew('shavings', 182, 193, 37, .3)

  b.route([14, 1], [19.4, 0], [23, 0], [26, 0], [32.5, 2.2], [40.2, 2.9], [43.2, 4.7], [47, 8.4], [54, 8], [61, 8], [65.6, 12.4], [70.4, 11], [70.6, 20], [77, 20], [88, 20], [99, 20], [107, 20.7], [116, 20], [125, 22.1], [131.4, 25.1], [133.4, 27.4], [139.8, 30.8], [144, 29], [149.8, 29], [162, 29], [163, 9], [171.6, 8], [176.6, 10], [176.6, 25], [177.6, 38.5], [183, 37], [188, 37])
})
