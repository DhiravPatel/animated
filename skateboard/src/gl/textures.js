import * as THREE from 'three'

const FONT = '"Archivo Variable", "Arial Black", sans-serif'
const MONO = '"Space Mono", monospace'

function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}
function tex(c, { repeat, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]) }
  return t
}
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

/** Fine grain running along the board. */
function wood(ctx, w, h, base = [222, 190, 142]) {
  ctx.fillStyle = `rgb(${base})`
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 900; i++) {
    const y = rnd() * h, len = 200 + rnd() * 900, x = rnd() * w - 200
    const d = rnd() < 0.5 ? -1 : 1
    ctx.strokeStyle = `rgba(${d > 0 ? '255,236,200' : '120,82,40'},${0.04 + rnd() * 0.1})`
    ctx.lineWidth = 0.6 + rnd() * 1.6
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(x + len * 0.3, y + (rnd() - 0.5) * 6, x + len * 0.6, y + (rnd() - 0.5) * 6, x + len, y + (rnd() - 0.5) * 4)
    ctx.stroke()
  }
}

export function woodTex() {
  const [c, ctx] = canvas(2048, 540)
  wood(ctx, 2048, 540)
  return tex(c)
}

/** The four deck graphics, drawn along the length of the board. */
export function deckTex(i) {
  const w = 2048, h = 540
  const [c, ctx] = canvas(w, h)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  if (i === 0) { // Acid Drop
    ctx.fillStyle = '#d7ff3a'; ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#0c0c0b'
    ctx.font = `900 expanded 430px ${FONT}`
    ctx.fillText('SEVEN', w * 0.5, h * 0.54)
    ctx.globalCompositeOperation = 'difference'
    ctx.fillStyle = '#d7ff3a'
    ctx.beginPath(); ctx.arc(w * 0.72, h * 0.5, 190, 0, 7); ctx.fill()
    ctx.beginPath(); ctx.arc(w * 0.2, h * 0.5, 120, 0, 7); ctx.fill()
    ctx.fillRect(w * 0.36, 0, 26, h)
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#0c0c0b'
    ctx.font = `700 26px ${MONO}`
    ctx.fillText('7 PLY · HARD ROCK MAPLE · 8.25', w * 0.88, h * 0.5)
    ctx.fillText('NO PUSH NO GLORY', w * 0.085, h * 0.5)
  } else if (i === 1) { // Night Shift
    ctx.fillStyle = '#101014'; ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(239,236,228,0.55)'; ctx.lineWidth = 2
    for (let k = 0; k < 26; k++) {
      ctx.beginPath()
      for (let x = 0; x <= w; x += 12) {
        const y = h * (k / 25) + Math.sin(x / 150 + k * 0.5) * 26 * Math.sin(x / 520 + 1) + Math.sin(x / 61 + k) * 5
        x ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
      }
      ctx.stroke()
    }
    ctx.fillStyle = '#ff4fa3'
    ctx.beginPath(); ctx.arc(w * 0.3, h * 0.5, 170, 0, 7); ctx.fill()
    ctx.fillStyle = '#efece4'
    ctx.font = `900 expanded 300px ${FONT}`
    ctx.fillText('PLY/7', w * 0.63, h * 0.54)
    ctx.fillStyle = '#101014'
    ctx.font = `700 30px ${MONO}`
    ctx.fillText('NIGHT SHIFT', w * 0.3, h * 0.5)
  } else if (i === 2) { // Sunburn
    const g = ctx.createLinearGradient(0, 0, w, 0)
    g.addColorStop(0, '#ffb629'); g.addColorStop(0.5, '#ff5a2f'); g.addColorStop(1, '#d81e6b')
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(12,12,11,0.85)'
    for (let x = 0; x < w; x += 30) for (let y = 0; y < h; y += 30) {
      const r = 13 * Math.max(0, Math.sin(x / w * Math.PI)) * (0.35 + 0.65 * Math.abs(Math.sin(y / h * Math.PI + x / 400)))
      ctx.beginPath(); ctx.arc(x + ((y / 30) % 2) * 15, y + 15, r, 0, 7); ctx.fill()
    }
    ctx.fillStyle = '#fff6e6'
    ctx.font = `900 expanded 250px ${FONT}`
    ctx.fillText('SUNBURN', w * 0.5, h * 0.54)
    ctx.font = `700 24px ${MONO}`
    ctx.fillText('SEVEN PLY SKATE WORKS', w * 0.5, h * 0.9)
  } else { // Raw Maple
    wood(ctx, w, h, [228, 198, 150])
    ctx.strokeStyle = '#3b2412'; ctx.fillStyle = '#3b2412'; ctx.lineWidth = 7
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, 170, 0, 7); ctx.stroke()
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, 150, 0, 7); ctx.lineWidth = 2; ctx.stroke()
    ctx.font = `900 expanded 230px ${FONT}`
    ctx.fillText('7', w * 0.5, h * 0.53)
    ctx.font = `700 26px ${MONO}`
    ctx.fillText('PRESSED BY HAND', w * 0.27, h * 0.5)
    ctx.fillText('BATCH 026 / 150', w * 0.73, h * 0.5)
    ctx.fillRect(w * 0.06, h * 0.49, w * 0.09, 5)
    ctx.fillRect(w * 0.85, h * 0.49, w * 0.09, 5)
  }
  return tex(c)
}

/** Seven plies seen from the side, one of them dyed. */
export function plyTex(accent = '#d7ff3a') {
  const [c, ctx] = canvas(64, 70)
  const cols = ['#e2c08c', '#c9a068', '#e6c896', accent, '#dfbb86', '#c59a62', '#e4c490']
  cols.forEach((col, k) => { ctx.fillStyle = col; ctx.fillRect(0, k * 10, 64, 10) })
  ctx.fillStyle = 'rgba(60,35,10,0.35)'
  for (let k = 1; k < 7; k++) ctx.fillRect(0, k * 10 - 0.6, 64, 1.2)
  return tex(c, { repeat: [40, 1] })
}

export function gripTex() {
  const s = 512
  const [c, ctx] = canvas(s, s)
  ctx.fillStyle = '#0b0b0c'; ctx.fillRect(0, 0, s, s)
  const img = ctx.getImageData(0, 0, s, s), d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const r = rnd()
    const v = r > 0.988 ? 90 + rnd() * 80 : 6 + rnd() * 16
    d[i] = d[i + 1] = d[i + 2] = v
  }
  ctx.putImageData(img, 0, 0)
  return tex(c, { repeat: [14, 4] })
}

/** Print that runs around the face of a wheel. */
export function wheelRingTex(dark) {
  const s = 512
  const [c, ctx] = canvas(s, s)
  ctx.translate(s / 2, s / 2)
  ctx.fillStyle = dark ? 'rgba(20,20,22,0.82)' : 'rgba(240,238,230,0.85)'
  ctx.font = `900 54px ${FONT}`
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  const str = 'SEVEN PLY ✶ 54MM ✶ 99A ✶ '
  for (let k = 0; k < str.length; k++) {
    ctx.save()
    ctx.rotate((k / str.length) * Math.PI * 2)
    ctx.fillText(str[k], 0, -206)
    ctx.restore()
  }
  return tex(c)
}

export function sparkTex() {
  const [c, ctx] = canvas(64, 64)
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,220,150,0.9)'); g.addColorStop(1, 'rgba(255,120,20,0)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64)
  return tex(c)
}

export function shadowTex() {
  const [c, ctx] = canvas(256, 128)
  const g = ctx.createRadialGradient(128, 64, 0, 128, 64, 128)
  g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.55, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.save(); ctx.translate(0, 64); ctx.scale(1, 0.5); ctx.translate(0, -64)
  ctx.fillStyle = g; ctx.fillRect(0, -64, 256, 256)
  ctx.restore()
  return tex(c)
}
