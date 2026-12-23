import { useEffect, useRef } from 'react'
import { app, gsap } from '../lib/scroll.js'

/**
 * The banner is real cloth, clipped along its top edge. Scrolling unclips it
 * left to right; it falls away and uncovers the line printed on the wall.
 */
export default function Hero() {
  const root = useRef(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap
        .timeline({
          scrollTrigger: {
            trigger: root.current,
            start: 'top top',
            end: 'bottom bottom',
            scrub: true,
            onUpdate: (self) => app.stage?.setHeroProgress(self.progress),
          },
        })
        .to('.hero__cue', { autoAlpha: 0, duration: 0.08 }, 0.04)
        .fromTo('.hero__behind .w', { yPercent: 125 }, { yPercent: 0, duration: 0.3, stagger: 0.07, ease: 'power3.out' }, 0.26)
        .fromTo('.hero__sub', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.15 }, 0.62)
        .to({}, { duration: 0.01 }, 0.99)

      gsap.set('.hero__meta > *', { yPercent: 130 })
      const intro = () =>
        gsap.to('.hero__meta > *', { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: 0.08, delay: 0.7 })
      window.addEventListener('molt:start', intro, { once: true })
      return () => window.removeEventListener('molt:start', intro)
    }, root)
    return () => ctx.revert()
  }, [])

  return (
    <section className="hero" id="top" ref={root} data-theme-section="dark">
      <div className="hero__sticky">
        <div className="hero__behind" aria-label="Shed the ordinary">
          <div className="hero__line"><span className="w">Shed</span><span className="w it">the</span></div>
          <div className="hero__line"><span className="w">Ordinary</span></div>
          <p className="hero__sub">Clothes that move, crease and come off — like a second skin should.</p>
        </div>

        <div className="hero__anchor" data-gl="banner" data-cursor="Touch" />

        <div className="hero__meta hero__meta--tl"><span>SS27 — Collection 04</span></div>
        <div className="hero__meta hero__meta--tr"><span>48.8566° N / 2.3522° E</span></div>
        <div className="hero__meta hero__meta--bl"><span>Second skin, <em>grown not made</em></span></div>
        <div className="hero__meta hero__meta--br hero__cue"><span>Scroll to shed <i>↓</i></span></div>
      </div>
    </section>
  )
}
