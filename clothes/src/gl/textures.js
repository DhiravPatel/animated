import * as THREE from 'three'
import { COLORS as C } from '../lib/data.js'

const MONO = "'DM Mono', monospace"
const DISPLAY = 'Syne, sans-serif'

function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}

function toTexture(c) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Fine warp/weft lines so flat colour reads as cloth. */
function weave(ctx, w, h, step = 3, alpha = 0.07) {
  ctx.save()
  ctx.lineWidth = 1
  ctx.globalAlpha = alpha
  ctx.strokeStyle = '#000'
  ctx.beginPath()
  for (let y = 0.5; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y) }
  ctx.stroke()
  ctx.strokeStyle = '#fff'
  ctx.beginPath()
  for (let x = 0.5; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h) }
  ctx.stroke()
  ctx.restore()
}

function speckle(ctx, w, h, count, alpha) {
  ctx.save()
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2)
  }
  ctx.restore()
}

function careSymbols(ctx, x, y, s, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.strokeStyle = color
  ctx.lineWidth = s * 0.07
  ctx.lineJoin = 'round'
  // wash tub
  ctx.beginPath(); ctx.moveTo(0, 0.25 * s); ctx.lineTo(0.15 * s, s); ctx.lineTo(0.85 * s, s); ctx.lineTo(s, 0.25 * s); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(0.05 * s, 0.45 * s); ctx.quadraticCurveTo(0.3 * s, 0.3 * s, 0.5 * s, 0.45 * s); ctx.quadraticCurveTo(0.7 * s, 0.6 * s, 0.95 * s, 0.45 * s); ctx.stroke()
  // triangle
  ctx.translate(1.5 * s, 0)
  ctx.beginPath(); ctx.moveTo(0.5 * s, 0.1 * s); ctx.lineTo(s, s); ctx.lineTo(0, s); ctx.closePath(); ctx.stroke()
  // square + circle
  ctx.translate(1.5 * s, 0)
  ctx.strokeRect(0.05 * s, 0.1 * s, 0.9 * s, 0.9 * s)
  ctx.beginPath(); ctx.arc(0.5 * s, 0.55 * s, 0.32 * s, 0, 7); ctx.stroke()
  // circle
  ctx.translate(1.5 * s, 0)
  ctx.beginPath(); ctx.arc(0.5 * s, 0.55 * s, 0.45 * s, 0, 7); ctx.stroke()
  ctx.restore()
}

/* ------------------------------------------------------------------ banner */

export function bannerTexture(portrait) {
  const W = portrait ? 1200 : 2048
  const H = portrait ? 1560 : 1204
  const [c, ctx] = canvas(W, H)
  ctx.fillStyle = C.red
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W * 0.3, H * 0.25, 0, W * 0.5, H * 0.5, W * 0.8)
  glow.addColorStop(0, 'rgba(255,170,120,.35)')
  glow.addColorStop(1, 'rgba(120,10,0,.28)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)
  weave(ctx, W, H, 4, 0.08)

  const pad = W * 0.03
  ctx.strokeStyle = C.bone
  ctx.lineWidth = 5
  ctx.setLineDash([22, 14])
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2)
  ctx.setLineDash([])

  // giant wordmark, fitted to the sheet
  ctx.fillStyle = C.bone
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  const lines = portrait ? ['MO', 'LT'] : ['MOLT']
  ctx.font = `800 100px ${DISPLAY}`
  const ref = ctx.measureText(lines[0])
  const size = (100 * W * 0.84) / ref.width
  ctx.font = `800 ${size}px ${DISPLAY}`
  const cap = size * 0.72
  const gap = size * 0.14
  const block = lines.length * cap + (lines.length - 1) * gap
  let y = (H - block) / 2 + cap + H * 0.01
  for (const l of lines) {
    ctx.fillText(l, W / 2, y)
    y += cap + gap
  }

  const m = pad * 2.1
  const fs = Math.round(W * (portrait ? 0.024 : 0.0125))
  ctx.font = `500 ${fs}px ${MONO}`
  ctx.textAlign = 'left'
  ctx.fillText('SS27 — COLLECTION 04', m, m + fs)
  ctx.fillText('SECOND SKIN', m, m + fs * 2.5)
  ctx.textAlign = 'right'
  ctx.fillText('NO. 0427 / 1200', W - m, m + fs)
  ctx.fillText('MADE SLOW', W - m, m + fs * 2.5)
  ctx.textAlign = 'left'
  ctx.fillText('100% ORGANIC MOTION — DO NOT IRON', m, H - m)
  careSymbols(ctx, W - m - fs * 8.6, H - m - fs * 1.6, fs * 1.7, C.bone)

  // registered mark
  ctx.font = `700 ${size * 0.1}px ${DISPLAY}`
  ctx.textAlign = 'right'
  ctx.fillText('®', W - m, (H - block) / 2 + size * 0.12)

  return { texture: toTexture(c), aspect: W / H }
}

/* ---------------------------------------------------------------- garments */

const GW = 512
const GH = 640

const dash = (ctx, color = 'rgba(0,0,0,.32)', lw = 1.6) => {
  ctx.setLineDash([6, 5])
  ctx.strokeStyle = color
  ctx.lineWidth = lw
}
const line = (ctx, pts) => {
  ctx.beginPath()
  ctx.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1])
  ctx.stroke()
}

const GARMENTS = {
  tee: {
    color: C.bone,
    pinMaxV: 0.115,
    hanger: 'coat',
    shape(p) {
      p.moveTo(196, 34); p.quadraticCurveTo(256, 84, 316, 34)
      p.lineTo(404, 62); p.lineTo(500, 176); p.lineTo(438, 236); p.lineTo(388, 186)
      p.lineTo(394, 612); p.lineTo(118, 612); p.lineTo(124, 186)
      p.lineTo(74, 236); p.lineTo(12, 176); p.lineTo(108, 62); p.closePath()
    },
    detail(ctx) {
      ctx.strokeStyle = '#cfc7b6'
      ctx.lineWidth = 11
      ctx.beginPath(); ctx.moveTo(196, 36); ctx.quadraticCurveTo(256, 86, 316, 36); ctx.stroke()
      dash(ctx)
      line(ctx, [122, 596, 392, 596])
      line(ctx, [490, 186, 436, 238])
      line(ctx, [22, 186, 76, 238])
      line(ctx, [124, 186, 108, 66]); line(ctx, [388, 186, 404, 66])
      ctx.setLineDash([])
      ctx.fillStyle = C.red
      ctx.textAlign = 'center'
      ctx.font = `800 168px ${DISPLAY}`
      ctx.fillText('04', 256, 400)
      ctx.fillStyle = C.ink
      ctx.font = `500 12px ${MONO}`
      ctx.fillText('MOLT® — SECOND SKIN — SS27', 256, 432)
      ctx.fillStyle = C.ink
      ctx.fillRect(244, 62, 24, 14)
    },
  },
  hoodie: {
    color: C.red,
    pinMaxV: 0.17,
    hanger: 'coat',
    shape(p) {
      p.moveTo(176, 92); p.bezierCurveTo(140, -12, 372, -12, 336, 92)
      p.lineTo(412, 104); p.lineTo(500, 446); p.lineTo(440, 466); p.lineTo(394, 250)
      p.lineTo(398, 604); p.lineTo(114, 604); p.lineTo(118, 250)
      p.lineTo(72, 466); p.lineTo(12, 446); p.lineTo(100, 104); p.closePath()
    },
    detail(ctx) {
      ctx.fillStyle = 'rgba(60,0,0,.55)'
      ctx.beginPath(); ctx.ellipse(256, 66, 56, 44, 0, 0, 7); ctx.fill()
      ctx.strokeStyle = 'rgba(0,0,0,.25)'
      ctx.lineWidth = 3
      ctx.beginPath(); ctx.ellipse(256, 66, 56, 44, 0, 0, 7); ctx.stroke()
      // drawstrings
      ctx.strokeStyle = C.bone
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      line(ctx, [234, 106, 230, 214]); line(ctx, [278, 106, 284, 196])
      // kangaroo pocket
      ctx.strokeStyle = 'rgba(0,0,0,.3)'
      ctx.lineWidth = 3
      ctx.beginPath(); ctx.moveTo(178, 420); ctx.lineTo(334, 420); ctx.lineTo(362, 528); ctx.lineTo(150, 528); ctx.closePath(); ctx.stroke()
      // ribbing
      ctx.fillStyle = 'rgba(0,0,0,.14)'
      ctx.fillRect(110, 572, 292, 34)
      ctx.strokeStyle = 'rgba(0,0,0,.22)'
      ctx.lineWidth = 1.5
      for (let x = 118; x < 398; x += 7) line(ctx, [x, 574, x, 604])
      dash(ctx)
      line(ctx, [118, 250, 100, 108]); line(ctx, [394, 250, 412, 108])
      line(ctx, [70, 440, 18, 424]); line(ctx, [442, 440, 494, 424])
      ctx.setLineDash([])
      ctx.fillStyle = C.bone
      ctx.textAlign = 'center'
      ctx.font = `800 40px ${DISPLAY}`
      ctx.fillText('MOLT', 256, 330)
      ctx.font = `500 10px ${MONO}`
      ctx.fillText('SHED THE ORDINARY', 256, 350)
    },
  },
  coat: {
    color: C.blue,
    pinMaxV: 0.125,
    hanger: 'coat',
    shape(p) {
      p.moveTo(198, 30); p.lineTo(256, 60); p.lineTo(314, 30)
      p.lineTo(414, 70); p.lineTo(498, 474); p.lineTo(438, 490); p.lineTo(394, 236)
      p.lineTo(414, 628); p.lineTo(98, 628); p.lineTo(118, 236)
      p.lineTo(74, 490); p.lineTo(14, 474); p.lineTo(98, 70); p.closePath()
    },
    detail(ctx) {
      ctx.strokeStyle = 'rgba(0,0,0,.4)'
      ctx.lineWidth = 2.5
      line(ctx, [256, 214, 256, 628])
      // lapels
      ctx.fillStyle = 'rgba(0,0,30,.32)'
      ctx.beginPath(); ctx.moveTo(198, 30); ctx.lineTo(256, 60); ctx.lineTo(256, 214); ctx.lineTo(176, 118); ctx.closePath(); ctx.fill(); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(314, 30); ctx.lineTo(256, 60); ctx.lineTo(256, 214); ctx.lineTo(336, 118); ctx.closePath(); ctx.fill(); ctx.stroke()
      // belt
      ctx.fillStyle = 'rgba(0,0,30,.36)'
      ctx.fillRect(108, 318, 296, 26)
      ctx.strokeStyle = C.bone
      ctx.lineWidth = 3
      ctx.strokeRect(240, 314, 32, 34)
      // buttons
      ctx.fillStyle = C.bone
      for (const y of [262, 392, 462]) { ctx.beginPath(); ctx.arc(274, y, 7, 0, 7); ctx.fill() }
      // pocket flaps
      ctx.strokeStyle = 'rgba(0,0,0,.4)'
      ctx.lineWidth = 2.5
      ctx.strokeRect(134, 420, 84, 16); ctx.strokeRect(294, 420, 84, 16)
      dash(ctx, 'rgba(255,255,255,.4)')
      line(ctx, [104, 612, 408, 612])
      line(ctx, [118, 236, 98, 74]); line(ctx, [394, 236, 414, 74])
      line(ctx, [72, 468, 18, 454]); line(ctx, [440, 468, 494, 454])
      ctx.setLineDash([])
    },
  },
  dress: {
    color: C.lilac,
    pinMaxV: 0.03,
    hanger: 'coat',
    shape(p) {
      p.moveTo(186, 8); p.lineTo(204, 8); p.lineTo(208, 108); p.quadraticCurveTo(256, 150, 304, 108)
      p.lineTo(308, 8); p.lineTo(326, 8); p.lineTo(332, 112); p.lineTo(358, 152)
      p.quadraticCurveTo(328, 262, 340, 304); p.quadraticCurveTo(424, 480, 474, 622)
      p.lineTo(38, 622); p.quadraticCurveTo(88, 480, 172, 304)
      p.quadraticCurveTo(184, 262, 154, 152); p.lineTo(180, 112); p.closePath()
    },
    detail(ctx) {
      const sheen = ctx.createLinearGradient(60, 0, 460, 0)
      sheen.addColorStop(0, 'rgba(60,30,140,.3)')
      sheen.addColorStop(0.35, 'rgba(255,255,255,.4)')
      sheen.addColorStop(0.6, 'rgba(60,30,140,.18)')
      sheen.addColorStop(0.85, 'rgba(255,255,255,.28)')
      sheen.addColorStop(1, 'rgba(60,30,140,.3)')
      ctx.fillStyle = sheen
      ctx.fillRect(0, 0, GW, GH)
      ctx.strokeStyle = 'rgba(60,30,140,.28)'
      ctx.lineWidth = 2
      for (let i = 0; i < 9; i++) {
        const t = i / 8
        line(ctx, [178 + t * 156, 310, 50 + t * 412, 622])
      }
      ctx.strokeStyle = 'rgba(40,20,110,.5)'
      ctx.lineWidth = 2.5
      ctx.beginPath(); ctx.moveTo(172, 304); ctx.quadraticCurveTo(256, 322, 340, 304); ctx.stroke()
      dash(ctx, 'rgba(40,20,110,.5)')
      ctx.beginPath(); ctx.moveTo(48, 606); ctx.lineTo(464, 606); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(210, 116); ctx.quadraticCurveTo(256, 156, 302, 116); ctx.stroke()
      ctx.setLineDash([])
    },
  },
  trouser: {
    color: C.moss,
    pinMaxV: 0.06,
    hanger: 'bar',
    shape(p) {
      p.moveTo(138, 20); p.lineTo(374, 20); p.lineTo(382, 64)
      p.lineTo(428, 624); p.lineTo(284, 624); p.lineTo(264, 226); p.lineTo(256, 214); p.lineTo(248, 226)
      p.lineTo(228, 624); p.lineTo(84, 624); p.lineTo(130, 64); p.closePath()
    },
    detail(ctx) {
      ctx.fillStyle = 'rgba(0,0,0,.16)'
      ctx.fillRect(120, 20, 272, 44)
      ctx.strokeStyle = 'rgba(0,0,0,.4)'
      ctx.lineWidth = 2.5
      line(ctx, [130, 64, 382, 64])
      // belt loops
      for (const x of [158, 216, 290, 348]) ctx.strokeRect(x, 16, 9, 52)
      // fly + button
      ctx.beginPath(); ctx.moveTo(256, 64); ctx.lineTo(256, 214); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(256, 64); ctx.quadraticCurveTo(286, 130, 258, 190); ctx.stroke()
      ctx.fillStyle = C.bone
      ctx.beginPath(); ctx.arc(256, 42, 8, 0, 7); ctx.fill()
      // pockets
      ctx.beginPath(); ctx.moveTo(140, 66); ctx.quadraticCurveTo(150, 130, 126, 160); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(372, 66); ctx.quadraticCurveTo(362, 130, 386, 160); ctx.stroke()
      // pressed creases
      dash(ctx, 'rgba(255,255,255,.35)')
      line(ctx, [190, 90, 156, 610]); line(ctx, [322, 90, 356, 610])
      dash(ctx)
      line(ctx, [88, 604, 228, 604]); line(ctx, [284, 604, 424, 604])
      ctx.setLineDash([])
    },
  },
}

export function garmentTexture(id) {
  const def = GARMENTS[id]
  const S = 2
  const [c, ctx] = canvas(GW * S, GH * S)
  ctx.scale(S, S)
  const path = new Path2D()
  def.shape(path)

  ctx.fillStyle = def.color
  ctx.fill(path)
  ctx.save()
  ctx.clip(path)
  const shade = ctx.createLinearGradient(0, 0, 0, GH)
  shade.addColorStop(0, 'rgba(255,255,255,.1)')
  shade.addColorStop(1, 'rgba(0,0,0,.2)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, GW, GH)
  weave(ctx, GW, GH, 2, 0.06)
  def.detail(ctx)
  ctx.restore()

  // low-res alpha lookup for cutting the cloth grid to the silhouette
  const MW = 128
  const MH = 160
  const [mc, mctx] = canvas(MW, MH)
  mctx.scale(MW / GW, MH / GH)
  mctx.fill(path)
  const data = mctx.getImageData(0, 0, MW, MH).data
  const mask = (u, v) => {
    const x = Math.min(MW - 1, Math.max(0, Math.floor(u * MW)))
    const y = Math.min(MH - 1, Math.max(0, Math.floor(v * MH)))
    return data[(y * MW + x) * 4 + 3] > 100
  }

  return { texture: toTexture(c), mask, pinMaxV: def.pinMaxV, hanger: def.hanger }
}

/* ----------------------------------------------------------------- fabrics */

const FABRIC_PAINT = {
  satin(ctx, S) {
    const g = ctx.createLinearGradient(0, 0, S, S)
    g.addColorStop(0, '#ff6a3d'); g.addColorStop(0.3, '#ff3a10'); g.addColorStop(0.55, '#ff9a70'); g.addColorStop(0.8, '#e62c05'); g.addColorStop(1, '#ff6a3d')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, S, S)
    weave(ctx, S, S, 2, 0.03)
  },
  linen(ctx, S) {
    ctx.fillStyle = '#d9cfba'
    ctx.fillRect(0, 0, S, S)
    for (let y = 0; y < S; y += 5) {
      ctx.fillStyle = `rgba(90,70,40,${0.05 + Math.random() * 0.16})`
      ctx.fillRect(0, y, S, 1 + Math.random() * 2.4)
    }
    for (let x = 0; x < S; x += 5) {
      ctx.fillStyle = `rgba(255,250,235,${0.08 + Math.random() * 0.22})`
      ctx.fillRect(x, 0, 1 + Math.random() * 2.4, S)
    }
    speckle(ctx, S, S, 2600, 0.12)
  },
  twill(ctx, S) {
    ctx.fillStyle = '#23307a'
    ctx.fillRect(0, 0, S, S)
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgba(160,180,255,.3)'
    ctx.beginPath()
    for (let d = -S; d < S * 2; d += 9) { ctx.moveTo(d, 0); ctx.lineTo(d - S, S) }
    ctx.stroke()
    speckle(ctx, S, S, 5000, 0.1)
  },
  wool(ctx, S) {
    ctx.fillStyle = '#3a3733'
    ctx.fillRect(0, 0, S, S)
    speckle(ctx, S, S, 26000, 0.16)
    ctx.strokeStyle = 'rgba(255,255,255,.07)'
    ctx.lineWidth = 1
    for (let i = 0; i < 1400; i++) {
      const x = Math.random() * S, y = Math.random() * S, a = Math.random() * 7
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); ctx.stroke()
    }
  },
}

export const FABRIC_PHYSICS = {
  satin: { wind: 7, gravity: 5.5, damping: 0.99, roughness: 0.35, bump: 0.2 },
  linen: { wind: 4.5, gravity: 7, damping: 0.984, roughness: 0.9, bump: 1.2 },
  twill: { wind: 2.6, gravity: 8.5, damping: 0.976, roughness: 0.8, bump: 1.6 },
  wool: { wind: 1.2, gravity: 10, damping: 0.965, roughness: 1, bump: 2.2 },
}

export function fabricTexture(id, name, index) {
  const S = 1024
  const [c, ctx] = canvas(S, S)
  FABRIC_PAINT[id](ctx, S)
  const light = id === 'linen' ? C.ink : C.bone
  ctx.strokeStyle = light
  ctx.lineWidth = 4
  ctx.setLineDash([16, 11])
  ctx.strokeRect(40, 40, S - 80, S - 80)
  ctx.setLineDash([])
  ctx.fillStyle = light
  ctx.font = `500 22px ${MONO}`
  ctx.fillText(`SWATCH 0${index + 1} / 04`, 76, 104)
  ctx.fillText(name.toUpperCase(), 76, 136)
  ctx.textAlign = 'right'
  ctx.fillText('MOLT® MATERIAL LIBRARY', S - 76, S - 78)
  ctx.textAlign = 'left'
  careSymbols(ctx, 76, S - 122, 40, light)
  return toTexture(c)
}
