import { level } from './kit.js'
// X: up under the roof. Spiders on threads, a climb through packing crates, boards that give way, and a long glide from the top of the pile.

// a piece of plain old wood, cut to measure
const wood = (b, x0, x1, y0, y1, z0, z1, o = {}) => b.ground(x0, x1, y1, { bottom: y0, thick: y1 - y0, z0, z1, shelf: true, mat: 'boards', front: 'boards_edge', ...o })
// a packing crate lying on its side, open to the front. l, r: is that end shut? skin: which wood
const crate = (b, x0, x1, y0, y1, { l = true, r = true, z0 = -6, z1 = 1.7, n = 2, front = 'boards' } = {}) => {
  wood(b, x0, x1, y0, y0 + .5, z0, z1, { front }); const h = y1 - y0 - .5, s = h / n
  for (let k = 0; k < n; k++) wood(b, x0 + .1, x1 - .1, y0 + .5 + k * s + .07, y0 + .5 + (k + 1) * s - .07, z0 - .3, z0 + .1, { ghost: true, front })
  for (const [on, x] of [[l, x0], [r, x1 - .5]]) if (on) wood(b, x, x + .5, y0 + .5, y1 - .03, z0 + .1, z1 - .2, { front }) }
// a spider let down from the roof; low: how far down it comes
const spider = (b, x, y, low, period, phase = 0) => b.spider(x, y, y - low, { period, phase })

export default level({ id: 'l10', name: 'Trunks', world: 'attic', mat: 'boards', front: 'boards_edge', x0: -9, x1: 239, fall: -9, par: 55 }, b => {
  b.spawn(0); b.ground(-24, 99)

  // 1. where the hatch lets you in: hat, stool, the suitcase with the stickers, the first spider
  b.prop('suitcase_brown_end', -12.6); b.prop('old_hat', 5.4); b.arc(3, 1.6, 7.8, 1.6, 1.9, 3)
  b.prop('little_stool', 11.6); const sticky = b.prop('suitcase_green_lying', 20.6); b.row(17, 23, 5.5, 3); b.box('matchbox', 25.6, sticky.top, 3)
  b.note(20.4, 9, 'Run under when it climbs'); spider(b, 31.6, 8, 1.5, 3.6); b.row(29.8, 33.4, .8, 3)
  b.post(35)
  b.dress('beam_long_post', -3.2, 0, -8.5); b.dress('beam_long', 7.5, 12.5, -8.8, { tilt: 42 }); b.dress('painting_town_lean', 9.2, 0, -10.5); b.dress('ukulele_lean', 28.6, 0, -6.4, { ry: 8 }); b.dress('sea_chest', 31, 0, -14, { ry: 5 }); b.dress('leather_ball', 34.6, 0, -6.6)
  b.card('rocker', 2); b.card('armchair', 22); b.card('candles', 20, { z: -9.4 })

  // 2. the stack of crates: up through them from side to side, a spider working the shaft. A bracket on the outer wall, seen from below, reached from above
  crate(b, 40, 51.5, 0, 5.7, { l: false, r: false, n: 1 }); crate(b, 40, 51.5, 5.7, 11.9, { r: false }); wood(b, 40, 51.5, 11.9, 12.4, -6, 1.7, { front: 'boards' })
  wood(b, 58, 69.5, 0, 2.58, -6, 1.7, { front: 'boards' }); crate(b, 58, 69.5, 2.6, 8.8, { l: false }); crate(b, 58, 69.5, 8.8, 12.4, { l: false, n: 1 }); wood(b, 58, 69.5, 12.4, 12.9, -6, 1.7, { front: 'boards' })
  b.beetle(47, .5, 42.4, 49.6, { speed: 2 }); b.row(43.5, 49.5, 1.4, 4)
  spider(b, 54.8, 12.8, 2, 6.4, .75); b.dress('beam_long', 54.8, 17.8, -.6); b.dress('beam_long_post', 38.6, 0, -2.4); b.dress('beam_long_post', 71.6, 0, -8.5); wood(b, 67.7, 69.1, 12.9, 17.85, -2.6, -1.1, { ghost: true })
  b.jewel([59.4, 4.1], [54.8, 6.4], [50, 7.2], [54.8, 9.4], [59.4, 10.3], [54.8, 12.6], [54.8, 14.8], [48, 13.4], [45, 13.4])
  b.prop('cardboard_box', 63.6, 3.1, { s: .86, z: -2.4 }); const tools = b.prop('toolbox', 44.6, 6.2); b.box('sugar', 43, tools.top, 3); b.dress('brass_candlestick', 50, 6.2, -4.6, { s: .85 }); b.prop('cheese_box_edge', 62.8, 9.3, { ry: 5 })
  wood(b, 36.2, 40, 6.6, 7.1, -3.4, 1.2, { front: 'boards' }); b.feather(37.7, 8.3).way = [[44, 12.4], [40.6, 12.4], [38.6, 9]]; b.dress('chess_king_white', 48.4, 12.4, -3); b.dress('small_photo', 43, 12.4, -4)
  b.zone(39, 71, { view: 15, up: .6 }); b.post(64, 12.9)
  b.card('pile', 48); b.card('ladder', 66)

  // 3. down over the great chest, one more spider on its lid
  b.arc(68.4, 14, 72.4, 13.2, 1.4, 3); b.prop('treasure_chest', 78.85) // close to the crates, so that nobody falls between
  spider(b, 81, 20.4, 13.3, 3.4, .3); b.row(76.4, 84.6, 13, 3); b.jewel([88.4, 12.4], [90.2, 9.4], [91.4, 6]); b.zone(81, 89, { view: 15, up: -1.8 })
  b.dress('mantel_clock', 93.6, 0, -5.4, { ry: -8 }); b.dress('suitcase_stack', 73, 8.8, -15); b.dress('oval_portrait', 97, 0, -9.4, { ry: 6 }); b.prop('old_book_red', 90.5); b.box('matchbox', 90.3, .83, 3); b.card('wheel', 101)

  // 4. where the floor is up: loose boards and old pictures laid across the joists
  b.post(93.4); b.prop('old_book_brown', 96.3); b.ground(107, 108.6); b.ground(118, 119.6); b.ground(131, 191.4); b.ground(189.4, 205.8, -.02, { ghost: true, z1: -9 }); b.ground(187, 208, -8, { ghost: true, z1: -10.2 }); b.ground(203.8, 262)
  b.note(98.8, 5.6, 'Do not stop on these'); b.crumble('dartboard_lying', 103, 0, { hold: 1.2, z: -2.4 }); b.crumble('oval_portrait_lying', 113.3, 0, { hold: 1.1, z: -1 }); b.crumble('painting_lying', 125.3, 0, { hold: .95, z: -1.6 })
  b.arc(100.6, 1.8, 107.6, 1.4, 1.6, 4); b.arc(110, 1.6, 117.6, 1.4, 2, 3); b.arc(121, 1.4, 130, 1.2, 2.4, 3); spider(b, 126.4, 9.4, 2.4, 3.8, .1)
  wood(b, 108.6, 115.4, -4.2, -3.6, -7, 1.4); b.feather(110, -2.4).way = [[113.6, .7], [113, -3.4]]
  b.dress('beam_long_post', 119, -8, -9); b.dress('beam_long', 108, 11.5, -9.2, { tilt: -42 }); b.card('frames', 131, { z: -10 }); b.card('commode', 128)

  // 5. the rocking chair. High on its arm, for those who look back
  b.post(134.4); b.prop('rocking_chair', 145); b.beetle(148, 0, 139, 150, { speed: 2.2 }); b.row(140, 149, .8, 4); b.dress('leather_ball', 137, 0, -7)
  b.box('matchbox', 141.6, 8.5, 4); b.prop('cheese_box', 147.4, 8.5); b.feather(151.3, 15.5).way = [[157, 6.8], [149, 9.9], [146.6, 9.9], [151, 14]]
  b.card('mirror', 152); b.card('telly', 172)

  // 6. up the pile, two spiders with different ideas about time
  b.prop('little_stool', 152.4); const rope = b.prop('rope_crate', 162.4), sea = b.prop('sea_chest', 179.9)
  b.arc(150, 4.6, 156.6, 7.8, 1, 3); b.row(159, 163, 7.7, 2)
  const stool = b.prop('little_stool', 173.8, sea.top); b.prop('rusted_can', 175.1, stool.top, { ry: -20 })
  const top = b.prop('suitcase_green', 183.4, sea.top); b.jewel([167.6, 8.6], [170.2, 10.4], [172.6, 13.9], [175.2, 17], [177.4, 21])
  spider(b, 165.4, 21, 8, 4.4); spider(b, 170.6, 21, 10.6, 3.6, .4); b.dress('beam_long', 170, 26.2, -.6); b.sparekey(188, 21.2)
  b.dress('crutch', 156.4, 0, -7.6, { tilt: 7 }); b.dress('old_mirror', 166, 6.73, -4.6, { ry: 0 });
  b.zone(150, 188, { view: 16, up: .8 }); b.post(180, top.top)

  // 7. from the top of the pile: three threads, three rhythms, and a cushion
  b.dress('beam_long', 198.4, 26.7, -2.3); spider(b, 194.6, 21.4, 15.2, 3.2, .1); spider(b, 200.2, 21.4, 11.8, 4.1, .35); spider(b, 205.6, 21.4, 7.6, 5)
  b.jewel([189.6, 21.4], [191.8, 22], [194.4, 21], [196.8, 19], [199.2, 16.8], [201.4, 14.4], [203.4, 11.8], [205.4, 9.2])
  b.prop('cushion', 209.6, 0, { bounce: 15 }); b.zone(188, 212, { view: 17, up: -1.4 })
  b.dress('cabinet', 204, 0, -21); b.dress('hanging_lamp', 214, 14, -9)

  // 8. a rough bench, the wheel, and somebody who lives here
  wood(b, 217.4, 238, 3.2, 3.8, -5.6, 2); for (const x of [218.4, 236]) wood(b, x, x + .9, 0, 3.2, 1, 1.8, { ghost: true }); wood(b, 226, 227, 0, 3.2, -5.2, -4.2, { ghost: true }); b.zone(212, 250, { view: 14.5, up: -1.5 })
  b.arc(212, 8, 219, 4.8, 1.6, 3); b.ratrun(209.6, 290, 0, { dir: 1, a: 221.5, b: 250, warn: .6, speed: 19 })
  b.dress('radio_microphone', 223, 3.8, -3.6); b.dress('old_book_red', 226.4, 3.8, -3.4, { ry: 6 }); b.dress('compass', 226.4, 4.63, -3.2); b.card('greenchair', 226); b.card('chest', 240)
  b.goal(233, 3.8, 2)

  b.strew('dust', -9, 99, 0, .3); b.strew('dust', 131, 239, 0, .3); b.strew('shavings', 33, 42, 0, .4); b.strew('screws', 12, 40, 0, .5); b.strew('crumbs', 214, 236, 0, .5)
  b.card('corner', 19.8); b.card('gilt', 243); b.card('neck', 156); b.card('candle', 11.4)
  b.route([5.4, 2.5], [11.6, 3.6], [20, 4.6], [28.4, 0], [38, 0], [46, .5], [55, 0], [55, 13.4], [59.5, 12.9], [68, 12.9], [75, 12], [86.6, 12], [90.6, .8], [93.4, 0], [96.3, .8], [103, .75], [107.8, 0], [118.8, 0], [131.6, 0], [145, 0], [150, 0], [152.4, 3.6], [160, 6.7], [167, 6.8], [170, 9.3], [172.4, 12.9], [175.1, 15.9], [178, 19.9], [189, 19.9], [195, 19], [200, 15], [207, 5.8], [213, 8], [219, 3.8])
})
