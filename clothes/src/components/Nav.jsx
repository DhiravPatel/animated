import { useEffect, useRef } from 'react'
import { app, gsap } from '../lib/scroll.js'

const LINKS = [
  ['Collection', '#rail'],
  ['Materials', '#lab'],
  ['Process', '#process'],
]

export default function Nav({ bag }) {
  const count = useRef(null)
  const root = useRef(null)

  useEffect(() => {
    gsap.set(root.current, { yPercent: -120 })
    const show = () => gsap.to(root.current, { yPercent: 0, duration: 1.2, ease: 'expo.out', delay: 0.6 })
    window.addEventListener('molt:start', show, { once: true })
    return () => window.removeEventListener('molt:start', show)
  }, [])

  useEffect(() => {
    if (bag) gsap.fromTo(count.current, { scale: 1.9, rotate: -12 }, { scale: 1, rotate: 0, duration: 0.7, ease: 'elastic.out(1, 0.4)' })
  }, [bag])

  const go = (e, hash) => {
    e.preventDefault()
    app.lenis?.scrollTo(hash, { duration: 1.6 })
  }

  return (
    <header className="nav" ref={root}>
      <a className="nav__logo" href="#top" onClick={(e) => go(e, 0)}>MOLT<sup>®</sup></a>
      <nav className="nav__links">
        {LINKS.map(([label, hash]) => (
          <a key={hash} href={hash} onClick={(e) => go(e, hash)}>{label}</a>
        ))}
      </nav>
      <a className="nav__bag" href="#rail" onClick={(e) => go(e, '#rail')}>
        Bag <b ref={count}>({String(bag).padStart(2, '0')})</b>
      </a>
    </header>
  )
}
