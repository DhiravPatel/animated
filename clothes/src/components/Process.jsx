import { useEffect, useRef } from 'react'
import { gsap, revealLines } from '../lib/scroll.js'
import { PROCESS } from '../lib/data.js'

const ART = {
  draft: (
    <svg viewBox="0 0 200 200">
      <path className="draw" pathLength="1" d="M52 28 Q100 62 148 28 L176 60 L152 84 L146 172 L54 172 L48 84 L24 60 Z" />
      <path className="tick" d="M30 188 H170 M30 182 V194 M65 184 V192 M100 182 V194 M135 184 V192 M170 182 V194" />
    </svg>
  ),
  cut: (
    <svg viewBox="0 0 200 200">
      <path className="dashes" d="M10 100 H190" />
      <g className="scissor">
        <circle cx="-30" cy="-18" r="12" /><circle cx="-30" cy="18" r="12" />
        <path className="blade blade--a" d="M-20 -12 L34 4" /><path className="blade blade--b" d="M-20 12 L34 -4" />
      </g>
    </svg>
  ),
  stitch: (
    <svg viewBox="0 0 200 200">
      <path className="zig" d="M-40 130 l20 -24 l20 24 l20 -24 l20 24 l20 -24 l20 24 l20 -24 l20 24 l20 -24 l20 24 l20 -24 l20 24 l20 -24 l20 24" />
      <g className="pin">
        <path d="M100 10 V96" /><path d="M94 22 H106" /><circle cx="100" cy="84" r="3" />
      </g>
    </svg>
  ),
  wash: (
    <svg viewBox="0 0 200 200">
      <circle cx="100" cy="100" r="78" />
      <g className="drum">
        <path d="M100 38 A62 62 0 0 1 162 100" /><path d="M100 162 A62 62 0 0 1 38 100" />
        <path d="M144 56 A62 62 0 0 1 144 144" opacity=".4" />
      </g>
      <circle className="bubble" cx="80" cy="120" r="6" /><circle className="bubble b2" cx="112" cy="130" r="4" /><circle className="bubble b3" cx="126" cy="112" r="8" />
    </svg>
  ),
}

/** Four cards that stack like folded cloth; each one tucks under the next. */
export default function Process() {
  const root = useRef(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray('.card')
      cards.forEach((card, i) => {
        const next = cards[i + 1]
        if (!next) return
        gsap.to(card.querySelector('.card__inner'), {
          scale: 0.88 + i * 0.02,
          rotate: i % 2 ? 2.5 : -2.5,
          filter: 'brightness(0.55)',
          ease: 'none',
          scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 14%', scrub: true },
        })
      })
      revealLines(root.current)
    }, root)
    return () => ctx.revert()
  }, [])

  return (
    <section className="process" id="process" ref={root} data-theme-section="dark">
      <header className="process__head">
        <p className="eyebrow"><span>(04)</span> Process</p>
        <h2 data-lines>Four steps. No shortcuts.</h2>
      </header>
      <div className="process__cards">
        {PROCESS.map((step, i) => (
          <article className={`card card--${step.id}`} key={step.id} style={{ '--i': i }}>
            <div className="card__inner">
              <div className="card__no">0{i + 1}</div>
              <div className="card__art">{ART[step.id]}</div>
              <div className="card__copy">
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
