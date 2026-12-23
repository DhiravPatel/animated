import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { TOPS, BOTTOMS, TYPES, fitTag } from './data.js'
import { garment, peek, photoToGarment } from './garments.js'
import * as sfx from './sound.js'

const Fit3D = lazy(() => import('./Fit3D.jsx'))

const KEY = 'hunting-tooth-v6'
const PITCH = 40 // degrees between neighbouring pieces on a wheel
const TEETH = 54 // 6 teeth per piece
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

const mod = (n, m) => ((n % m) + m) % m
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const settle = (x) => { const c = 1.1; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2) } // ease-out with a small overshoot

function loadState() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} }
}

function gearPath(r, depth) {
  const step = (Math.PI * 2) / TEETH
  let d = ''
  for (let i = 0; i < TEETH; i++) {
    const a = i * step
    const pt = (rad, f) => `${(Math.cos(a + step * f) * rad).toFixed(1)} ${(Math.sin(a + step * f) * rad).toFixed(1)}`
    d += `${i ? 'L' : 'M'}${pt(r - depth, 0)} L${pt(r - depth, 0.22)} L${pt(r + depth, 0.34)} L${pt(r + depth, 0.66)} L${pt(r - depth, 0.78)} `
  }
  return d + 'Z'
}

function Gear({ cx, cy, r, angle }) {
  const depth = Math.max(9, r * 0.022)
  const path = useMemo(() => gearPath(r, depth), [r, depth])
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${angle})`}>
      <path d={path} />
      <circle r={r} className="gear__pitch" />
      <circle r={r - depth * 4.2} />
      <circle r={r * 0.3} />
      {Array.from({ length: 9 }, (_, i) => {
        const a = ((i * PITCH + PITCH / 2 + 90) * Math.PI) / 180
        return <line key={i} x1={Math.cos(a) * r * 0.3} y1={Math.sin(a) * r * 0.3} x2={Math.cos(a) * (r - depth * 4.2)} y2={Math.sin(a) * (r - depth * 4.2)} />
      })}
    </g>
  )
}

export default function App() {
  const saved = useRef(loadState()).current
  const [tops, setTops] = useState(saved.tops || TOPS)
  const [bottoms, setBottoms] = useState(saved.bottoms || BOTTOMS)
  const [dirty, setDirty] = useState(saved.dirty || {})
  const [hold, setHold] = useState({ t: false, b: false })
  const [log, setLog] = useState(saved.log || [])
  const [sound, setSound] = useState(saved.sound ?? true)
  const [tab, setTab] = useState('map')
  const [mode3d, setMode3d] = useState(false)
  const [adding, setAdding] = useState(false)
  const [copied, setCopied] = useState(false)
  const [spinning, setSpinning] = useState(false)
  const [pos, setPos] = useState({ t: saved.t || 0, b: saved.b || 0 })
  const [size, setSize] = useState({ W: 1000, H: 760 })
  const [, setPainted] = useState(0)

  const posRef = useRef(pos)
  const anims = useRef({})
  const raf = useRef(0)
  const stage = useRef(null)
  const live = useRef({})
  live.current = { tops, bottoms, dirty, hold, sound }

  const ti = mod(Math.round(pos.t), tops.length)
  const bi = mod(Math.round(pos.b), bottoms.length)
  const top = tops[ti]
  const bottom = bottoms[bi]
  const today = iso(new Date())

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ tops, bottoms, dirty, log, sound, t: ti, b: bi }))
    } catch { /* storage full (many photos): keep running, just not saved */ }
  }, [tops, bottoms, dirty, log, sound, ti, bi])

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ W: e.contentRect.width, H: e.contentRect.height }))
    ro.observe(stage.current)
    return () => ro.disconnect()
  }, [])

  /* ------------------------------------------------------------ motion */
  const run = useCallback(() => {
    if (raf.current) return
    const frame = (now) => {
      const p = { ...posRef.current }
      let busy = false
      for (const w of ['t', 'b']) {
        const a = anims.current[w]
        if (!a) continue
        const x = Math.min(1, (now - a.start) / a.dur)
        const before = p[w]
        p[w] = a.from + (a.to - a.from) * a.ease(x)
        if (live.current.sound && Math.floor(before + 0.5) !== Math.floor(p[w] + 0.5)) sfx.tick(w === 'b')
        if (x >= 1) {
          p[w] = a.to
          delete anims.current[w]
          if (a.thud && live.current.sound) sfx.land(w === 'b')
        } else busy = true
      }
      posRef.current = p
      setPos(p)
      if (busy) raf.current = requestAnimationFrame(frame)
      else { raf.current = 0; setSpinning(false) }
    }
    raf.current = requestAnimationFrame(frame)
  }, [])

  const animate = useCallback((w, to, dur, ease = settle, thud = true) => {
    anims.current[w] = { from: posRef.current[w], to, dur, ease, thud, start: performance.now() }
    run()
  }, [run])

  const spin = useCallback(() => {
    const { tops, bottoms, dirty, hold } = live.current
    let moved = false
    ;[['t', tops], ['b', bottoms]].forEach(([w, list], n) => {
      if (hold[w] || anims.current[w]) return
      const N = list.length
      const cur = Math.round(posRef.current[w])
      const at = mod(cur, N)
      const clean = list.map((_, i) => i).filter((i) => !dirty[list[i].code])
      if (!clean.length) return
      const pool = clean.length > 1 ? clean.filter((i) => i !== at) : clean
      const pick = pool[Math.floor(Math.random() * pool.length)]
      const steps = mod(pick - at, N) + N * (N < 9 ? 2 : 1)
      animate(w, cur + steps, 1700 + n * 520 + steps * 26)
      moved = true
    })
    if (moved) setSpinning(true)
  }, [animate])

  const goTo = useCallback((w, index, list) => {
    const N = list.length
    const cur = Math.round(posRef.current[w])
    let d = mod(index - mod(cur, N), N)
    if (d > N / 2) d -= N
    if (d) animate(w, cur + d, 520 + Math.abs(d) * 90)
  }, [animate])

  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== 'Space' || /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) return
      e.preventDefault()
      spin()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [spin])

  // scrolling over the movement turns both wheels together, like meshed gears;
  // a held wheel stays put, and they seat on the nearest piece when you stop
  useEffect(() => {
    const el = stage.current
    let timer
    const onWheel = (e) => {
      if (e.target.closest('.bar')) return
      e.preventDefault()
      const raw = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX
      const d = Math.max(-0.45, Math.min(0.45, raw / 260))
      const p = { ...posRef.current }
      for (const w of ['t', 'b']) {
        if (live.current.hold[w]) continue
        delete anims.current[w]
        const before = p[w]
        p[w] += d
        if (live.current.sound && Math.round(before) !== Math.round(p[w])) sfx.tick(w === 'b')
      }
      posRef.current = p
      setPos(p)
      clearTimeout(timer)
      timer = setTimeout(() => {
        for (const w of ['t', 'b']) if (!live.current.hold[w]) animate(w, Math.round(posRef.current[w]), 380)
      }, 130)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => { clearTimeout(timer); el.removeEventListener('wheel', onWheel) }
  }, [animate])

  // only the chosen pair is painted up front; the rest fill in one per tick,
  // nearest neighbours first, so loading never freezes the page
  useEffect(() => {
    const near = (list, at) => list.map((item, i) => [item, Math.min(mod(i - at, list.length), mod(at - i, list.length))])
    const queue = [
      ...near(tops, mod(Math.round(posRef.current.t), tops.length)).map(([i, d]) => [i, true, d]),
      ...near(bottoms, mod(Math.round(posRef.current.b), bottoms.length)).map(([i, d]) => [i, false, d]),
    ].filter(([i, isTop]) => !peek(i, isTop)).sort((a, b) => a[2] - b[2])
    let id
    const next = () => {
      const job = queue.shift()
      if (!job) return
      garment(job[0], job[1])
      setPainted((n) => n + 1)
      id = setTimeout(next, 16)
    }
    id = setTimeout(next, 60)
    return () => clearTimeout(id)
  }, [tops, bottoms])

  // open on the fit named in the link, e.g. #KN-01xTR-01
  useEffect(() => {
    const [a, b] = decodeURIComponent(location.hash.slice(1)).split('x')
    const t = tops.findIndex((i) => i.code === a)
    const bo = bottoms.findIndex((i) => i.code === b)
    if (t >= 0 && bo >= 0) { posRef.current = { t, b: bo }; setPos(posRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ------------------------------------------------------------ layout */
  const L = useMemo(() => {
    const { W, H } = size
    const meet = Math.round(H * 0.42)
    const R = Math.max(H * 0.74, W * 0.42)
    const topH = Math.min(H * 0.32, W * 0.4)
    const botH = Math.min(H * 0.48, W * 0.62)
    return {
      W, H, meet, R, cx: W / 2,
      topH, topW: (topH * 440) / 420, botH, botW: (botH * 360) / 540,
      rTop: R - topH / 2 + topH * 0.035, rBot: R - botH / 2 + botH * 0.03,
    }
  }, [size])

  const fitLayout = useMemo(() => ({
    W: L.W, H: L.H,
    top: { x: L.cx, y: L.meet - L.R + L.rTop, h: L.topH },
    bottom: { x: L.cx, y: L.meet + L.R - L.rBot, h: L.botH },
  }), [L])

  const drag = useRef(null)
  const onDown = (e) => {
    if (e.target.closest('button, .bar')) return
    const r = stage.current.getBoundingClientRect()
    const w = e.clientY - r.top < L.meet ? 't' : 'b'
    if (anims.current[w]) return
    drag.current = { w, x: e.clientX, from: posRef.current[w], moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onMove = (e) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    if (Math.abs(dx) > 4) d.moved = true
    const perPiece = (d.w === 't' ? L.rTop : L.rBot) * ((PITCH * Math.PI) / 180)
    const p = { ...posRef.current, [d.w]: d.from - dx / perPiece }
    if (sound && Math.round(p[d.w]) !== Math.round(posRef.current[d.w])) sfx.tick(d.w === 'b')
    posRef.current = p
    setPos(p)
  }
  const onUp = () => {
    const d = drag.current
    if (!d) return
    drag.current = null
    if (d.moved) animate(d.w, Math.round(posRef.current[d.w]), 320)
  }

  /* ----------------------------------------------------------- actions */
  const worn = useMemo(() => new Set(log.map((e) => `${e.t}x${e.b}`)), [log])
  const todayFit = log.find((e) => e.d === today)
  const fitKey = `${top.code}x${bottom.code}`
  const cleanT = tops.filter((i) => !dirty[i.code]).length
  const cleanB = bottoms.filter((i) => !dirty[i.code]).length
  const dirtyCount = Object.values(dirty).filter(Boolean).length
  const total = tops.length * bottoms.length
  const blocked = dirty[top.code] || dirty[bottom.code]

  const wear = () => {
    if (blocked) return
    setLog((l) => [...l.filter((e) => e.d !== today), { d: today, t: top.code, b: bottom.code }])
    if (sound) sfx.chime()
  }
  const toggleDirty = (code) => setDirty((d) => ({ ...d, [code]: !d[code] }))
  const copy = async () => {
    const url = `${location.origin}${location.pathname}#${fitKey}`
    history.replaceState(null, '', `#${fitKey}`)
    try { await navigator.clipboard.writeText(url) } catch { /* clipboard blocked; the address bar still has it */ }
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  const addItem = (wheel, item) => {
    if (wheel === 't') setTops((l) => [...l, item])
    else setBottoms((l) => [...l, item])
    setAdding(false)
  }

  const week = Array.from({ length: 7 }, (_, n) => {
    const d = new Date()
    d.setDate(d.getDate() - n)
    return { d, entry: log.find((e) => e.d === iso(d)) }
  })
  const now = new Date()

  const wheel = (list, p, isTop) => {
    const N = list.length
    return list.map((item, i) => {
      let off = mod(i - p + N / 2, N) - N / 2
      const angle = off * PITCH
      if (Math.abs(angle) > 108) return null
      const near = Math.min(1, Math.abs(off))
      const selected = Math.abs(off) < 0.5
      const g = selected && !spinning ? garment(item, isTop) : peek(item, isTop)
      const w = isTop ? L.topW : L.botW
      const h = isTop ? L.topH : L.botH
      const transform = isTop
        ? `translate(${L.cx}px, ${L.meet - L.R}px) rotate(${-angle}deg) translate(0, ${L.rTop}px) scale(${1 - near * 0.12})`
        : `translate(${L.cx}px, ${L.meet + L.R}px) rotate(${angle}deg) translate(0, ${-L.rBot}px) scale(${1 - near * 0.12})`
      return (
        <div
          key={item.code}
          className={`piece${selected ? ' is-on' : ''}${dirty[item.code] ? ' is-dirty' : ''}`}
          style={{ transform, zIndex: selected ? (isTop ? 4 : 3) : 1, opacity: mode3d && selected && !spinning ? 0 : 1 - near * 0.36 }}
        >
          {g
            ? <img src={g.url} alt={item.desc} draggable="false" style={{ width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2, filter: `saturate(${1 - near * 0.7}) contrast(${1 - near * 0.22}) brightness(${1 + near * 0.14}) blur(${near * 0.7}px) drop-shadow(0 14px 20px rgba(0, 0, 0, 0.2))` }} />
            : <i className="piece__wait" style={{ width: w * 0.5, height: h * 0.8, marginLeft: -w * 0.25, marginTop: -h * 0.4, background: item.color }} />}
          <span className="piece__code" style={{ top: -h / 2 - 22, opacity: near }}>{item.code}{dirty[item.code] ? ' · DIRTY' : ''}</span>
        </div>
      )
    })
  }

  return (
    <div className="app">
      <header className="head">
        <h1>Hunting Tooth</h1>
        <span className="head__sub">Closet movement</span>
        <span className="head__sum">{tops.length} tops × {bottoms.length} bottoms = {total} fits · <b>Spin for one</b></span>
        <div className="head__actions">
          <button className="btn btn--solid" onClick={() => setAdding(true)}>+ Add clothes</button>
          <button className="btn" disabled={!dirtyCount} onClick={() => setDirty({})}>Laundry done ({dirtyCount})</button>
          <button className="btn" onClick={() => setSound((s) => !s)}>Sound {sound ? 'on' : 'off'}</button>
          <button className="btn btn--link" onClick={copy}>{copied ? 'Copied ✓' : '⛓ Copy link'}</button>
        </div>
      </header>

      <aside className="left">
        <p className="label">{DAYS[now.getDay()]} {now.getDate()} {MONTHS[now.getMonth()]} {now.getFullYear()}</p>
        <div className="count">
          <span className="count__side">Clean fits</span>
          <b>{cleanT * cleanB}</b>
          <i>/{total}</i>
        </div>
        <p className="label">{worn.size} fits worn so far</p>

        <section>
          <h2>Today</h2>
          {todayFit
            ? <p><b>{todayFit.t} × {todayFit.b}</b> logged. Wear it well.</p>
            : <p>Nothing logged yet. Spin, then press Wear today.</p>}
        </section>

        <section>
          <h2>Last seven days</h2>
          <ul className="week">
            {week.map(({ d, entry }, n) => (
              <li key={n} className={n === 0 ? 'is-today' : ''}>
                <span>{n === 0 ? 'Today' : `${DAYS[d.getDay()]} ${d.getDate()}`}</span>
                {entry ? (
                  <button onClick={() => { goTo('t', tops.findIndex((i) => i.code === entry.t), tops); goTo('b', bottoms.findIndex((i) => i.code === entry.b), bottoms) }}>
                    {entry.t} × {entry.b}
                  </button>
                ) : <em>—</em>}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2>How it lands</h2>
          <p><b>Spin</b> stops each wheel on a clean piece picked at random. Nothing is matched for you, so every top can meet every bottom. <b>Hold</b> a wheel to keep its piece and spin only the other. Dirty pieces sit out until <b>Laundry done</b>.</p>
        </section>
        <p className="credit">Placeholder photos from Google Images (resale listings and shops). Not licensed for publishing.</p>
      </aside>

      <main className={`stage${spinning ? ' is-spinning' : ''}`} ref={stage} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <svg className="gears" width={L.W} height={L.H} aria-hidden="true">
          <Gear cx={L.cx} cy={L.meet - L.R} r={L.R} angle={-pos.t * PITCH} />
          <Gear cx={L.cx} cy={L.meet + L.R} r={L.R} angle={pos.b * PITCH + 180 / TEETH} />
        </svg>
        <p className="stage__hint">Spin, scroll or drag a wheel · space bar spins</p>
        {wheel(bottoms, pos.b, false)}
        {wheel(tops, pos.t, true)}
        {mode3d && !spinning && (
          <Suspense fallback={null}><Fit3D top={top} bottom={bottom} layout={fitLayout} /></Suspense>
        )}
        <i className={`mark mark--l${hold.t || hold.b ? ' is-held' : ''}`} style={{ top: L.meet, left: L.cx - L.topW * 0.56 }} />
        <i className={`mark mark--r${hold.t || hold.b ? ' is-held' : ''}`} style={{ top: L.meet, left: L.cx + L.topW * 0.56 }} />

        <div className="bar">
          <button className="spin" onClick={spin} disabled={spinning || (hold.t && hold.b)}>
            <b>Spin</b><span>Space bar</span>
          </button>
          <div className="bar__fit">
            <div className="bar__title">
              <b>{top.code}</b><i>×</i><b>{bottom.code}</b>
              <span>{blocked ? 'In the wash' : fitTag(top, bottom)}</span>
            </div>
            <p><b>{top.code}</b> {top.desc}</p>
            <p><b>{bottom.code}</b> {bottom.desc}</p>
          </div>
          <div className="bar__actions">
            <div>
              <button className={`btn${mode3d ? ' btn--solid' : ''}`} onClick={() => setMode3d((v) => !v)}>3D</button>
              <button className="btn btn--solid" onClick={wear} disabled={blocked || spinning}>
                {todayFit && `${todayFit.t}x${todayFit.b}` === fitKey ? 'Worn today ✓' : 'Wear today'}
              </button>
            </div>
            {[['t', top], ['b', bottom]].map(([w, item]) => (
              <div key={w}>
                <button className={`btn btn--sm${hold[w] ? ' btn--solid' : ''}`} onClick={() => setHold((h) => ({ ...h, [w]: !h[w] }))}>{hold[w] ? 'Held' : 'Hold'}</button>
                <button className={`btn btn--sm${dirty[item.code] ? ' btn--red' : ''}`} onClick={() => toggleDirty(item.code)}>{dirty[item.code] ? 'Dirty' : 'Mark dirty'}</button>
              </div>
            ))}
          </div>
        </div>
      </main>

      <aside className="right">
        <nav className="tabs">
          <button className={tab === 'map' ? 'is-on' : ''} onClick={() => setTab('map')}>Wear map</button>
          <button className={tab === 'closet' ? 'is-on' : ''} onClick={() => setTab('closet')}>Closet · {tops.length + bottoms.length}</button>
        </nav>

        {tab === 'map' ? (
          <>
            <p className="label"><b>{worn.size}</b> of {total} fits worn</p>
            <div className="map" style={{ gridTemplateColumns: `4.6em repeat(${bottoms.length}, 1fr)` }}>
              <span />
              {bottoms.map((b, j) => <span key={b.code} className={`map__col${j === bi ? ' is-on' : ''}`}>{b.code}</span>)}
              {tops.map((t, i) => [
                <span key={t.code} className={`map__row${i === ti ? ' is-on' : ''}`}>{t.code}</span>,
                ...bottoms.map((b, j) => {
                  const k = `${t.code}x${b.code}`
                  const isToday = todayFit && `${todayFit.t}x${todayFit.b}` === k
                  return (
                    <button
                      key={k}
                      title={`${t.code} × ${b.code}`}
                      className={`chip${i === ti && j === bi ? ' is-on' : ''}${worn.has(k) ? ' is-worn' : ''}${isToday ? ' is-today' : ''}${dirty[t.code] || dirty[b.code] ? ' is-dirty' : ''}`}
                      style={{ background: `linear-gradient(${t.color} 50%, ${b.color} 50%)` }}
                      onClick={() => { goTo('t', i, tops); goTo('b', j, bottoms) }}
                    />
                  )
                }),
              ])}
            </div>
            <p className="note">Rows are tops, columns are bottoms. Each chip shows the two colours together; press one to bring it to the wheels.</p>
            <p className="legend"><i className="lg lg--worn" />worn <i className="lg lg--today" />today <i className="lg lg--on" />on the wheels</p>
          </>
        ) : (
          <ul className="closet">
            {[['t', tops], ['b', bottoms]].map(([w, list]) => list.map((item, i) => (
              <li key={item.code} className={dirty[item.code] ? 'is-dirty' : ''}>
                <button className="closet__go" onClick={() => goTo(w, i, list)}>
                  <i style={{ background: item.color }} />
                  <b>{item.code}</b>
                  <span>{item.desc}</span>
                </button>
                <button className="closet__wash" onClick={() => toggleDirty(item.code)}>{dirty[item.code] ? 'Dirty' : 'Clean'}</button>
              </li>
            )))}
          </ul>
        )}
      </aside>

      {adding && <AddDialog tops={tops} bottoms={bottoms} onAdd={addItem} onClose={() => setAdding(false)} />}
    </div>
  )
}

function AddDialog({ tops, bottoms, onAdd, onClose }) {
  const [wheel, setWheel] = useState('t')
  const [type, setType] = useState('tee')
  const [color, setColor] = useState('#6b7a4c')
  const [desc, setDesc] = useState('')
  const types = TYPES[wheel]
  const prefix = types.find((t) => t[0] === type)?.[2] || types[0][2]
  const used = new Set([...tops, ...bottoms].map((i) => i.code))
  let n = 1
  while (used.has(`${prefix}-${String(n).padStart(2, '0')}`)) n++
  const code = `${prefix}-${String(n).padStart(2, '0')}`
  const label = types.find((t) => t[0] === type)?.[1] || ''
  const [photo, setPhoto] = useState(null)
  const [cutout, setCutout] = useState(true)
  const [file, setFile] = useState(null)
  const preview = photo ? { url: photo } : garment({ type, color }, wheel === 't')

  useEffect(() => {
    if (!file) { setPhoto(null); return }
    let live = true
    photoToGarment(file, wheel === 't', cutout).then((res) => {
      if (!live) return
      setPhoto(res.photo)
      setColor(res.color)
    }).catch(() => live && setPhoto(null))
    return () => { live = false }
  }, [file, wheel, cutout])

  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])

  const submit = (e) => {
    e.preventDefault()
    onAdd(wheel, { code, type, color, desc: desc.trim() || label, ...(photo ? { photo } : {}) })
  }

  return (
    <div className="veil" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="dialog" onSubmit={submit}>
        <h2>Add clothes <span>{code}</span></h2>
        <img src={preview.url} alt="" />
        <div className="seg">
          {[['t', 'Top'], ['b', 'Bottom']].map(([w, name]) => (
            <button type="button" key={w} className={wheel === w ? 'is-on' : ''} onClick={() => { setWheel(w); setType(TYPES[w][0][0]) }}>{name}</button>
          ))}
        </div>
        <label>Kind
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {types.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label>Photo
          <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0] || null)} />
        </label>
        {file && (
          <label className="check"><span>Remove plain background</span>
            <input type="checkbox" checked={cutout} onChange={(e) => setCutout(e.target.checked)} />
          </label>
        )}
        <label>Colour <input type="color" value={color} onChange={(e) => setColor(e.target.value)} /></label>
        <label>Description <input type="text" value={desc} maxLength={48} placeholder={`${label}, colour`} onChange={(e) => setDesc(e.target.value)} autoFocus /></label>
        <div className="dialog__row">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn--solid">Add to closet</button>
        </div>
      </form>
    </div>
  )
}
