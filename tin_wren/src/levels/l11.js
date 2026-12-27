import { level } from './kit.js'
// XI: the toys are awake, and they play together. Beetles under a swinging ball, marbles out of a hat, frogs between the bouncing balls;
// in the middle a shelf above and a floor below, either will do. The last toy is a friend.

// a piece of plain old wood, cut to measure
const wood = (b, x0, x1, y0, y1, z0, z1, o = {}) => b.ground(x0, x1, y1, { bottom: y0, thick: y1 - y0, z0, z1, shelf: true, mat: 'boards', front: 'boards_edge', ...o })
// something to bump into that is not seen by itself: the inside of a round or hollow thing
const block = (b, x0, x1, y0, y1) => b.ground(x0, x1, y1, { bottom: y0, thick: y1 - y0, bare: true, shelf: true })
// an old hat that marbles roll out of
const hat = (b, x, y) => { b.prop('old_hat', x, y, { z: -.5 }); block(b, x - 1.6, x + 1.6, y, y + 2.3) }
// a ball on a string: x, height of the hook, how low its middle hangs
const ball = (b, x, y, low, r, o = {}) => b.pendulum(x, y, { id: r > 1 ? 'leather_ball' : 'baseball', len: y - low, r, hang: r > 1 ? -2.2 : -.75, ...o })
const men = (b, y, z, list) => { for (const [id, x, dz = 0, ry = 0] of list) b.dress('chess_' + id, x, y, z + dz, { ry }) }

export default level({ id: 'l11', name: 'The Toy Shelf', world: 'attic', mat: 'boards', front: 'boards_edge', x0: -9, x1: 266, fall: -9, par: 55 }, b => {
  b.spawn(0); b.ground(-24, 45)

  // 1. the game nobody finished, and the first two toys: a beetle, a duck you can bounce on
  b.prop('chess_board', 10, -.19); men(b, .16, -3, [['king_white', 5.6], ['pawn_black', 7, 1.2], ['queen_black', 8.8, -2], ['pawn_white', 10.4, .8], ['knight_black', 12.2, -.6, 30], ['pawn_white', 13.6, 1.3], ['rook_black', 14.4, -2]])
  b.dress('chess_queen_black_lying', 17.4, 0, -2, { ry: 25 }); b.beetle(11.4, .16, 7, 14.4, { speed: 2 }); b.row(6.4, 13.6, 1.5, 3); b.note(9.6, 5.8, 'The toys are awake')
  b.spring(19.6); const card = b.prop('cardboard_box', 26); b.arc(20.2, 4.6, 24, 8, 1.2, 4); b.post(24.4, card.top); b.box('matchbox', 27.6, card.top, 3)
  b.prop('rubber_duck', 32.6, 0, { bounce: 16, z: -1.5 }); b.frog(38.4, 0, 36, 41); b.arc(29.4, 7, 32, 4.4, .6, 2); b.arc(33.8, 6, 39.8, 3, 1.6, 4)
  b.dress('television', -7, 0, -7, { ry: 14 }); b.dress('china_horse', 2.6, 0, -6, { ry: -14 }); b.dress('oval_portrait', 21, 0, -8, { ry: -8 }); b.dress('painting_town_lean', 36.4, 0, -10); b.dress('microscope', 42.8, 0, -5, { ry: 20 })
  b.card('mirror', 6); b.card('wheel', 27); b.card('chess', 40, { z: -11 })

  // 2. marbles out of a hat, down the second board and into the crack
  b.post(43.2); b.ground(43, 49.4, -.06, { ghost: true, z1: -5 }); b.ground(47.4, 154); b.prop('chess_board_ramp', 57, -.17); b.note(53.6, 6.4, 'Hop over the marbles')
  wood(b, 62.2, 76.4, 2.55, 3.2, -6, 1.5); for (const x of [62.3, 75.6]) wood(b, x, x + .6, 0, 2.55, -6, -4.6, { ghost: true }), wood(b, x, x + .6, 0, 2.55, .5, 1.3, { ghost: true }); wood(b, 62.3, 76.2, .06, 2.5, -6.3, -5.9, { ghost: true })
  hat(b, 65.8, 3.2); b.marbles([[65.8, 3.2], [62.3, 3.2], [62, 2.95], [51.8, .17], [51.3, 0], [47.3, 0], [46.7, -.9], [46.3, -10]], { every: 2.5, speed: 6 })
  b.arc(45, 1.8, 48.4, 1.8, 1.4, 3); b.jewel([54, 3.4], [58.4, 4.8], [62.4, 5.6], [65.8, 7]); b.feather(64.4, 1.3).way = [[68.6, 3.2], [73, 5.86], [78, 0], [72, 0]]; b.dress('baseball', 67.4, 0, -3.4); b.dress('chess_king_black', 69.6, 0, -4); b.dress('ukulele_lying', 71, 0, -4.4, { ry: 8 })
  b.dress('radio_microphone', 69.6, 3.2, -3.6); const radio = b.prop('radio', 73, 3.2); b.jewel([70.6, 6.6], [73.4, 8.4], [78, 5.4], [78, 3.2]); b.note(77.6, 11.6, 'Shelf or floor?')
  b.dress('suitcase_stack', 52, 0, -13); b.dress('brass_candlestick', 60.6, 0, -6.4); b.card('rocker', 56); b.card('cameras', 71, { z: -10.5 })

  // 3. two ways. Above: the black men, a ball over a beetle, the projector. Below: beetle, frog, and the big ball hung from the shelf. A spring joins them
  for (const x of [80.8, 99.4, 106.6, 128.6]) b.dress('beam_long_post', x, 0, -6.4)
  wood(b, 79.4, 100.6, 7.4, 8, -5.4, 1.2); wood(b, 105.2, 130, 8.6, 9.2, -5.4, 1.2)
  b.post(81.2, 8); men(b, 8, -3.2, [['rook_black', 83.6], ['knight_black', 85.4, 0, 20], ['bishop_black', 87.2], ['queen_black', 89], ['king_black', 90.8], ['bishop_black', 92.6], ['knight_black', 94.4, 0, -160], ['rook_black', 96.2]])
  b.beetle(93, 8, 86.4, 97.4, { speed: 2.4 }); ball(b, 91.6, 17, 9.4, .74, { amp: .62, period: 2.8 }); b.dress('beam_long', 91.6, 16.9, -.8); b.row(84, 98, 9.6, 5)
  b.arc(100.4, 10, 105.6, 11, 1.4, 3); b.frog(111, 9.2, 108, 114.4); const reel = b.prop('projector', 119.6, 9.2); b.jewel([117.4, 15.2], [121.8, 17.6]); b.sparekey(127.4, 10.4)
  b.prop('hanging_lamp', 130.8, 14, { z: -5.5 }); b.feather(128, 22.9).way = [[121.6, 16], [126.6, 19.2]]; b.dress('cine_camera', 126, 9.2, -3, { ry: -10 })
  b.post(80.6); b.beetle(88.6, 0, 85, 93.4, { speed: 2.6 }); b.frog(97, 0, 94.6, 100); b.spring(103); b.jewel([103, 3], [103, 5.6], [103, 8.2]); b.row(84.6, 96, .8, 5)
  ball(b, 116, 8.6, 2.5, 2.2, { amp: .8, period: 3.4 }); b.row(111, 121, .8, 4)
  b.dress('suitcase_brown_lying', 88, 0, -8, { ry: 4 }); b.dress('old_hat', 88.6, 4.6, -7); b.dress('cassette_player', 101.4, 0, -5, { ry: 14 }); b.dress('sea_chest', 118, 0, -12); b.dress('ukulele_lean', 126.4, 0, -6.4)
  b.card('commode', 86); b.card('ladder', 104); b.card('pile', 122)

  // 4. the ship, dressed over all
  b.post(131.8); const sail = b.prop('ship', 143.4); block(b, 136.2, 146.4, 0, 2.5); b.beetle(141, 2.67, 138.4, 144.4, { speed: 2 }); b.jewel([134, 5.4], [138, 5], [141.6, 4.2], [145.6, 5.2])
  b.dress('painting_town_lean', 141, 0, -10); b.dress('candelabra', 151, 0, -7); b.feather(141.5, 10.2).way = [[129.4, 9.2]]; b.card('greenchair', 141)

  // 5. frogs on the floor, balls between them
  b.ground(154, 175.6, 0); b.prop('leather_ball', 156.4, 0, { bounce: 19, z: -2.6 }); b.prop('rubber_duck', 164.6, 0, { bounce: 17, z: -1.6 }); b.prop('leather_ball', 172.6, 0, { bounce: 19, z: -2.6 }); b.frog(160.4, 0, 159, 162.2); b.frog(168.6, 0, 167, 169.8, { every: .9 })
  b.arc(150, 5, 156.4, 6.4, 1.6, 3); b.arc(157.6, 7.6, 164, 5.4, 2, 4); b.arc(166, 6.4, 172, 6.4, 2.2, 3); b.arc(174, 8, 179, 7, 1.8, 3); b.post(152.6)
  b.dress('suitcase_brown_lying', 163.6, 0, -9, { ry: -5 }); b.dress('brass_candlestick', 161, 4.6, -8.4); b.dress('china_horse', 166.6, 4.6, -8.6, { ry: 12 }); b.dress('old_mirror', 175, 0, -8, { ry: -6 }); b.card('armchair', 158); b.ground(174, 179, -.06, { ghost: true, z1: -4 })

  // 6. everything at once: marbles down the long board, balls across it
  b.ground(177.6, 192.6, 0); b.prop('boombox', 185.4); b.prop('plank_ramp', 205.3, 4.98); const end = b.prop('suitcase_brown_end', 223.8); hat(b, 222, end.top)
  b.marbles([[222, end.top], [218.6, end.top], [218.4, 11.98], [201.5, 7.51], [192.2, 5.38], [191.8, 5.28], [177.8, 5.28], [177, 4.2], [176.6, -10]], { every: 2.6, speed: 6.4 })
  ball(b, 200.6, 19, 8.6, .74, { amp: .5, period: 2.5 }); ball(b, 210.4, 19, 11.2, .74, { amp: .7, period: 2.9, phase: .4 }); b.dress('beam_long', 207, 18.8, -.8); for (const y of [-10.6, -39.6]) b.dress('beam_long_post', 193.8, y, -2.8), b.dress('beam_long_post', 220.6, y, -3.9)
  b.row(181, 190, 6.6, 3); b.jewel([196, 8.4], [203, 10.2], [207, 11.4], [214, 13.4], [222, 17.6])
  b.dress('sea_chest', 200, 0, -10.4); b.dress('suitcase_green', 212, 0, -8.6); b.ground(190.6, 262, -.02, { ghost: true, z1: -7 }); b.ground(188, 268, -8, { ghost: true, z1: -8.2 }); b.card('telly', 196); b.card('mirror', 216)

  // 7. the last toy
  b.post(226.6, end.top); wood(b, 228.6, 250, 12.3, 12.42, -.07, .07, { ghost: true }); b.mover('wooden_elephant', { path: [[230.4, 12.4], [247.6, 12.4]], ride: true, speed: 5, flip: true }); b.row(233, 246, 15.6, 6); b.dress('spinning_wheel', 239.6, 0, -9.4); b.dress('beam_long_post', 247, 0, -11)
  b.note(230.6, 18.6, 'He will carry you'); b.prop('treasure_chest', 258); b.goal(259, 12.02, 3); b.card('commode', 246); b.card('greenchair', 262); b.dress('radio_microphone', 264, 12.02, -4)

  b.strew('dust', -9, 45, 0, .3); b.strew('dust', 48, 154, 0, .3); b.strew('screws', 14, 42, 0, .4); b.strew('crumbs', 78, 128, 0, .16)
  b.card('neck', 30.6); b.card('candle', 104); b.card('corner', 185.6); b.card('gilt', 262, { y: 9 })
  b.route([10, .3], [16, 0], [19.6, 1.2], [24, 6.5], [32.6, 3], [42, 0], [48.6, 0], [57, 1.7], [62.6, 3.2], [68.6, 3.2], [73, 5.86], [80.6, 8], [98, 8], [107, 9.2], [115, 9.2], [117.4, 13.75], [121.6, 16], [127, 9.2], [136, 3], [145.6, 3.6], [151, 0], [156.4, 4.4], [164.6, 3], [172.6, 4.4], [180, 5.28], [192, 5.28], [205, 8.4], [217, 11.8], [219.4, 13.75], [227, 13.75], [230.4, 13.9], [247.6, 13.9], [251, 12.02])
})
