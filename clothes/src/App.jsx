import { useEffect, useRef, useState } from 'react'
import { Stage } from './gl/Stage.js'
import { app, gsap, ScrollTrigger, initScroll } from './lib/scroll.js'
import Preloader from './components/Preloader.jsx'
import Cursor from './components/Cursor.jsx'
import Nav from './components/Nav.jsx'
import Hero from './components/Hero.jsx'
import Marquee from './components/Marquee.jsx'
import Manifesto from './components/Manifesto.jsx'
import Rail from './components/Rail.jsx'
import Lab from './components/Lab.jsx'
import Process from './components/Process.jsx'
import Outro from './components/Outro.jsx'

export default function App() {
  const canvas = useRef(null)
  const [bag, setBag] = useState(0)

  useEffect(() => {
    const stopScroll = initScroll()
    app.lenis.stop()
    window.scrollTo(0, 0)

    const stage = new Stage(canvas.current)
    app.stage = stage
    stage.init().then(() => {
      ScrollTrigger.refresh()
      app.setReady()
    })
    const render = (t) => stage.frame(t)
    gsap.ticker.add(render)
    const onStart = () => stage.start()
    window.addEventListener('molt:start', onStart)

    // page colour follows whichever section owns the middle of the screen
    const themes = [...document.querySelectorAll('[data-theme-section]')].map((el) =>
      ScrollTrigger.create({
        trigger: el,
        start: 'top 55%',
        end: 'bottom 55%',
        onToggle: (self) => {
          if (self.isActive) document.body.dataset.theme = el.dataset.themeSection
        },
      }),
    )

    return () => {
      themes.forEach((t) => t.kill())
      window.removeEventListener('molt:start', onStart)
      gsap.ticker.remove(render)
      stage.dispose()
      stopScroll()
    }
  }, [])

  return (
    <>
      <Preloader />
      <Cursor />
      <Nav bag={bag} />
      <canvas ref={canvas} className="stage" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />
      <main>
        <Hero />
        <Marquee />
        <Manifesto />
        <Rail onAdd={() => setBag((n) => n + 1)} />
        <Lab />
        <Process />
        <Outro />
      </main>
    </>
  )
}
