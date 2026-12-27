import { level } from './kit.js'
// Hot Plates. Rings glow and cool in turn, and what stands on a hot ring gives off steam.
// 0 the cold end / 25 first rings / 53 the cold wave and the kettle / 74 a beetle in the crumbs / 87 up the steam to the rack / 112 three steams over the big range / 137 the sink and a wooden bowl / 177 rings that lift, up to the top of the oven
export default level({ id: 'l05', name: 'Hot Plates', world: 'kitchen', mat: 'counter', front: 'counter_edge', x0: -8, x1: 234, par: 50 }, b => {
  const hob = { mat: 'hob', front: 'hob', thick: .45 }, E = .25, S = 6, W = S - 1.2, K = 4
  const ring = (x, y, on, off, phase = 0) => b.burner(x, y, { on, off, phase })
  // the first one lifts; the slow ones up the middle only make the cloud thick enough to see
  const steam = (x0, x1, y0, y1, o = {}, n = 11, from = y0) => { const m = (x0 + x1) / 2; b.draft(x0, x1, from, y1, o); for (let i = 0; i < n; i++) b.draft(m - 1.3, m + 1.3, y0 + (y1 - y0 - 2.4) * (i / n) ** 1.25, y1, { ...o, power: 2.6 }) }
  const rack = (x0, x1, y) => { const g = b.ground(x0, x1, y, { ...hob, thick: .55, bottom: y - .55, shelf: true, z0: -8, z1: 1.8 }); for (const x of [x0 + .5, x1 - .96]) b.ground(x, x + .46, y + 15.8, { mat: 'brassplate', front: 'brassplate', thick: 15.9, bottom: y - .1, ghost: true, z0: -6.6, z1: -6.14 }); return g } // an enamel shelf hung from the ceiling
  const cooker = (x, y) => b.dress('stove', x, y - 17.35, -3.35, { contact: false }) // its front, under the enamel
  b.ground(-24, 25, 0, { thick: 3.4, shelf: true }); b.ground(25, 68.6, E, hob); b.ground(68.6, 94, 0, { thick: 3.4, shelf: true }); b.ground(94, 137, E, hob); b.ground(137, 147, S); b.ground(168.4, 177, S, { thick: 3.6, shelf: true }); b.ground(177, 214, K, hob); b.ground(214, 250, K, { shelf: true })
  cooker(33, E); cooker(43.9, E); cooker(190, K)

  // the cold end of the worktop
  b.spawn(0); b.prop('sweet_potato', 5.4); b.prop('frying_pan', 13); b.prop('milk_tin', 20.8); b.jewel([5.4, 2.2]); b.row(9.6, 12, 1.7, 2); b.jewel([17.6, 1.9], [20.8, 2.6])
  // rings: one alone, one beside a pan, then three that cool one after another
  b.note(28, 6, 'Glowing rings burn'); ring(33, E, 2, 2.4); b.arc(31, 1.6, 35, 1.6, 1.9, 3); b.post(37.6, E)
  ring(42, E, 2, 2, 1); ring(45.8, E, 2, 2, 3); b.prop('frying_pan_down', 48.2, E + .3, { flip: true, z: 0 }); b.jewel([42, 2.9], [45.6, 3]); b.row(48.4, 51.4, 1.9, 2)
  for (let i = 0; i < 3; i++) { ring(56 + i * 3.8, E, 1.9, 2.5, -i * .35); b.jewel([56 + i * 3.8, 1.25]) }
  // the kettle blows back along the rings: it only moves what is in the air
  b.note(52.4, 5.6, 'Wait until the kettle stops'); b.prop('tomato_tin', 69.8, 0); b.prop('kettle', 75.4); b.wind(53, 72.2, 1.35, 7, -54, { on: 1.1, off: 2.1 }); for (let i = 0; i < 5; i++) b.draft(70.8, 72.2, 3.8, 5.4, { power: 1.6, on: 1.1, off: 2.1 }); b.arc(69.8, 3.9, 75.4, 7.3, .9, 3)
  // cold ground
  b.post(80.8); b.box('matchbox', 83, 0, 5); b.beetle(86, 0, 84.2, 88.2)
  // steam
  ring(92, 0, 3, 0); b.prop('brass_pot_low', 92, .3); steam(89.4, 94.6, 2, 9.6); b.note(86.4, 6.2, 'Hold {jump} in the steam'); b.column(92, 4.2, 8.4, 3)
  rack(79, 84.8, 9); b.feather(80.6, 10.1); const s1 = rack(97, 111.4, 8)
  ring(104, E, 2, 2.4)
  b.prop('milk_tin', 104.4, s1.top); b.jewel([102.8, s1.top + 2.3], [106, s1.top + 2.3]); b.sparekey(109, s1.top + 1.2)
  // three steams over the big range
  b.prop('enamel_pot_open', 116.4, E); steam(114.2, 118.6, 3, 10.6, {}, 5, .4)
  ring(124.4, E, 3, 0); b.prop('brass_pot_low', 124.4, E + .3); steam(121.8, 127, 2.4, 10.6, { on: 2.6, off: 1.3 }, 6)
  b.prop('enamel_pot_open', 132.4, E); steam(130.2, 134.6, 3, 10.6, { on: 2.6, off: 1.3, phase: 1.95 }, 6, .4)
  b.jewel([116.4, 11.2], [120.4, 10.6], [124.4, 11.8], [128.4, 10.6], [132.4, 11.2], [136.4, 9.2])
  // the sink
  b.post(140.4, S); b.box('sugar', 143.6, S, 5); b.ground(146, 147.4, S + .1, { ...hob, thick: 1.6, ghost: true, shelf: true, z1: 3.12 }); b.ground(167.6, 169, S + .1, { ...hob, thick: 1.6, ghost: true, shelf: true, z1: 3.12 }); b.ground(147, 168.4, W + .3, { ...hob, thick: 6, ghost: true, shelf: true, z0: 2.3, z1: 3 })
  b.water(147, 168.4, W, { tint: '#7d8a86' }); b.mover('bowl_rough', { path: [[151, W - .32], [164.6, W - .32]], ride: true, speed: 4.2, rock: true }); b.drip(160.2, 18, W, { every: 2.2 }); b.feather(157.2, 11); b.row(154.6, 162.4, W + 1.8, 3)
  b.post(172, S)
  // rings that lift: the pot steams only while its ring glows
  ring(184, K, 2.6, 1.9); b.prop('brass_pot_low', 184, K + .3); steam(181.4, 186.6, 6, 13.2, { on: 2.6, off: 1.9 }); b.note(179, 11, 'Hot rings lift, too'); b.column(184, 9, 12, 2)
  const s2 = rack(189.6, 197, 11.6); ring(194.6, K, 2.4, 2.4)
  ring(202.4, K, 2.6, 1.9, 1.2); b.prop('enamel_pot_open', 202.4, K + .3); steam(200, 204.8, 6.8, 14.4, { on: 2.6, off: 1.9, phase: 1.2 }, 11, K + .4); b.arc(198.4, 13.4, 202.4, 14.6, .5, 3)
  ring(210.6, K, 2.8, 1.7); b.prop('brass_pot_low', 210.6, K + .3); steam(208, 213.2, 6, 19.4, { on: 2.8, off: 1.7, power: 12 }, 12); b.column(210.6, 9.4, 18, 3)
  // the last one is the strongest: it starts a good second after the one before, and carries you well over the top of the oven, where the wheel lies
  const oven = b.prop('microwave', 226.2, K), f = b.feather(206.2, 21.6); f.way = [[209.4, 19.3]]; b.jewel([213.8, 18.4], [216.4, 16.8], [218.8, 15.6]); b.goal(224.8, oven.top, 2)

  // the room behind
  b.dress('cutting_board_up', -3, 0, -5, { ry: 8 }); b.dress('onion', 2.4, 0, -4); b.dress('enamel_pot', 8, 0, -6.6); b.dress('brass_pot', 18, 0, -7.4); b.dress('bottle_red', 24, 0, -5)
  b.dress('salt_box', 29.6, E, -5.4); b.dress('clay_pot', 38, E, -7.4); b.dress('bottle_green', 59, E, -7); b.dress('salt_box', 67, E, -5.4)
  b.dress('bean_tin', 79.4, 0, -5.4); b.dress('cutting_board', 86, 0, -7); b.dress('sweet_potato', 87, .83, -6.6)
  b.dress('bean_tin', 102, s1.top, -5.4); b.dress('salt_box', 107.4, s1.top, -5.2); b.dress('microwave', 96, E - .25, -13, { ry: 5 })
  b.dress('flower_jug', 143, S, -5.6); b.dress('teapot', 138.6, S, -5.4); b.dress('salt_box', 170, S, -5); b.dress('milk_carton', 174.4, S, -6); b.dress('tomato_tin', 193, s2.top, -5); b.dress('milk_tin', 195, s2.top, -4.4); b.dress('teapot', 218.9, oven.top, -4.6); b.dress('plate', 227.9, oven.top, -4); b.dress('sweet_potato', 227.9, oven.top + .1, -4); b.dress('flower_jug', 231.4, oven.top, -4.4)
  b.strew('sugar', 80, 90, 0, .8); b.strew('dust', -6, 24, 0, .4)
  for (const [id, x, y] of [['oven', 2], ['dresser', 24], ['plates', 46], ['vases', 74], ['stove', 112], ['oven', 126], ['plant', 139, S], ['vases', 182, K], ['plates', 206, K], ['dresser', 229, 11]]) b.card(id, x, { y: y ?? 0 })
  for (const [id, x, y] of [['roots', 12], ['copper', 36], ['larder', 86], ['crock', 118]]) b.card(id, x, { y: y ?? 0 })
  b.card('leaves', -4); b.card('spoons', 23, { y: -1.3 }); b.card('pans', 61, { y: 1.6 }); b.card('pans', 171, { y: S + 2 })
  b.zone(53, 80, { view: 14 }); b.zone(88, 96, { view: 16.5, dark: .82 }); b.zone(96, 137, { view: 17.5, up: -3.6, dark: .78 }); b.zone(137, 176, { view: 14 }); b.zone(176, 188, { view: 17.5, up: 0, dark: .86 }); b.zone(188, 207, { view: 18, up: -3.8, dark: .8 }); b.zone(207, 215.4, { view: 18, up: .6, dark: .86 }); b.zone(215.4, 240, { view: 14.5 })
  b.route([0, 0], [13, .6], [20.8, 1.5], [28, .3], [38, .3], [45, 1.6], [53, .3], [66.6, .3], [69.8, 2.4], [75.5, 6.1], [81, 0], [87.4, 0], [89.6, 2.9], [92, 2.2], [92.4, 9], [98, 8.4], [111, 8], [116.4, 9.6], [120.4, 9.6], [124.4, 9.6], [128.4, 9.6], [132.4, 9.6], [139, S], [146, S], [151, 4.9], [158, 4.9], [164.6, 4.9], [167, 6], [171, S], [179, S], [181.6, 6.8], [184, 6.2], [185, 12.4], [190, 11.6], [196.4, 11.6], [202.4, 13.4], [210.6, 15], [211.6, 18.6], [216.6, 14.1])
})
