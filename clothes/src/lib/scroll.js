import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import Lenis from 'lenis'

gsap.registerPlugin(ScrollTrigger, SplitText)

export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const touch = window.matchMedia('(hover: none)').matches

/** Shared handles so sections can reach the scroller and the WebGL stage. */
export const app = { lenis: null, stage: null, velocity: 0 }

export function initScroll() {
  const lenis = new Lenis({ lerp: reduced ? 1 : 0.1, smoothWheel: !reduced, anchors: true })
  lenis.on('scroll', (e) => {
    app.velocity = e.velocity
    ScrollTrigger.update()
  })
  const tick = (time) => lenis.raf(time * 1000)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  app.lenis = lenis
  return () => {
    gsap.ticker.remove(tick)
    lenis.destroy()
  }
}

/** Masked line-by-line rise for any [data-lines] element inside `scope`. */
export function revealLines(scope) {
  scope.querySelectorAll('[data-lines]').forEach((el) => {
    SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      onSplit: (self) =>
        gsap.from(self.lines, {
          yPercent: 115,
          duration: 1.15,
          ease: 'expo.out',
          stagger: 0.09,
          scrollTrigger: { trigger: el, start: 'top 88%' },
        }),
    })
  })
}

/** Elements with [data-magnet] lean toward the pointer. */
export function magnetize(scope) {
  if (touch) return () => {}
  const offs = []
  scope.querySelectorAll('[data-magnet]').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' })
    const yTo = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' })
    const move = (e) => {
      const r = el.getBoundingClientRect()
      xTo((e.clientX - r.left - r.width / 2) * 0.35)
      yTo((e.clientY - r.top - r.height / 2) * 0.35)
    }
    const leave = () => { xTo(0); yTo(0) }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    offs.push(() => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave) })
  })
  return () => offs.forEach((f) => f())
}

export { gsap, ScrollTrigger, SplitText }

let resolveReady
app.ready = new Promise((r) => (resolveReady = r))
app.setReady = () => resolveReady()
