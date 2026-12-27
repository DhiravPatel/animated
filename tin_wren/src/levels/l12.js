import { level } from './kit.js'
// XII: somebody large lives up here. First it runs from her, then across her way, then she walks over its bed, and then it runs after her.
// A lit hole too small for a rat; it finds the way over the roof; and one last glide that it cannot follow.

// a piece of plain old wood, cut to measure
const wood = (b, x0, x1, y0, y1, z0, z1, o = {}) => b.ground(x0, x1, y1, { bottom: y0, thick: y1 - y0, z0, z1, shelf: true, mat: 'boards', front: 'boards_edge', ...o })
const pile = (b, x, y, list) => { let h = { x, top: y }; list.forEach((id, i) => { h = b.on({ x, top: h.top }, id, (i % 2 ? .22 : -.18)) }); return h }
// a trestle under a board: legs before and behind, so that a rat can run between
const trestle = (b, x, y0, y1) => { for (const z of [1.1, -2.3]) wood(b, x - .45, x + .45, y0, y1, z, z + .75, { ghost: true }) }
// a lantern somebody left alight
const lantern = (b, x, y, z, strong = 1.3) => { b.dress('storm_lantern', x, y, z, { ry: 12 }); b.lamp(x, y + 2.1, z + .5, strong) }

export default level({ id: 'l12', name: 'Shadow of the Rat', world: 'attic', mat: 'boards', front: 'boards_edge', x0: -9, x1: 282, fall: -9, par: 60, dim: .38 }, b => {
  b.spawn(0); b.ground(-24, 121)

  // 1. one lamp, crumbs, and something that bolts away
  b.dress('hanging_lamp', 5.4, 8.6, -3.4); b.lamp(5.4, 9.6, -3, 5); b.lamp(5.6, 6.6, .4, 3)
  pile(b, 7.8, 0, ['old_book_brown', 'old_book_teal']); const bag = b.prop('suitcase_brown_lying', 16.4); b.arc(4, 1.4, 12, 6.2, 1.2, 4); b.row(14, 20, 5.7, 3)
  b.ratrun(20, 70, 0, { dir: 1, a: 14, b: 19.6, warn: .25, speed: 11.5, rest: 90 }); b.zone(10, 24, { view: 14.5, up: -2 })
  b.dress('china_horse', 1.4, 0, -6, { ry: 12 }); b.dress('oval_portrait', -5, 0, -8, { ry: 10 }); b.dress('rocking_chair', 22.8, 0, -12.8); b.card('mirror', 12); b.card('greenchair', 34)

  // 2. its run. When it squeaks, be on something
  b.post(26.4); b.note(29.4, 6, 'When it squeaks, climb')
  b.ratrun(18, 70, 0, { dir: -1, a: 35, b: 61.6, warn: 1.15, speed: 18, rest: 2.2 })
  b.prop('little_stool', 35.6, 0, { z: -3.4 }); b.prop('old_hat', 43.6, 0, { z: -3.9 }); b.prop('rusted_can_lying', 51.4, 0, { z: -2.9 }); b.prop('leather_ball', 59.2, 0, { z: -3.7, bounce: 21 }); const box = b.prop('cardboard_box_wide', 70, 0, { z: -2.2 })
  b.jewel([35.6, 4.8], [39.6, 1.2], [43.6, 3.7], [47.6, 1.2], [51.4, 3.7], [55.4, 1.2]); b.arc(59.2, 6.4, 66, 8.4, 2, 3)
  wood(b, 48.6, 55, 9.2, 9.7, -4.6, .8); b.feather(50.4, 11).way = [[59.2, 4.4], [54, 9.7]]; b.dress('small_photo', 53, 9.7, -3, { ry: -8 })
  lantern(b, 47.6, 0, -6.4, 4); b.dress('suitcase_stack', 39, 0, -13); b.dress('sea_chest', 60, 0, -11); b.dress('beam_long_post', 55.8, 0, -6); b.dress('ukulele_lean', 31, 0, -6); b.card('wheel', 50); b.card('pile', 66)

  // 3. its bed, under a board. Everything that ever shone is here
  b.post(68.7, 6.46); b.prop('old_book_teal', 71.9, 6.46); b.prop('plank', 87.8, 6.4); b.note(82, 12.4, '{dive} and {jump} to slip down'); trestle(b, 100.4, 0, 6.5); wood(b, 112.6, 113.5, 0, 6.3, -3.4, -2.5, { ghost: true }); b.crumble('seed_board', 107.4, 6.35, { hold: .55 }); b.zone(76, 101, { view: 17.5, up: -4.4, dark: .34 }); b.zone(101, 119, { view: 15, up: -2 })
  b.row(80, 97, 8.4, 6); b.feather(78, 1.1).way = [[98, 7], [96, 0], [84, 0]]
  b.dress('cushion', 90, 0, -7); lantern(b, 83, 0, -4.4, 3.4); b.dress('alarm_clock', 86.6, 0, -2.8, { ry: -16 }); b.dress('strawberry_cake', 93.6, 0, -4.2); b.dress('pocket_watch_up', 80.8, 0, -2.6, { ry: 20 }); b.dress('chess_king_white_lying', 95.8, 0, -1.6, { ry: 30 }); b.dress('apple', 97.6, 0, -3.4); b.dress('candelabra', 104, 0, -8); b.dress('bun_a', 91.6, 0, 1.7)
  b.strew('crumbs', 78, 99, 0, 1); b.jewel([82, .9], [86, .9], [91.6, .9], [95.6, .9]); b.card('chest', 90, { z: -13 }); b.card('commode', 108)

  // 4. run!
  b.chaser('rat', [[89, 0], [120, 0], [123, 1.9], [125.8, 0], [126.6, .25], [135.8, 2.4], [152.9, 6.93], [156.8, 6.75], [157.6, 8.85], [162.4, 8.85], [163.2, 6.73], [167.5, 6.73], [170.4, 3.4], [172, 0], [174.5, 0]], { speed: 7.6, lead: 10.6, trigger: 100 })
  b.ground(119, 127, -.06, { ghost: true, z1: -5.5 }); b.ground(125, 197.6); b.ground(195.6, 261.4, -.02, { ghost: true, z1: -7.5 }); b.ground(193, 288, -8, { ghost: true, z1: -8.7 }); b.post(155.2, 6.73); b.prop('plank_ramp', 139.6, -.16); b.prop('rope_crate', 160.2); b.prop('cheese_box_edge', 160, 6.73, { ry: 4 }); b.zone(119, 156, { view: 15.4 }); b.zone(156, 177.3, { view: 16.5, up: -2.4 })
  b.row(111, 118, 1, 4); b.arc(120.4, 1.6, 126, 1.6, 1.5, 4); b.jewel([131, 2.8], [136, 4], [141, 5.4], [146, 6.6], [151, 8]); b.arc(163, 10.4, 171, 5, 1.4, 4); b.row(173, 176, .9, 2)
  b.dress('sea_chest', 140, 0, -10); b.dress('painting_town_lean', 159.2, 0, -8.4); b.dress('painting', 128, 0, -8.6, { ry: 5 }); b.dress('old_mirror', 171, 0, -8.4, { ry: -5 }); b.dress('beam_long', 166, 17, -7, { tilt: -16 }); b.dress('hanging_lamp', 145.6, 12.6, -3.6); b.lamp(145.6, 13.4, -3.2, 5); b.lamp(146, 10, -.6, 3.4); b.card('rocker', 125); b.card('ladder', 148); b.card('armchair', 168)

  // 5. a packing case with a hole in it: too small for some
  wood(b, 177, 177.7, 1.55, 9.4, -6, 1.8); wood(b, 177, 186.4, 9.4, 10, -6.2, 2); wood(b, 190.6, 199.2, 9.4, 10, -6.2, 2); wood(b, 196.6, 197.3, 0, 9.4, -6, 1.8); wood(b, 177.2, 197, .1, 4.6, -6.4, -6, { ghost: true }); wood(b, 177.2, 197, 4.75, 9.3, -6.4, -6, { ghost: true })
  b.zone(177.3, 198, { view: 13, dark: .34 }); b.lamp(177.6, 1.2, .8, 2.4); lantern(b, 182.4, 0, -3, 3.6); b.post(180); b.prop('toolbox', 191.4); for (const x of [193, 193.9]) b.prop('old_book_red_up', x, 3.76); wood(b, 180.2, 186, 6.2, 6.8, -5.9, 1.4); b.sparekey(182, 8)
  b.jewel([188.6, 5.4], [185, 8], [188.4, 11.8]); b.box('sugar', 184.6, 0, 4); b.dress('wall_phone', 189.4, 0, -4.4, { ry: -8, s: .92 }); b.card('telly', 194)

  // 6. it knew the way over the roof
  b.prop('cardboard_box_wide', 181.3, 10, { z: -2.4 }) // it waits behind this
  b.chaser('rat', [[182.6, 10], [186, 10], [188.6, 11.4], [191, 10], [198.6, 10], [202, 12.2], [208, 13.2], [213, 11.4], [215.6, 9.15], [218.4, 9.5], [228.6, 12.3], [231.4, 14.6], [234.2, 13.75], [242.4, 13.75]], { speed: 7.7, lead: 10.6, trigger: 192.6 })
  b.zone(198, 262, { view: 15.5, up: -.4, dark: .38 }); b.post(191.8, 10); b.crumble('painting_lying', 207.4, 9.3, { hold: 1 }); b.prop('suitcase_stack', 222); b.prop('chess_board_ramp', 223.4, 8.98); pile(b, 227, 9.15, ['old_book_brown', 'old_book_pink']); b.prop('suitcase_brown_end', 238.8)
  b.arc(199, 11.4, 203, 10.8, 1.2, 3); b.arc(212, 11, 216, 10.6, 1.3, 3); b.jewel([219.6, 11], [223, 12], [226.6, 13]); b.arc(229.4, 14, 235, 15.2, 1.5, 3)
  b.dress('hanging_lamp', 222.4, 18, -3.8); b.lamp(222.4, 18.8, -3.4, 5); b.lamp(222.8, 15.4, -.6, 3.6); b.dress('spinning_wheel', 210, 0, -11); b.dress('beam_long_post', 217, 0, -9); b.dress('beam_long', 205.9, 26.4, -8.2, { tilt: -42 }); b.dress('beam_long', 228.1, 26.4, -8.2, { tilt: 42 }); b.dress('sea_chest', 241.4, 0, -9.8); b.dress('oval_portrait', 235, 9.28, -9, { ry: 8 }); b.dress('candelabra', 243, 9.28, -9.4); b.card('mirror', 212, { y: 3 }); b.card('commode', 232)

  // 7. too far for a rat
  for (const y of [-8, -37]) b.dress('beam_long_post', 246.8, y, -2.8); b.dress('beam_long', 259.6, 21.9, -1.1); b.pendulum(251, 23, { id: 'small_photo', hang: -4.95, ride: true, len: 16.6, half: 1.95, amp: .14, period: 4.4 }); b.feather(251, 8); b.arc(243.4, 15.6, 258, 9, 3, 7);
  b.ground(259.4, 300, 3); b.zone(262, 300, { dark: 1.12, view: 12.5 }); b.prop('cushion', 266.6, 3); b.dress('mantel_clock', 279, 3, -4, { ry: -10 }); b.dress('old_hat', 272, 3, -5.4); b.dress('painting_town_lean', 273, 3, -9); b.dress('candelabra', 281, 3, -8)
  b.card('greenchair', 262, { y: 3 }); b.card('armchair', 280, { y: 3 }); b.goal(276, 3, 4)

  b.strew('crumbs', 6, 72, 0, .3); b.strew('dust', -9, 121, 0, .3); b.strew('dust', 125, 177, 0, .3); b.strew('dust', 262, 282, 3, .3)
  b.card('candle', 20.6); b.card('neck', 64); b.card('corner', 290, { y: 3 })
  b.route([7.8, 1.6], [16, 4.6], [25, 0], [35.6, 0], [51.4, 0], [59.2, 4.4], [67, 6.7], [71.9, 7.2], [76, 7], [99, 7], [106, 7], [112, 0], [120, 0], [126, .2], [139.6, 3.4], [153, 6.8], [160, 8.86], [166, 6.7], [173, 0], [180, 0], [187, 0], [190, 3.76], [185, 6.8], [188.6, 11], [192, 10], [198.6, 10], [207, 9.6], [216, 9.2], [228, 12.3], [234.5, 13.75], [243.6, 13.75], [260, 3], [266.6, 8.7], [272, 3])
})
