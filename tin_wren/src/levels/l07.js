import { level } from './kit.js'
// After the rain. A drop on the back stops the wings, so the garden teaches her to look up before she flaps.
export default level({ id: 'l07', name: 'Wet Grass', world: 'garden', mat: 'turf', front: 'soil', x0: -7, x1: 241, par: 50, room: { sweep: [12, 128] } }, b => {
  // standing water with a low bank in front of it, so that it lies in the garden and is not cut through
  const pond = (x0, x1) => { b.ground(x0 - 1.45, x1 + 1.45, -1.6, { mat: 'soil', z1: 2.2 }); b.ground(x0 - .3, x1 + .3, -.46, { z0: 2, ghost: true, shelf: true }); b.water(x0 + .1, x1 - .1, -.75) }
  // a strip of higher ground behind the water
  const islet = (x0, x1, y = -.3, z1 = -5.4) => b.ground(x0, x1, y, { ghost: true, shelf: true, z0: -15, z1 })
  b.spawn(0)

  // I. The lawn under the wall: a stone, a frog, and the tap that will not shut
  b.ground(-24, 35.5)
  b.prop('stone_e', 8.4); b.prop('rock_low', 13.6); b.box('clod', 17.8, 0, 4); b.frog(22.8, 0, 20.6, 24.6)
  b.dress('standpipe', 27, 0, -1.7); b.drip(29.1, 9.9, 0, { every: 2 }); b.dress('stone_d', 29.2, 0, -1.3); b.note(23.2, 5.1, 'Drops stop your wings')
  b.prop('pot_soil', 32.4); b.dress('periwinkle', 33.4, 3.8, -1.3, { ry: 20 })
  b.dress('fern', -2.5, 0, -7, { ry: 25 }); b.dress('celandine', 4.5, 0, -4.2, { ry: -20 }); b.dress('grass_tuft_big', -4, 0, -3.4); b.dress('dandelion', 9.8, 0, -5.6, { ry: 30 }); b.dress('dock', 19.4, 0, -4.6, { ry: 15 }); b.dress('grass_tuft', 24.2, 0, -4.2); b.dress('fern_low', 28.4, 0, -8.5, { ry: -30 }); b.dress('lawn_small', 5.4, 0, 2.1); b.dress('lawn_small', 19, 0, 2.2)
  b.row(3.6, 6.4, .9, 3); b.arc(9.4, 2.9, 15.2, 3.6, 1.4, 3); b.jewel([30.6, 6.2], [32.4, 6.5], [34.2, 6.2])

  // II. The stool that was left out, standing in the puddle and dripping from its seat
  pond(35.5, 64)
  b.prop('potting_stool', 45.4, -2.1); b.prop('rock_flat_back', 41.4, -2.4); b.prop('rock_low', 51.8, -2.2); b.drip(51.4, 10.3, .6, { every: 2 }); b.drip(43.6, 6.3, 1.4, { every: 2.3, phase: 1 })
  b.mover('bark_a', { path: [[57.7, -1.34], [59.1, -1.22]], speed: .8, wait: .5, rock: true }); b.dress('watering_can', 47.4, 6.72, -2.6, { ry: 8 })
  b.feather(49.4, 8.1).way = [[37.5, 6.8], [43, 6.8]]; b.jewel([41.8, 7.8], [44, 7.8]); b.jewel([39.6, 2.4], [46.4, 2.7], [48.2, 3.2], [50, 2.6]); b.row(57, 60, 1.1, 3)
  islet(50, 63.5); b.dress('grass_tall', 37.6, -1.6, -6.2); b.dress('fern', 57.6, -.4, -8.4, { ry: 16 }); b.dress('grass_tall', 62, -1.6, -4, { ry: 12 }); b.dress('rock_knob', 53.4, -.8, -7.4, { ry: 20 })

  // III. Under the leaves: soft shade, a frog, and a gnome who fell asleep long ago
  b.ground(64, 153.6); b.zone(69, 95, { dark: .84, view: 12.6 }); b.post(67)
  b.frog(75, 0, 72.8, 78.2); b.box('clod', 79.4, 0, 3); b.prop('gnome_lying', 86.4); b.dress('fern_big', 76, 0, -9, { ry: 20 }); b.dress('celandine_leaves', 71, 0, -3.8, { ry: 24 }); b.dress('nettle', 81, 0, -3.4, { ry: -25 }); b.dress('dock', 77.4, 0, -4.2, { ry: -30 }); b.dress('fern', 93, 0, -6.5, { ry: 40 }); b.dress('dandelion_pair', 94.4, 0, -3.2, { ry: 10 }); b.dress('lawn_small', 72, 0, 2.2); b.dress('lawn_small', 90.6, 0, 2.1)
  b.arc(73, 2, 77.6, 2, 1.3, 3); b.jewel([82.2, 5.2], [85.4, 7.3], [88.2, 5], [90.6, 3.9])

  // IV. The stump, and the bed of herbs
  b.prop('stump', 103.4); for (const [a, c, top] of [[-7.2, 6, 1], [-3.2, 2.9, 4.9], [2.9, 4.2, 3]]) b.ground(103.4 + a, 103.4 + c, top, { bare: true, bottom: 0 }); // solid wood inside, so that nobody runs unseen through it
  b.prop('planter_low', 119); b.frog(120.6, 8.06, 117.6, 123.6); b.post(112.4, 8.06); b.dress('moss_small', 105.4, 5, -3)
  b.jewel([100.6, 7.2], [103.4, 7]); b.arc(106.4, 7.4, 110.6, 9.6, 1, 3); b.sparekey(115, 9.3)
  b.dress('trowel_stuck', 116.4, 8, -2.8)

  // V. The gutters: each one drips into the one below, just where she has to climb
  b.zone(117, 168, { view: 15, up: -.6 }); b.prop('gutter', 128, 11.4); b.prop('gutter', 144, 15.6); b.prop('gutter', 167, 15.1); b.drip(135.4, 15.5, 11.5, { every: 1.8 }); b.post(150.2, 15.71)
  for (const [x, y] of [[120.4, -.6], [136.6, 3.6], [136.6, -8.4], [151.6, 3.6], [151.6, -8.4], [159.6, 3.1], [159.6, -8.9]]) b.dress('downpipe', x, y, -4.6)
  b.dress('grass_wiry', 142, 15.7, -1.8); b.dress('moss_small', 147, 15.65, -1.7); b.dress('grass_wiry', 164.4, 15.2, -1.8)
  b.marbles([[174.6, 15.3], [158.2, 15.3], [157.2, -1.9]], { every: 3.4, speed: 5.4 }); b.dress('downpipe_foot', 175.6, 14.4, -.6, { flip: true }); b.dress('downpipe', 175.2, 19.2, -.6)
  b.row(125, 131.6, 12.4, 3); b.row(140.4, 149, 16.6, 4); b.arc(153.4, 17.4, 158, 17, 1.6, 3); b.row(163.6, 170.4, 16.2, 3)
  // a pit for whoever slips: up the lying pot and over the sack, then a wet road of stones that every gutter drips on
  b.prop('pot_lying', 132.3, -.22, { tilt: 5 }); b.dress('lawn_small', 129.9, 0, -.7); b.feather(135.9, 1.6).way = [[133, 9], [137, 7]]; b.prop('compost_bag', 142.3); b.jewel([134, 7.2], [140.6, 9.4], [143.8, 9.4]); b.drip(148.4, 15.1, 0, { every: 2.1, phase: .7 })
  b.prop('rock_flat', 165, -2.8); b.drip(171.4, 14.6, -.75, { every: 2, phase: .4 }); b.jewel([163.4, 2.4], [166.6, 2.4])
  b.dress('grass_tall', 149, 0, -5.4); b.dress('grass_tall', 156, -1.6, -5); b.dress('gnome', 160.6, -.3, -11, { ry: -16 }); b.dress('spade_stuck', 147.4, -.6, -8)

  // VI. The long glide over the second pond
  b.zone(168, 193, { view: 17, up: -1.5 }); b.note(169.6, 21.8, 'Hold {jump} to glide')
  b.drip(177.6, 19.1, -.75, { every: 2.2 }); pond(153.6, 193); b.prop('rock_knob', 177.6, -2.5); b.prop('rock_low', 187.4, -2.2); b.arc(179, 18.2, 191.4, 4.6, 3.4, 6); islet(156, 192.4); b.dress('grass_tall', 185, -.4, -6.2); b.dress('fern_low', 176, -.6, -9, { ry: 12 }); b.dress('grass_tall', 171.4, -1.6, -4.6)
  b.ground(193, 200.5); b.post(196); b.dress('dock', 199, 0, -4.4, { ry: -20 }); b.dress('grass_tuft_big', 194, 0, -4)

  // VII. A piece of bark that floats
  pond(200.5, 226); b.mover('bark_b', { path: [[205.4, -1.35], [221.2, -1.35]], speed: 2.8, ride: true, rock: true }); b.note(198, 5, 'Stand still. It floats.')
  islet(205, 222.6, -.2, -5); b.dress('fern_big', 210.8, -.4, -10.6, { ry: -14 }); b.dress('rock_block', 217.4, -1.4, -7, { ry: 24 }); b.dress('grass_tall', 204.4, -1.6, -4.4); b.dress('grass_tall', 222, -1.6, -5.2, { ry: 30 }); b.dress('dock', 214.6, -.2, -6.4, { ry: -30 })
  b.dress('standpipe', 212, -1.6, -4, { ry: -55 }); b.drip(213.2, 8.2, -.7, { every: 1.9 }); b.feather(213.4, 5.2); b.jewel([208.6, 2.4], [210.8, 3.3], [216, 3.3], [218.2, 2.4])
  b.ground(226, 256); b.goal(234.4); b.dress('stone_cat', 229.6, 0, -4); b.dress('fern', 238, 0, -7); b.row(228.2, 231, .9, 2); b.dress('dandelion', 233.4, 0, -5.4, { ry: 20 })

  // behind it all, and close in front
  for (const [id, x, o] of [['barrel', -4], ['hedge', 14], ['planter', 32], ['sapling', 48], ['bush', 64], ['stump', 80], ['hedge', 96], ['compost', 112], ['sapling', 129, { s: 1.35 }], ['stand', 146], ['bush', 160, { s: 1.4 }], ['sapling', 178], ['planter', 194], ['barrel', 210], ['bush', 230]]) b.card(id, x, o)
  for (const [id, x] of [['pots', 2], ['boots', 15], ['ferns', 38], ['stones', 56], ['can', 66], ['ferns', 88], ['dandelions', 106], ['seedlings', 138], ['grass', 156], ['cat', 172], ['ferns', 186], ['boots', 200], ['pots', 235]]) b.card(id, x)
  b.card('fronds', 6.6); b.card('blades', 61); b.card('fronds', 95); b.card('flowers', 153); b.card('bough', 151, { y: 12.4 }); b.card('blades', 198)
  b.strew('pebbles', -6, 35, 0, .2); b.strew('pebbles', 64, 110, 0, .16); b.strew('pebbles', 128, 153, 0, .16); b.strew('pebbles', 193, 200, 0, .5); b.strew('pebbles', 226, 241, 0, .4)
  b.route([8, 0], [13.6, 2.9], [20, 0], [27, 0], [32.4, 4], [41.4, 1.4], [51.4, .7], [58.4, .1], [67, 0], [80, 0], [84, 3.9], [90, 3], [98, 1], [102, 6], [106, 5.2], [111, 8.4], [118, 8.1], [124, 8.1], [128, 11.5], [134, 11.5], [138, 15.7], [150, 15.7], [153, 15.7], [160, 15.2], [174, 15.2], [186, 8], [195, 0], [205, 0], [221, 0], [228, 0])
})
