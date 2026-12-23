import { useEffect, useRef } from 'react'
import { gsap, touch } from '../lib/scroll.js'

export default function Cursor() {
  const root = useRef(null)

  useEffect(() => {
    if (touch) return
    const el = root.current
    const label = el.querySelector('span')
    const xTo = gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3.out' })
    const yTo = gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3.out' })
    const move = (e) => {
      xTo(e.clientX)
      yTo(e.clientY)
      el.classList.add('is-on')
    }
    const over = (e) => {
      const tagged = e.target.closest?.('[data-cursor]')
      const link = e.target.closest?.('a, button, [role="button"]')
      el.classList.toggle('is-label', !!tagged && !link)
      el.classList.toggle('is-link', !!link)
      if (tagged) label.textContent = tagged.dataset.cursor
    }
    window.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerover', over)
    return () => {
      window.removeEventListener('pointermove', move)
      document.removeEventListener('pointerover', over)
    }
  }, [])

  return (
    <div className="cursor" ref={root} aria-hidden="true">
      <span />
    </div>
  )
}
