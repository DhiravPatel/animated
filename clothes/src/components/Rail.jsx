import { useEffect, useRef } from 'react'
import { gsap, magnetize } from '../lib/scroll.js'
import { PIECES } from '../lib/data.js'

/**
 * Vertical scroll drags a clothes rail sideways. The garments are cloth hung
 * from DOM slots, so the faster the rail moves the harder they swing.
 */
export default function Rail({ onAdd }) {
  const root = useRef(null)
  const track = useRef(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      const dist = () => track.current.offsetWidth - window.innerWidth
      const slide = gsap.to(track.current, {
        x: () => -dist(),
        ease: 'none',
        scrollTrigger: {
          trigger: root.current,
          pin: true,
          scrub: true,
          start: 'top top',
          end: () => `+=${dist()}`,
          invalidateOnRefresh: true,
          onUpdate: (self) => gsap.set('.rail__progress i', { scaleX: self.progress }),
        },
      })
      gsap.utils.toArray('.piece').forEach((piece) => {
        gsap.fromTo(piece.querySelector('.piece__ghost'), { xPercent: 12 }, {
          xPercent: -12, ease: 'none',
          scrollTrigger: { trigger: piece, containerAnimation: slide, start: 'left right', end: 'right left', scrub: true },
        })
        gsap.from(piece.querySelectorAll('.piece__in'), {
          y: 50, autoAlpha: 0, duration: 0.9, ease: 'expo.out', stagger: 0.07,
          scrollTrigger: { trigger: piece, containerAnimation: slide, start: 'left 60%', toggleActions: 'play none none reverse' },
        })
      })
    }, root)
    const unmagnet = magnetize(root.current)
    return () => {
      unmagnet()
      ctx.revert()
    }
  }, [])

  const add = (e) => {
    onAdd()
    const btn = e.currentTarget
    btn.classList.add('is-added')
    btn.querySelector('span').textContent = 'In the bag ✓'
    gsap.fromTo(btn, { scale: 0.9 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.4)' })
  }

  return (
    <section className="rail" id="rail" ref={root} data-theme-section="dark">
      <div className="rail__track" ref={track}>
        <div className="rail__bar" />
        <header className="rail__intro">
          <p className="eyebrow"><span>(02)</span> The Rail</p>
          <h2>Five<br />pieces.<br /><em>That’s it.</em></h2>
          <p className="rail__hint">Keep scrolling — the rail moves, the clothes swing. Go on, poke one.</p>
        </header>

        {PIECES.map((p, i) => (
          <article className="piece" key={p.id} style={{ '--chars': p.ghost.length }}>
            <div className="piece__ghost" aria-hidden="true">{p.ghost}</div>
            <div className="piece__slot" data-gl={`garment-${i}`} data-cursor="Touch" />
            <div className="piece__no piece__in">0{i + 1}<span>/0{PIECES.length}</span></div>
            <div className="piece__info">
              <h3 className="piece__in">{p.name}</h3>
              <p className="piece__in">{p.desc}</p>
              <ul className="piece__in">{p.tags.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
            <div className="piece__buy piece__in">
              <b>${p.price}</b>
              <button className="btn" data-magnet onClick={add}><span>Add to bag</span></button>
            </div>
          </article>
        ))}
      </div>
      <div className="rail__progress"><i /></div>
    </section>
  )
}
