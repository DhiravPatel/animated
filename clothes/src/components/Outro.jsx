import { useEffect, useRef, useState } from 'react'
import { app, gsap, magnetize, revealLines } from '../lib/scroll.js'

export default function Outro() {
  const root = useRef(null)
  const [sent, setSent] = useState(false)

  useEffect(() => {
    const ctx = gsap.context(() => {
      revealLines(root.current)
      gsap.fromTo('.wordmark__fill', { clipPath: 'inset(0 100% 0 0)' }, {
        clipPath: 'inset(0 0% 0 0)', ease: 'none',
        scrollTrigger: { trigger: '.wordmark', start: 'top 95%', end: 'bottom bottom', scrub: true },
      })
      gsap.from('.outro__cta', {
        scale: 0, rotate: -90, duration: 1.2, ease: 'elastic.out(1, 0.6)',
        scrollTrigger: { trigger: '.outro__cta', start: 'top 90%' },
      })
    }, root)
    const unmagnet = magnetize(root.current)
    return () => {
      unmagnet()
      ctx.revert()
    }
  }, [])

  const submit = (e) => {
    e.preventDefault()
    setSent(true)
  }

  return (
    <footer className="outro" ref={root} data-theme-section="accent">
      <div className="outro__top">
        <p className="eyebrow"><span>(05)</span> Drop 04 — 21 March</p>
        <h2 data-lines>Wear it out.<br />Then <em>shed it.</em></h2>
        <a className="outro__cta" href="#top" data-magnet onClick={(e) => { e.preventDefault(); app.lenis?.scrollTo(0, { duration: 2.4 }) }}>
          <span>Back<br />to top ↑</span>
        </a>
      </div>

      <div className="outro__mid">
        <form className="signup" onSubmit={submit}>
          <label htmlFor="email">Get the drop before it drops</label>
          <div className="signup__row">
            <input id="email" type="email" required placeholder="you@somewhere.com" disabled={sent} />
            <button type="submit" disabled={sent}>{sent ? 'You’re on the list ✓' : 'Join →'}</button>
          </div>
        </form>
        <ul className="outro__links">
          <li><a href="#rail">Collection</a></li>
          <li><a href="#lab">Materials</a></li>
          <li><a href="#process">Process</a></li>
        </ul>
        <p className="outro__small">MOLT is a concept label.<br />© 2027 — made slow, worn hard.</p>
      </div>

      <svg className="wordmark" viewBox="0 0 1000 250" aria-label="MOLT">
        <text className="wordmark__stitch" x="500" y="232" textAnchor="middle" textLength="980" lengthAdjust="spacingAndGlyphs">MOLT</text>
        <text className="wordmark__fill" x="500" y="232" textAnchor="middle" textLength="980" lengthAdjust="spacingAndGlyphs">MOLT</text>
      </svg>
    </footer>
  )
}
