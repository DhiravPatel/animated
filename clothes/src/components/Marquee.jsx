import { useEffect, useRef } from 'react'
import { app, gsap } from '../lib/scroll.js'

const WORDS = ['Second skin', 'Shed the ordinary', 'SS27', 'Made slow', 'Worn hard']

function Row() {
  const items = [...WORDS, ...WORDS]
  return (
    <div className="marquee__row">
      {[0, 1].map((half) => (
        <div className="marquee__half" key={half} aria-hidden={half === 1}>
          {items.map((w, i) => (
            <span key={i}>{w}<i>✂</i></span>
          ))}
        </div>
      ))}
    </div>
  )
}

/** Two opposing bands whose speed and slant follow how hard you scroll. */
export default function Marquee() {
  const root = useRef(null)

  useEffect(() => {
    const rows = [...root.current.querySelectorAll('.marquee__row')]
    const x = rows.map(() => 0)
    let skew = 0
    const tick = () => {
      const v = app.velocity || 0
      skew += (Math.max(-9, Math.min(9, v * 0.3)) - skew) * 0.1
      rows.forEach((row, i) => {
        const half = row.firstChild.offsetWidth
        x[i] += (i ? 1 : -1) * (1.1 + Math.abs(v) * 0.4)
        if (x[i] <= -half) x[i] += half
        if (x[i] > 0) x[i] -= half
        row.style.transform = `translate3d(${x[i]}px,0,0) skewX(${(i ? 1 : -1) * skew}deg)`
      })
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [])

  return (
    <section className="marquee" ref={root} data-theme-section="dark" aria-label="Second skin. Shed the ordinary.">
      <Row />
      <Row />
    </section>
  )
}
