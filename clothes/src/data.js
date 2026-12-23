// Photos live in public/garments (see CREDITS.md there for sources).
export const TOPS = [
  { code: 'AN-01', type: 'anime', color: '#51705a', desc: 'Vintage anime tee, green, Akira', photo: 'garments/AN-01.webp' },
  { code: 'TS-01', type: 'tee', color: '#2b2223', desc: 'Heavyweight tee, washed black', photo: 'garments/TS-01.webp' },
  { code: 'HD-01', type: 'hoodie', color: '#60656a', desc: 'Boxy hoodie, slate grey', photo: 'garments/HD-01.webp' },
  { code: 'AN-02', type: 'anime', color: '#9e3b58', desc: 'Anime tee, raspberry', photo: 'garments/AN-02.webp' },
  { code: 'TS-02', type: 'tee', color: '#ece8e2', desc: 'Oversized mock-neck tee, off-white', photo: 'garments/TS-02.webp' },
  { code: 'AN-03', type: 'anime', color: '#1a1a1c', desc: 'All-over print tee, black and white', photo: 'garments/AN-03.webp' },
  { code: 'HD-02', type: 'hoodie', color: '#535354', desc: 'Panelled hoodie, charcoal', photo: 'garments/HD-02.webp' },
  { code: 'AN-04', type: 'anime', color: '#282324', desc: 'Anime tee, black, Evangelion', photo: 'garments/AN-04.webp' },
  { code: 'TS-03', type: 'tee', color: '#ac6976', desc: 'Oversized tee, dusty pink', photo: 'garments/TS-03.webp' },
  { code: 'HD-03', type: 'hoodie', color: '#213147', desc: 'Tie-dye hoodie, navy', photo: 'garments/HD-03.webp' },
  { code: 'AN-05', type: 'anime', color: '#153362', desc: 'Anime tee, royal blue, FLCL', photo: 'garments/AN-05.webp' },
  { code: 'HD-04', type: 'hoodie', color: '#757985', desc: 'Zip hoodie, grey-blue, spray print', photo: 'garments/HD-04.webp' },
]

export const BOTTOMS = [
  { code: 'DN-01', type: 'denim', color: '#5a606a', desc: 'Baggy jean, faded indigo', photo: 'garments/DN-01.webp' },
  { code: 'CG-01', type: 'cargo', color: '#8b8985', desc: 'Wide cargo, washed grey', photo: 'garments/CG-01.webp' },
  { code: 'DN-02', type: 'denim', color: '#242228', desc: 'Wide-leg jean, black', photo: 'garments/DN-02.webp' },
  { code: 'CG-02', type: 'cargo', color: '#322620', desc: 'Baggy cargo, brown', photo: 'garments/CG-02.webp' },
  { code: 'DN-03', type: 'denim', color: '#7f929d', desc: 'Baggy jean, light wash', photo: 'garments/DN-03.webp' },
  { code: 'CG-03', type: 'cargo', color: '#23221e', desc: 'Baggy cargo, black', photo: 'garments/CG-03.webp' },
]

export const TYPES = {
  t: [
    ['tee', 'Oversized tee', 'TS'], ['anime', 'Anime tee', 'AN'], ['graphic', 'Graphic tee', 'GT'], ['hoodie', 'Hoodie', 'HD'],
    ['longsleeve', 'Long sleeve', 'LS'], ['shirt', 'Shirt', 'SH'], ['overshirt', 'Jacket', 'OS'],
  ],
  b: [['cargo', 'Cargo', 'CG'], ['denim', 'Baggy jean', 'DN'], ['easy', 'Jogger', 'EZ'], ['trouser', 'Trouser', 'TR']],
}

export function hsl(hex) {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  let h = 0
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: (h * 60 + 360) % 360, s, l }
}

/** One-word read on how two pieces sit together, from colour alone. */
export function fitTag(top, bottom) {
  const base = colourTag(top, bottom)
  return bottom.type === 'denim' ? `${base} · Denim` : base
}

function colourTag(top, bottom) {
  const a = hsl(top.color), b = hsl(bottom.color)
  const dl = Math.abs(a.l - b.l)
  if (a.s > 0.5 && a.l > 0.25 && a.l < 0.75) return 'Colour pop'
  if (dl > 0.34) return 'High contrast'
  if (a.s < 0.22 && b.s < 0.22 && dl < 0.14) return 'Tonal'
  if (a.l < 0.22 && b.l < 0.22) return 'Dark'
  const dh = Math.min(Math.abs(a.h - b.h), 360 - Math.abs(a.h - b.h))
  if (dh < 40) return 'Tonal'
  return dh > 140 ? 'Clash' : 'Easy'
}
