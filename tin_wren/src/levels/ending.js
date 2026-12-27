import { level } from './kit.js'
// The same corner, afterwards. The great clock stands where the light reaches it.
export default level({ id: 'ending', name: 'Afterwards', world: 'bench', mat: 'bench', front: 'bench_edge', x0: -40, x1: 50, near: true, room: { span: undefined, view: 178 },
  shots: {
    title: { view: 6.4, up: 1.35, side: .46, tall: -.17 },
    end0: { view: 30, up: 8, side: -.16, yaw: 3 }, end1: { view: 17, up: 14.5, side: -.58, yaw: -2 }, end2: { view: 5, up: -.6, side: .2, yaw: -6 },
  } }, b => {
  b.ground(-60, 80)
  const a = b.prop('old_book_dark', 0, 0, { ry: 7 }), c = b.on(a, 'old_book_teal', -.1, { ry: -5 }); b.spawn(0, c.top)
  b.dress('grandfather_clock', 9, -17, -13, { ry: -6 }); b.dress('mantel_clock', -13.2, 0, -4.6, { ry: 12 }); b.dress('alarm_clock', -17.5, 0, -2.6, { ry: 18 }); b.dress('pocket_watch_up', -3.7, 0, -1.2, { ry: 14 })
  b.dress('oil_lamp', 18, 0, -5, { ry: 20 }); b.dress('hand_plane', 14, 0, -3.2, { ry: 190 }); b.prop('pocket_watch', 3.6, 0, { ry: 24, z: .9 }); b.dress('tool_chest', -20, 0, -9, { ry: 10 })
  b.strew('shavings', -14, -2.6, 0, .4); b.strew('dust', -12, 14, 0, .7); b.card('shelf', -26); b.card('glass', 30); b.card('press', -9, { y: 0 })
})
