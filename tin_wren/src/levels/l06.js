import { level } from './kit.js'
// The Sweeper. It cleans the floor every morning. You are on the floor.
// 0 under the table / 34 the bucket and the chair / 53 it is asleep / 67 it wakes / 103 the bench / 134 the foot of the cupboard: it goes in one side / 166 and comes out of the other / 184 a broom across two chairs / 219 up the broom
export default level({ id: 'l06', name: 'The Sweeper', world: 'kitchen', mat: 'lino', front: 'lino', x0: -8, x1: 270, par: 55 }, b => {
  const wood = { mat: 'counter', front: 'counter_edge' }, H = 12.9, F = 3.8
  b.ground(-30, 243.4, 0, { z1: 10, shelf: true })
  // a bench it passes under: the legs stand clear of its way
  const bench = (x0, x1, y, z0 = -6, z1 = 4.4) => { const g = b.ground(x0, x1, y, { ...wood, thick: .55, bottom: y - .55, shelf: true, z0, z1 }); for (const x of [x0 + .5, x1 - 1.4]) for (const z of [z0 + .3, z1 - 1]) b.ground(x, x + .9, y - .55, { ...wood, thick: y - .55, bottom: 0, ghost: true, z0: z, z1: z + .8 }); return g }

  // under the table
  b.spawn(2); b.dress('kitchen_table', 14, 0, -4.5, { contact: false }); b.prop('bun_a', 8); b.prop('tea_cup', 12.4); b.box('sugar', 16.4, 0, 3); b.prop('wooden_spoon', 21); b.prop('apple', 26.6)
  b.arc(6.8, 1.3, 9.4, 1.3, 1, 3); b.row(19.2, 22.8, 1.3, 3); b.arc(25.2, 1.8, 28.2, 1.8, 1.2, 3)
  // the bucket, and the chair above it
  b.prop('tomato_tin', 34.4); b.prop('milk_carton', 36.8); b.prop('bucket', 41.4); b.jewel([34.4, 3.4], [36.8, 5.8], [41.4, 7.2])
  b.prop('blue_chair', 48.6, 0, { z: -1 }); b.feather(52, 10.6); b.jewel([47, 10.3])
  // asleep
  b.post(49.6); b.ground(53.3, 59.7, 1.55, { bare: true, bottom: 0 }); b.note(56.5, 5.4, 'Let it sleep'); b.arc(54.2, 2.7, 58.8, 2.7, .5, 3)
  b.chaser('sweeper', [[56.5, 0], [140.4, 0]], { speed: 6.4, lead: 13, trigger: 69.5 })
  // it wakes
  b.note(75.4, 6.4, 'Run!'); b.prop('plate', 73); b.prop('salt_box_lying', 79.6); b.prop('bun_b', 85.6); b.prop('blue_chair_side', 91.6, 0, { z: -1 }); b.prop('bean_tin_lying', 99.4); bench(103, 122, 3.6)
  b.row(71.6, 74.4, 1, 3); b.arc(77.6, 1.6, 81.8, 1.6, 1.5, 4); b.row(89.4, 94, .9, 3); b.box('matchbox', 112.6, 0, 5); b.arc(100, 3.2, 103.6, 4.8, .7, 3); b.post(106, 3.6); b.row(109.4, 118.6, 4.7, 5)
  b.prop('sardine_tin', 126.6); b.prop('bean_tin_lying', 131.6); b.jewel([126.2, 1.7], [131.6, 3.2], [134.4, 5.2])
  // on the foot of the cupboard: it goes in underneath, and cannot be seen
  const foot = (x0, x1) => { b.ground(x0, x1, F, { ...wood, thick: .6, bottom: F - .6, shelf: true, z1: 4.4 }); b.ground(x0 + .3, x1 - .3, F - .6, { ...wood, thick: F - .6, bottom: 0, ghost: true, z0: 3.5, z1: 4.1 }) }
  foot(134.6, 148); foot(152, 165.4); for (const x of [147.4, 152]) b.ground(x, x + .6, F - .6, { ...wood, thick: F - .6, bottom: 0, z1: 3.6 })
  b.ground(134.7, 135.3, F - .6, { bare: true, bottom: 0 }) // the way in is for the sweeper only
  b.post(138.4, F); b.prop('plate', 143, F); b.prop('bun_c', 143, F + .1); b.feather(150, 1.2); b.jewel([150, 5.6], [150, 3.4]); b.sparekey(156, F + 1.2); b.post(161, F)
  // out of the other side, and under two chairs with a broom laid across them
  b.chaser('sweeper', [[157.8, 0], [215.2, 0]], { speed: 6.8, lead: 13, trigger: 172 })
  b.prop('wooden_spoon', 174.4); b.prop('bean_tin_lying', 181.2); b.row(172.6, 176, 1.4, 3); b.arc(181.2, 3.1, 185.4, 5, .7, 3)
  b.prop('blue_chair', 189.5, 0, { z: -1.4, s: .95 }); b.prop('blue_chair', 204.8, 0, { z: -.9, s: 1.05 }); b.prop('broom_lying', 198.5, 3.26, { z: 0, contact: false }); b.row(188, 208, 5.1, 6)
  b.prop('sweet_potato', 193.6); b.prop('bowl_small_down', 200.4); b.box('sugar', 197, 0, 4); b.prop('croissant', 211)
  // up the broom
  b.ground(219.3, 221.7, 1.9, { bare: true, bottom: 0 }); b.prop('broom_ramp', 232.3, 0, { z: 0, contact: false }); for (let i = 0; i < 6; i++) b.jewel([224 + i * 3.2, 4.4 + i * 1.573]); b.feather(235.6, 1.2)
  b.ground(243.4, 290, H, wood); b.note(225.6, 9.6, 'It does not do brooms'); b.goal(260, H, 3)

  b.dress('blue_chair', 24, 0, -12, { ry: 10 }); b.dress('bamboo_basket', 5, 0, -8); b.dress('dustpan', 33, 0, -9, { ry: -14 }); b.dress('wash_tub', 62, 0, -12); b.dress('storage_box', 80, 0, -13); b.dress('bucket_down', 99, 0, -9); b.dress('milk_churn', 111, 0, -9)
  b.dress('brass_pot', 125, 0, -9); b.dress('stove', 146, 0, -17); b.dress('painted_stool', 172, 0, -10, { ry: 14 }); b.dress('storage_box', 184, 0, -15, { ry: 6 }); b.dress('milk_churn', 197, 0, -9); b.dress('bucket', 228, 0, -9); b.dress('enamel_pot', 239, 0, -8)
  b.dress('flower_jug', 251, H, -5); b.dress('teapot', 265, H, -5); b.dress('plate', 256, H, -4); b.dress('croissant', 256, H + .1, -4)
  b.strew('crumbs', 4, 11, 0, 1.4); b.strew('crumbs', 24, 30, 0, 1); b.strew('dust', 12, 215, 0, .3)
  for (const [id, x, y] of [['stove', 4], ['dresser', 26], ['chair', 46], ['oven', 70], ['plant', 88], ['vases', 108], ['dresser', 130], ['plates', 164], ['chair', 182], ['oven', 206], ['plant', 230], ['plates', 256, H]]) b.card(id, x, { y: y ?? 0 })
  b.card('leaves', -6); b.card('leaves', 269, { y: H, flip: true })
  b.zone(-8, 34, { view: 13.5, dark: .88 }); b.zone(34, 53, { view: 14.5 }); b.zone(60, 134, { view: 16.5 }); b.zone(134, 168, { view: 14.5 }); b.zone(168, 219, { view: 16.5 }); b.zone(219, 243, { view: 16 })
  b.route([2, 0], [8, 1.2], [15, 0], [26.6, 1.7], [32, 0], [34.4, 2.4], [36.8, 4.8], [41.4, 6], [47, 0], [56.5, 1.6], [62, 0], [76, 0], [79.6, 1.4], [92, 0], [99.4, 1.8], [104, 3.6], [121, 3.6], [128, 0], [131.6, 1.8], [136, F], [147, F], [153, F], [164, F], [169, 0], [181.2, 1.8], [186, 3.8], [210, 4.6], [216, 0], [220.4, 2], [242, 12.4], [247, H])
})
