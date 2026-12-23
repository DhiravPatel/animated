import { useEffect, useRef, useState } from 'react'
import { app, gsap, revealLines } from '../lib/scroll.js'
import { FABRICS } from '../lib/data.js'

/** Pick a fabric: the hanging swatch changes skin *and* weight. */
export default function Lab() {
  const root = useRef(null)
  const [active, setActive] = useState(0)
  const shown = useRef({ weight: FABRICS[0].weight })
  const f = FABRICS[active]

  useEffect(() => {
    const ctx = gsap.context(() => {
      revealLines(root.current)
      // animate the <li>, not the button: the button has CSS transitions that fight GSAP
      gsap.from('.lab__list li', {
        xPercent: -8, autoAlpha: 0, duration: 1, ease: 'expo.out', stagger: 0.08,
        scrollTrigger: { trigger: '.lab__list', start: 'top 80%' },
      })
    }, root)
    return () => ctx.revert()
  }, [])

  useEffect(() => {
    app.stage?.setFabric(active)
    const out = root.current.querySelector('.spec__weight')
    const tween = gsap.to(shown.current, {
      weight: f.weight, duration: 0.9, ease: 'power3.out',
      onUpdate: () => (out.textContent = Math.round(shown.current.weight)),
    })
    gsap.fromTo(root.current.querySelectorAll('.spec__swap'), { yPercent: 100 }, { yPercent: 0, duration: 0.7, ease: 'expo.out', stagger: 0.05 })
    return () => tween.kill()
  }, [active, f.weight])

  return (
    <section className="lab" id="lab" ref={root} data-theme-section="light">
      <div className="lab__left">
        <p className="eyebrow"><span>(03)</span> Material library</p>
        <h2 data-lines>Feel the weight before you wear it.</h2>
        <ul className="lab__list">
          {FABRICS.map((fab, i) => (
            <li key={fab.id}>
              <button
                className={`fabric${i === active ? ' is-active' : ''}`}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onClick={() => setActive(i)}
              >
                <i>0{i + 1}</i>
                <span>{fab.name}</span>
                <small>{fab.weight} gsm</small>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="lab__right">
        <div className="lab__swatch" data-gl="swatch" data-cursor="Feel" />
        <dl className="spec">
          <div><dt>Weight</dt><dd><span className="spec__weight">{FABRICS[0].weight}</span> gsm</dd></div>
          <div><dt>Made of</dt><dd className="spec__clip"><span className="spec__swap" key={f.comp}>{f.comp}</span></dd></div>
          <div><dt>Woven in</dt><dd className="spec__clip"><span className="spec__swap" key={f.origin}>{f.origin}</span></dd></div>
          <div><dt>Drape</dt><dd><span className="meter"><i style={{ transform: `scaleX(${f.drape / 100})` }} /></span></dd></div>
          <div><dt>Warmth</dt><dd><span className="meter"><i style={{ transform: `scaleX(${f.warmth / 100})` }} /></span></dd></div>
        </dl>
        <p className="lab__note spec__clip"><em className="spec__swap" key={f.note}>“{f.note}”</em></p>
      </div>
    </section>
  )
}
