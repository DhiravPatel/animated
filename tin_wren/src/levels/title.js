import { level } from './kit.js'
// Where she lives: a cleared corner of the bench, late in the morning.
export default level({ id: 'title', name: 'Tin Wren', world: 'bench', mat: 'bench', front: 'bench_edge', x0: -30, x1: 40, near: true, room: { span: undefined, view: 178 },
  shots: {
    title: { view: 6.4, up: 1.35, side: .46, tall: -.17 }, paint: { view: 4.6, up: .95, side: -.42, tall: -.39 },
    start0: { view: 11, up: 1.1, side: .3, yaw: -5 }, start1: { view: 8, up: .9, side: .62, yaw: 4 }, start2: { view: 3.9, up: -.05, side: .1, yaw: -9 },
  } }, b => {
  b.ground(-40, 60)
  const a = b.prop('old_book_dark', 0, 0, { ry: 7 }), c = b.on(a, 'old_book_teal', -.1, { ry: -5 }); b.spawn(0, c.top)
  // to her right and behind: what the shop was in the middle of
  b.dress('pocket_watch', 3.7, 0, .7, { ry: 24 }); b.dress('oil_lamp', 13.5, 0, -8, { ry: 20 }); b.dress('mantel_clock', 9.4, 0, -6.8, { ry: -14 }); b.dress('oil_can', 19, 0, -5, { ry: 200 })
  // to her left, low and quiet, under the words
  b.dress('hand_plane', -17, 0, -4.4, { ry: 16 }); b.dress('tool_chest', -24, 0, -9, { ry: 8 }); b.dress('pencil_cup_full', -4.1, 0, -3.4); b.dress('screwdriver_red', -5.4, 0, .5, { ry: 196 })
  b.strew('shavings', -14, -2.6, 0, .9); b.strew('shavings', 2.6, 14, 0, .5); b.strew('filings', -4, 5, 0, .5); b.strew('dust', -12, 14, 0, .7)
  b.card('drawers', -13, { shade: .62 }); b.card('shelf', 24)
})
