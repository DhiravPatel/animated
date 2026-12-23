import { useEffect } from 'react'

const TAU = Math.PI * 2
const ease = (t) => t * t * (3 - 2 * t)
const air = (t) => Math.sin(Math.PI * t)

/** Each trick maps 0..1 to how far the board has flipped, spun, risen and pitched. */
export const TRICKS = [
  {
    name: 'Ollie', tag: 'The one everything else stands on',
    desc: 'Snap the tail, slide the front foot, level out. No hands, no ramp, just the board following your feet into the air.',
    fn: (t) => ({ flip: 0, shove: 0, pop: air(t) * 1.15, pitch: Math.sin(TAU * t) * 0.46 * (t < 0.5 ? 1 : 0.35) }),
  },
  {
    name: 'Kickflip', tag: 'One full roll along the length',
    desc: 'Ollie, then flick the front foot off the heel-side edge. The board rolls once under you and you catch it with the back foot.',
    fn: (t) => ({ flip: TAU * ease(t), shove: 0, pop: air(t), pitch: Math.sin(TAU * t) * 0.2 * (1 - t) }),
  },
  {
    name: '360 Shove-it', tag: 'One full turn, flat as a record',
    desc: 'Scoop the tail hard behind you. The board spins a full circle beneath your feet without ever flipping over.',
    fn: (t) => ({ flip: 0, shove: TAU * ease(t), pop: air(t) * 0.8, pitch: Math.sin(TAU * t) * 0.12 * (1 - t) }),
  },
  {
    name: 'Tre Flip', tag: 'A kickflip and a 360 shove-it at once',
    desc: 'Scoop and flick together. The board flips and spins in the same breath, and for a moment nothing about it makes sense.',
    fn: (t) => ({ flip: TAU * ease(t), shove: TAU * ease(t), pop: air(t) * 1.2, pitch: Math.sin(TAU * t) * 0.15 * (1 - t) }),
  },
]

export const DECKS = [
  { name: 'Acid Drop', accent: '#d7ff3a', price: 74 },
  { name: 'Night Shift', accent: '#ff4fa3', price: 74 },
  { name: 'Sunburn', accent: '#ff7a2f', price: 78 },
  { name: 'Raw Maple', accent: '#e8c48f', price: 68 },
]
export const WHEELS = [
  { name: 'Bone 99A', color: '#ece6d6', price: 38 },
  { name: 'Lime 99A', color: '#cdf23a', price: 38 },
  { name: 'Hot Pink 97A', color: '#ff4fa3', price: 40 },
  { name: 'Blackout 101A', color: '#1a1a1c', price: 42 },
]
export const TRUCKS = [
  { name: 'Raw', color: '#c4c7cc', rough: 0.3, price: 56 },
  { name: 'Black', color: '#1b1b1e', rough: 0.42, price: 58 },
  { name: 'Gold', color: '#c9a045', rough: 0.26, price: 64 },
]

export const PARTS = [
  { key: 'grip', name: 'Grip tape', spec: '80 grit silicon carbide, die-cut' },
  { key: 'bolts', name: 'Hardware', spec: '8 × 1" Phillips, nylon lock nuts' },
  { key: 'deck', name: 'Deck', spec: '7 plies of hard rock maple, 8.25" × 32"' },
  { key: 'truck', name: 'Trucks', spec: '149 mm hanger, hollow kingpin' },
  { key: 'wheel', name: 'Wheels', spec: '54 mm, poured urethane' },
  { key: 'bearing', name: 'Bearings', spec: 'ABEC 7, removable shields' },
]

/** Shared between the WebGL stage and the page. Nothing here triggers a React render. */
export const S = {
  scroll: 0,
  vel: 0,
  mouse: { x: 0, y: 0 },
  play: { idx: 1, t: 0, on: false }, // a trick played by a click
  spin: 0, // extra turn when the build changes
  drag: { rx: 0, ry: 0 },
  config: { deck: 0, wheel: 0, truck: 0 },
  frame: new Set(),
  stage: null,
  ready: null,
}

/** Run `fn(ctx)` every rendered frame. */
export function useFrame(fn) {
  useEffect(() => {
    S.frame.add(fn)
    return () => S.frame.delete(fn)
  }, [])
}
