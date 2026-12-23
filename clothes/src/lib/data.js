export const COLORS = {
  ink: '#0d0c0b',
  bone: '#ece6da',
  red: '#ff4b1f',
  blue: '#2b3bff',
  lilac: '#c9b8ff',
  moss: '#8c9a4b',
}

export const PIECES = [
  {
    id: 'tee',
    ghost: 'Shell',
    name: 'Shell Tee',
    price: 85,
    desc: 'A boxy, heavyweight tee cut one size too honest. Garment-dyed, then left alone.',
    tags: ['280 gsm jersey', 'Boxy fit', 'Unisex'],
  },
  {
    id: 'hoodie',
    ghost: 'Husk',
    name: 'Husk Hoodie',
    price: 240,
    desc: 'Double-layer hood, dropped shoulder, brushed loopback that softens every time you wear it.',
    tags: ['480 gsm loopback', 'Oversized', 'Vermilion'],
  },
  {
    id: 'coat',
    ghost: 'Slough',
    name: 'Slough Coat',
    price: 620,
    desc: 'An unlined overcoat that moves like a curtain. One belt, three buttons, zero stiffness.',
    tags: ['Boiled wool', 'Belted', 'Ultramarine'],
  },
  {
    id: 'dress',
    ghost: 'Nymph',
    name: 'Nymph Dress',
    price: 310,
    desc: 'Bias-cut slip in liquid satin. It hangs from two threads and does the rest itself.',
    tags: ['Liquid satin', 'Bias cut', 'Lilac'],
  },
  {
    id: 'trouser',
    ghost: 'Instar',
    name: 'Instar Trouser',
    price: 195,
    desc: 'Wide leg, pressed crease, a waistband that forgives. Built to be outgrown.',
    tags: ['Washed twill', 'Wide leg', 'Moss'],
  },
]

export const FABRICS = [
  {
    id: 'satin',
    name: 'Liquid Satin',
    weight: 110,
    comp: '100% recycled silk',
    origin: 'Como, IT',
    drape: 96,
    warmth: 22,
    note: 'Moves before you do.',
  },
  {
    id: 'linen',
    name: 'Washed Linen',
    weight: 190,
    comp: '100% European flax',
    origin: 'Kortrijk, BE',
    drape: 58,
    warmth: 34,
    note: 'Creases on purpose.',
  },
  {
    id: 'twill',
    name: 'Heavy Twill',
    weight: 340,
    comp: '98% cotton · 2% hemp',
    origin: 'Okayama, JP',
    drape: 30,
    warmth: 61,
    note: 'Stands up for itself.',
  },
  {
    id: 'wool',
    name: 'Boiled Wool',
    weight: 520,
    comp: '100% deadstock merino',
    origin: 'Biella, IT',
    drape: 14,
    warmth: 95,
    note: 'Dense, quiet, slow.',
  },
]

export const PROCESS = [
  { id: 'draft', title: 'Draft', text: 'Every piece starts as a paper pattern, drawn by hand at 1:1 and argued over for weeks.' },
  { id: 'cut', title: 'Cut', text: 'Single-layer cutting from deadstock rolls. Slower, yes. Nothing ends up on the floor.' },
  { id: 'stitch', title: 'Stitch', text: 'Flat-felled seams, 12 stitches per inch, one maker per garment — they sign the label.' },
  { id: 'wash', title: 'Wash', text: 'Rinsed, tumbled and worn-in before it reaches you, so day one feels like year two.' },
]
