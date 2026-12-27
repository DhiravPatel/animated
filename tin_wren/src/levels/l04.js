import { level } from './kit.js'
// Breakfast. A biscuit holds for half a second, then it is crumbs.
// 0 the laid place / 26 cakes and a frog / 50 biscuits on tins / 62 the milkman's bottles / 75 up the bread board / 117 on top of the oven / 156 the biscuit bridge / 171 over the pots and the kettle to the cake
export default level({ id: 'l04', name: 'Breakfast', world: 'kitchen', mat: 'counter', front: 'counter_edge', x0: -8, x1: 226, par: 50 }, b => {
  const T = 2 // the worktop is a little higher than the table
  const biscuit = (x, top, s = 1.9, o = {}) => b.crumble('biscuit', x, top - .234 * s, { s, hit: 'top', z: 0, ...o }) // top: where the feet go. Always a thing to jump up through: a hard one that mends over your head shuts you in for ever
  const CORK = { bottle_green: 6.6, bottle_red: 5.94, bottle_fizz: 6.28 }, bottle = (id, x, cork, o) => b.prop(id, x, cork - CORK[id], o)
  b.ground(-24, 62.5); b.ground(75.5, 156, T); b.ground(170.6, 250)

  // the laid place
  b.spawn(0); b.prop('plate', 5.2); b.prop('wooden_plate', 10.6, 0, { z: 0 }); b.prop('croissant', 10.6, .13); b.prop('tea_cup_on_saucer', 16)
  b.row(4.2, 6.2, .95, 2); b.arc(8.4, 1.4, 12.8, 1.4, 1.1, 3)
  b.prop('tea_cup_down', 20.4); biscuit(22.4, 1.34 + .44); b.prop('tea_cup_down', 24.4, 0, { flip: true }); b.arc(20.6, 2.7, 24.2, 2.7, .7, 3); b.note(22.4, 6, 'Biscuits give way')
  // cakes, sugar and the first frog
  b.box('sugar', 28, 0, 4); b.prop('carrot_cake', 32.6); b.jewel([31.4, 3.3], [33.8, 3.3])
  bottle('bottle_green', 35.6, 6.6, { hit: 'top', z: -1.7 }); b.feather(35.6, 7.9)
  b.frog(42, 0, 38.4, 45); b.row(39.2, 43.4, .75, 3); b.post(48.2)
  // biscuits laid across tins, still above the table
  b.prop('tomato_tin', 52); biscuit(54.17, 2.37 + .44); b.on(b.prop('milk_tin', 56.14), 'fish_tin'); biscuit(58.11, 2.31 + .44); b.prop('tomato_tin_lying', 60.32); b.box('sugar', 58.1, 0, 4)
  b.jewel([54.2, 4], [58.1, 4])
  // the milkman left his bottles between the table and the worktop
  for (const [x, top, id] of [[65.2, .44, 'bottle_green'], [69, 1.04, 'bottle_fizz'], [72.8, 1.64, 'bottle_red']]) { bottle(id, x - .96, top - .44); bottle(id, x + .96, top - .44); biscuit(x, top); b.jewel([x, top + 1.1]) }

  // the worktop: a frog, then the bread board as a ramp
  b.post(78.8, T); b.box('sugar', 82.4, T, 4); b.frog(88, T, 85.4, 91.2); b.row(86.4, 90, T + .75, 3)
  b.prop('fish_tin', 93.6, T); b.prop('cutting_board_ramp', 98.7, T); b.prop('tomato_tin', 102.4, T, { s: .9 }); for (let i = 0; i < 3; i++) b.jewel([96.4 + i * 2.2, T + 2.4 + i * .7])
  b.prop('bamboo_basket', 106.6, T, { flip: true }); b.jewel([106.6, 7.6])
  bottle('bottle_green', 110, T + 6.6); bottle('bottle_green', 111.9, T + 6.6); biscuit(110.95, T + 7.04); b.jewel([110.9, 10.2], [113.8, 12.2])
  b.prop('cutting_board_up', 115.5, T); const oven = b.prop('microwave', 128.7, T)
  // on top of the oven
  b.post(121, oven.top); b.on(oven, 'plate_square', -3.4); b.on(oven, 'bun_a', -3.6, { dy: .1 }); b.jewel([124.2, oven.top + 2.2], [126.4, oven.top + 2.2]); b.frog(130.8, oven.top, 128, 134); b.on(oven, 'tea_cup_on_saucer', 7.4)
  // down the far side: a slot behind the churn hides the second feather
  b.prop('milk_churn', 142.4, T); b.prop('fish_tin', 139.3, T); b.feather(139.2, T + 1.9); b.jewel([139.2, T + 6.6], [139.2, T + 4.2]); b.prop('clay_pot', 148.6, T); b.jewel([142.4, 8.4], [145.6, 8.2])
  b.sparekey(148.6, T + 5.1); b.post(153.2, T)
  // the bridge: whoever stops goes down with it
  const step = 2.87, kinds = ['bottle_green', 'bottle_red', 'bottle_fizz']; for (let i = 0; i <= 5; i++) bottle(kinds[i % 3], 155.95 + i * step + (i === 0 ? .4 : 0), T - .44); for (let i = 0; i < 5; i++) { biscuit(157.4 + i * step, T); b.jewel([157.4 + i * step, T + .95]) }
  // a pile of biscuits, pots, the kettle, and the cake
  b.frog(178, 0, 175.2, 181); b.prop('saucer', 184.6); for (let i = 0; i < 3; i++) biscuit(184.6 + [.05, -.12, .1][i], .1 + .38 * (i + 1), 1.62, { ry: [4, -9, 6][i], hold: .8, hit: 'solid' }); b.column(184.6, 2.4, 4, 2)
  b.prop('enamel_pot', 189); b.prop('kettle', 196.4); b.arc(189, 4.3, 196.4, 7.4, 1.4, 3)
  bottle('bottle_red', 201, 5.94); bottle('bottle_red', 202.9, 5.94); biscuit(201.95, 6.38); b.jewel([201.95, 7.6]); b.prop('brass_pot', 208.2); b.arc(206.4, 5.9, 210, 5.9, .4, 2)
  b.prop('enamel_pot_open', 214); biscuit(214, 2.63 + .47, 2, { gone: 5 }); b.feather(214, 1.1)
  const stand = b.prop('brass_pot_low_down', 219.9), cake = b.on(stand, 'carrot_cake'); b.goal(219.9, cake.top - .15, 1)

  // the room behind
  b.dress('teapot', -3.4, 0, -4.4, { ry: 14 }); b.dress('milk_carton', 2.4, 0, -6.4); b.dress('flower_jug', 7, 0, -5.4, { ry: -10 }); const board = b.dress('cutting_board', 16, 0, -6.6, { ry: 4 }); b.dress('bun_b', 13.8, .83, -6.6); b.dress('bun_c', 16.2, .83, -6.2); b.dress('bun_a', 18.4, .83, -6.9)
  b.dress('milk_churn', 27.6, 0, -7.6, { ry: 20 }); b.dress('bowl_rough', 44.6, 0, -6.2); b.dress('apple', 43.6, .7, -6.4); b.dress('lemon', 45.4, .75, -6.2); b.dress('bottle_red', 53.4, 0, -5.4); b.dress('salt_box', 56, 0, -6); b.dress('bean_tin', 38.6, 0, -5.8); b.dress('milk_tin', 40.4, 0, -5.4)
  b.dress('salt_box', 77.2, T, -5); b.dress('bean_tin', 80, T, -5.6, { ry: -12 }); b.dress('brass_pot', 86, T, -7.6); b.dress('banana_bunch', 91.6, T, -5); b.dress('bean_tin', 100, T, -6); b.dress('milk_carton', 104.4, T, -7)
  b.dress('pear', 151.2, T, -4.8); b.dress('salt_box', 149.8, T, -6.4); b.dress('bean_tin', 146.4, T, -7.2)
  b.dress('milk_carton', 173.4, 0, -5, { ry: 20 }); b.dress('milk_tin', 175.4, 0, -4.4); b.dress('apple', 180, 0, -4.6); b.dress('pear', 181.8, 0, -4.2); b.dress('teapot', 193.8, 0, -5.4); b.dress('salt_box', 199.6, 0, -6); b.dress('flower_jug', 213.6, 0, -6.4); b.dress('lemon', 217, 0, -4.8); b.dress('lemon', 224, 0, -4.2, { ry: 60 })
  b.strew('crumbs', 7, 14, 0, .45); b.strew('sugar', 26, 32, 0, 1); b.strew('dust', -6, 62, 0, .3); b.strew('sugar', 80, 86, T, 1); b.strew('dust', 76, 116, T, .3); b.strew('sugar', 171, 186, 0, .7); b.strew('crumbs', 182.4, 186.8, 0, .7)
  for (const [id, x, y] of [['dresser', 4], ['vases', 26], ['plates', 48], ['stove', 88, T], ['plant', 106, T], ['oven', 126, T], ['dresser', 143, T], ['vases', 188], ['stove', 210], ['plates', 230]]) b.card(id, x, { y: y ?? 0 })
  for (const [id, x, y] of [['larder', 12], ['copper', 36], ['bake', 55], ['bottles', 84, T], ['kettle', 101, T], ['bake', 178], ['roots', 200], ['basket', 221]]) b.card(id, x, { y: y ?? 0 })
  b.card('leaves', -5); b.card('spoons', 32.6, { y: -2 }); b.card('pans', 147, { y: 9.6 }); b.card('leaves', 225, { flip: true })
  b.zone(92, 118, { view: 15.5, up: .8 }); b.zone(118, 130.5, { view: 14.5 }); b.zone(130.5, 146, { view: 17, up: -3.4 }); b.zone(155, 171, { view: 14.5 }); b.zone(186, 212, { view: 14 })
  b.route([0, 0], [10.6, 1.36], [16, 1.45], [22.4, 1.8], [27, 0], [32.6, 1.8], [38, 0], [48, 0], [52, 2.4], [56.1, 2.4], [60.3, 2.3], [65.2, .5], [69, 1.1], [72.8, 1.7], [77, T], [92, T], [93.6, T + .8], [101.5, T + 3.1], [107, T + 4.4], [111, T + 7.1], [115.5, T + 9], [120, oven.top], [137, oven.top], [142.4, T + 5], [148.6, T + 3.9], [154, T], [170, T], [174, 0], [182, 0], [184.6, 1.3], [189, 3.1], [196.5, 6.1], [202, 6.4], [208.2, 4.8], [214, 3.1])
})
