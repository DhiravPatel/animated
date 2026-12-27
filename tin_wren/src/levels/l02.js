import { level } from './kit.js'
// Tool Street. Mousetraps, beetles, and screws that wind the way open. The street runs along the bench; a second way runs above it, over the vice and along the saw.
// Places: the ruler over the trap, the first hoist, the vice on its plank, the drop with the spanner and the hanging pipe wrench, the red chest on its chains, mousetrap alley with the green toolbox at its end.
export default level({ id: 'l02', name: 'Tool Street', world: 'bench', mat: 'bench', front: 'bench_edge', x0: -10, x1: 218, par: 50 }, b => {
  // something heavy on a chain that a signal winds up (or down)
  const hoist = (id, x, y0, y1, signal, chains, o = {}) => { const h = b.mover(id, { path: [[x, y0], [x, y1]], signal, speed: 3, ...o }); for (const [dx, dy, z] of chains) b.mover('steel_chain', { path: [[x + dx, y0 + dy], [x + dx, y1 + dy]], signal, speed: 3, hit: 'none', z }); return h }
  // a shelf that hangs from chains
  const hung = (x0, x1, y) => { b.ground(x0, x1, y, { bottom: y - .55, thick: .55, shelf: true, z0: -3.2, z1: 1.1, mat: 'boards', front: 'boards_edge' }); for (const x of [x0 + .7, x1 - .7]) b.dress('steel_chain', x, y - .1, -2.2) }

  // a mousetrap on a piece of green baize, so that you see it from far off
  const cloth = (x0, x1, z0 = -1.7, z1 = 1.5) => b.ground(x0, x1, .05, { bottom: 0, thick: .05, mat: 'felt', front: 'felt', z0, z1 }), T = .05

  // ---- 1. a trap you can only look at
  b.ground(-30, 104); b.spawn(0)
  const a1 = b.prop('old_book_brown', 8.5, 0, { ry: 2 }), a2 = b.prop('old_book_pink', 17, 0, { ry: -2 }); b.prop('ruler', 12.75, a1.top); cloth(10.9, 14.6); b.trap(12.75, T); b.note(12.8, 4.9, 'Mousetraps snap shut'); b.row(11.3, 14.2, a1.top + 1.05, 3)
  b.dress('toolbox', 1.6, 0, -6.6, { ry: 10 }); b.dress('pliers_black', 12.6, 0, -3.2, { ry: 14 }); b.dress('spray_paint_blue', 6.8, 0, -4.4); b.dress('hammer', -5, 0, -2.4, { ry: 12 })

  // ---- 2. three traps to jump
  cloth(23.6, 28.2); b.trap(26, T); b.arc(24, 1.6, 28, 1.6, 1.6, 4); b.box('matchbox', 30.8, 0, 3)
  cloth(33, 43.2, -2.1, 1.7); b.trap(35.4, T); b.prop('sticky_notes', 38, T); b.trap(40.6, T); b.arc(33, 1.4, 37.6, 1.6, 1.6, 3); b.arc(38.4, 1.9, 43, 1.2, 1.6, 3)
  b.dress('blowtorch', 23.4, 0, -5.2, { ry: 14 }); b.dress('oil_tin', 33.4, 0, -5, { ry: 10 }); b.dress('cleaner_tin', 36, 0, -4.2); b.dress('pipe_wrench', 41, 0, -3.4, { ry: 14 })

  // ---- 3. the first hoist
  b.post(44.6); b.dress('cheese_box_end', 47.4, 0, -1.52); b.screw('one', 47.4, .55); b.note(45.4, 6.4, 'Peck the screw 3 times')
  hoist('cardboard_box', 53, 0, 2.2, 'one', [[0, 6.3, -4.4]]); b.row(51, 55, .9, 3)
  const c1 = b.prop('cleaner_tin', 60.2), c2 = b.prop('spray_paint_black', 61.8); b.jewel([60.2, c1.top + .9], [61.8, c2.top + .9]); b.feather(54.8, 9.8).way = [[61.8, c2.top], [56, 8.8]]
  b.dress('mantel_clock', 66.6, 0, -5, { ry: 8 })

  // ---- 4. the vice on its plank: under it, or over it
  b.ground(74, 95.4, 3.75, { bottom: 3.02, thick: .73, shelf: true, z0: -8, z1: 1.25, mat: 'boards', front: 'boards_edge' })
  b.dress('rusted_can', 75.8, 0, -3.6); b.dress('cheese_box_edge', 84.6, 0, -4, { ry: 6 }); b.dress('old_book_red', 84.7, 2.13, -4, { ry: -4 }); b.dress('rusted_can', 93.6, 0, -3.6, { ry: 40 })
  b.prop('pipe_wrench_ramp', 71.1); b.prop('bench_vice', 83, 3.75); b.prop('handsaw', 87.2, 6.4)
  b.beetle(68, 0, 66.6, 72.4); cloth(77.4, 81.2); cloth(85.8, 89.4); b.trap(79.4, T); b.trap(87.6, T); b.row(82, 85, .9, 3); b.row(90.2, 92.4, .9, 2)
  b.jewel([72, 4.6], [74, 5.4], [78, 4.7], [80.4, 8.2]); b.row(86, 92, 10.2, 4)

  // ---- 5. the drop: a spanner across, a swing above, a wrench on chains
  b.post(98.6); b.box('matchbox', 101.4, 0, 3); b.dress('old_book_dark', 100.4, 0, -4.6, { ry: 12 }); b.dress('old_book_teal', 100.2, .84, -4.6, { ry: -8 }); b.dress('spray_paint_blue', 103, 0, -6)
  b.prop('wrench', 107); b.prop('cardboard_box_wide', 115, -6.72); b.row(105.6, 108.6, 1.3, 3)
  b.pendulum(98.8, 20, { ride: true, len: 11, amp: .24, period: 3.6, half: 1.7, r: .9 }); hung(104.6, 113, 9.2); b.row(106.4, 111.2, 10.1, 4)
  b.pad('two', 117, -.26, { hold: 2.4 }); b.note(116.4, 5.2, 'Step on the brass pad'); hoist('pipe_wrench', 124.7, 6.6, -.3, 'two', [[-3, .4, 0], [3, .4, 0]]); b.row(122.4, 127, 1.4, 4); b.feather(124.7, 8.5).way = [[124.7, 4]]

  // ---- 6. the red chest on its chains: the screw is up on the tins
  b.ground(129.4, 250); b.post(132.6); b.beetle(140, 0, 136.6, 142.4); cloth(143.4, 147.6); b.trap(145.4, T)
  b.dress('hand_plane', 136.4, 0, -4.4, { ry: 10 }); b.dress('pencil_cup_full', 130.9, 0, -6.2); b.dress('cheese_box', 142.6, 0, -4.6, { ry: 9 }); b.arc(143.6, 1.6, 147.8, 2.6, 1.5, 3)
  const p1 = b.prop('cleaner_tin_lying', 151.6, 0, { z: -1.35 }), p2 = b.prop('oil_tin', 154.9), p3 = b.prop('oil_tin_lying', 158.5); b.dress('old_book_red_front', 159.2, p3.top, -1.35); b.screw('three', 159.4, p3.top + .5); b.jewel([151.8, p1.top + .9], [154.9, p2.top + .9])
  hung(157, 162.8, 7.9); b.row(159, 161.6, 8.8, 3); b.sparekey(157.8, 9.4)
  hoist('tool_chest_side', 165.9, 0, 3.1, 'three', [[-1.8, 8.3, -5.8], [2.4, 8.3, -5.8]]); b.row(163.8, 168.6, .9, 4); b.feather(168.4, 12.8).way = [[154.9, p2.top], [159, 7.9], [164, 11.5]]
  b.dress('tape_measure', 148.2, 0, -3.2, { ry: 12 }); b.dress('old_book_mustard', 173.6, 0, -4.4, { ry: 9 }); b.dress('old_book_brown', 173.8, .84, -4.4, { ry: -6 })

  // ---- 7. mousetrap alley, and the green toolbox
  b.post(177.4); b.beetle(186, 0, 183, 188); cloth(188.9, 214, -6.5, 1.9); b.trap(191.2, T); const d1 = b.prop('spray_paint_blue_lying', 194.9, T); b.trap(198.8, T); b.trap(203, T); b.prop('sticky_notes', 200.9, T)
  b.arc(189.4, 1.6, 193.6, 2.4, 1.4, 3); b.arc(196.4, 2.6, 200.9, 1.7, 1.4, 3); b.jewel([203, 3.6], [205, 4.9])
  const g = b.prop('toolbox_open', 208.6, T); b.goal(208.6, 2.05 + T, 2)
  b.dress('ratchet', 189, 0, -2.6, { ry: 14 }); b.dress('multimeter', 182.6, 0, -5, { ry: -8 }); b.dress('oil_tin_narrow', 196.6, T, -4.6, { ry: 10 }); b.dress('oil_lamp', 214.6, 0, -7, { ry: 60 })

  b.zone(68, 97, { view: 14.4, up: .5 }); b.zone(97, 130, { view: 15 }); b.zone(148, 176, { view: 14.6, up: .5 })
  for (const [id, x] of [['press', -4], ['shelf', 20], ['lamp', 42], ['drawers', 66], ['crates', 90], ['glass', 142], ['shelf', 160], ['wireless', 182], ['press', 204], ['drawers', 228]]) b.card(id, x)
  b.card('chest', 20).card('scope', 47).card('drill', 66).card('torch', 90).card('vice', 141).card('clocks', 151).card('drill', 184).card('tins', 201)
  b.card('hammer', -7).card('drivers', 65, { y: -1.8 }).card('oilcan', 96, { y: -1 }).card('shade', 122, { y: 4 }).card('spines', 176, { y: -1 })
  b.strew('shavings', -10, 104, 0, .3); b.strew('screws', -5, 100, 0, .35); b.strew('dust', -10, 104, 0, .16); b.strew('shavings', 130, 214, 0, .3); b.strew('screws', 130, 214, 0, .35); b.strew('dust', 130, 214, 0, .16)
  b.route([8.5, a1.top], [17, a2.top], [22, 0], [29, 0], [38, .47], [46.2, 0], [58, 0], [61.8, c2.top], [65, 0], [74, 0], [84, 0], [94, 0], [107, .3], [116.8, -.2], [125, .3], [133, 0], [147, 0], [151.6, p1.top], [154.9, p2.top], [158.4, p3.top], [161.8, 0], [176, 0], [189, 0], [194.9, d1.top], [201, .47], [206, 2.1])
})
