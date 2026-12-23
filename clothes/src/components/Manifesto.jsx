import { useEffect, useRef } from 'react'
import { gsap, ScrollTrigger, SplitText, revealLines } from '../lib/scroll.js'

const STATS = [
  [14, '', 'pieces per season, no more'],
  [100, '%', 'deadstock and recycled cloth'],
  [12, '', 'stitches per inch, every seam'],
]

/** A needle sews its way down the section as you read. */
export default function Manifesto() {
  const root = useRef(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      const el = root.current
      const svg = el.querySelector('.thread')
      const sewn = el.querySelector('.thread__sewn')
      const guide = el.querySelector('.thread__guide')
      const needle = el.querySelector('.needle')
      let total = 0
      let progress = 0
      const sew = (p) => {
        progress = p
        const done = total * p
        sewn.style.strokeDasharray = `${'14 12 '.repeat(Math.floor(done / 26))}0 ${total + 100}`
        const a = guide.getPointAtLength(done)
        const b = guide.getPointAtLength(Math.min(total, done + 4))
        const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
        needle.style.transform = `translate(${a.x}px, ${a.y}px) rotate(${angle}deg)`
      }
      // the seam is laid out in px so stitches stay evenly sized at any width
      const layout = () => {
        const w = el.offsetWidth
        const h = el.offsetHeight
        const P = (x, y) => `${(x * w) / 100} ${(y * h) / 100}`
        const d = `M ${P(90, 0)} C ${P(90, 12)}, ${P(5, 8)}, ${P(7, 26)} S ${P(97, 36)}, ${P(93, 54)} S ${P(6, 60)}, ${P(9, 78)} S ${P(70, 90)}, ${P(55, 100)}`
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
        guide.setAttribute('d', d)
        sewn.setAttribute('d', d)
        total = guide.getTotalLength()
        sew(progress)
      }
      layout()
      ScrollTrigger.addEventListener('refresh', layout)
      gsap.to({}, {
        scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 70%', scrub: 0.6, onUpdate: (s) => sew(s.progress) },
      })

      SplitText.create('.manifesto__text', {
        type: 'words',
        autoSplit: true,
        onSplit: (self) =>
          gsap.fromTo(self.words, { opacity: 0.1 }, {
            opacity: 1, stagger: 0.1, ease: 'none',
            scrollTrigger: { trigger: '.manifesto__text', start: 'top 78%', end: 'bottom 55%', scrub: true },
          }),
      })

      el.querySelectorAll('.stat b').forEach((b) => {
        const to = +b.dataset.to
        const o = { n: 0 }
        gsap.to(o, {
          n: to, duration: 2, ease: 'power3.out',
          onUpdate: () => (b.firstChild.textContent = Math.round(o.n)),
          scrollTrigger: { trigger: b, start: 'top 90%' },
        })
      })
      revealLines(el)
    }, root)
    return () => ctx.revert()
  }, [])

  return (
    <section className="manifesto" ref={root} data-theme-section="light">
      <svg className="thread" aria-hidden="true">
        <path className="thread__guide" />
        <path className="thread__sewn" />
      </svg>
      <div className="needle" aria-hidden="true" />

      <p className="eyebrow"><span>(01)</span> Manifesto</p>
      <h2 className="manifesto__text">
        We don’t design clothes. We grow <em>second skins</em> — cut loose, stitched slow and built
        to be outgrown. Wear it. Wreck it. <em>Shed it.</em> Start again.
      </h2>
      <div className="manifesto__stats">
        {STATS.map(([n, unit, label]) => (
          <div className="stat" key={label}>
            <b data-to={n}>0<i>{unit}</i></b>
            <p data-lines>{label}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
