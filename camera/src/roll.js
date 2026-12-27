// Twelve frames of film, and the contact sheet they are printed on.
export const FRAMES = 12
const KEY = 'ostra.roll', S = { x: 78, y: 72, fw: 536, fh: 357, gap: 24, row: 552 }

export class Roll {
  constructor() { this.cols = 4; this.shots = []; this.marks = new Set(); this.on = () => {} }
  async restore() {
    try {
      const d = JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); if (!d) return
      for (const s of d.shots) { const im = new Image(); im.src = s.src; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); this.shots.push({ c, note: s.note, film: s.film, src: s.src }) }
      this.marks = new Set(d.marks); this.on()
    } catch { /* an unreadable old roll is simply a fresh roll */ }
  }
  keep() { try { sessionStorage.setItem(KEY, JSON.stringify({ shots: this.shots.map(s => ({ src: s.src, note: s.note, film: s.film })), marks: [...this.marks] })) } catch { /* storage full or blocked: the roll still works until the page is closed */ } }
  get left() { return FRAMES - this.shots.length }
  add(c, note, film) { if (this.left < 1) return; this.shots.push({ c, note, film, src: c.toDataURL('image/jpeg', .84) }); this.keep(); this.on() }
  clear() { this.shots = []; this.marks.clear(); this.keep(); this.on() }

  get rows() { return FRAMES / this.cols }
  get w() { return 160 + this.cols * (S.fw + S.gap) }
  get h() { return 104 + this.rows * S.row }
  cell(i) { const c = i % this.cols, r = Math.floor(i / this.cols); return { x: S.x + c * (S.fw + S.gap) + 14, y: S.y + r * S.row + 72, w: S.fw, h: S.fh } }
  hit(px, py) { for (let i = 0; i < FRAMES; i++) { const k = this.cell(i); if (px >= k.x && px <= k.x + k.w && py >= k.y && py <= k.y + k.h) return i } return -1 }

  draw(canvas, film) { // strips of four, or of two on a narrow screen; printed the way a contact print is: clear film prints black, edge lettering prints pale
    const x = canvas.getContext('2d'), rnd = (s => () => (s = Math.imul(s ^ s >>> 15, 2246822507) + 0x6d2b79f5 | 0, (s >>> 0) / 4294967296))(77); const W = this.w, COLS = this.cols; if (canvas.width !== W || canvas.height !== this.h) { canvas.width = W; canvas.height = this.h }
    x.fillStyle = '#0c0b0a'; x.fillRect(0, 0, W, this.h)
    for (let r = 0; r < this.rows; r++) {
      const y = S.y + r * S.row, tilt = [.0016, -.0012, .0009][r % 3]; x.save(); x.translate(W / 2, y); x.rotate(tilt); x.translate(-W / 2, 0)
      x.fillStyle = '#191714'; x.fillRect(S.x - 46, 0, W - S.x * 2 + 92, 512)
      x.fillStyle = '#070606'; for (let i = 0; i <= Math.floor((W - 112) / 47.4); i++) for (const yy of [9, 470]) { x.beginPath(); x.roundRect(S.x - 30 + i * 47.4, yy, 24, 32, 5); x.fill() }
      x.fillStyle = '#d9cfb4'; x.font = '640 21px "Mona Sans Variable", sans-serif'; x.textBaseline = 'middle'
      for (let c = 0; c < COLS; c++) { const n = r * COLS + c + 1, k = S.x + 14 + c * (S.fw + S.gap); x.textAlign = 'left'; x.fillText(String(n), k + 4, 57); x.fillText(n + 'A', k + S.fw * .52, 57); x.fillText((this.shots[n - 1]?.film ?? film).toUpperCase(), k + 64, 450) }
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c, k = this.cell(i), s = this.shots[i]; if (!s) continue
        x.drawImage(s.c, k.x, 72, k.w, k.h)
      }
      x.restore()
    }
    x.lineCap = 'round'; x.lineJoin = 'round'
    for (const i of this.marks) { if (!this.shots[i]) continue; const k = this.cell(i), cx = k.x + k.w / 2, cy = k.y + k.h / 2 // red wax pencil
      for (let pass = 0; pass < 3; pass++) { x.strokeStyle = `rgba(214,52,34,${.5 + pass * .14})`; x.lineWidth = 9 - pass * 2; x.beginPath()
        for (let a = -.3; a < 6.5; a += .16) { const e = a * .012, rx = k.w * (.515 + e) + rnd() * 3, ry = k.h * (.53 + e) + rnd() * 3, px = cx + Math.cos(a - 1.9) * rx * (1 + .02 * Math.sin(a * 2 + i)), py = cy + Math.sin(a - 1.9) * ry; a < -.2 ? x.moveTo(px, py) : x.lineTo(px, py) } x.stroke() } }
  }
}
