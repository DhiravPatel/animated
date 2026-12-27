import { level, catalogue } from './kit.js'
// First Wind. A quiet morning on the bench: run, hop, climb, flap, glide, one beetle, and a spring that throws you over the lamp.
// Places: the cleared corner, the tins, the encyclopaedia, the crack in the bench (and what lies under it), the ruler over the drop, the red tool chest, the clock corner.
export default level({ id: 'l01', name: 'First Wind', world: 'bench', mat: 'bench', front: 'bench_edge', x0: -18.2, x1: 190, par: 45 }, b => {
  const shelve = (x, y, ids) => { for (const id of ids) { const w = catalogue(id).size[0]; b.prop(id, x + w / 2, y); x += w + .03 } return x } // books standing side by side, spines to the front

  // ---- 1. the cleared corner. The level ends at the back of the parcel: whoever fell behind it would never get out again
  b.ground(-40, 72); b.spawn(0)
  b.prop('cardboard_box', -14.6, 0, { ry: 3 }); const l1 = b.prop('cheese_box', -7.6), l2 = b.on(l1, 'book_f', -.1, { ry: 4 }); b.feather(-16.6, 7.6).way = [[-7.6, l2.top], [-12.4, 6.5]]; b.jewel([-7.6, l2.top + .9], [-12.4, 7.4])
  b.dress('pencil_cup_full', -3.6, 0, -3.4); b.dress('oil_lamp', 9.5, 0, -8.5, { ry: 20 }); b.dress('hand_plane', 3.9, 0, -5.4, { ry: 14 }); b.dress('pocket_watch', 6.2, 0, 1.6, { ry: 30 })
  b.note(3.6, 5, 'Run with {move}'); b.row(5, 8.6, .9, 4)
  const n1 = b.prop('notebook', 12.6, 0, { ry: -5 }); b.note(12.9, 5, '{tojump}'); b.arc(10.6, 1.3, 15, 1.3, 1.3, 3)
  const k1 = b.prop('old_book_red', 18.6, 0, { ry: 3 }); b.jewel([18.6, k1.top + .9])
  const s1 = b.prop('old_book_mustard', 25, 0, { ry: -2 }), s2 = b.on(s1, 'old_book_teal', .15, { ry: 5 }); b.row(24.2, 26.2, s2.top + .9, 2)
  b.dress('mantel_clock', 19.5, 0, -6.6, { ry: -10 }); b.dress('magnifier', 30, 0, -3.4, { ry: 24 })

  // ---- 2. the tins
  const t1 = b.prop('rusted_can_lying', 33, 0, { z: -1.75 }); b.row(32.3, 33.7, t1.top + .9, 2)
  const t2 = b.prop('oil_tin', 37.6); b.arc(34.6, 4.4, 37.6, t2.top + .9, .8, 2)
  const t3 = b.prop('rusted_can', 40.5, 0, { ry: -14 }); b.jewel([40.5, t3.top + .9]); b.prop('cleaner_tin', 42.65, 0, { ry: 8 })
  b.dress('blowtorch', 29.4, 0, -6.4, { ry: 12 }); b.dress('toolbox', 42.2, 0, -5.4, { ry: -6 }); b.dress('pencil_cup', 35.6, 0, -4.4); b.dress('screwdriver_red', 46.1, 0, 1, { ry: 14 }); b.dress('oil_can', 48.6, 0, -4.4, { ry: 8 })

  // ---- 3. the encyclopaedia: the flap
  b.post(49.4); b.note(52.4, 5.4, 'Jump again in the air')
  const e0 = b.prop('book_c', 53.6, 0, { ry: 3 }); b.column(56, 3.4, 5, 2)
  const ex = shelve(56.4, 0, ['book_a_up', 'old_book_brown_up', 'book_b_up', 'book_d_up', 'book_e_up', 'old_book_red_up', 'old_book_mustard_up', 'book_c_up', 'book_f_up', 'old_book_teal_up'])
  const e2 = b.prop('old_book_dark', 61.3, 4.75, { ry: -4 }); b.jewel([57.4, 5.65], [59, 5.65], [61.3, 6.5], [63, 6.3]); b.prop('book_c_lean_l', ex + .92, 0)
  b.dress('multimeter', 55.4, 0, -5, { ry: 10 })

  // ---- 4. the crack between two benches, and what lies under it
  b.ground(76.4, 95.4, 0, { bottom: -1.7 }); b.ground(69.5, 92.1, -4.3, { bottom: -5.6, thick: 1.3, shelf: true }); const cup = b.prop('pencil_cup_down', 73.1, -4.3)
  b.arc(70.8, 1, 77.4, 1, 2, 5); b.jewel([75.4, -3.4], [77.6, -3.4], [79.8, -3.4]); b.prop('cheese_box_edge', 89.6, -4.3); b.feather(86, -3.3).way = [[74.6, -4.3], [80, -4.3]]; b.dress('cheese_box', 80.5, -4.3, -4.5, { ry: 6 }); b.dress('marble_a', 83.6, -4.3, -1.4); b.dress('spray_paint_blue_lying', 86, -4.3, -3)
  b.dress('hand_drill', 68.6, 0, -4, { ry: 8 }); b.dress('spray_paint_blue', 80.2, 0, -5.2); b.dress('oil_tin_narrow', 78, 0, -5.8, { ry: 12 })

  // ---- 5. the matchbox, and the ruler over the drop
  b.box('matchbox', 82.6, 0, 4); b.note(83.4, 3.9, '{topeck}'); b.dress('pliers', 85, 0, -3, { ry: 20 }); b.post(86.2)
  const r1 = b.prop('book_a', 91, 0, { ry: 2 }), r2 = b.on(r1, 'old_book_brown', -.1, { ry: -3 }); b.prop('ruler', 95.2, r2.top); const r3 = b.on(r2, 'old_book_pink', -.2, { ry: 5 })
  b.note(94.2, 7.2, 'Hold {jump} to glide'); b.jewel([94.6, 2.7], [97, 2.7]); b.arc(99.2, 5.2, 107.4, 2.2, 1, 5)
  b.dress('bench_vice', 89, 0, -5.4)

  // ---- 6. a beetle, and the red tool chest
  b.ground(105.8, 215); b.beetle(116, 0, 112, 119); b.note(112.6, 5, 'Peck it, or land on it'); b.box('matchbox', 121.4, 0, 3); b.note(121.4, 4.8, '{todive}'); b.post(124)
  b.dress('handsaw', 111.5, 0, -4.2, { ry: 5 }); b.dress('pencil_cup', 119.4, 0, -3.6); b.dress('blowtorch', 122.6, 0, -6.4, { ry: 170 })
  const c1 = b.prop('cheese_box', 128.4), c2 = b.prop('toolbox', 135), c3 = b.on(c2, 'old_book_red', 1.4, { ry: -4 }), c4 = b.prop('tool_chest', 146)
  b.jewel([128.4, c1.top + .9], [132.4, c2.top + .9], [136.4, c3.top + .9]); b.row(140.6, 143.8, c4.top + .9, 3)

  // ---- 7. the spring, the lamp, and the clock corner
  b.spring(149.6, c4.top); const lamp = b.prop('desk_lamp', 160.8, 0, { z: -3.4 }); b.column(150.2, 12, 14.4, 2); b.arc(152, 15.6, 160.6, 12.6, .9, 6); b.jewel([163, 10.6], [165, 8]); b.feather(157.2, 18.4).way = [[149.6, c4.top], [155.5, 16.2]]
  b.sparekey(141.2, c4.top + 4); b.dress('oil_can', 156, 0, -4, { ry: 10 })
  const a1 = b.prop('book_e', 171.2, 0, { ry: 3 }), a2 = b.prop('alarm_clock', 176, 0, { bounce: 17 }); b.ring(176, 6.6, 1.1, 6)
  b.dress('mantel_clock', 169, 0, -6.4, { ry: 8 }); b.dress('oil_lamp', 188, 0, -7, { ry: 40 }); b.dress('pocket_watch_up', 179.6, 0, -2, { ry: 16 }); b.dress('grandfather_clock', 197, -17, -13, { ry: -6 })
  const g1 = b.prop('old_book_dark', 183, 0, { ry: 6 }), g2 = b.on(g1, 'old_book_teal', -.1, { ry: -5 }); b.goal(183, g2.top, 1)

  b.zone(136, 152, { view: 15, up: .6 }); b.zone(152, 168, { view: 15.5 })
  for (const [id, x] of [['lamp', -16], ['drawers', 12], ['shelf', 34], ['glass', 54], ['crates', 88], ['wireless', 122], ['press', 142], ['shelf', 160], ['drawers', 180], ['glass', 202]]) b.card(id, x)
  b.card('tins', 1).card('scope', 26).card('clocks', 50).card('torch', 65).card('drill', 80).card('chest', 114).card('scope', 129).card('tins', 158)
  b.card('spines', 29.4).card('drivers', 46.6, { y: -1.7 }).card('hammer', 66).card('oilcan', 125).card('saw', 163, { y: -1.8 })
  b.strew('shavings', -20, 72, 0, .5); b.strew('dust', -20, 72, 0, .18); b.strew('shavings', 77, 95, 0, .7); b.strew('dust', 70, 88, -4.3, .5); b.strew('shavings', 106, 188, 0, .5); b.strew('screws', 106, 140, 0, .6); b.strew('filings', 165, 188, 0, .6)
  b.route([12.6, n1.top], [18.6, k1.top], [25, s2.top], [33, t1.top], [37.6, t2.top], [40.5, t3.top], [48, 0], [53.6, e0.top], [57.4, 4.75], [61.3, e2.top], [69, 0], [78, 0], [86, 0], [91, r3.top], [97.6, r2.top + .13], [107, 0], [118, 0], [128.4, c1.top], [135, c3.top], [142, c4.top], [149.6, c4.top + 1.1], [158, 13], [166, 0], [171.2, a1.top], [179, 0])
})
