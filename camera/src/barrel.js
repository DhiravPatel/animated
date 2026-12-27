// The black ring along the bottom. One control for the whole site: it carries whichever scale the chapter needs.
const BONE = '244,239,228'

const list = (a, gap = 1) => a.map((t, i) => ({ t, at: i * gap }))
const inv = d => (1 / .7 - (d === Infinity ? 0 : 1 / d)) * 5.2
export const SCALES = {
  distance: { label: 'Focus ring', unit: 118, marks: [.7, .8, .9, 1, 1.2, 1.5, 2, 3, 5, 10, Infinity].map(d => ({ t: d === Infinity ? '∞' : String(d), at: inv(d) })), sub: .5,
    from: inv, to: v => { const i = 1 / .7 - v / 5.2; return i < .004 ? Infinity : 1 / i }, say: d => d > 90 ? 'Infinity' : d < 10 ? d.toFixed(2) + ' m' : d.toFixed(0) + ' m', detent: 0, max: inv(Infinity) },
  stop: { label: 'Aperture ring', unit: 150, marks: list(['1.4', '2', '2.8', '4', '5.6', '8', '11', '16']), sub: .5, from: n => Math.log2(n / 1.4) * 2, to: v => 1.4 * 2 ** (v / 2), detent: 1, max: 7 },
  speed: { label: 'Shutter speed', unit: 132, marks: list(['1000', '500', '250', '125', '60', '30', '15', '8', '4', '2', '1 s']), sub: 0, detent: 1, max: 10 },
  turn: { label: 'Turn the camera', unit: 16, marks: Array.from({ length: 9 }, (_, i) => ({ t: i * 15 + '°', at: i * 7.5 })), sub: 1.5, detent: 0, max: 60 },
  tilt: { label: 'Tilt the camera', unit: 22, marks: [58, 50, 40, 30, 20, 16].map(d => ({ t: d + '°', at: 58 - d })), sub: 2, detent: 0, max: 42 },
  glass: { label: 'Take it apart', unit: 110, marks: [{ t: 'Whole', at: 0 }, { t: 'In pieces', at: 4.4 }, { t: '0.7 m', at: 6 }, { t: '1', at: 6.8 }, { t: '2', at: 7.8 }, { t: '∞', at: 9 }], sub: .25, detent: 0, max: 9 },
  film: { label: 'Film', unit: 300, marks: list(['Colour 200', 'Slide 50', 'Black and white 400']), sub: .1, detent: 1, max: 2 },
}
export const STOPS = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16], SPEEDS = [1 / 1000, 1 / 500, 1 / 250, 1 / 125, 1 / 60, 1 / 30, 1 / 15, 1 / 8, 1 / 4, 1 / 2, 1]
export const speedName = i => i >= 10 ? '1 second' : '1/' + SCALES.speed.marks[i].t

export class Barrel {
  constructor(el, { onTurn, onDetent }) {
    this.el = el; this.c = el.querySelector('canvas'); this.x = this.c.getContext('2d'); this.what = el.querySelector('.what'); this.now = el.querySelector('.now')
    this.kind = null; this.v = 0; this.key = ''; this.last = 0; this.onDetent = onDetent
    let from = null, vel = 0, t0 = 0, moved = false, wheel = null, rest = 0
    el.addEventListener('pointerdown', e => { if (e.button) return; el.setPointerCapture(e.pointerId); from = { x: e.clientX, v: this.v }; vel = 0; t0 = e.timeStamp; this.drag = true; moved = false })
    el.addEventListener('pointermove', e => { if (!from || !moved && Math.abs(e.clientX - from.x) < 3) return; moved = true; const s = SCALES[this.kind], nv = Math.max(0, Math.min(s.max, from.v - (e.clientX - from.x) / s.unit)); vel = e.clientX; t0 = e.timeStamp; onTurn(nv, 'drag') })
    const end = () => { if (!from) return; from = null; this.drag = false; const s = SCALES[this.kind]; if (s.detent && moved) onTurn(Math.round(this.v / s.detent) * s.detent, 'rest') }
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end)
    el.addEventListener('wheel', e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); const s = SCALES[this.kind] // a sideways swipe adds up, then settles on the nearest click
      wheel = Math.max(0, Math.min(s.max, (wheel ?? this.v) + e.deltaX / s.unit)); onTurn(wheel, 'drag'); clearTimeout(rest); rest = setTimeout(() => { if (s.detent) onTurn(Math.round(wheel / s.detent) * s.detent, 'rest'); wheel = null }, 160) }, { passive: false })
    el.addEventListener('keydown', e => { // step by step, for keyboards
      const s = SCALES[this.kind], st = s.detent || s.max / 24, k = { ArrowRight: st, ArrowUp: st, ArrowLeft: -st, ArrowDown: -st, PageUp: st * 3, PageDown: -st * 3 }[e.key]
      const base = e.timeStamp - (this.kt ?? -1e4) < 700 && this.gk === this.kind ? this.goal : this.v, v = e.key === 'Home' ? 0 : e.key === 'End' ? s.max : k ? base + k : null; if (v === null) return
      e.preventDefault(); e.stopPropagation(); this.goal = Math.max(0, Math.min(s.max, s.detent ? Math.round(v / s.detent) * s.detent : v)); this.kt = e.timeStamp; this.gk = this.kind; onTurn(this.goal, 'key')
    })
  }
  size() { const r = this.el.getBoundingClientRect(), d = Math.min(2, devicePixelRatio); this.w = r.width; this.h = r.height; this.c.width = r.width * d; this.c.height = r.height * d; this.x.setTransform(d, 0, 0, d, 0, 0); this.key = '' }

  set(kind, v, say, label = SCALES[kind].label) {
    const s = SCALES[kind], swap = kind !== this.kind
    if (swap) { this.kind = kind; this.el.setAttribute('aria-valuemin', 0); this.el.setAttribute('aria-valuemax', s.max.toFixed(1)); this.last = v }
    if (!swap) { const near = s.detent ? Math.round(v) : s.marks.reduce((a, m) => m.at <= v + 1e-6 ? a + 1 : a, 0), was = s.detent ? Math.round(this.v) : s.marks.reduce((a, m) => m.at <= this.v + 1e-6 ? a + 1 : a, 0); if (near !== was) this.onDetent(kind) }
    if (label !== this.label) { this.label = label; this.what.textContent = label; this.el.setAttribute('aria-label', label) }
    this.v = v; const key = kind + v.toFixed(4) + this.w; if (key !== this.key) { this.key = key; this.draw(s, v) }
    if (say !== this.said) { this.said = say; this.now.textContent = say; this.el.setAttribute('aria-valuetext', say) }
    this.el.setAttribute('aria-valuenow', v.toFixed(2))
  }

  draw(s, v) { // numbers engraved round a cylinder: they crowd and fade towards the edges
    const { x, w, h } = this, cx = w / 2, R = Math.max(w * .56, 330), put = at => { const a = (at - v) * s.unit / R; return Math.abs(a) > 1.35 ? null : [cx + R * Math.sin(a), Math.cos(a)] }
    x.clearRect(0, 0, w, h); x.fillStyle = '#100f0d'; x.fillRect(0, 0, w, h)
    const step = 9 / s.unit, a0 = Math.floor((v - R * 1.35 / s.unit) / step), a1 = (v + R * 1.35 / s.unit) / step // knurled grip
    for (let i = a0; i < a1; i++) { const p = put(i * step); if (!p) continue; x.fillStyle = `rgba(${BONE},${.05 + .15 * p[1] ** 2})`; x.fillRect(p[0], 0, Math.max(.6, 4.4 * p[1]), 9) }
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'
    if (s.sub) for (let at = 0; at <= s.max + 1e-6; at += s.sub) { const p = put(at); if (p) { x.fillStyle = `rgba(${BONE},${.42 * p[1] ** 1.6})`; x.fillRect(p[0] - .5, 19, 1, 7) } }
    for (const m of s.marks) {
      const p = put(m.at); if (!p) continue; const near = Math.max(0, 1 - Math.abs(m.at - v) * s.unit / 60), a = p[1] ** 1.6
      x.fillStyle = `rgba(${BONE},${a})`; x.fillRect(p[0] - .75, 19, 1.5, 12)
      x.save(); x.translate(p[0], h - 21); x.scale(Math.max(.25, p[1]), 1); x.font = `${600 + near * 100} ${m.t === '∞' ? 27 : 17 + near * 3}px "Mona Sans Variable", sans-serif`; x.fillText(m.t, 0, m.t === '∞' ? 2 : 0); x.restore()
    }
    x.fillStyle = '#e2512b'; x.beginPath(); x.moveTo(cx - 7, 9); x.lineTo(cx + 7, 9); x.lineTo(cx, 18); x.fill()
  }
}
