// The lens in section, drawn in ink on the blue paper. Every ray is traced through the real glass as the ring turns.
import * as optics from './optics.js'

const INK = '#16130e', GLASS = 'rgba(244,239,228,.62)', RAY = '#a8341a'
export class Diagram {
  constructor() {
    this.c = document.createElement('canvas'); this.c.id = 'diagram'; this.c.setAttribute('aria-hidden', 'true'); document.querySelector('#view').after(this.c); this.x = this.c.getContext('2d'); this.rays = []; this.say = ''; this.key = ''
    this.shape = optics.elements.map((_, i) => optics.profile(i, 28))
  }
  show(a, curtain = 0) { // the curtain crosses from the right and takes the drawing with it
    const v = curtain < 0 ? 0 : a, cut = curtain > 0 ? Math.min(100, curtain * 100) : 0
    if (v !== this.a) { this.a = v; this.c.style.opacity = v; this.c.style.visibility = v > 0 ? 'visible' : 'hidden' }
    if (cut !== this.cut) { this.cut = cut; this.c.style.clipPath = cut ? `inset(0 ${cut.toFixed(2)}% 0 0)` : '' }
  }
  set(o) {
    if (o.ink <= 0) return; const { w, h, wide, dist, focus: subject } = o, d = Math.min(2, devicePixelRatio)
    if (this.c.width !== Math.round(w * d) || this.c.height !== Math.round(h * d)) { this.c.width = Math.round(w * d); this.c.height = Math.round(h * d); this.key = '' }
    const key = [dist.toFixed(4), w, h, o.left, o.ink > .99].join(); if (key === this.key) return; this.key = key
    const x = this.x, ext = optics.extension(dist), z0 = -46, z1 = optics.FILM_Z + 10, left = o.left ?? 0, k = Math.min((left ? (w - left) * .94 : wide ? w * .86 : w * .97) / (z1 - z0), h * (wide ? .5 : .36) / 52), cx = left ? (left + w) / 2 : wide ? w * .53 : w * .5, ox = cx - (z0 + z1) / 2 * k, oy = left ? h * .47 : wide ? h * .36 : h * .3, X = z => ox + z * k, Yp = y => oy - y * k
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); x.lineJoin = x.lineCap = 'round'
    x.strokeStyle = INK; x.lineWidth = 1; x.setLineDash([14, 5, 2, 5]); x.globalAlpha = .55; x.beginPath(); x.moveTo(X(z0), oy); x.lineTo(X(z1), oy); x.stroke(); x.setLineDash([]); x.globalAlpha = 1
    optics.trace({ distance: subject, focus: dist, fNumber: 1.4, count: 11, lead: 46 - ext, frame: 'film' }, this.rays)
    x.strokeStyle = RAY; x.lineWidth = wide ? 1.5 : 1.2; x.globalAlpha = .9
    for (const r of this.rays) { if (r.blocked) continue; x.beginPath(); r.forEach(([z, y], i) => i ? x.lineTo(X(z), Yp(y)) : x.moveTo(X(z), Yp(y)));
      const a = r[r.length - 2], b = r[r.length - 1], s = (b[1] - a[1]) / (b[0] - a[0]); x.lineTo(X(b[0] + 7), Yp(b[1] + s * 7)); x.stroke() }
    x.globalAlpha = 1; x.lineWidth = wide ? 1.75 : 1.4; x.strokeStyle = INK; x.fillStyle = GLASS
    for (const p of this.shape) { x.beginPath(); p.forEach(([z, y], i) => i ? x.lineTo(X(z - ext), Yp(y)) : x.moveTo(X(z - ext), Yp(y))); x.closePath(); x.fill(); x.stroke() }
    const sr = optics.stopRadius(1.4), sz = X(optics.STOP_Z - ext); x.lineWidth = wide ? 3 : 2.4; for (const s of [1, -1]) { x.beginPath(); x.moveTo(sz, Yp(s * sr)); x.lineTo(sz, Yp(s * (sr + 5))); x.stroke() }
    const f = X(optics.FILM_Z); x.lineWidth = wide ? 4 : 3; x.beginPath(); x.moveTo(f, Yp(12)); x.lineTo(f, Yp(-12)); x.stroke()
    const blur = optics.blur(subject, dist, 1.4), sharp = blur < .03; x.font = `600 ${wide ? 15 : 13}px "Mona Sans Variable", sans-serif`; x.fillStyle = INK; x.textAlign = 'center'; x.fillText('Film', f, Yp(-12) + 24); x.fillText('Iris', sz, Yp(-sr - 5) + 22); x.textAlign = 'left'; x.fillText('Light from 2 m away', X(z0) + (wide ? 0 : 14), Yp(20) - 8)
    this.say = sharp ? 'Focused at 2 m. One point in the world, one point on the film.' : `A point of light lands as a spot ${blur < .1 ? blur.toFixed(2) : blur.toFixed(1)} mm wide.`
  }
}
