import * as THREE from 'three'
import './style.css'
import { Stage } from './stage.js'
import { Studio, LENS } from './studio.js'
import { Barrel, SCALES, STOPS, SPEEDS, speedName } from './barrel.js'
import { Roll, FRAMES } from './roll.js'
import { FILMS } from './film.js'
import { Diagram } from './diagram.js'
import * as sound from './sound.js'
import * as optics from './optics.js'
import PLACES from './data/places.json'
import MOTION from './data/motion.json'
import { SPEC, CREDITS } from './data/text.js'
import { recall, note } from './store.js'
import { texture } from './upload.js'

const BASE = import.meta.env.BASE_URL + 'a/', $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), span = (v, a, b) => clamp((v - a) / (b - a))
const calm = matchMedia('(prefers-reduced-motion: reduce)'), DEG = Math.PI / 180

let stage; try { stage = new Stage($('#view')) } catch (e) { document.documentElement.classList.add('nogl'); throw e } // the page stays readable without WebGL
const studio = new Studio(stage), roll = new Roll(), diagram = new Diagram()
const secs = $$('main > section').map(el => ({ el, id: el.id, name: el.dataset.name, slip: el.querySelector('.slip'), rf: [...el.querySelectorAll('.rf')], live: el.querySelector('[data-live]') }))
const at = Object.fromEntries(secs.map((s, i) => [s.id, i]))

/* ---------- what the visitor has set ---------- */
const set = {
  film: clamp(+(recall('ostra.film') ?? 0) || 0, 0, 2), place: 0, tab: 'distance', focus: 2, stop: 1, speed: null, aim: [0, 0],
  look: [0, 0], split: [1 / 3, 2 / 3], part: null, taken: 0,
}

/* ---------- photographs ---------- */
const places = PLACES.map(meta => ({ meta, id: meta.id, state: 0 }))
async function loadPlace(p, full = true) {
  const u = f => BASE + 'p/' + p.id + '/' + f, gl = stage.gl
  if (p.state < 1) p.quick ??= Promise.all([texture(gl, u('small.webp')), texture(gl, u(p.meta.files?.gain ?? 'gain.webp'), { srgb: false, mips: false }), readDepth(p, u(p.meta.files?.depth ?? 'depth.webp')), fetch(u('lamps.json')).then(r => r.ok ? r.json() : []).catch(() => [])])
    .then(([photo, gain, , lamps]) => { p.photo = p.small = photo; p.gain = gain; p.lamps = lamps; p.state = 1; if (shown === p) { stage.setPlace(p); wake() } })
  try { await p.quick } catch { p.quick = null; if ((p.tries = (p.tries ?? 0) + 1) < 5) setTimeout(() => loadPlace(p, full), 1500 * p.tries); return } // a dropped connection: try again, quietly
  if (!full || p.big) return p.big
  p.big = texture(gl, u(innerWidth < 760 || gl.capabilities.maxTextureSize < 6144 ? 'photo-m.webp' : 'photo.webp')).then(t => { p.photo = t; p.state = 2; p.used = performance.now(); if (shown === p) { stage.setPlace(p); wake() } spare() }).catch(() => { p.big = null; if ((p.again = (p.again ?? 0) + 1) < 5) setTimeout(() => loadPlace(p), 2000 * p.again) })
  return p.big
}
function spare() { // full-size photographs fill the graphics card quickly: keep two, and the small versions of the rest
  const l = places.filter(p => p.state === 2 && p !== shown).sort((a, b) => b.used - a.used); for (const p of l.slice(1)) { p.photo.dispose(); p.photo = p.small; p.state = 1; p.big = null }
}
async function readDepth(p, u) { const t = p.depth = await texture(stage.gl, u, { srgb: false, mips: false, map: 512 }); p.map = t.userData.map } // kept on the page as well, so a tap knows how far away things are
function distance(p, yaw, pitch) {
  if (!p.map) return 3; const m = p.meta, u = clamp((yaw - m.yaw0) / (m.yaw1 - m.yaw0)), v = clamp((pitch - m.pitch0) / (m.pitch1 - m.pitch0)), x = Math.round(u * (p.map.w - 1)), y = Math.round(v * (p.map.h - 1)) // the image is stored bottom up
  const i = p.map.d[(y * p.map.w + x) * 4] / 255 * m.invMax; return i < .012 ? Infinity : Math.max(.7, 1 / i)
}
let shown = null
const show = p => { if (shown !== p) { shown = p; p.used = performance.now(); loadPlace(p); if (p.state) { stage.setPlace(p) } } return p.state > 0 }
const motion = { t: {}, state: 0 }
async function loadMotion() { // one still per shutter speed
  if (motion.state) return; motion.state = 1; const files = [...new Set(MOTION.frames.map(f => f.file))]
  try { for (const f of files) { motion.t[f] ??= await texture(stage.gl, BASE + 'm/' + f.split('/').pop().replace('.webp', innerWidth * Math.min(2, devicePixelRatio) < 1700 ? '-m.webp' : '.webp')); wake() } motion.state = 2 } // one at a time, the fastest speed first
  catch { if ((motion.tries = (motion.tries ?? 0) + 1) < 5) setTimeout(() => { motion.state = 0; loadMotion() }, 1500 * motion.tries) }
}
let tidy = 0; function tidyUp(n) { // give back what the chapters far away don't need
  clearTimeout(tidy); tidy = setTimeout(() => { if (n >= at.film) stage.trim(); if (motion.state === 2 && (n >= at.film || n <= at.controls)) { for (const f in motion.t) motion.t[f].dispose(); motion.t = {}; motion.any = null; motion.state = 0 } }, 5000)
}
const still = i => motion.t[MOTION.frames[clamp(Math.round(i), 0, MOTION.frames.length - 1)].file]

/* ---------- where we are on the page ---------- */
let Y = scrollY, vw = 0, vh = 0, wide = true, tops = [], fw = 0, full = 0, pos = null
function layout() {
  const w0 = vw, h0 = tops[1]?.h ?? 0, was = pos
  vw = innerWidth; vh = innerHeight; wide = !(vw / vh <= .8 || (vw <= 760 && vw <= vh)); const head = $('.top').offsetHeight, deck = barrel.el.offsetHeight
  const budget = 2.3e6, dpr = Math.min(devicePixelRatio, 2, Math.sqrt(budget / (vw * vh))); stage.resize(vw, vh, Math.max(.75, dpr))
  tops = secs.map(s => { const r = s.el.getBoundingClientRect(), foot = deck + (wide ? 0 : s.slip?.offsetHeight ?? 0); return { top: r.top + scrollY, h: r.height, seen: vh - foot, lift: (head + vh - foot) / 2 - vh / 2, side: wide && (s.id === 'focus' || s.id === 'walk') ? s.slip.offsetWidth / 2 : 0 } })
  const room = wide ? (vh - deck - head) * .87 : (Math.min(tops[at.focus].seen, tops[at.walk].seen) - head) * .94; fw = Math.min((vw - tops[at.walk].side * 2) * .92, room * 1.5); full = Math.max(vw, vh * 1.5); barrel.size(); sign()
  if (was && w0 && (vw !== w0 || Math.abs(tops[1].h - h0) > 2)) { scrollTo({ top: was.i === at.sheet ? tops[was.i].top + was.d : scrollFor(was.i, was.p) + was.t * vh, behavior: 'instant' }); Y = scrollY } // a turned phone stays in the same chapter
  pos = locate(scrollY); if (roll.cols !== (wide ? 4 : 2)) sheet(); wake()
}
const sign = () => studio.sign('Ostra 35', pose(3), wide ? [-.42, .4, 2.7, .76] : [0, .98, 1.86, .5])
function locate(y) { // chapter, progress while pinned, progress of the change to the next one
  let i = 0; while (i < tops.length - 1 && y >= tops[i + 1].top) i++
  const s = tops[i], pin = Math.max(1, s.h - vh), d = y - s.top; return d <= pin || i === tops.length - 1 ? { i, p: clamp(d / pin), t: 0, d } : { i, p: 1, t: (d - pin) / vh, d }
}
const here = (y = scrollY) => { const l = locate(y), n = l.t > .5 && l.i < secs.length - 1 ? l.i + 1 : l.i; return { n, id: secs[n].id, p: n === l.i ? l.p : 0, t: l.t } } // the chapter that is on screen, also halfway through a change
const scrollFor = (i, p) => tops[i].top + p * (tops[i].h - vh)
const EDGE = [.1, .9], q = p => span(p, ...EDGE), unq = v => mix(EDGE[0], EDGE[1], v) // a little rest at both ends of every ring

/* ---------- camera moves in the studio: one path from the eyepiece round to the lens ---------- */
const EYE = [.0457, .0674, -.0162], MID = [.0, .037, .008]
//    k     target              az    el    r     tan   sx    sy    coc   (k = chapter * 2 + progress; odd..even is the change between chapters)
const PATH = [
  [1.20, ...EYE,              180,  0,    .0042, .27,  0,    0,    0],
  [1.42, ...EYE,              180,  .4,   .02,   .27,  0,    0,    .004],
  [2.00, .03, .058, -.01,     213,  7,    .19,   .27,  .1,   .02,  .016],
  [2.35, .012, .044, 0,       232,  13,   .36,   .24,  .1,   .02,  .012],
  [2.70, ...MID,              278,  15,   .47,   .22,  .13,  .02,  .011],
  [2.92, .004, .036, .02,     333,  10.6,   .5,    .2,   .15,  .01,  .006],
  [3.00, .004, .036, .02,     333,  10.5, .5,    .2,   .15,  .01,  .006],
  [4.00, -.004, .05, .012,    340,  58,   .38,   .2,   .16,  .02,  .012],
  [4.50, -.002, .046, .016,   346,  38,   .38,   .2,   .16,  .02,  .012],
  [5.00, .004, .04, .018,     350,  16,   .4,    .2,   .15,  .02,  .012],
  [5.24, .0095, .036, .04,    366,  4,    .24,   .2,   .04,  0,    .012],
  [5.50, LENS.x, LENS.y, .038, 360, 0,    .046,  .2,   0,    0,    0],
]
const SIDE = [[10.5, .0098, .0338, .1, 90, 3, .78, .2, .08, -.02, 0], [10.9, .0098, .0338, .1, 90, 2, .78, .2, .08, -.02, 0], [11.6, .0098, .0338, .1, 90, 2, .78, .2, .08, -.02, 0]]
function pose(k, path = PATH) { // smooth, never overshooting (monotone cubic), distance eased as a ratio
  let i = 0; while (i < path.length - 2 && k > path[i + 1][0]) i++
  const a = path[Math.max(0, i - 1)], b = path[i], c = path[i + 1], d = path[Math.min(path.length - 1, i + 2)], h = c[0] - b[0], t = clamp((k - b[0]) / h)
  const val = (r, j) => j === 6 ? Math.log(r[j]) : r[j], slope = (r, s, j) => s[0] === r[0] ? 0 : (val(s, j) - val(r, j)) / (s[0] - r[0])
  const o = []; for (let j = 1; j < b.length; j++) {
    const s0 = slope(a, b, j), s1 = slope(b, c, j), s2 = slope(c, d, j), m0 = s0 * s1 <= 0 ? 0 : 2 * s0 * s1 / (s0 + s1), m1 = s1 * s2 <= 0 ? 0 : 2 * s1 * s2 / (s1 + s2), t2 = t * t, t3 = t2 * t
    const v = (2 * t3 - 3 * t2 + 1) * val(b, j) + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * val(c, j) + (t3 - t2) * h * m1; o.push(j === 6 ? Math.exp(v) : v)
  }
  const [tx, ty, tz, az, el, r, tan, sx, sy, coc] = o, tall = clamp(1.35 / (vw / vh), 1, 2.6), near = 1 - span(k, 1.3, 1.9), tight = wide ? clamp((1.6 - vw / vh) / .3) * span(k, 2.5, 2.9) * (1 - span(k, 5, 5.2)) : 0 // squarish windows: step back, clear of the caption
  return { tx, ty, tz, az: az * DEG, el: el * DEG, r: r * (1 + .24 * tight), tan: tan * tall ** .92, sx: wide ? sx + .09 * tight + (tops[at.focus]?.side ?? 0) / vw * near : 0, sy: wide ? sy + S.lift / vh * near : S.lift / vh, coc }
}

const turned = p => (pose(2 + p).az / DEG - 213) / 2, tilted = p => 58 - pose(4 + p).el / DEG
const where = (f, v) => { let a = 0, b = 1; for (let n = 0; n < 18; n++) { const m = (a + b) / 2; f(m) < v ? a = m : b = m } return b } // which point of the chapter shows this angle

/* ---------- parts that move when pressed ---------- */
const PARTS = [
  { id: 'advance', name: 'Wind lever', part: /advanceLever/, view: [-.032, .07, 0, 398, 40, .2], say: 'One stroke pulls the next frame into place and tensions the shutter.', dur: 900, sound: ['wind'], run: t => studio.move('advanceLever', 0, -1.9 * Math.sin(Math.min(1, t * 1.25) * Math.PI) ** .8) },
  { id: 'button', name: 'Shutter button', part: /shutterButton|shutterCollar/, view: [-.03, .072, 0, 385, 36, .19], say: 'A millimetre of travel and the curtains go. Every press uses a frame.', dur: 420, sound: [], run: t => studio.move('shutterButton', 0, 0, 0, -.0011 * Math.sin(t * Math.PI)), then: () => fire() },
  { id: 'speed', name: 'Speed dial', part: /speedDial/, view: [-.018, .074, .002, 372, 58, .17], say: 'Eleven speeds, from one second to a thousandth. The clicks are close enough to count with your eye at the finder.', dur: 900, sound: ['detent', 'detent', 'detent'], run: t => studio.move('speedDial', 0, -Math.round(ease(t) * 3) * .5236 * (t < 1 ? 1 : 0)) },
  { id: 'stops', name: 'Aperture ring', part: /apertureRing/, view: [.0098, .038, .04, 392, 26, .24], say: 'Seven clicks from f/1.4 to f/16, and each one halves the light.', dur: 1700, sound: ['detent', 'detent', 'detent', 'detent'], run: t => { const a = Math.round(Math.sin(t * Math.PI) * 5); studio.move('apertureRing', 0, ringAt(a)); studio.setStop(STOPS[a]) } },
  { id: 'timer', name: 'Self-timer', part: /selfTimer/, view: [-.036, .037, .018, 340, 9, .2], say: 'Push the lever over, press the release, and you have ten seconds to get into the picture.', dur: 2600, sound: ['shutterSlow'], run: t => studio.move('selfTimer', 0, (t < .15 ? t / .15 : 1 - (t - .15) / .85) * 1.9) },
  { id: 'rewind', name: 'Rewind', part: /rewindKnob/, view: [.046, .066, 0, 206, 46, .24], say: 'After the last frame the film goes back into its metal can, one turn at a time.', dur: 1500, sound: ['rewind'], run: t => studio.move('rewindKnob', 0, ease(t) * Math.PI * 4, 0, Math.sin(t * Math.PI) * .004) },
  { id: 'ring', name: 'Focus ring', part: /focusRing|focusTab|lens|^glass\d/, view: [.0098, .034, .045, 392, 14, .26], say: 'A quarter turn takes you from arm’s length to the horizon.', dur: 1400, sound: ['ring'], run: t => { const a = Math.sin(t * Math.PI) * 1.2; studio.move('focusRing', 0, a); studio.move('focusTab', 0, a) } },
  { id: 'patch', name: 'Rangefinder window', part: /rangefinderGlass|frameSelector/, view: [0, .067, .017, 376, 6, .2], say: 'A second eye. It sees the scene from a few centimetres along, and a prism lays that view over the finder.', dur: 900, sound: ['detent'], run: t => studio.move('frameSelector', 0, Math.sin(t * Math.PI) * .45) },
  { id: 'finder', part: /^finderGlass|eyepiece/, view: [.044, .066, .017, 352, 8, .2], say: 'The window you looked through at the start. It never goes dark, not even while the shutter is open.', dur: 300, sound: [], run: () => {} },
  { id: 'count', part: /frameCounter/, view: [-.05, .072, 0, 385, 44, .18], say: () => `The frame counter. ${roll.shots.length} of 12 taken.`, dur: 300, sound: ['detent'], run: () => {} },
]
let act = null
function press(id) { const p = PARTS.find(p => p.id === id); if (!p) return; act?.p.run(1); act = { p, t0: performance.now() }; set.part = id; set.look = [0, 0]; p.sound.forEach((n, i) => sound.play(n, { delay: i * .24, gain: .9 })); p.then?.(); wake() }

/* ---------- the picture for this moment ---------- */
const S = { lift: 0, side: 0, aim: [0, 0], cols: [1 / 3, 2 / 3] }
const PAPERS = { camera: '#c89b45', controls: '#c89b45', glass: '#93a9b0' }
const COUNT = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
let zoom = 0, partMix = 0, view = null, explode = -1
const auto = (ev, iso, n) => { const want = .95 * n * n / 2 ** (ev + Math.log2(iso / 100)); let b = 0; SPEEDS.forEach((s, i) => { if (Math.abs(Math.log2(s / want)) < Math.abs(Math.log2(SPEEDS[b] / want))) b = i }); return b }
const RING = [0, 14.9, 31.2, 47.9, 65.1, 82.6, 98.8, 113.2], ringAt = v => { const a = clamp(Math.floor(v), 0, 6); return mix(RING[a], RING[a + 1], v - a) * DEG } // where each f-number is engraved
const over = (ev, iso, n, t) => ev + Math.log2(iso / 100) - Math.log2(n * n / t)

function lensView(k) { // the lens alone, large, in the corner of the photograph it controls
  studio.apart.value = 0;
  studio.show(/^(lens(?!Mount)|focusRing|apertureRing|glass)/); studio.diaphragm.visible = true; studio.paper.visible = false; studio.mood(.5)
  const D = wide ? Math.min(vh * .56, vw * .33) : Math.min(vw * .46, vh * .25), R = D * .61, gap = wide ? 26 : 14, r = .42, tan = .0265 / r * vh / D
  studio.view({ tx: LENS.x, ty: LENS.y, tz: .04, az: (wide ? -9 : 0) * DEG, el: 5 * DEG, r, tan, sx: .5 - (R + gap) / vw, sy: (wide ? .5 - (barrel.el.offsetHeight + R + gap) / vh : -.5 + (52 + gap + R) / vh) + (1 - k) * .9 * (wide ? 1 : -1), coc: 0 })
}
function dialView() {
  studio.show(/^speedDial/); studio.index.visible = true; studio.diaphragm.visible = false; studio.paper.visible = false // seen from the side, so the chosen speed is on the left and reads upright
  const D = wide ? Math.min(vh * .36, vw * .22) : Math.min(vw * .38, vh * .2), r = .3, tan = .0088 / r * vh / D
  studio.view({ tx: -.0178, ty: .076, tz: .0015, az: 90 * DEG, el: 66 * DEG, r, tan, sx: wide ? .5 - (D * .5 + vw * .035) / vw : .5 - D * .62 / vw, sy: wide ? .5 - (barrel.el.offsetHeight + D * .5 + vh * .035) / vh : -.5 + (60 + D * .5) / vh, coc: 0 })
}

function compose(now) {
  const { i, p, t } = locate(Y); S.lift = mix(tops[i].lift, tops[Math.min(i + 1, at.walk)].lift, ease(t)); const id = t > .5 && i < secs.length - 1 ? secs[i + 1].id : secs[i].id, k = i * 2 + p + t
  if (act && now - act.t0 > act.p.dur) { act.p.run(1); act = null }
  Object.assign(S, { mode: 'world', side: 0, overlay: 0, studio: null, frame: null, patch: 0, curtain: 0, vignette: .22, split: 0, film: 0, exposure: 1, frameW: fw, stop: 1.4, shake: null, still: null, ok: true })
  let ring = null
  const curtain = () => { S.curtain = t === 0 ? 0 : t < .5 ? t * 2.06 : Math.min(-.0001, -(2 - t * 2) * 1.03) }

  if (id === 'focus' || (i === at.focus && t < .2)) {
    const pl = places[0], m = pl.meta, a = Math.max(0, 1 / .8), b = 1 / m.start.focus; show(pl); S.ok = pl.state > 0; S.side = tops[at.focus].side
    const v = q(p), f = 1 / mix(a, b, clamp(v / .8)); S.focus = v > .8 ? 1 / mix(b, b * .55, (v - .8) / .2) : f; S.aim = [m.start.yaw, m.start.pitch]; S.frame = { line: .92 * (1 - t * 6), dim: .3 * (1 - t * 6) }; S.patch = 1 - clamp(t * 6); S.stop = t ? mix(1.4, 40, clamp(t * 5.2)) : 1.4
    const err = Math.abs(1 / S.focus - b); set.match = err < .02 && S.ok; if (!set.match) set.taken = 0; ring = ['distance', SCALES.distance.from(S.focus), SCALES.distance.say(S.focus)]
    live('focus', !S.ok ? 'Loading the view…' : err < .02 ? (set.taken ? `That’s frame ${COUNT[set.taken]}.` : 'They meet. Press the shutter.') : 1 / S.focus > b ? 'Too close. Keep turning.' : 'A little too far. Come back.')
  }
  if ((i === at.focus && t >= .2) || id === 'camera' || id === 'controls' || (i === at.controls && t < .5)) { // in the studio
    S.mode = 'studio'; S.ok = studio.ready; S.aim = [places[0].meta.start.yaw, places[0].meta.start.pitch]; S.focus = places[0].meta.start.focus; S.vignette = .16
    if (studio.ready) {
      studio.setPaper(PAPERS.camera); studio.bake('camera'); studio.show(null); studio.paper.visible = true; studio.diaphragm.visible = true; reset(); studio.setStop(k > 4.9 ? 2 : 1.4); studio.word = 1 - span(k, 3.15, 3.6)
      studio.glow.value = 1; const o = pose(k), z = partMix * ease(1 - span(k, 4.95, 5.1)) * ease(span(k, 3.6, 3.95))
      if (view && z > .001) for (const [n, v] of Object.entries(view)) o[n] = n === 'r' ? Math.exp(mix(Math.log(o.r), Math.log(v), z)) : mix(o[n], v, z)
      const free = span(k, 2.1, 2.4) * (1 - span(k, 5, 5.12)); o.az += set.look[0] * free; o.el = clamp(o.el + set.look[1] * free, -.02, 1.35); if (k < 1.3) o.tan = .36 * vw / fw / (vw / vh)
      if (act) { const u = clamp((now - act.t0) / act.p.dur); act.p.run(u); if (u >= 1) act = null; else wake() }
      o.focus = Math.exp(mix(Math.log(7), Math.log(o.r), ease(span(k, 1.34, 1.84)))); if (k < 1.95) o.coc = Math.max(o.coc, .02 * (1 - span(k, 1.55, 1.9)))
      studio.view(o); S.studio = studio; S.exposure = i === at.controls && t > 0 ? 1 - ease(span(t, .26, .44)) : 1
    }
    ring = i === at.camera ? ['turn', turned(p), Math.round(turned(p) * 2) + '°'] : i === at.controls ? ['tilt', tilted(p), Math.round(58 - tilted(p)) + '°'] : ['turn', 0, '0°']
    if (i === at.focus) ring = ['distance', SCALES.distance.from(S.focus), SCALES.distance.say(S.focus)]
  }
  if (id === 'aperture' || (i === at.aperture && t < .5)) {
    const pl = places.find(x => x.meta.role === 'night') ?? places[3], m = pl.meta, v = i === at.aperture ? q(p) : 0, n = 1.4 * 2 ** (v * 3.5); show(pl); S.ok = pl.state > 0
    S.frameW = full * 1.04; S.aim = [m.start.yaw, m.start.pitch]; S.focus = m.start.focus; S.stop = n; S.vignette = mix(.42, .16, v); if (i !== at.aperture) S.exposure = ease(span(t, .5, .72))
    if (studio.ready) { studio.setPaper(PAPERS.glass); reset(); studio.setStop(n); studio.move('apertureRing', 0, ringAt(v * 7)); lensView(i === at.aperture ? 1 : ease(span(t, .62, 1))); S.studio = studio; S.overlay = 1 }
    const c = Math.round(v * 7), name = Math.abs(v * 7 - c) < .06 ? STOPS[c] : +n.toFixed(n < 9.9 ? 1 : 0), d = optics.dof(m.start.focus, n), far = d.far > 200 ? 'the horizon' : d.far.toFixed(d.far < 10 ? 1 : 0) + ' m'; ring = ['stop', v * 7, 'f/' + name]; live('stop', `f/${name}: sharp from ${d.near.toFixed(1)} m to ${far}`); if (i === at.aperture && t) curtain()
  }
  if (id === 'shutter' || (i === at.shutter && t < .5)) {
    loadMotion(); const v = i === at.shutter ? q(p) * 10 : 0, a = Math.floor(v), A = still(a), B = still(a + 1); S.mode = 'still'; S.ok = !!(A || motion.any); motion.any ??= A
    S.still = { a: A ?? motion.any ?? stage.blank, b: B ?? A ?? stage.blank, mix: ease(v - a), aspect: MOTION.width / MOTION.height }; S.frameW = full; S.vignette = .14
    if (studio.ready) { studio.setPaper(PAPERS.camera); reset(); studio.move('speedDial', 0, -v * .5236); dialView(); S.studio = studio; S.overlay = 1 }
    const n = Math.round(v); ring = ['speed', v, speedName(n)]; live('speed', n < 1 ? speedName(n) + ': everything stops' : n < 4 ? speedName(n) + ': no different, a step is already frozen' : n < 6 ? speedName(n) + ': the quick things start to smear' : n < 9 ? speedName(n) + ': movement turns into line' : speedName(n) + ': only what stands still is left'); curtain()
  }
  let ink = 0
  if (id === 'glass' || (i === at.glass && t < .5)) {
    S.mode = 'studio'; S.ok = studio.ready; S.vignette = .14; const v = i === at.glass ? q(p) * 9 : 0
    if (studio.ready) {
      studio.setPaper(PAPERS.glass); reset(); studio.paper.visible = true; studio.diaphragm.visible = true; studio.setStop(1.4); lensOut(ease(span(v, 0, 4.4)), span(v, 4.7, 5.5)); S.studio = studio
    }
    ink = span(v, 5.4, 6); const d = v < 6 ? .7 : v < 6.8 ? mix(.7, 1, (v - 6) / .8) : v < 7.8 ? mix(1, 2, v - 6.8) : 1 / Math.max(1e-6, mix(.5, 0, (v - 7.8) / 1.2)), dist = d > 400 ? Infinity : d
    diagram.set({ ink, dist, w: vw, h: vh, wide, focus: 2, left: wide && vh <= 480 ? secs[at.glass].slip.offsetWidth : 0 }); ring = ['glass', v, v < 5.2 ? (v < .4 ? 'In one piece' : v < 4.2 ? 'Coming apart' : 'In pieces') : SCALES.distance.say(dist), v < 5.2 ? undefined : 'Focus ring']
    secs[at.glass].el.querySelector('.swap').classList.toggle('b', ink > .4); live('glass', ink > .5 ? diagram.say : ''); curtain()
  }
  diagram.show(ink * (i === at.glass || id === 'glass' ? 1 : 0), S.curtain)
  if (id === 'film' || (i === at.film && t < .5)) {
    const pl = places[0], m = pl.meta; show(pl); S.ok = pl.state > 0; S.frameW = full * 1.02; S.aim = [m.start.yaw - (wide ? 18 : 6), m.start.pitch]; S.focus = m.start.focus; S.stop = 4; S.film = set.film; S.split = 1; S.vignette = .12
    const v = clamp(q(p) * 2, 0, 2), wd = [0, 1, 2].map(n => 1 + 1.3 * Math.max(0, 1 - Math.abs(n - set.film))), sum = wd[0] + wd[1] + wd[2], w1 = wd[0] / sum, w2 = (wd[0] + wd[1]) / sum
    set.split[0] += (w1 - set.split[0]) * (calm.matches ? 1 : .16); set.split[1] += (w2 - set.split[1]) * (calm.matches ? 1 : .16); if (Math.abs(w1 - set.split[0]) + Math.abs(w2 - set.split[1]) > .0012) wake(); else set.split = [w1, w2]; const x0 = wide ? secs[at.film].slip.offsetWidth / vw : 0; S.cols = set.split.map(v => x0 + v * (1 - x0)); ring = ['film', set.filmV ?? set.film, FILMS[set.film].name]; curtain()
  }
  if (id === 'walk' || i >= at.walk) {
    const pl = places[set.place], m = pl.meta, iso = FILMS[set.film].iso; let st = Math.round(set.stop); if (!set.stopSet && set.speed === null) while (st < 7 && over(m.ev, iso, STOPS[st], SPEEDS[0]) > .45) st++
    const n = STOPS[st], au = auto(m.ev, iso, n), sp = set.speed ?? au, o = over(m.ev, iso, n, SPEEDS[sp]); show(pl); S.ok = pl.state > 0
    S.side = tops[at.walk].side; S.aim = set.aim; S.focus = set.focus; S.stop = n; S.film = set.film; S.exposure = 2 ** clamp(o, -4, 1.7); S.frame = { line: .92, dim: .3 }; S.patch = 1; S.frameW = fw; set.now = { sp, n, o }
    ring = set.tab === 'distance' ? ['distance', SCALES.distance.from(set.focus), SCALES.distance.say(set.focus)] : set.tab === 'stop' ? ['stop', set.stopSet ? set.stop : st, 'f/' + n] : ['speed', sp, speedName(sp) + (set.speed === null ? ', set for you' : '')]
    live('meter', `${SCALES.distance.say(set.focus)}, f/${n}, ${speedName(sp)}. ${Math.abs(o) < .7 ? 'Exposure is right.' : o > 0 ? 'Too much light. ' + (set.speed !== null && sp > 0 ? 'Pick a faster speed.' : st < 7 ? 'Close the aperture.' : 'Try a slower film.') : 'Not enough light. ' + (set.speed !== null && sp < 10 ? 'Pick a slower speed.' : st > 0 ? 'Open the aperture.' : 'Try a faster film.')}${sp > 5 ? ' Hold very still.' : ''}`); if (i === at.film) curtain()
  }
  return { i, p, t, id, ring, k }
}
function reset() { studio.apart.value = 0; studio.mood(1); studio.index.visible = false; studio.well.visible = true; studio.move('frameCounterDial', 0, roll.shots.length * .1571); for (const n in studio.parts) if (n !== 'frameCounterDial') if (!act || !act.p.part.test(n)) studio.move(n) ; studio.diaphragm.position.set(LENS.x, LENS.y, .0383) }
const said = {}
function live(k, v) { if (said[k] === v) return; said[k] = v; const e = document.querySelector(`[data-live=${k}]`); if (e) e.textContent = v }

function lensOut(e, gone) { // everything on the lens axis slides apart, each part by its own share
  studio.bake('lens', e); studio.apart.value = e; studio.well.visible = e < .03; const T = studio.explodeZ; studio.show(/^(lens|focusRing|focusTab|apertureRing|glass)/); for (const n in studio.parts) if (T[n] !== undefined) studio.move(n, T[n] * e)
  studio.index.visible = false; studio.diaphragm.position.z = .0383 + T.iris * e
  studio.view({ ...pose(10.5, SIDE), az: mix(50, 64, e) * DEG, el: mix(9, 7, e) * DEG, r: mix(.46, wide ? .63 : .72, e), tz: mix(.045, T.mid, e), sx: (wide ? .08 : 0) + ease(gone) * 1.05, sy: wide ? -.06 : S.lift / vh })
}

/* ---------- loop: only runs while something is moving ---------- */
let raf = 0, last = 0, quiet = 0, lastKey = '', forced = true, rate = 16, sharp = false, size = .8, round = 0
function wake() { forced = true; if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick) } }
function tick(now) {
  raf = 0; const dt = Math.min(60, now - last); last = now; forced = false
  Y = calm.matches ? scrollY : Y + (scrollY - Y) * (1 - Math.exp(-dt / 95)); if (Math.abs(scrollY - Y) < .4) Y = scrollY
  const pz = set.part && locate(Y).i === at.controls ? 1 : 0; partMix += (pz - partMix) * (calm.matches ? 1 : 1 - Math.exp(-dt / 210)); if (Math.abs(pz - partMix) < .001) partMix = pz; if (partMix === 0 && !pz) { if (set.part) { live('part', ''); PARTS.forEach(p => p.b?.classList.remove('on')) } set.part = null; view = null }
  if (set.part) { const v = PARTS.find(p => p.id === set.part).view, w = { tx: v[0], ty: v[1], tz: v[2], az: v[3] * DEG, el: v[4] * DEG, r: v[5] * 1.25 }; if (!view) view = w; else for (const n in w) { const d = w[n] - view[n]; view[n] = Math.abs(d) < 2e-5 ? w[n] : view[n] + d * (1 - Math.exp(-dt / 170)) } }
  if (!hold && (set.look[0] || set.look[1]) && Math.abs(scrollY - Y) > .5) set.look = set.look.map(v => Math.abs(v) < .003 ? 0 : v * Math.exp(-dt / 320)) // scrolling on takes the camera back to its own path
  const c = compose(now), key = JSON.stringify([S.mode, S.aim, S.focus, S.stop, S.exposure, S.film, S.split, S.cols, S.overlay, S.frame, S.patch, S.curtain, S.lift, S.side, S.still?.mix, S.ok, shown?.state, vw, vh]) + studio.camera.position.toArray() + studio.camera.fov + studio.shift + (act ? now : '') + (view ? view.r + view.az : '')
  const moving = key !== lastKey; lastKey = key; chrome(c); waiting()
  if (moving || dirty) { if (sharp && rate < 18) size = .8; if (rate > 24) size = .62; quiet = 0; draw(size); sharp = false; round = 0 } else quiet++ // one step down when a machine is slow, and back up only at the next movement
  if (sharp && round) round = stage.refine(round) ? round + 1 : 0
  if (!moving && quiet > 5 && !sharp) { studio.ready && studio.settle(); S.fine = size === .8; draw(1); sharp = true; round = 1 }
  if (moving) rate += (dt - rate) * .08
  dirty = false; if (forced || moving || !sharp || round || Y !== scrollY || partMix !== pz) { if (!raf) raf = requestAnimationFrame(tick) }
}
let dirty = true, first = true, wait = null
function waiting() { // nothing to show yet: say so on plain paper instead of leaving the last picture up
  const w = S.ok ? '' : S.mode === 'studio' ? 'Loading the camera…' : 'Loading the photograph…'; if (w === wait) return; wait = w
  const d = document.documentElement; d.classList.toggle('wait', !!w && !first); d.style.setProperty('--wait', S.mode !== 'studio' ? '#14120f' : here().id === 'glass' ? PAPERS.glass : PAPERS.camera); $('#wait').textContent = first ? '' : w
}
function draw(scale) {
  if (!S.ok) return; if (S.studio && (act || S.mode === 'studio')) stage.gl.shadowMap.needsUpdate = true
  stage.render(S, null, scale); if (first) { first = false; document.documentElement.classList.add('ready') }
}

/* ---------- page furniture ---------- */
const barrel = new Barrel($('#barrel'), {
  onDetent: k => k !== 'turn' && k !== 'tilt' && sound.play('detent' + (k === 'distance' ? '' : ''), { gain: k === 'distance' || k === 'glass' ? .25 : .7, rate: .95 + Math.random() * .1 }),
  onTurn(v, how) {
    const { n, id } = here(), go = f => scrollTo({ top: scrollFor(n, unq(f)), behavior: 'instant' })
    if (id === 'walk' || n > at.walk) { if (set.tab === 'distance') set.focus = Math.min(1e4, SCALES.distance.to(v)); else if (set.tab === 'stop') { set.stop = v; set.stopSet = true } else { set.speed = Math.round(v) } wake(); return }
    if (id === 'film') { set.filmV = v; if (Math.round(v) !== set.film) load(Math.round(v)); if (how !== 'drag') set.filmV = null; wake(); return }
    if (id === 'focus') { const m = places[0].meta, a = 1 / .8, b = 1 / m.start.focus, x = 1 / SCALES.distance.to(v); go(clamp(x > b ? (a - x) / (a - b) * .8 : .8 + (b - x) / (b * .45) * .2)); return }
    if (id === 'camera' || id === 'controls') { scrollTo({ top: scrollFor(n, where(id === 'camera' ? turned : tilted, v)), behavior: 'instant' }); return }
    go(clamp(v / { aperture: 7, shutter: 10, glass: 9 }[id]))
  },
})
let topDark = null
function chrome({ i, p, t, id, ring }) {
  if (ring) barrel.set(...ring); const dark = S.mode === 'studio' && Math.abs(S.curtain) < .02 && S.exposure > .55 && !(i === at.focus && t < .55) || Y > tops[at.sheet].top - 40; if (dark !== topDark) $('.top').classList.toggle('dark', topDark = dark); $('.top').classList.toggle('solid', Y > tops[at.sheet].top - 40)
  const away = Y > tops[at.sheet].top - vh * .45; $('#deck').classList.toggle('away', away); $('#release').classList.toggle('away', away); $('#release').classList.toggle('call', id === 'focus' && set.match && !set.taken)
  secs.forEach((s, n) => { const off = n === i ? (t ? t * .8 : 0) : n === i + 1 ? 1 - t : 1; if (s.off !== off) { s.off = off; s.el.classList.toggle('off', off > .002); s.el.style.setProperty('--off', off.toFixed(3)); if (s.slip) s.slip.style.opacity = n === i && t ? 1 - span(t, n === at.controls ? .04 : .2, n === at.controls ? .2 : .46) : 1 } })
  const cur = Y > tops[at.sheet].top - vh / 2 ? at.sheet : t > .5 ? i + 1 : i; if (cur !== chrome.cur) { chrome.cur = cur; $('#here').firstElementChild.textContent = secs[cur].name; links.forEach((a, n) => n === cur ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); arrive(cur) }
}
const links = secs.map((s, n) => { const li = document.createElement('li'), a = document.createElement('a'); a.href = '#' + s.id; a.textContent = s.name; a.onclick = e => { e.preventDefault(); menu(false); jump(n) }; li.append(a); $('#nav').append(li); return a })
function menu(open) { $('.top').classList.toggle('open', open); $('#here').setAttribute('aria-expanded', open) }
$('#here').onclick = () => menu($('#here').getAttribute('aria-expanded') !== 'true'); addEventListener('keydown', e => { if (e.key === 'Escape') menu(false) }); addEventListener('pointerdown', e => { if (!e.target.closest?.('.top')) menu(false) }); addEventListener('scroll', () => menu(false), { passive: true })
function jump(n) { const y = n === at.sheet ? tops[n].top : scrollFor(n, n ? .04 : 0); scrollTo({ top: y, behavior: 'instant' }); if (Math.abs(Y - y) > vh * 1.5) Y = y - Math.sign(y - Y) * vh * .35; history.replaceState(null, '', '#' + secs[n].id); wake() }
$('.mark').onclick = e => { e.preventDefault(); jump(0) }; $('#counter').onclick = e => { e.preventDefault(); jump(at.sheet) }

function arrive(n) { // sound for the room, and fetch what the next chapters need
  const id = secs[n].id, room = { focus: places[0], aperture: places.find(p => p.meta.role === 'night'), film: places[0], walk: places[set.place] }[id]; sound.ambience(room?.meta.sound ?? null)
  tidyUp(n); if (n >= at.camera && n <= at.aperture) loadPlace(places.find(p => p.meta.role === 'night') ?? places[3]); if (n === at.aperture || n === at.shutter) loadMotion(); if (n >= at.shutter && n <= at.film) loadPlace(places[0])
}
PARTS.filter(p => p.name).forEach(p => { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = p.name; b.onclick = () => pick(p.id); p.b = b; li.append(b); $('#parts').append(li) })
function pick(id) { press(id); PARTS.forEach(p => p.b?.classList.toggle('on', p.id === id)); const { say } = PARTS.find(p => p.id === id); live('part', typeof say === 'function' ? say() : say) }
function radios(box, items, on) {
  const bs = items.map((it, n) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); const t = document.createElement('b'); t.textContent = it.name; b.append(t); if (it.line) { const s = document.createElement('span'); s.textContent = it.line; b.append(s) } b.onclick = () => on(n); box.append(b); return b })
  box.addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = (bs.indexOf(document.activeElement) + d + bs.length) % bs.length; bs[n].focus(); on(n) })
  return n => bs.forEach((b, k) => { b.setAttribute('aria-checked', k === n); b.tabIndex = k === n ? 0 : -1 })
}
const films = radios($('#films'), FILMS, n => { load(n); sound.play('door') })
function load(n) { set.film = clamp(n, 0, 2); set.filmV = null; note('ostra.film', set.film); films(set.film); sheet(); wake() }
const spots = radios($('#places'), places.map(p => ({ name: p.meta.name })), n => { go(n); sound.play('detent') })
function go(n) { set.place = n; const m = places[n].meta; set.aim = [m.start.yaw, m.start.pitch]; set.focus = m.start.focus; set.speed = null; set.stopSet = false; set.stop = 1; spots(n); if (chrome.cur === at.walk) sound.ambience(m.sound); wake() }
const TABS = [['distance', 'Focus'], ['stop', 'Aperture'], ['speed', 'Speed']], tabs = radios($('#tabs'), TABS.map(t => ({ name: t[1] })), n => { set.tab = TABS[n][0]; tabs(n); wake() })

/* ---------- looking around ---------- */
const canvas = $('#view'), ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let hold = null
document.addEventListener('pointerdown', () => sound.begin(), { once: false, capture: true })
const area = e => !e.target.closest('.slip, #deck, #release, .top, #sheet')
addEventListener('pointerdown', e => { if (!area(e) || e.button) return; hold = { id: here().id, x: e.clientX, y: e.clientY, aim: [...set.aim], look: [...set.look], moved: 0, touch: e.pointerType === 'touch' } })
addEventListener('pointermove', e => {
  if (!hold) { hover(e); return } const dx = e.clientX - hold.x, dy = e.clientY - hold.y; hold.moved = Math.max(hold.moved, Math.hypot(dx, dy))
  if (hold.id === 'walk') { const d = .72 / fw / DEG, y = clamp(hold.aim[1] + dy * d, ...tilts()); set.aim = [clamp(hold.aim[0] - dx * d, ...turns(y)), y]; wake() }
  if (hold.id === 'camera' || hold.id === 'controls') { set.look = [clamp(hold.look[0] - dx * .006, hold.id === 'camera' ? -1.2 : -3.1, hold.id === 'camera' ? 1.2 : 3.1), clamp(hold.look[1] + (hold.touch ? 0 : dy * .004), -.6, .9)]; wake() }
})
const fit = (lo, hi, s) => lo > hi ? [s, s] : [Math.min(lo, s), Math.max(hi, s)] // how far the view can go before the edge of the photograph shows, counting only what is not covered
function tilts() { const m = places[set.place].meta, T = tops[at.walk], a = v => Math.atan(.72 / fw * v) / DEG, cy = vh / 2 + T.lift; return fit(m.pitch0 + a(T.seen - cy), m.pitch1 - a(cy), m.start.pitch) }
function turns(pitch) { // the corners reach further round the more the view is tilted
  const m = places[set.place].meta, T = tops[at.walk], k = .72 / fw, cx = vw / 2 + T.side, cy = vh / 2 + T.lift, c = Math.cos(pitch * DEG), s = Math.sin(pitch * DEG), yaw = (x, y) => Math.atan2(x * k, c - y * k * s) / DEG
  return fit(m.yaw0 - Math.min(yaw(-cx, cy), yaw(-cx, cy - T.seen)) + .3, m.yaw1 - Math.max(yaw(vw - cx, cy), yaw(vw - cx, cy - T.seen)) - .3, m.start.yaw)
}
const drop = e => {
  if (!hold) return; const h = hold; hold = null; if (h.moved > 7) return
  if (h.id === 'walk') { const p = places[set.place], x = (e.clientX - vw / 2 - S.side) / fw * .72, y = -(e.clientY - vh / 2 - S.lift) / fw * .72, a = set.aim[0] * DEG, b = set.aim[1] * DEG, v = new THREE.Vector3(x, y, 1).applyAxisAngle(new THREE.Vector3(1, 0, 0), -b); v.applyAxisAngle(new THREE.Vector3(0, 1, 0), a).normalize(); focusTo(distance(p, Math.atan2(v.x, v.z) / DEG, Math.asin(v.y) / DEG)) }
  if (h.id === 'controls') { const n = under(e); if (n) pick(n.id) }
}
addEventListener('pointerup', drop); addEventListener('pointercancel', () => hold = null)
function under(e) { if (!studio.ready) return null; ptr.set(e.clientX / vw * 2 - 1, 1 - e.clientY / vh * 2); ray.setFromCamera(ptr, studio.camera); const hit = ray.intersectObject(studio.root, true)[0]; if (!hit) return null; let o = hit.object; while (o && !studio.rest[o.name]) o = o.parent; return o ? PARTS.find(p => p.part.test(o.name)) : null }
let hv = 0; function hover(e) { if (e.pointerType === 'touch' || performance.now() - hv < 60) return; hv = performance.now(); const { id } = here(); canvas.style.cursor = document.body.style.cursor = !area(e) ? '' : id === 'walk' ? 'grab' : id === 'controls' ? (under(e) ? 'pointer' : 'grab') : '' }
let pull = 0; function focusTo(d) { cancelAnimationFrame(pull); const a = 1 / set.focus, b = 1 / Math.min(d, 1e4), t0 = performance.now(); sound.play('ring', { gain: .7 }); const f = n => { const u = calm.matches ? 1 : clamp((n - t0) / 520); set.focus = 1 / Math.max(1e-4, mix(a, b, ease(u))); wake(); if (u < 1) pull = requestAnimationFrame(f) }; pull = requestAnimationFrame(f) }

/* ---------- taking the picture ---------- */
let busy = false
async function fire() {
  if (busy) return; sound.begin(); if (!roll.left) { $('#status').textContent = 'The roll is finished.'; jump(at.sheet); return }
  const { n: i, id, p: at0 } = here(Y); if (i >= at.sheet) return; if (!S.ok || !studio.ready && S.mode === 'studio') { $('#status').textContent = 'Still loading. Try again in a moment.'; return }
  busy = true; const met = id === 'focus' && set.match, btn = $('#release'); btn.classList.add('down'); navigator.vibrate?.(12)
  const s = { ...S, aim: [...S.aim], film: id === 'shutter' ? 2 : set.film, frame: null, patch: 0, overlay: 0, ...(id === 'walk' && { exposure: 2 ** clamp(set.now.o, -4, 4) }) }; // the street was filmed in black and white
  let secsOpen = 0
  if (id === 'walk') { secsOpen = SPEEDS[set.now.sp]; const a = Math.random() * 6.3, z = Math.max(0, Math.log2(secsOpen * 40)) * .0011 * (secsOpen > .4 ? 2 : 1); s.shake = [Math.cos(a), Math.sin(a), z] }
  if (id === 'shutter') secsOpen = SPEEDS[Math.round(q(at0) * 10)]
  const slow = secsOpen > .2; slow ? sound.open(secsOpen) : sound.play('shutter')
  try {
    const c = await stage.take(s); dirty = true; wake(); if (slow) await new Promise(r => setTimeout(r, secsOpen * 950)); btn.classList.remove('down')
    roll.add(c, id === 'walk' ? `${places[set.place].meta.name}, f/${set.now.n}, ${speedName(set.now.sp)}` : secs[i].name, FILMS[s.film].name); if (met) set.taken = roll.shots.length
    $('#status').textContent = `Frame ${roll.shots.length} taken. ${roll.left} left.`; fly(c); if (studio.ready) setTimeout(() => sound.play('wind', { gain: .7 }), 520); wake()
  } catch (e) { console.error(e) } finally { btn.classList.remove('down'); setTimeout(() => busy = false, 650) }
}
function fly(c) { // the frame lifts off the finder and lands on the counter
  const v = document.createElement('canvas'), full = S.frame && S.frame.line > .5, W = full ? fw : Math.min(vw * .5, 620), H = W / 1.5, x = (vw - W) / 2 + (full ? S.side : 0), y = (vh - H) / 2 + (full ? S.lift : 0); v.width = 720; v.height = 480; v.getContext('2d').drawImage(c, 0, 0, 720, 480)
  v.style.cssText = `width:${W}px;height:${H}px;left:${x}px;top:${y}px`; $('#flash').append(v); const r = $('#counter').getBoundingClientRect(), z = 46 / W
  const a = v.animate(calm.matches ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none', opacity: 1 }, { transform: 'scale(.94)', opacity: 1, offset: .5, easing: 'cubic-bezier(.6,0,.7,.4)' }, { transform: `translate(${r.left + r.width / 2 - vw / 2}px,${r.top + r.height / 2 - vh / 2}px) scale(${z})`, opacity: .9 }], { duration: 1150, easing: 'cubic-bezier(.2,.7,.3,1)' }); a.onfinish = () => v.remove()
}
$('#release').addEventListener('click', fire)
addEventListener('click', e => { if (e.detail > 0 && e.target.closest?.('.top, .slip, #release')) document.activeElement?.blur?.() }) // after a mouse click, Space and the arrows go back to the camera
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('#sheet, summary')) return
  if (e.code === 'Space' && !e.target.closest('button, a')) { e.preventDefault(); if (!e.repeat && here().n < at.sheet) fire() }
  if (e.target !== document.body && !e.target.closest?.('.top')) return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') barrel.el.dispatchEvent(new KeyboardEvent('keydown', { key: e.key }))
})

/* ---------- contact sheet ---------- */
const contact = $('#contact'), loupe = $('#loupe'), touch = matchMedia('(hover: none)')
const cells = Array.from({ length: FRAMES }, (_, n) => { const b = document.createElement('button'); b.type = 'button'; b.onclick = () => keep(n); b.onfocus = () => { if (b.matches(':focus-visible')) { const k = roll.cell(n); look(k.x + k.w / 2, k.y + k.h / 2) } }; b.onblur = () => loupe.hidden = true; $('#cells').append(b); return b }) // the same frames as real buttons, for the keyboard and for screen readers
function place() { cells.forEach((b, n) => { const k = roll.cell(n), s = roll.shots[n]; b.hidden = !s; if (!s) return; b.style.cssText = `left:${k.x / roll.w * 100}%;top:${k.y / roll.h * 100}%;width:${k.w / roll.w * 100}%;height:${k.h / roll.h * 100}%`; b.setAttribute('aria-label', `Frame ${n + 1}, ${s.note}`); b.setAttribute('aria-pressed', roll.marks.has(n)) }) }
function sheet() { roll.cols = wide ? 4 : 2; roll.draw(contact, FILMS[set.film].name); place(); const how = touch.matches ? 'Hold a finger on a frame to look closer, and tap the keepers.' : 'Move the loupe over a frame to look closer, and click the keepers.'; const n = roll.shots.length; $('#counter b').textContent = n; $('#release').disabled = false; $('#sheetline').textContent = n === 0 ? 'Nothing on it yet. Every picture you take on this page is printed here, on this device only.' : n < FRAMES ? `${n} of 12 taken, ${FRAMES - n} still unexposed, which is why they print black. ${how}` : `A full roll. ${how}`; $('#save').disabled = n === 0 }
roll.on = sheet
const spot = e => { const r = contact.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * contact.width, (e.clientY - r.top) / r.height * contact.height] }
function look(x, y, up = 0) { // x, y on the print
  const n = roll.hit(x, y); loupe.hidden = n < 0 || !roll.shots[n]; if (loupe.hidden) return
  const r = contact.getBoundingClientRect(); loupe.style.left = x / contact.width * r.width + 'px'; loupe.style.top = y / contact.height * r.height - up + 'px'; const c = loupe.firstElementChild, g = c.getContext('2d'), k = roll.cell(n), s = roll.shots[n].c, u = (x - k.x) / k.w * s.width, v = (y - k.y) / k.h * s.height, z = 210; g.fillStyle = '#0c0b0a'; g.fillRect(0, 0, 520, 520); g.imageSmoothingQuality = 'high'; g.drawImage(s, u - z, v - z, z * 2, z * 2, 0, 0, 520, 520)
  const d = g.createRadialGradient(260, 260, 170, 260, 260, 262); d.addColorStop(0, 'rgba(0,0,0,0)'); d.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = d; g.fillRect(0, 0, 520, 520)
}
contact.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') look(...spot(e)) })
let press_ = 0, held = false, down = 0 // on a phone: hold to look, tap to mark
contact.addEventListener('touchstart', e => { held = false; down = e.timeStamp; clearTimeout(press_); const f = e.touches[0], at = { clientX: f.clientX, clientY: f.clientY }; if (e.touches.length === 1) press_ = setTimeout(() => { held = true; look(...spot(at), 120) }, 220) }, { passive: true })
contact.addEventListener('touchmove', e => { if (!held) { clearTimeout(press_); return } e.preventDefault(); look(...spot(e.touches[0]), 120) }, { passive: false })
for (const t of ['touchend', 'touchcancel']) contact.addEventListener(t, e => { clearTimeout(press_); if (held) { if (e.timeStamp - down > 220) e.cancelable && e.preventDefault(); loupe.hidden = true } })
contact.addEventListener('contextmenu', e => touch.matches && e.preventDefault())
contact.addEventListener('pointerleave', () => loupe.hidden = true)
contact.addEventListener('click', e => { const n = roll.hit(...spot(e)); if (n >= 0) keep(n) })
function keep(n) { if (!roll.shots[n]) return; roll.marks.has(n) ? roll.marks.delete(n) : roll.marks.add(n); roll.keep(); sheet() }
$('#save').onclick = () => contact.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'ostra-35-contact-sheet.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }, 'image/jpeg', .92)
let sure = 0; $('#again').onclick = e => { if (roll.shots.length && Date.now() - sure > 4000) { sure = Date.now(); e.target.textContent = 'Discard these pictures?'; setTimeout(() => e.target.textContent = 'Load a new roll', 4000); return } roll.clear(); set.taken = 0; sure = 0; e.target.textContent = 'Load a new roll'; sound.play('door'); jump(at.walk) }
for (const [k, v] of SPEC) { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); $('#spec').append(d) }
for (const [what, title, rest, url] of CREDITS) { const li = document.createElement('li'), a = document.createElement('a'); a.href = url; a.rel = 'noopener'; a.target = '_blank'; a.textContent = title; li.append(what + ' ', a, rest); $('#credits').append(li) }
const snd = $('#sound'), sl = () => { snd.textContent = sound.isOn() ? 'Sound on' : 'Sound off'; snd.setAttribute('aria-pressed', sound.isOn()) }; snd.onclick = () => { sound.toggle(); sl() }; sl()

/* ---------- start ---------- */
films(set.film); tabs(0); spots(0); go(0); chrome.cur = -1
addEventListener('scroll', () => { if (innerWidth === vw && innerHeight === vh) pos = locate(scrollY); wake() }, { passive: true }); addEventListener('resize', layout); document.fonts.ready.then(() => { layout(); barrel.key = ''; sheet() })
layout(); roll.restore(); sheet()
const grow = new ResizeObserver(() => { // a caption that gains a line moves the finder up, gently
  if (wide) return; const head = $('.top').offsetHeight, was = tops.map(t => t.lift), to = secs.map(s => { const seen = vh - barrel.el.offsetHeight - (s.slip?.offsetHeight ?? 0); return [seen, (head + seen) / 2 - vh / 2] }), t0 = performance.now()
  if (was.every((v, n) => Math.abs(v - to[n][1]) < 1)) return; const f = now => { const u = calm.matches ? 1 : clamp((now - t0) / 240); tops.forEach((t, n) => { t.seen = to[n][0]; t.lift = mix(was[n], to[n][1], ease(u)) }); wake(); if (u < 1) requestAnimationFrame(f) }; requestAnimationFrame(f)
}); secs.forEach(s => s.slip && grow.observe(s.slip))
if (location.hash && at[location.hash.slice(1)] !== undefined) requestAnimationFrame(() => jump(at[location.hash.slice(1)]))
async function unpack(n = 0) { try { await studio.load(BASE, [PAPERS.glass, PAPERS.camera], () => S.mode === 'studio' && !S.ok); dirty = true; wake() } catch (e) { console.warn('camera', e); if (n < 6) setTimeout(() => unpack(n + 1), 1500 * (n + 1)); else addEventListener('online', () => unpack(), { once: true }) } }
let begun = false; const begin = () => { if (!begun) { begun = true; unpack() } } // the sharp first photograph comes first, then the camera
loadPlace(places[0]).finally(begin); setTimeout(begin, 6000); addEventListener('scroll', () => scrollY > vh * .6 && begin(), { passive: true })
addEventListener('online', () => { for (const p of places) if (p.tries || p.again) { p.tries = p.again = 0; loadPlace(p) } })
if (import.meta.env.DEV) Object.assign(window, { S, stage, studio, set, secs, roll, fire, jump, go, load, scrollFor, at, locate, wake, places, pick, idle: () => !raf && S.ok && studio.ready })
