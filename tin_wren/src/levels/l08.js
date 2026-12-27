import { level } from './kit.js'
// The potting table by the house wall. Rulers tip under her, and a wind comes and goes: with her, then against her, then the only way across.
export default level({ id: 'l08', name: 'The Potting Table', world: 'garden', mat: 'potting', front: 'potting_edge', x0: -7, x1: 243, fall: -8.5, dark: -5.5, par: 50, room: { sweep: [152, 262] } }, b => {
  // a length of table: a thick top on square legs, open below
  const table = (x0, x1, legs = [x0 + 2.4, x1 - 2.4], y = 0) => { b.ground(x0, x1, y, { bottom: y - 1.6, thick: 1.6 }); for (const x of legs) b.dress('beam_long_post', x, y - 31.5, -2.6) }
  b.spawn(0)

  // I. Seed trays, and the first ruler
  table(-24, 33, [2, 30])
  b.prop('seed_tray_full', 5.4); b.prop('seed_tray', 10); b.dress('sorrel_flowers', 4.8, 1, -.9, { ry: 20 }); b.dress('periwinkle_low', 6.4, 1, -1.2, { ry: -30 }); b.beetle(14.4, 0, 12.8, 16)
  b.seesaw(20.6, 1.5, { half: 4.2, rest: .32, floor: 0 }); b.note(18.8, 5.4, 'Rulers tip. Keep moving.'); b.prop('pot_soil', 27.8); b.dress('celandine', 28.6, 3.8, -1.6, { ry: 30 })
  b.dress('watering_can', -1.6, 0, -5.4, { ry: 24 }); b.dress('pot_lying', 13.6, -.2, -6.4, { ry: 24, tilt: 7 }); b.dress('gloves', 3.4, 0, 1.6, { s: .9, ry: 160 }); b.dress('trowel', 19.4, 0, -4, { ry: 32 }); b.dress('pot_small', 21.4, 0, -7); b.dress('pot', 32, 0, -7.2)
  b.row(8.6, 11.4, 2.2, 3); b.jewel([18.2, 1.9], [20.6, 2.9], [23, 3.8]); b.jewel([27.8, 6.4], [30.8, 4.2])

  // II. A ruler over nothing
  b.seesaw(39, .9, { half: 4.6, floor: -14 }); b.arc(34.6, 2, 43.6, 2, 1.4, 5)

  // II b. The lower shelf: fall between ruler and table and there is a feather in the dark, and a spring to get back up
  b.ground(42.6, 70, -5.6, { bottom: -7.2, thick: 1.6 }); b.jewel([44.4, -2.6], [45.4, -4.4]); b.row(50.6, 57.6, -4.6, 5); b.feather(60, -3.2).way = [[44.4, -3], [56, -5.6]]; b.spring(67.4, -5.6)
  b.dress('pot_small_down', 49, -5.6, -4.4); b.dress('seed_tray', 54.4, -5.6, -4.8, { ry: 12 }); b.dress('pot_lying_l', 59.8, -5.6, -5, { ry: -14 })

  // III. The wind at her back
  table(45, 65, [47.4, 62.6]); b.post(47.4); b.wind(48, 78, -3, 16, 64, { on: 2.4, off: 1.8 })
  b.prop('pot_lying', 54, -.22, { tilt: 5 }); b.dress('fern', 59.2, .4, -4.2, { ry: 30, s: .8 }); b.prop('gloves', 61, 0, { ry: 8 }); b.box('clod', 58.4, 0, 3); b.note(60.6, 5.6, 'The wind comes and goes')
  b.dress('seed_tray', 49.8, 0, -5.4, { ry: 14 }); b.dress('pot_small_down', 59.4, 0, -6.6); b.dress('spade_stuck', 71.4, -15.6, -9.8)
  b.jewel([51, 4.4], [53.4, 6.4], [55.6, 7.2]); b.arc(64, 3, 75, 2.6, 3, 6)

  // IV. The tower of pots
  table(75.5, 101.5, [78, 99]); b.prop('pot_soil', 81.9)
  const crate = b.prop('rope_crate', 93.5, 0, { s: 1.14 }), a = b.prop('pot_small_down', 88.3, crate.top), c = b.prop('pot_down', 93.7, crate.top), d = b.prop('pot_small_down', 99.1, crate.top), top = b.prop('pot_soil', 99.1, d.top)
  b.zone(84, 118, { view: 16.5, up: -1 }); b.dress('grass_wiry', 81, 3.9, -1.4); b.dress('periwinkle', 100.6, top.top - .5, -1.6, { ry: -20 }); b.post(98, top.top - .36)
  b.jewel([81.9, 6], [85.4, 9.4], [88.3, a.top + 1.2], [91, 13.6], [93.7, c.top + 1.2], [96.6, 16.4]); b.dress('pot', 86.6, 0, -7.4); b.dress('watering_can_tipped', 79, 0, -5.6, { ry: 20 })

  // V. Wait for it
  b.wind(100, 125, 5, 26, 66, { on: 2.6, off: 2.3, phase: 1 }); b.note(96, 21.2, 'Wait for the wind'); b.arc(103, 19.4, 119.6, 11.4, 2.6, 7); b.feather(107, 21.4)
  table(121.3, 141, [123.6, 138.6]); b.prop('planter_low', 130); b.post(123.6, 8.06); b.sparekey(126, 9.3); b.box('clod', 128.6, 8.06, 3)
  b.dress('periwinkle_low', 126, 7.9, -2.6, { ry: 20 }); b.dress('dandelion', 129.6, 7.9, -2.8, { ry: -20 }); b.dress('celandine_leaves', 133.4, 7.8, -2.4, { ry: 30 }); b.dress('trowel_stuck', 136.6, 8, -2.6); b.row(130, 136, 9.2, 4)

  // VI. The wind in her face
  b.zone(138, 178, { view: 14.5 }); b.wind(140, 176, -4, 15, -56, { on: 1.5, off: 2.3 })
  b.dress('gnome', 164.6, -10, -7, { ry: -20 }); b.dress('spade_stuck', 150, -14.4, -6); b.seesaw(146, 5, { half: 4.6, floor: -14 }); b.prop('potting_stool', 158, -9); b.frog(159.4, -.18, 157.4, 161.6); b.seesaw(169, 1, { half: 4.6, floor: -14 })
  b.jewel([143, 7.4], [146, 6.3], [149.4, 6.6], [151.6, 4]); b.row(154, 156.4, 1, 2); b.jewel([163.6, 3.4], [166.4, 3.2], [171.6, 3], [174, 3])

  // VII. The spade across
  table(176, 185.5); b.post(178.6); b.prop('spade', 193.5, -.02); b.beetle(195, .88, 190, 200, { speed: 2.6 }); table(201.5, 209.4, [204, 208])
  b.arc(186, 2, 192, 2, 1.8, 4); b.jewel([197, 3.4], [200, 2]); b.dress('pot_lying_l', 180.6, 0, -6, { ry: -20 }); b.dress('seed_tray_full', 204, 0, -5); b.dress('dandelion', 204, 1, -5)

  // VIII. The last ruler, and what is kept under the table
  b.seesaw(213.4, .5, { half: 4.6, max: 1.3, swing: 1.7, floor: -5.6 }); table(217.6, 228, [226]); b.prop('compost_bag', 224.6); b.feather(219, 1.5)
  b.jewel([211, 1.6], [213.4, 1.6], [215.8, 1.6]); b.ground(204, 256, -5.6, { bottom: -7.2, thick: 1.6 }); b.zone(208, 230, { dark: .72, up: -.6 }); b.zone(230, 250, { view: 12.5 })
  b.jewel([215, -2.4], [215.4, -4.4]); b.row(219, 228, -4.6, 6); b.dress('pot', 207.4, -5.6, -4.6); b.dress('pot_small', 211.6, -5.6, -5.4); b.dress('pot_lying', 222.4, -5.6, -4.8, { ry: 16, tilt: 5 }); b.dress('seed_tray', 228.6, -5.6, -4.6, { ry: -14 }); b.dress('watering_can', 233, -5.6, -5, { ry: -16 }); b.goal(236.6, -5.6, 2)

  for (const [id, x, y] of [['stand', -3], ['barrel', 17], ['planter', 36], ['sapling', 54], ['compost', 72], ['bush', 90], ['stand', 107], ['barrel', 124], ['planter', 142], ['sapling', 158], ['hedge', 174], ['bush', 192], ['compost', 210], ['stand', 228]]) b.card(id, x, { y: y ?? 0 })
  for (const [id, x] of [['seedlings', 9], ['pots', 26], ['seedlings', 56], ['can', 80], ['pots', 94], ['can', 133], ['pots', 181], ['seedlings', 206]]) b.card(id, x)
  for (const [id, x] of [['hedge', 40], ['bush', 70], ['hedge', 110], ['hedge', 150], ['bush', 170], ['hedge', 194]]) b.card(id, x, { y: -10.5, z: -21.4, shade: .8 }) // the garden, far below the gaps
  b.ground(171, 212, 0, { ghost: true, z0: -26, z1: -7, bottom: -1.6, thick: 1.6 }) // a second table behind
  for (const x of [173.4, 190, 208]) b.dress('beam_long_post', x, -31.5, -8.4)
  b.card('rim', 11.4); b.card('flowers', 91); b.card('bough', 128, { y: 8 }); b.card('twigs', 181); b.card('rim', 243.6, { y: -5.6 })
  b.strew('pebbles', -6, 33, 0, .3); b.strew('pebbles', 45, 65, 0, .5); b.strew('pebbles', 76, 103, 0, .4); b.strew('pebbles', 176, 185, 0, .6); b.strew('pebbles', 204, 240, -5.6, .4)
  b.route([5, 1.1], [10, 1.2], [15, 0], [20.6, 1.6], [28, 4], [32, 0], [39, 1], [46, 0], [54, 5], [61, .8], [64, 0], [76.5, 0], [82, 4], [87, 7.7], [88.3, 11.5], [93.7, 12.7], [99, 15.6], [121.5, 8.1], [137, 8.1], [146, 5], [154, -.2], [162, -.2], [169, 1], [177, 0], [184, .5], [203, .5], [208, 0], [214, .3], [216, -5.6], [225, -5.6])
})
