// What the game remembers, kept in this browser. It also works when the browser will not keep anything.
const KEY = 'tin-wren', fresh = () => ({ v: 1, levels: {}, paint: 'wren', seen: {}, set: { sound: .8, music: .55, shake: !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches, quality: 'auto', timer: true, easy: false, ghost: true } })
let data = fresh(); try { const d = JSON.parse(localStorage.getItem(KEY)); if (d?.v === 1) data = { ...fresh(), ...d, set: { ...fresh().set, ...d.set }, levels: d.levels ?? {}, seen: d.seen ?? {} } } catch { /* nothing kept, or not allowed */ }
export const save = data
// a second tab must not write over what the first one has won since
addEventListener('storage', e => { if (e.key !== KEY || !e.newValue) return; try { const d = JSON.parse(e.newValue); if (d?.v === 1) Object.assign(data, { levels: d.levels ?? {}, seen: d.seen ?? {}, paint: d.paint ?? 'wren' }) } catch { /* not ours */ } })
export const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(data)) } catch { /* the game goes on without it */ } }
export const wipe = () => { const s = data.set; Object.assign(data, fresh(), { set: s }); keep() }
export const feathersOf = id => { let n = 0; for (let f = data.levels[id]?.feathers ?? 0; f; f >>= 1) n += f & 1; return n }
export const allFeathers = () => Object.keys(data.levels).reduce((s, k) => s + feathersOf(k), 0)
