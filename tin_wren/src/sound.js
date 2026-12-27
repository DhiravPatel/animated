// Sound: small real noises placed left and right, a room behind them, and a band.
import data from './data/sounds.json'
import { save } from './store.js'
import { base } from './view/load.js'
let ac = null, out, fx, room, band; const bank = new Map(), loops = new Map(), last = new Map()
const ready = () => ac && ac.state !== 'closed'
export function wake() { // browsers let sound start only after a touch or a key
  if (!ac) { const A = window.AudioContext ?? window.webkitAudioContext; if (!A) return; ac = new A({ latencyHint: 'interactive' }); out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 4; out.attack.value = .004; out.release.value = .2; out.connect(ac.destination); fx = ac.createGain(); room = ac.createGain(); band = ac.createGain(); for (const g of [fx, room, band]) g.connect(out); level(); for (const f of waiting.splice(0)) f() }
  if (ac.state !== 'running') ac.resume().catch(() => {}); if (tune?.el.paused) tune.el.play().catch(() => {}) } // some browsers refuse a tune that did not start under a finger, so it is asked for again
const waiting = [], later = f => ready() ? f() : waiting.push(f)
export function level() { if (!ac) return; const t = ac.currentTime; fx.gain.setTargetAtTime(save.set.sound ** 1.6, t, .03); room.gain.setTargetAtTime(save.set.sound ** 1.6 * .8 * duck, t, .1); band.gain.setTargetAtTime(save.set.music ** 1.6 * duck, t, .15) }
let duck = 1; export const hush = on => { duck = on ? .35 : 1; level() }
export const sleep = on => { if (!ac) return; if (on) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}) }
const buffer = file => { let b = bank.get(file); if (!b) { b = { buf: null, p: fetch(base + file).then(r => { if (!r.ok) throw 0; return r.arrayBuffer() }).then(a => new Promise((y, n) => ac.decodeAudioData(a, y, n))).then(x => b.buf = x).catch(() => { bank.delete(file) }) }; bank.set(file, b) } return b }
const path = f => /^a\//.test(f) ? f : f.includes('/') ? f.replace(/^\/?(public\/)?/, '') : 'a/s/' + f
export const fetchSounds = names => later(() => { for (const n of names) for (const f of data.sfx[n]?.files ?? []) buffer(path(f)) })
export const allShort = () => fetchSounds(Object.keys(data.sfx).filter(k => !/^air_/.test(k)))
let ear = { x: 0, w: 24 }; export const listen = (x, w) => { ear.x = x; ear.w = w }
export function play(name, o = {}) { const d = data.sfx[name]; if (!d || !ready() || ac.state !== 'running' || save.set.sound <= 0) return
  const now = ac.currentTime; if (now - (last.get(name) ?? -9) < (o.gap ?? .03)) return; last.set(name, now); const b = buffer(path(d.files[Math.floor(Math.random() * d.files.length)])); if (!b.buf) return
  const off = o.x === undefined ? 0 : (o.x - ear.x) / ear.w * 2, far = Math.max(0, Math.abs(off) - 1), g = (d.gain ?? 1) * (o.gain ?? 1) / (1 + far * 3); if (g < .012) return
  const s = ac.createBufferSource(), v = ac.createGain(); s.buffer = b.buf; s.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() - .5) * 2 * (d.vary ?? .04)); v.gain.value = g; let end = v; if (ac.createStereoPanner && off) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-.7, Math.min(.7, off * .6)); v.connect(p); end = p } s.connect(v); end.connect(fx); s.start(now + (o.delay ?? 0)) }
// a sound that goes on: call every frame with how loud it should be now
export function hold(id, name, gain, rate = 1, to = 'fx') { if (!ready()) return; let l = loops.get(id); if (!l) { if (gain <= .004) return; const d = data.sfx[name]; if (!d) return; const b = buffer(path(d.files[0])); if (!b.buf) return; const s = ac.createBufferSource(), v = ac.createGain(); s.buffer = b.buf; s.loop = true; v.gain.value = 0; s.connect(v); v.connect(to === 'room' ? room : fx); s.start(0, Math.random() * b.buf.duration); l = { s, v, base: d.gain ?? 1, t: 0 }; loops.set(id, l) }
  const t = ac.currentTime; l.v.gain.setTargetAtTime(gain * l.base, t, to === 'room' ? .5 : .05); l.s.playbackRate.setTargetAtTime(rate, t, .05); l.want = gain; if (gain <= .004) { l.quiet ??= t; if (t - l.quiet > 1.5) { l.s.stop(); l.v.disconnect(); loops.delete(id) } } else l.quiet = undefined }
export const stopLoops = () => { for (const [k, l] of loops) if (k !== 'air') { l.v.gain.setTargetAtTime(0, ac.currentTime, .06); l.s.stop(ac.currentTime + .4); loops.delete(k) } }
let air = null; export function roomTone(name) { later(() => { if (air === name) return; const old = loops.get('air'); if (old) { old.v.gain.setTargetAtTime(0, ac.currentTime, .6); old.s.stop(ac.currentTime + 3); loops.delete('air') } air = name; const d = data.sfx[name]; if (!d) return; buffer(path(d.files[0])).p?.then(() => { if (air === name) hold('air', name, 1, 1, 'room') }) }) }
let tune = null; export function music(name, fade = 1.2) { later(() => { if (tune?.name === name) return; const t = ac.currentTime, old = tune; tune = null; if (old) { old.v.gain.setTargetAtTime(0, t, fade / 3); setTimeout(() => { old.el.pause(); old.el.removeAttribute('src'); old.el.load(); old.v.disconnect() }, fade * 1500) } const d = data.music[name]; if (!d) return
  const el = new Audio(); el.src = base + (/^a\//.test(d.file) ? d.file : 'a/m/' + d.file.split('/').pop()); el.loop = !d.loop; el.preload = 'auto'; const src = ac.createMediaElementSource(el), v = ac.createGain(); v.gain.value = 0; src.connect(v); v.connect(band); v.gain.setTargetAtTime(d.gain ?? 1, t + .1, fade / 3); if (d.loop) el.addEventListener('timeupdate', () => { if (el.currentTime > d.loop[1] - .12) el.currentTime = d.loop[0] }); el.play().catch(() => {}); tune = { name, el, v } }) }
export const musicDip = (to = .25, ms = 1600) => { if (!tune) return; const g = data.music[tune.name].gain ?? 1, t = ac.currentTime; tune.v.gain.setTargetAtTime(g * to, t, .06); tune.v.gain.setTargetAtTime(g, t + ms / 1000, .5) }
export const rest = on => { if (tune) on ? tune.el.pause() : tune.el.play().catch(() => {}) }
