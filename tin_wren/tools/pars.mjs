// Collects the time to beat of every level into src/data/pars.json, which the map shows before a level is fetched.
import fs from 'node:fs'
import { LEVELS } from '../src/levels/list.js'
const out = {}; for (const l of LEVELS) { const v = (await import(`../src/levels/${l.id}.js`)).default; if (v.id !== l.id || v.name !== l.name) console.log('name differs in', l.id, v.name); out[l.id] = v.par; console.log(l.id, v.par, v.total + ' jewels', v.feathers + ' feathers', v.posts.length + ' posts', 'length ' + (v.goal?.[0] ?? v.x1)) }
fs.writeFileSync('src/data/pars.json', JSON.stringify(out) + '\n')
