// Real recordings, loaded after the first touch or key so nothing plays unasked.
import DATA from './data/sounds.json'
import { recall, note } from './store.js'

const LIST = DATA.sounds ?? DATA, BASE = import.meta.env.BASE_URL + 'a/s/'
let ctx, out, on = recall('ostra.sound', 'localStorage') !== 'off'
const buf = {}, loading = {}, loops = {}
let place = null

const get = n => buf[n] ? Promise.resolve(buf[n]) : loading[n] ??= fetch(BASE + LIST[n].file.split('/').pop()).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(b => buf[n] = b).catch(() => { delete loading[n]; return null })

export function begin() {
  if (ctx || !on) return; try { ctx = new AudioContext({ latencyHint: 'interactive' }) } catch { return }
  out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination)
  for (const n in LIST) if (!LIST[n].loop) get(n); if (place) ambience(place)
}
export async function play(n, { gain = 1, rate = 1, delay = 0 } = {}) {
  if (!ctx || !on || !LIST[n]) return; if (ctx.state === 'suspended') ctx.resume(); const b = await get(n); if (!b) return
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain * (LIST[n].gain ?? 1); s.connect(g).connect(out); s.start(ctx.currentTime + delay)
}
export async function open(secs) { // a long exposure: the curtain opens, the clockwork runs, the curtain closes when the time is up
  if (!ctx || !on) return; if (ctx.state === 'suspended') ctx.resume(); const d = LIST.shutterSlow, b = await get('shutterSlow'); if (!b) return
  const run = (at, from, len) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.connect(g).connect(out); g.gain.setValueAtTime(d.gain ?? 1, at); g.gain.setValueAtTime(d.gain ?? 1, at + len - .012); g.gain.linearRampToValueAtTime(0, at + len); s.start(at, from, len) }
  const t = ctx.currentTime + .005, close = d.close - .02, stay = Math.min(secs, d.close - d.open); run(t, 0, d.open + stay - .02); run(t + d.open + stay - .02, close, b.duration - close)
}
export async function ambience(n) {
  place = n; if (!ctx || !on) return
  for (const k in loops) if (k !== n) { const l = loops[k]; delete loops[k]; l.g.gain.setTargetAtTime(0, ctx.currentTime, .4); l.s.stop(ctx.currentTime + 2.5) }
  if (!n || loops[n] || !LIST[n]) return; const b = await get(n); if (!b || place !== n || loops[n]) return
  const s = ctx.createBufferSource(), g = ctx.createGain(), d = LIST[n]; s.buffer = b; s.loop = true; if (d.loopEnd) { s.loopStart = d.loopStart ?? 0; s.loopEnd = d.loopEnd }
  g.gain.value = 0; g.gain.setTargetAtTime(d.gain ?? 1, ctx.currentTime, .9); s.connect(g).connect(out); s.start(0, d.loopStart ?? 0); loops[n] = { s, g }
}
export const isOn = () => on
export function toggle() {
  on = !on; note('ostra.sound', on ? 'on' : 'off', 'localStorage')
  if (on) { begin(); ctx?.resume(); out && (out.gain.value = 1); const p = place; place = null; p && ambience(p) } else if (ctx) { out.gain.setTargetAtTime(0, ctx.currentTime, .05); for (const k in loops) { loops[k].s.stop(ctx.currentTime + .3); delete loops[k] } }
  return on
}
document.addEventListener('visibilitychange', () => ctx && (document.hidden ? ctx.suspend() : ctx.resume()))
