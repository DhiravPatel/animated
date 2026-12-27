import { level, catalogue } from './kit.js'
// The Long Drawer. Up a stair of books that marbles roll down, over the tool chest, up the front of the great cabinet by its own drawers,
// along a high shelf that hangs from chains, and down the far side on the drawer that slides out under your feet.
// Places: the marble stair, the chest and its spider, the drawer front, the box on the cabinet, the hanging walk (and the quiet shelf below it), the long drawer, the last corner.
export default level({ id: 'l03', name: 'The Long Drawer', world: 'bench', mat: 'bench', front: 'bench_edge', x0: -9, x1: 199, par: 45 }, b => {
  const pile = (x, y, ids) => { let k = 0; for (const id of ids) { const [w, top] = [catalogue(id).size[0], catalogue(id).solid[0][3]]; b.prop(id, x + [0, .12, -.1, .08, -.06, .1][k % 6], y, { ry: [2, -4, 3, -2, 5, -3][k++ % 6] }); y += top } return y }
  const hung = (x0, x1, y, z0 = -3) => { b.ground(x0, x1, y, { bottom: y - .55, thick: .55, shelf: true, z0, z1: 1.1, mat: 'boards', front: 'boards_edge' }); for (const x of [x0 + .7, x1 - .7]) b.dress('steel_chain', x, y - .1, -2) }

  // a drawer on its way in and out, with books and tools standing in it. path: of the drawer itself; things: [id, dx, dy, z]
  const drawer = (path, o, things) => { b.mover('cabinet_drawer_side', { path, z: -4.85, ...o }); for (const [id, dx, dy, z] of things) b.mover(id, { path: path.map(([x, y]) => [x + dx, y + dy]), speed: o.speed, wait: o.wait, phase: o.phase, hit: 'none', z }) }
  // an old joist laid along the front edge of a cabinet: something rough to run on
  const joist = (x0, x1, y) => b.ground(x0, x1, y, { bottom: y - 1.45, thick: 1.45, shelf: true, z0: -3.6, z1: 1.55, mat: 'boards', front: 'boards_edge' })

  // ---- 1. the marble stair
  b.ground(-30, 52.6); b.spawn(0)
  b.prop('pencil_cup_lying', 6.4, 0, { flip: true, z: -.2 }); b.ground(5.6, 7.2, 1.42, { bottom: 0, bare: true }); b.note(8.8, 5, 'Jump the marbles'); b.jewel([6.4, 2.4])
  b.prop('book_d_ramp', 15.5); const A = pile(19.2, 0, ['book_c', 'book_f']); b.prop('book_a_ramp', 20.05, A); const B = pile(23.6, 0, ['old_book_brown', 'old_book_dark', 'old_book_red', 'book_f']); b.prop('book_d_ramp', 24.6, B)
  const C = pile(28.4, 0, ['book_a', 'old_book_dark', 'old_book_red', 'old_book_mustard', 'old_book_pink', 'old_book_teal']), D = pile(33.7, 0, ['old_book_brown', 'book_b', 'old_book_mustard', 'book_a', 'old_book_red', 'old_book_pink']), can = b.prop('rusted_can_lying', 31.9, C)
  b.ground(30.45, 33.3, C + 2.3, { bottom: C, bare: true }); b.ground(13.3, 17, .6, { bottom: 0, bare: true }) // the tin and the first book are solid from the side
  b.marbles([[31.8, C + .05], [26.9, C], [26.75, 4.75], [22.25, 3.62], [22, 3.74], [17.75, 1.92], [13.25, .66], [12.95, 0], [7, .12]], { every: 2.9, speed: 5.6 })
  b.arc(12, 2.4, 17, 3.6, 1, 3); b.arc(19, 4.6, 24, 6, 1, 3); b.jewel([28, C + 1.1], [31.9, can.top + 1])
  b.dress('oil_lamp', 2.4, 0, -7.6, { ry: 30 }); b.dress('blowtorch', 12.6, 0, -5.4, { ry: 12 }); b.dress('marble_a', 9.4, 0, 1.7); b.dress('marble_c', 2.8, 0, 1.2); b.dress('hand_plane', -4.6, 0, -4.6, { ry: 12 })

  // ---- 2. the tool chest, and the spider over it
  const chest = b.prop('tool_chest', 43.1), Y = chest.top; b.post(38.4, Y); b.spider(43.6, Y + 9, 7.6, { period: 3.6 }); b.row(41, 46.2, Y + .9, 4)
  b.spring(51.3); b.dress('alarm_clock', 34.6, 0, -4.8)

  // ---- 3. the great cabinet: the upper drawer goes in and out over the drop; the lower one was left open, and catches whoever misses
  const K = 75.2, F = -8, side = { flip: true, speed: 3.2, wait: 1.2, phase: 5.5 }; b.prop('cabinet_shell_side', K, F, { z: -15.9, flip: true }); const top1 = F + 21.88; joist(66.45, 83.95, top1)
  drawer([[K - 12, F + 11.24], [K - 6, F + 11.24]], side, [['old_book_red_up', -6.9, 2.5, -4.6], ['book_a_up', -6.05, 2.5, -4.6], ['hand_drill_up', -4.7, .4, -6.8]])
  b.prop('cabinet_drawer_side', K - 14, F + 2.64, { z: -4.85, flip: true }); b.dress('pencil_cup_full', 59.6, -2, -4.2); b.dress('old_book_pink_up', 64.6, -2.9, -4.4); b.dress('old_book_dark_up', 65.5, -2.9, -4.4)
  b.dress('handsaw', 76.4, top1 - 5.6, 1.75); b.dress('hammer_up', 68.4, top1 - 7.9, 1.55)
  b.note(48.4, Y + 5.6, 'Wait for the drawer'); b.jewel([51.2, Y + 3], [53.6, Y + 4.6]); b.row(57, 61, F + 18.3, 3); b.jewel([64.4, top1 - .6]); b.feather(65.4, 1.9).way = [[49.4, Y], [54.4, 3.2], [55, .8]]; b.jewel([58.8, 1.7], [61.4, 1.7])

  // ---- 4. on the cabinet: the parcel
  b.post(68.4, top1); const s1 = b.prop('cleaner_tin_lying', 70.4, top1, { z: -1.35 }), s2 = b.prop('oil_tin_narrow', 73.2, top1), s3 = b.prop('cardboard_box_wide', 79.6, top1); b.jewel([70.4, s1.top + .9], [73.2, s2.top + .9]); b.row(76.6, 82, top1 + 7.6, 4)
  b.dress('oil_lamp', 70.4, top1, -7.4, { ry: 50 })

  // ---- 5. the hanging walk, and the quiet shelf below it
  b.ground(83.95, 122, top1, { bottom: top1 - .8, thick: .8, shelf: true, mat: 'boards', front: 'boards_edge' })
  hung(86.4, 94.4, 20.4); b.on({ x: 88.6, top: 20.4 }, 'old_book_teal', 0, { ry: 6 }); b.spider(92.2, 30, 8.2, { period: 3.4 }); b.jewel([88.6, 22]); b.row(92, 94, 21.3, 2)
  b.prop('pipe_wrench', 101.8, 20.2); for (const x of [98.9, 104.7]) b.dress('steel_chain', x, 20.55, 0); b.row(99.6, 104, 21.7, 4)
  b.pendulum(111, 32, { ride: true, len: 11.4, amp: .2, period: 3.4, half: 1.7, r: .9 }); b.arc(106.4, 22.4, 109.6, 22, .8, 2)
  hung(115.2, 120.8, 20.8); b.dress('alarm_clock', 116.6, 20.8, -1.9, { ry: 12 }); b.spider(118.7, 31, 8.6, { period: 3.2, phase: .4 }); b.sparekey(120.3, 22)
  b.spring(107.6, top1); b.note(103, top1 + 3.8, 'Up again'); b.row(98, 105.4, top1 + .9, 5); b.box('matchbox', 95, top1, 4); b.feather(120.4, top1 + 1.1).way = [[112, top1]]
  b.dress('toolbox', 113.6, top1, -5.2, { ry: -8 }); b.dress('cheese_box', 99.6, top1, -4.8, { ry: 10 })

  // ---- 6. over the second cabinet and down its drawers. The lower one slides out when you land on it
  b.ground(118, 139.2); const M = 130.72; b.prop('cabinet_shell_side', M, 0, { z: -15.9 }); const top2 = 21.88; joist(121.95, 139.4, top2); b.dress('hammer_up', 137.2, top2 - 7.9, 1.55); b.dress('magnifier_up', 134.4, top2 - 7.4, 1.6); b.post(125.4, top2); b.dress('mantel_clock', 129.6, top2, -6, { ry: 8 }); b.dress('old_book_red_up', 134.6, top2, -4); b.dress('old_book_brown_up', 135.5, top2, -4); b.dress('book_a_up', 136.3, top2, -4); b.row(130, 136, top2 + .9, 4)
  drawer([[M + 11, 11.24], [M + 1.6, 11.24]], { speed: 3.1, wait: 1.6, phase: 4 }, [['book_c_up', 5.6, 2.5, -4.4], ['old_book_teal_up', 4.8, 2.5, -4.4], ['old_book_mustard_up', 4, 2.5, -4.4]])
  b.mover('cabinet_drawer_side', { path: [[M + 10, 2.64], [M + 16.4, 2.64]], z: -4.85, speed: 3.4, ride: true }); b.dress('grandfather_clock', 157.4, -20, -13, { ry: -5 }) // the clock itself, far across the gap
  b.jewel([141, 19.4], [142.6, 18.3], [144.4, 14.4], [144.4, 12.2], [144.4, 10]); b.arc(156.6, 13.4, 165.4, 4, 1.6, 6); b.feather(152.6, 23.4).way = [[149.4, 19.7]]

  // ---- 7. the last corner
  b.ground(164.6, 228); const g1 = b.prop('old_book_dark', 187, 0, { ry: 5 }), g2 = b.on(g1, 'old_book_red', .1, { ry: -4 }); b.goal(187, g2.top, 3); b.box('matchbox', 178.6, 0, 4); b.box('matchbox', 180, 0, 2)
  b.dress('hand_drill', 175.6, 0, -4.4, { ry: 10 }); b.dress('oil_can', 182.6, 0, -4.8, { ry: 6 }); b.dress('marble_b', 183.4, 0, 1.2); b.dress('marble_a', 184.5, 0, .6); b.dress('pocket_watch_up', 190.6, 0, -1.6, { ry: 14 }); b.dress('toolbox_open', 193.6, 0, -5, { ry: -10 })

  b.zone(36, 52, { view: 14.5, up: .8 }); b.zone(52, 84, { view: 15.5, up: .8 }); b.zone(84, 122, { view: 15.5, up: 0 }); b.zone(122, 139, { view: 16, up: -2 }); b.zone(139, 164.6, { view: 18, up: -5 })
  for (const [id, x, y = 0] of [['shelf', -9], ['press', 9], ['wireless', 25], ['lamp', 40], ['glass', 96, top1], ['crates', 111, top1], ['shelf', 180], ['press', 198], ['wireless', 215]]) b.card(id, x, { y })
  b.card('tins', 22).card('vice', 41).card('clocks', 93.5, { y: top1 }).card('tins', 105, { y: top1 }).card('chest', 182).card('torch', 201)
  b.card('spines', 10, { y: -.8 }).card('hammer', 36).card('oilcan', 181, { y: -1.6 }).card('drivers', 193)
  b.strew('shavings', -9, 52, 0, .5); b.strew('dust', -9, 52, 0, .2); b.strew('dust', 84, 121, top1, .5); b.strew('dust', 67, 83, top1, .5); b.strew('dust', 122.5, 139, top2, .5); b.strew('shavings', 166, 198, 0, .7); b.strew('filings', 166, 198, 0, .5)
  b.route([6.4, 1.45], [10, 0], [17.7, 1.9], [22, 3.7], [28, C], [31.9, can.top], [38, Y], [48, Y], [53.4, F + 19.7], [61, F + 17.4], [68, top1], [70.4, s1.top], [73.2, s2.top], [79, s3.top], [88.6, 21.1], [94, 20.4], [101.8, 20.7], [111, 20.6], [118, 20.8], [125, top2], [137, top2], [142.4, 17.4], [145, 8.8], [154.8, 11.1], [167, 0], [183, 0])
})
