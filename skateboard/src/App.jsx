import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { loadAssets } from './game/assets.js'
import { createGame } from './game/Game.js'
import { startAudio, setMuted } from './game/audio.js'
import { DECKS } from './state.js'

const fmt = (n) => Math.round(n).toLocaleString('en-US')
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' }
const TRICK_KEYS = { KeyJ: 'kick', ArrowUp: 'kick', KeyK: 'shove', ArrowDown: 'shove', KeyL: 'tre', KeyH: 'heel' }

export default function App() {
  const canvas = useRef(null), game = useRef(null)
  const [load, setLoad] = useState(0)
  const [mode, setMode] = useState('loading') // loading | idle | play | pause | over
  const [lives, setLives] = useState(3)
  const [missions, setMissions] = useState([])
  const [combo, setCombo] = useState(null)
  const [toast, setToast] = useState(null)
  const [over, setOver] = useState(null)
  const [deck, setDeck] = useState(0)
  const [muted, setMute] = useState(false)
  const [best, setBest] = useState(0)
  const [failed, setFailed] = useState('')
  const scoreEl = useRef(null), speedEl = useRef(null), distEl = useRef(null), popEl = useRef(null), hudEl = useRef(null)
  const toastId = useRef(0), shown = useRef(-1)

  useEffect(() => {
    let dead = false, g
    const say = (t) => { const id = ++toastId.current; setToast({ ...t, id }); setTimeout(() => { if (toastId.current === id) setToast(null) }, t.ms || 1700) }
    const emit = (type, d) => {
      if (type === 'frame') {
        const s = Math.round(d.score)
        if (s !== shown.current && scoreEl.current) { shown.current = s; scoreEl.current.textContent = fmt(s) }
        if (speedEl.current) speedEl.current.textContent = Math.round(d.speed * 3.6)
        if (distEl.current) distEl.current.textContent = Math.round(d.dist)
        if (popEl.current) { popEl.current.style.transform = `scaleX(${d.charge})`; popEl.current.parentNode.style.opacity = d.charge > 0.02 ? 1 : 0 }
        hudEl.current?.classList.toggle('is-air', d.air)
      } else if (type === 'mode') setMode(d)
      else if (type === 'lives') setLives(d)
      else if (type === 'missions') setMissions(d)
      else if (type === 'combo') setCombo(d)
      else if (type === 'landed') { setCombo(null); if (d.total >= 100) say({ kind: 'land', big: `+${fmt(d.total)}`, small: d.mult > 1 ? `${d.items.slice(-3).join(' + ')}  ×${d.mult}` : d.items[0] }) }
      else if (type === 'bail') say({ kind: 'bail', big: 'Bail', small: 'Combo lost', ms: 1300 })
      else if (type === 'goal') say({ kind: 'goal', big: 'Goal done  +1,000', small: d.life ? `${d.text} · extra board` : d.text, ms: 2200 })
      else if (type === 'over') { setOver(d); setBest(d.best) }
    }
    const probe = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') })
    loadAssets(probe, (p) => !dead && setLoad(p)).then((assets) => {
      probe.dispose()
      if (dead) return
      g = game.current = createGame(canvas.current, assets, emit)
      window.__game = g
      setBest(g.best); setMode('idle')
    }).catch((e) => { console.error(e); setFailed(String(e.message || e)) })

    const down = (e) => {
      if (!g) return
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault()
        if (g.mode !== 'play') { if (!e.repeat) play() ; return }
      }
      if (e.repeat) return
      if (KEYS[e.code]) g.input[KEYS[e.code]] = true
      else if (e.code === 'Space') g.input.jump = true
      else if (TRICK_KEYS[e.code]) { e.preventDefault(); g.input.trick = TRICK_KEYS[e.code] }
      else if (e.code === 'KeyP' || e.code === 'Escape') pause()
      else if (e.code === 'KeyM') mute()
    }
    const up = (e) => {
      if (!g) return
      if (KEYS[e.code]) g.input[KEYS[e.code]] = false
      else if (e.code === 'Space' && g.input.jump) { g.input.jump = false; g.input.release = true }
    }
    const blur = () => { if (g?.mode === 'play') g.setPaused(true) }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur)
    return () => { dead = true; window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); g?.dispose() }
  }, [])

  const play = () => { const g = game.current; if (!g) return; startAudio(); setOver(null); setToast(null); g.setPaused(false); g.start() }
  const pause = () => { const g = game.current; if (g?.mode === 'play') g.setPaused(true) }
  const resume = () => { startAudio(); game.current?.setPaused(false) }
  const menu = () => { setOver(null); game.current?.toIdle() }
  const mute = () => setMute((m) => { setMuted(!m); return !m })
  const pickDeck = (i) => { setDeck(i); game.current?.setDeck(i) }

  // touch: drag anywhere on the left to steer, buttons on the right
  const steer = useRef(null)
  const touchSteer = {
    onPointerDown: (e) => { steer.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId) },
    onPointerMove: (e) => { if (steer.current != null && game.current) game.current.input.touch = Math.max(-1, Math.min(1, (e.clientX - steer.current) / 55)) },
    onPointerUp: () => { steer.current = null; if (game.current) game.current.input.touch = 0 },
    onPointerCancel: () => { steer.current = null; if (game.current) game.current.input.touch = 0 },
  }
  const hold = { onPointerDown: (e) => { e.preventDefault(); game.current.input.jump = true }, onPointerUp: () => { const i = game.current.input; if (i.jump) { i.jump = false; i.release = true } }, onPointerLeave: () => { const i = game.current.input; if (i.jump) { i.jump = false; i.release = true } } }
  const tap = (t) => ({ onPointerDown: (e) => { e.preventDefault(); game.current.input.trick = t } })

  const playing = mode === 'play' || mode === 'pause'
  return (
    <>
      <canvas ref={canvas} className="stage" />
      <div className="lens" aria-hidden="true" />

      {mode === 'loading' && (
        <div className="screen screen--load">
          <p className="brand">Seven Ply</p>
          <div className="bar"><i style={{ transform: `scaleX(${load})` }} /></div>
          <p className="fine">{failed ? `Could not load: ${failed}` : `Loading the street · ${Math.round(load * 100)}%`}</p>
        </div>
      )}

      {mode === 'idle' && (
        <div className="screen screen--menu">
          <header><span className="brand">Seven Ply</span><button className="ghost" onClick={mute}>{muted ? 'Sound off' : 'Sound on'}</button></header>
          <div className="menu">
            <p className="kicker">Street session</p>
            <h1>One push.<br />Don’t bail.</h1>
            <p className="lede">Ollie the junk, lock onto rails and ledges, flip out, and land it. Tricks chained before you touch down multiply each other.</p>
            <div className="menu__row">
              <button className="cta" onClick={play}>Drop in<kbd>Space</kbd></button>
              {best > 0 && <p className="best">Best <b>{fmt(best)}</b></p>}
            </div>
            <div className="decks" role="group" aria-label="Deck">
              {DECKS.map((d, i) => <button key={d.name} className={i === deck ? 'is-on' : ''} onClick={() => pickDeck(i)} aria-pressed={i === deck}><i style={{ background: d.accent }} />{d.name}</button>)}
            </div>
          </div>
          <dl className="keys">
            <div><dt><kbd>A</kbd><kbd>D</kbd></dt><dd>Steer</dd></div>
            <div><dt><kbd>Space</kbd></dt><dd>Hold and release to ollie</dd></div>
            <div><dt><kbd>J</kbd><kbd>H</kbd></dt><dd>Kickflip · heelflip</dd></div>
            <div><dt><kbd>K</kbd><kbd>L</kbd></dt><dd>Shove-it · tre flip</dd></div>
            <div><dt>Rails</dt><dd>Land on top to grind</dd></div>
          </dl>
        </div>
      )}

      {playing && (
        <div className="hud" ref={hudEl}>
          <div className="steerpad" {...touchSteer} />
          <div className="hud__score"><small>Score</small><b ref={scoreEl}>0</b></div>
          <div className="hud__right">
            <div className="lives" aria-label={`${lives} boards left`}>{[0, 1, 2].map((i) => <i key={i} className={i < lives ? 'is-on' : ''} />)}</div>
            <p><b ref={speedEl}>0</b> km/h<span><b ref={distEl}>0</b> m</span></p>
            <div className="hud__btns"><button className="ghost" onClick={mute}>{muted ? 'Unmute' : 'Mute'}</button><button className="ghost" onClick={pause}>Pause</button></div>
          </div>
          <ul className="goals">
            <li className="goals__h">Goals</li>
            {missions.map((m) => <li key={m.text}><span>{m.text}</span><em>{m.got}/{m.n}</em><i style={{ transform: `scaleX(${m.got / m.n})` }} /></li>)}
          </ul>
          <div className="hud__mid">
            {toast && <div className={`toast toast--${toast.kind}`} key={toast.id}><b>{toast.big}</b><span>{toast.small}</span></div>}
            {combo && (
              <div className="combo">
                <p>{combo.items.map((t, i) => <span key={i}>{t}</span>)}</p>
                <b>{fmt(combo.base)}<em>×{combo.mult}</em></b>
              </div>
            )}
            <div className="pop"><i ref={popEl} /></div>
          </div>
          <div className="pads">
            <button {...tap('heel')}>Heel</button><button {...tap('kick')}>Kick</button>
            <button {...tap('shove')}>Shove</button><button {...tap('tre')}>Tre</button>
            <button className="pads__jump" {...hold}>Ollie</button>
          </div>
        </div>
      )}

      {mode === 'pause' && (
        <div className="screen screen--dim">
          <div className="card"><h2>Paused</h2><button className="cta" onClick={resume}>Keep skating</button><button className="ghost" onClick={menu}>Quit to menu</button></div>
        </div>
      )}

      {mode === 'over' && over && (
        <div className="screen screen--dim">
          <div className="card">
            <p className="kicker">{over.isBest ? 'New best' : 'Session over'}</p>
            <h2 className="card__score">{fmt(over.score)}</h2>
            <dl className="stats">
              <div><dt>Distance</dt><dd>{fmt(over.dist)} m</dd></div>
              <div><dt>Best combo</dt><dd>{fmt(over.bestCombo)}</dd></div>
              <div><dt>Goals</dt><dd>{over.goals}</dd></div>
              <div><dt>Best</dt><dd>{fmt(over.best)}</dd></div>
            </dl>
            <button className="cta" onClick={play}>Go again<kbd>Space</kbd></button>
            <button className="ghost" onClick={menu}>Menu</button>
          </div>
        </div>
      )}
    </>
  )
}
