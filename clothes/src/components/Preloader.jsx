import { useEffect, useRef, useState } from 'react'
import { app, gsap, reduced } from '../lib/scroll.js'

/** The page is zipped shut. Loading pulls the zip down and the two halves part. */
export default function Preloader() {
  const root = useRef(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const el = root.current
    const left = el.querySelector('.pre__l')
    const right = el.querySelector('.pre__r')
    const teeth = el.querySelector('.pre__teeth')
    const pull = el.querySelector('.pre__pull')
    const count = el.querySelector('.pre__count')
    const st = { n: 0, y: 0, s: 0, b: 0 }
    const draw = () => {
      left.setAttribute('points', `0,0 ${50 - st.s},0 ${50 - st.b},${st.y} ${50 - st.b},100 0,100`)
      right.setAttribute('points', `100,0 ${50 + st.s},0 ${50 + st.b},${st.y} ${50 + st.b},100 100,100`)
      teeth.setAttribute('y1', st.y)
      teeth.style.opacity = st.y > 99 ? 0 : 1
      pull.style.top = `${st.y}%`
    }
    draw()
    const k = reduced ? 0.2 : 1
    const tl = gsap.timeline()
    tl.to(st, {
      n: 100, duration: 1.9 * k, ease: 'power2.inOut',
      onUpdate: () => (count.textContent = String(Math.round(st.n)).padStart(3, '0')),
    })
      .call(() => {
        tl.pause()
        app.ready.then(() => tl.play())
      })
      .to('.pre__ui', { autoAlpha: 0, y: -20, duration: 0.45 * k, stagger: 0.05 })
      .call(() => window.dispatchEvent(new Event('molt:start')))
      .to(st, { y: 100, s: 30, duration: 1.3 * k, ease: 'power3.inOut', onUpdate: draw })
      .to(pull, { autoAlpha: 0, duration: 0.2 }, '-=0.2')
      .to(st, { s: 130, b: 75, duration: 0.85 * k, ease: 'power3.in', onUpdate: draw }, '-=0.15')
      .call(() => {
        app.lenis?.start()
        setDone(true)
      })
    return () => tl.kill()
  }, [])

  if (done) return null
  return (
    <div className="pre" ref={root}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <polygon className="pre__l" />
        <polygon className="pre__r" />
        <line className="pre__teeth" x1="50" x2="50" y1="0" y2="100" />
      </svg>
      <div className="pre__pull"><i /></div>
      <div className="pre__ui pre__brand">MOLT®</div>
      <div className="pre__ui pre__note">Unzipping<br />Collection 04</div>
      <div className="pre__ui pre__count">000</div>
    </div>
  )
}
