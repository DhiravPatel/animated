// Lets levels place parts of the cast (public/a/c) as plain scenery or footing: writes src/data/props/toys.json, then joins the catalogue again.
import fs from 'node:fs'
const J = f => JSON.parse(fs.readFileSync(`src/data/cast/${f}.json`)), r = v => Math.round(v * 1000) / 1000, out = {}
const put = (id, file, o) => { const j = J(file), min = o.min ?? j.min, max = o.max ?? j.max, w = r(max[0] - min[0]), h = r(max[1] - min[1]), d = r(max[2] - min[2]), t = o.h ?? h, e = o.w ?? w
  out[id] = { file, cast: true, ...(o.part && { part: o.part }), rot: o.rot ?? [0, 0, 0], off: o.off ?? [r(-(min[0] + max[0]) / 2), r(-min[1]), r(-(min[2] + max[2]) / 2)], size: [w, h, d], hit: o.hit ?? 'solid', solid: [[r(-e / 2), 0, r(e / 2), t]], top: o.top ?? [[r(-e / 2), t], [r(e / 2), t]], world: o.world, note: o.note, ...(o.z !== undefined && { z: o.z }) } }
put('biscuit', 'biscuit', { world: ['kitchen'], note: 'one oblong biscuit lying flat: 1.5 wide, .23 thick. For b.crumble use s 1.4 to 1.9 (a big biscuit), several beside each other' })
put('ruler', 'ruler', { world: ['bench', 'garden', 'attic'], hit: 'top', note: 'wooden ruler lying: 6 long, .13 thick, 0.8 deep: bridge over gaps up to 5' })
put('matchbox', 'matchbox', { part: 'whole', world: ['bench', 'kitchen', 'attic'], note: 'closed matchbox that cannot be broken: 1.2 wide, .8 high. Use b.box for one that can' })
put('sugar_lump', 'sugar', { part: 'whole', world: ['kitchen'], note: 'sugar lump, 1 wide, .92 high, cannot be broken. Use b.box for one that can' })
for (const [k, n, a] of [['marble_a', 'marble', ''], ['marble_b', 'marble_2', ''], ['marble_c', 'marble_3', '']]) put(k, n, { hit: 'none', world: ['bench', 'attic'], note: 'glass marble lying, .9 across, scenery' })
for (const [k, tip] of [['gear_l', 5.52], ['gear_m', 3.04], ['gear_s', 1.52], ['escape', 2.5], ['pinion', .8]]) {
  const m = [-tip, -tip, -.7], M = [tip, tip, .79]; put(k + '_still', 'gears', { part: k, min: m, max: M, hit: 'none', world: ['clock'], note: `brass clock wheel standing upright and still, ${r(tip * 2)} across: scenery behind the way (turning ones: b.gear)` })
  put(k + '_flat', 'gears', { part: k, rot: [-90, 0, 0], off: [0, .7, 0], min: [-tip, 0, -tip], max: [tip, 1.49, tip], h: .95, w: r(tip * 2 - .3), top: [[r(-tip + .15), .95], [-.35, .95], [-.3, 1.49], [.3, 1.49], [.35, .95], [r(tip - .15), .95]], hit: 'top', world: ['clock'], note: `brass clock wheel lying flat: ${r(tip * 2)} wide, top at .95, stub of its axle 1.49 in the middle` }) }
put('weight_still', 'weight', { world: ['clock'], note: 'brass clock weight, 1.6 wide, 4.1 high, standing or hung from a chain' })
put('bell_still', 'bell', { hit: 'top', world: ['clock'], top: [[-1.8, .15], [-1.45, 1.1], [-1.2, 2.2], [-.8, 2.95], [0, 3.3], [.8, 2.95], [1.2, 2.2], [1.45, 1.1], [1.8, .15]], note: 'bell metal bell, 3.6 wide, 3.3 high, round shoulders' })
put('striker_still', 'striker', { hit: 'none', world: ['clock'], note: 'hammer of the bell, 1.6 wide, 3.6 high, scenery' })
fs.writeFileSync('src/data/props/toys.json', '{\n' + Object.entries(out).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n')
const all = {}; for (const f of fs.readdirSync('src/data/props').filter(f => f.endsWith('.json')).sort()) for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync('src/data/props/' + f)))) { if (all[k]) throw new Error('same name twice: ' + k); all[k] = v }
fs.writeFileSync('src/data/props.js', '// Made by tools/pack.mjs. Do not edit by hand.\nexport default {\n' + Object.keys(all).sort().map(k => JSON.stringify(k) + ':' + JSON.stringify(all[k])).join(',\n') + '\n}\n'); console.log(Object.keys(out).length, 'toys,', Object.keys(all).length, 'in all')
