import { level } from './kit.js'
// Dusk. Every lantern warms the air above it; between the lanterns there are only moths and her own wings.
export default level({ id: 'l09', name: 'Moth Light', world: 'garden', light: 'night', music: 'night', mat: 'turf', front: 'soil', x0: -7, x1: 241, par: 50, room: { sweep: [20, 157], mote: '#ffd08a', motes: 1.5, fog: '#343c4a', sun: { dir: [-.5, .74, .45], color: '#9cb7f0', intensity: 4 } } }, b => {
  // still water with a low bank in front of it
  const pond = (x0, x1) => { b.ground(x0 - 1.45, x1 + 1.45, -1.6, { mat: 'soil', z1: 2.2 }); b.ground(x0 - .3, x1 + .3, -.46, { z0: 2, ghost: true, shelf: true }); b.water(x0 + .1, x1 - .1, -.75, { tint: '#10141a' }) }
  // a small soft light: a flame behind glass, or a firefly
  const glow = (x, y, z, s, shade = 1.5) => b.card('nearlamp', x + .22 * s, { y: y - .716 * s, z, s, shade, layer: 'mid' })
  const flies = (...at) => { for (const [x, y, z = -2.4] of at) glow(x, y, z, .03 + b.rnd() * .018, 2.8) }
  // a storm lantern, lit, with the warm air that stands over it
  const lamp = (x, y, top, air = {}) => { b.prop('storm_lantern', x, y, { z: -1, ry: 10 }); glow(x, y + 1.95, -.4, .34); if (top) b.draft(x - 1.8, x + 1.8, y + 2.6, top, { power: 8, ...air }) }
  const round = (x, y) => flies([x - 1, y + .5, -1.2], [x + .9, y + .9, -1.6], [x + .5, y - .8, -1]) // fireflies keep company with the feathers
  b.spawn(0)

  // I. The step by the door
  b.ground(-24, 49, 0, { mat: 'paving' }); lamp(5.4, 0); lamp(24.4, 0, 12.6); b.note(18.8, 5.6, 'Hold {jump} in warm air')
  b.dress('stone_cat', 11.4, 0, -4.6); b.dress('pot', -3, 0, -5); b.dress('fern', -1, 0, -8); b.dress('dock', 16.8, 0, -4.2, { ry: 20 }); b.dress('grass_tuft', 14.6, 0, -5.4); b.dress('pot_lying', 21, -.2, -7, { ry: 14, tilt: 7 }); b.dress('lawn_small', 9, 0, 2.2)
  b.jewel([8.4, 1.1], [13, 1.5], [17, 1.1]); b.column(24.4, 5.4, 11.4, 4); b.jewel([27, 12.2], [29.2, 11.2]); b.feather(18.6, 13.6); round(18.6, 13.6)
  flies([2, 5.4, -4], [7.8, 7.6, -6], [14.2, 3.4], [16, 8, -5], [20.4, 9.6, -5])

  // II. The herb bed, and the first moth
  b.prop('planter_low', 38.5); b.post(32, 8.06); b.moth(40, 11.8, { rx: 3, ry: .8, period: 4.6 }); b.dress('periwinkle', 34, 7.9, -2.8, { ry: 20 }); b.dress('celandine', 38, 7.9, -2.8, { ry: -20 }); b.dress('dandelion', 42.4, 7.9, -3, { ry: 30 }); b.dress('trowel_stuck', 45, 8, -2.4); b.row(35.4, 45, 9.1, 4)
  flies([33, 14, -5], [37, 10.6, -4], [44, 13.4, -6], [47, 10.4, -4])

  // III. A lantern on a stone in the water
  b.zone(46, 64, { view: 14, up: -1 }); pond(49, 64); b.prop('rock_flat', 56.4, -2.4); lamp(56.4, 1.35, 12.4); b.arc(48.8, 11.4, 53.6, 7, 1, 3); b.column(56.4, 7.6, 11.2, 2); b.arc(59.2, 12, 66.2, 7.6, 1.6, 3)
  b.dress('grass_tall', 51.6, -1.6, -5.4); b.dress('grass_tall', 61.4, -1.6, -4.8, { ry: 20 }); flies([51.4, 4, -4], [60.8, 5.6, -4], [62.6, 9.4, -5])

  // IV. The fallen tree over the hollow, and the darker road beneath it
  b.ground(63.5, 66.4); b.ground(65, 135.4, -3.6, { mat: 'soil' }); b.dress('moss_wide', 78, -3.6, -3.6, { ry: 20 }); b.dress('dock', 96, -3.6, -4.4, { ry: -20 }); b.dress('grass_tuft', 107.6, -3.6, -5); b.dress('moss', 117.4, -3.6, -3.4, { ry: 40 }); b.dress('grass_tuft_big', 125, -3.6, -5.6); b.prop('dead_trunk', 97.6, -.4); b.zone(66, 128, { dark: .8, view: 14 }); b.moth(79, 8.4, { rx: 3.4, ry: 1.1, period: 4.8 }); b.moth(111, 7.8, { rx: 3.4, ry: 1, period: 4.2, phase: 1.4 })
  b.post(90.4, 3.92); lamp(94, 3.74, 12.4) // a safe light half way
  b.jewel([72, 6], [76, 6.8], [82.4, 5.2], [87, 5.1]); b.column(94, 9.4, 12.2, 3); b.arc(97, 12.2, 106.4, 7.6, 1.2, 4); b.jewel([115.4, 5.4], [119, 6.4], [122.6, 5.6])
  flies([70, 8.6, -5], [74.4, 7.4], [80.6, 9.6, -5], [87, 7.2, -4], [93.6, 8.8, -5], [99.6, 7, -3], [105, 9.4, -6], [111.4, 7.6, -4], [118, 8.6, -5], [125.4, 7.4, -4], [83, -1.4, -4], [95, -2, -3], [104, -1.2, -4], [116, -1.8, -4])
  b.dress('moss', 80, 3.4, -2.4); b.dress('moss_wide', 101.6, 3.2, -2.6); b.dress('fern_low', 84, 3, -4.4, { ry: 15 }); b.dress('fern', 116, 2.4, -5.4, { ry: -20 })
  b.frog(91, -3.6, 87.6, 94.6); b.feather(100.6, -2.5); round(100.6, -2.2); b.frog(112.4, -3.6, 109, 115.6); b.jewel([97, -2.7], [104.4, -2.7], [120, -2.7]); b.box('clod', 73.4, -3.6, 3); lamp(130.8, -3.6, 9.4); b.column(130.8, 2.6, 8.4, 3)

  // V. The tall lamp and the high bed
  b.ground(134, 168.5); b.post(135.6); b.prop('pot_small_down', 139.6); b.prop('wood_lantern', 144.4); glow(144.4, 4.75, -.9, .5); b.draft(142.4, 146.4, 7.4, 20.6, { power: 9 }); b.moth(144.2, 13.8, { rx: 2.7, ry: .9, period: 4 })
  b.zone(141, 166, { view: 14.5, up: -.6 }); b.prop('planter_legs', 157.4); b.post(153, 16.2); b.sparekey(158, 17.5); b.column(144.4, 10, 18.4, 4); b.row(156, 163, 17.3, 2)
  b.dress('grass_tuft_big', 155.6, 16, -4.2, { ry: 20 }); b.dress('grass_tuft', 158.8, 16, -4.8); b.dress('fern', 162, 16, -5.6, { ry: 20 }); b.dress('grass_tuft_big', 137, 0, -5.4); b.dress('dock', 148.6, 0, -3.8, { ry: 20 }); b.prop('compost_bag', 160); b.prop('pot_small_down', 152.8); b.box('clod', 147.4, 0, 4)
  flies([141, 11.4, -4], [147.6, 16.4, -4], [149, 20.4, -6], [154.6, 19.4, -5], [160, 20.8, -6], [165, 19, -4])

  // VI. Three lights on the black water
  b.zone(166, 208, { dark: .8, view: 16.2, up: -4 }); pond(168.5, 208)
  const mooring = (x, y, z) => b.dress('beam_long_post', x, y - 29.68, z, { ry: x * 7 % 30 - 15 })
  for (const [x, air] of [[176, {}], [202.2, { on: 3.2, off: 1.4 }]]) { mooring(x, 5.2, -1); b.ground(x - 1.1, x + 1.1, 5.2, { bare: true }); lamp(x, 5.2, 14.6, air) }
  b.prop('rock_flat', 189.2, -2.4); lamp(189.3, b.prop('pot_small_down', 189.2, 1.36).top, 14.6); mooring(179.4, 3.4, -7.4); mooring(199, 2.6, -7); mooring(205.4, 4.2, -7.2)
  b.moth(182.6, 13, { rx: 2.4, ry: 1, period: 4.4 }); b.moth(195.7, 12.6, { rx: 2.4, ry: 1.2, period: 4, phase: 1 }); b.feather(189.3, 18); round(189.3, 18)
  b.arc(167, 18.2, 173, 13.6, 1.4, 3); b.arc(179, 14.8, 186.6, 12.6, 1.4, 3); b.arc(192.2, 14.4, 199.4, 11.8, 1.4, 3); b.arc(205, 13.2, 211.6, 9.4, 1.4, 3)
  b.dress('grass_tall', 171, -1.6, -4.4); b.dress('grass_tall', 182.6, -1.6, -6, { ry: 20 }); b.dress('grass_tall', 195.6, -1.6, -5.4); b.dress('grass_tall', 206, -1.6, -5, { ry: -20 }); flies([170, 14.6, -5], [180.4, 9, -4], [184.6, 15.8, -5], [193.4, 8.6, -4], [197.4, 15.6, -5], [207, 12, -4], [186, 4, -5])

  // VII. Home light
  b.ground(207.5, 226); b.prop('stump', 218); for (const [a, c, top] of [[-7.2, 6, 1], [-3.2, 2.9, 4.9], [2.9, 4.2, 3]]) b.ground(218 + a, 218 + c, top, { bare: true, bottom: 0 }) // solid wood inside, so that nobody runs unseen through it
  b.ground(225.5, 260, 0, { mat: 'paving' }); lamp(229, 0); b.ring(234, 3, 2.1, 6); b.goal(234, 0, 3); b.dress('gnome', 238.8, 0, -6.4, { ry: -20 }); b.dress('grass_tuft_big', 210, 0, -5.6); b.dress('dock', 226.4, 0, -4.4, { ry: 20 })
  flies([212, 9.4, -4], [221, 9, -5], [225, 5.4, -4])

  // behind it all: hedges, and other people's lamps far off
  for (const [id, x] of [['bush', -4], ['hedge', 14], ['sapling', 32], ['bush', 50], ['hedge', 68], ['stump', 85], ['post', 99], ['bush', 115], ['hedge', 131], ['planter', 146], ['steps', 163], ['bush', 178], ['hedge', 195], ['steps', 212], ['post', 230]]) b.card(id, x)
  for (const [id, x, o] of [['lantern', 8], ['grass', 30], ['stones', 60], ['ferns', 76], ['hanging', 43.4, { y: 7.6 }], ['hanging', 74, { y: 3.6 }], ['lamplight', 110, { y: -3.6 }], ['hanging', 121.6, { y: 4.6 }], ['ferns', 122], ['pots', 148], ['stones', 172], ['lamplight', 224], ['cat', 237]]) b.card(id, x, o)
  b.card('nearhang', 1); b.card('blades', 47); b.card('fronds', 69.4, { y: -3.6 }); b.card('bough', 125.4, { y: 3.4 }); b.card('blades', 214)
  b.route([20, 0], [24.4, 4], [25, 12], [33, 8], [45, 8], [55, 5], [56.4, 11], [68, 5], [80, 4.4], [91, 4], [94, 11], [106, 4], [126, 4], [134.4, 0], [139.6, 3.9], [144.4, 8], [144.4, 17], [152, 16.2], [165, 16.8], [176, 12], [189, 12], [202, 12], [216, 5.8], [228, 0])
})
