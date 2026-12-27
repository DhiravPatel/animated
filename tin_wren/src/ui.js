// Everything written on top of the picture.
import { input, words, say } from './input.js'
import { H, WON } from './sim/sim.js'
import { HZ } from './sim/tune.js'
import { LEVELS, WORLDS } from './levels/index.js'
import { save, keep, feathersOf, allFeathers } from './store.js'
import { play } from './sound.js'
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
export const clock = t => { if (t === undefined || t === null) return '–'; const d = Math.floor(t * 10 + 1e-6); return `${Math.floor(d / 600)}:${(d % 600 / 10).toFixed(1).padStart(4, '0')}` }
const KEY = '<svg viewBox="0 0 34 34" aria-hidden="true"><path fill-rule="evenodd" d="M10 2.500a7 7 0 0 1 7 5.200 7 7 0 1 1 2.600 7.900V31.500h-5.200V15.600A7 7 0 1 1 10 2.500zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm14 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>'
const FEATHER = '<svg viewBox="0 0 30 30" aria-hidden="true"><path d="M3 27 9.500 20.500M9 21C5.500 13 11 4 27 3c-.5 14-8 21-18 18zM9.500 20.500 21 9M13 17l-.5-6M16.500 13.500l6 .3" /></svg>'
const RUBY = '<svg viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="13" fill="#b28d4c"/><circle cx="15" cy="15" r="13" fill="none" stroke="#6d5327" stroke-width="1.500"/><circle cx="15" cy="15" r="9" fill="#84172a"/><path d="M8.500 12.500A7 7 0 0 1 15 8" fill="none" stroke="#f0b9b6" stroke-width="1.800" stroke-linecap="round"/><circle cx="15" cy="15" r="2.600" fill="#2c070d"/></svg>'
const app = $('#app'); app.innerHTML = `
<div id="hud" hidden>
  <div class="left"><div class="keys" role="img" aria-label="Winds left"></div><div class="gems">${RUBY}<b>0</b><i></i></div><div class="plumes">${FEATHER.repeat(3)}</div></div>
  <div class="right"><time></time><button class="halt" aria-label="Pause"><svg viewBox="0 0 24 24"><path d="M7 5v14M17 5v14"/></svg></button></div>
  <svg id="coil" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="17"/><circle class="fill" cx="22" cy="22" r="17" pathLength="100"/></svg>
  <div id="boss" hidden><span>The Cuckoo</span><div></div></div><p id="call"></p></div>
<div id="pad" hidden><div class="run"><button data-k="1" tabindex="-1" aria-label="Left"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button data-k="2" tabindex="-1" aria-label="Right"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div><div class="act"><button data-k="16" tabindex="-1">Dive</button><button data-k="8" tabindex="-1">Peck</button><button data-k="4" class="big" tabindex="-1">Jump</button></div></div>
<section id="title" hidden><div class="mark"><h1>Tin Wren</h1><p>A small wind-up bird, a stopped clock, and a whole house to cross.</p></div><nav><button data-go="start" class="lead"></button><button data-go="map">Choose an hour</button><button data-go="paint">Paint box</button><button data-go="settings">Settings</button><button data-go="credits">Credits</button></nav></section>
<section id="map" hidden><div class="hours"></div><aside><p class="where"></p><h2></h2><p class="line"></p><ul class="medals"></ul><div class="row"><button data-go="enter" class="lead">Set off</button><button data-go="title">Back</button></div></aside></section>
<section id="paint" hidden><aside class="card"><h2>Paint box</h2><p class="line">Tin feathers are hidden three to a level. Each colour needs a few.</p><ul class="paints"></ul><div class="row"><button data-go="title" class="lead">Done</button></div></aside></section>
<section id="story" hidden><p></p><button data-go="skip">Skip</button></section>
<section id="done" class="sheet" hidden><div class="card"><p class="where"></p><h2></h2><ul class="medals"></ul><dl></dl><p class="news"></p><div class="row"><button data-go="next" class="lead">Next</button><button data-go="retry">Again</button><button data-go="map">Choose an hour</button></div></div></section>
<section id="pause" class="sheet" hidden><div class="card"><h2>Paused</h2><p class="line"></p><div class="col"><button data-go="resume" class="lead">Carry on</button><button data-go="post">Back to the last winding post</button><button data-go="retry">Start this level again</button><button data-go="settings">Settings</button><button data-go="map">Choose another hour</button></div></div></section>
<section id="settings" class="sheet" hidden><div class="card"><h2>Settings</h2><label>Sounds<input type="range" min="0" max="1" step=".05" data-set="sound"></label><label>Music<input type="range" min="0" max="1" step=".05" data-set="music"></label><label>Picture<select data-set="quality"><option value="auto">Automatic</option><option value="high">Sharpest</option><option value="low">Lightest</option></select></label><label>Shake the picture on knocks<input type="checkbox" data-set="shake"></label><label>Show the time<input type="checkbox" data-set="timer"></label><label>Race a ghost of my best run<input type="checkbox" data-set="ghost"></label><label>Gentle play: five dents, not three<input type="checkbox" data-set="easy"></label><div class="how"></div><div class="row"><button data-go="close" class="lead">Done</button><button data-go="wipe" class="quiet">Forget my progress</button></div></div></section>
<section id="credits" class="sheet" hidden><div class="card long"><h2>Credits</h2><div class="roll"></div><div class="row"><button data-go="close" class="lead">Done</button></div></div></section>
<section id="turn" hidden><p>Turn your phone sideways for a wider view.</p></section>
<div id="load" hidden><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54"/><g class="ticks">${Array.from({ length: 12 }, (_, i) => `<path d="M60 11v${i % 3 ? 5 : 10}" transform="rotate(${i * 30} 60 60)"/>`).join('')}</g><path class="hand" d="M60 66V20"/><circle class="hub" cx="60" cy="60" r="3.500"/></svg><p></p></div>`

const hud = $('#hud'), keysEl = $('.keys', hud), gems = $('.gems b', hud), total = $('.gems i', hud), plumes = $$('.plumes svg', hud), time = $('time', hud), coil = $('#coil'), arc = $('.fill', coil), live = $('#live'), call = $('#call')
export const ui = { goes: {}, stage: null, visit: null, open: null, stack: [] }
const was = {}
const put = (k, v, f) => { if (was[k] !== v) { was[k] = v; f(v) } }
const flick = (el, c, ms = 500) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); clearTimeout(el['t' + c]); el['t' + c] = setTimeout(() => el.classList.remove(c), ms) }
export function speak(t, ms = 2200) { call.textContent = t; live.textContent = t; flick(call, 'on', ms) }
Object.assign(ui, {
  hud(S, sim, level) {
    put('n', sim.dents, n => { keysEl.innerHTML = KEY.repeat(n) }); put('d', S[H.DENTS] + '/' + sim.dents, () => $$('svg', keysEl).forEach((e, i) => e.classList.toggle('off', i >= sim.dents - S[H.DENTS])))
    put('g', sim.got, v => { gems.textContent = v }); put('t', level.total, v => { total.textContent = ' / ' + v }); put('f', S[H.FEATHERS], v => plumes.forEach((e, i) => e.classList.toggle('has', !!(v >> i & 1)))); put('fn', level.feathers, n => plumes.forEach((e, i) => { e.style.display = i < n ? '' : 'none' }))
    put('s', save.set.timer ? clock(Math.floor(S[H.TIME] / 12) / 10) : '', v => { time.textContent = v })
    const c = S[H.CHARGE], show = c < .985 && S[H.MODE] !== WON; put('cs', show, v => coil.classList.toggle('on', v)); if (show && ui.visit) { const [x, y] = ui.visit.now, p = ui.stage.spot(x, y + 1.95); coil.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)`; arc.style.strokeDashoffset = (100 - c * 100).toFixed(1); put('low', c < .3, v => coil.classList.toggle('low', v)) } },
  dent() { flick(hud, 'hurt', 420) }, quiet() { call.classList.remove('on') }, wink() { flick($('#shade'), 'wink', 420) }, jewel() { flick($('.gems', hud), 'pop', 160) }, feather(n) { flick(plumes[n], 'pop', 900); speak('A tin feather') }, mended() { speak('One dent hammered out') }, spent() { speak('Run down') }, woken(post) { speak(post ? 'Wound up again at the last post' : 'Wound up again') }, held() { speak('Not while the Cuckoo is up') }, post() { speak('Wound up. You will start again from here') }, wet() { speak('Wet spring: no wings for a moment', 1500) },
  boss(n) { const b = $('#boss'); b.hidden = n === null; if (n === null) return; $('div', b).innerHTML = Array.from({ length: 6 }, (_, i) => `<i class="${i < n ? '' : 'out'}"></i>`).join(''); b.setAttribute('aria-label', `The Cuckoo, ${n} of 6 left`); if (!n) setTimeout(() => { b.hidden = true }, 1500) },
  finished(r, news) { ui.goes.finished?.(r, news) },
  reset() { for (const k in was) delete was[k]; $('#boss').hidden = true; call.classList.remove('on') },
})

// screens
const screens = ['title', 'map', 'paint', 'story', 'done', 'pause', 'settings', 'credits']
export function show(name, o = {}) { if (o.over) ui.stack.push([ui.open, document.activeElement]); else ui.stack.length = 0; for (const s of screens) { const e = $('#' + s); e.hidden = s !== name && !(o.over && s === ui.open && s !== 'pause'); e.inert = s !== name } ui.open = name; if (name) { const b = $('.lead', $('#' + name)) ?? $('button', $('#' + name)); b?.focus({ preventScroll: true }) } }
export function back() { const p = ui.stack.pop(); if (!p) return false; for (const s of screens) { const e = $('#' + s); e.hidden = s !== p[0]; e.inert = s !== p[0] } ui.open = p[0]; p[1]?.focus?.({ preventScroll: true }); return true }
export const load = (on, text = '') => { const l = $('#load'); l.hidden = !on; if (on) { $('p', l).textContent = text; $('.hand', l).style.transform = 'rotate(0deg)' } }
export const loadTo = p => { $('#load .hand').style.transform = `rotate(${Math.round(p * 360)}deg)` }
export const shut = (on, ms = 420) => new Promise(r => { const s = $('#shade'); s.style.transitionDuration = ms + 'ms'; s.classList.toggle('on', on); setTimeout(r, ms + 20) })

app.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.classList.contains('halt')) { ui.goes.pause?.(); return } if (b.dataset.go) { play(/title|close|back|resume/.test(b.dataset.go) ? 'ui_back' : 'ui_pick'); ui.goes[b.dataset.go]?.(b) } if (b.dataset.hour) ui.goes.hour?.(+b.dataset.hour); if (b.dataset.paint) ui.goes.coat?.(b.dataset.paint) })
$('.halt').addEventListener('touchstart', e => { e.preventDefault(); ui.goes.pause?.() }, { passive: false }) // a second finger never makes a click
app.addEventListener('focusin', e => { if (e.target.dataset?.hour && input.kind !== 'touch' && e.target.matches(':focus-visible')) ui.goes.peek?.(+e.target.dataset.hour) })
// arrows and the stick move between things by where they are on the screen
export function nav(dx, dy) { const s = ui.open && $('#' + ui.open); if (!s) return; const a = document.activeElement; if (a?.matches?.('input[type=range]') && dx && s.contains(a)) { a.value = +a.value + dx * +a.step; a.dispatchEvent(new Event('input', { bubbles: true })); return } if (a?.matches?.('select') && dx && s.contains(a)) { a.selectedIndex = Math.max(0, Math.min(a.options.length - 1, a.selectedIndex + dx)); a.dispatchEvent(new Event('input', { bubbles: true })); return }
  if (ui.open === 'map' && ui.goes.turn?.(dx, dy)) return
  if (s.id === 'credits' && dy) { const c = $('.card', s), end = c.scrollTop + c.clientHeight >= c.scrollHeight - 3; c.scrollBy({ top: dy * 140 }); if (dy > 0 && end) $('[data-go=close]', s).focus({ preventScroll: true }); return }
  const list = $$('button:not(:disabled), input, select, a[href]', s).filter(e => e.offsetParent); if (!s.contains(a) || a === document.body) return list[0]?.focus(); if (s.id === 'settings' && dy) { const e = list[list.indexOf(a) + dy]; if (e) { e.focus(); play('ui_move') } return } const r = a.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; let best = 1e9, to = null
  for (const e of list) { if (e === a) continue; const q = e.getBoundingClientRect(), u = q.left + q.width / 2 - x, v = q.top + q.height / 2 - y, f = u * dx + v * dy, gap = dy ? Math.max(0, q.left - r.right, r.left - q.right) : Math.max(0, q.top - r.bottom, r.top - q.bottom), side = Math.abs(u * dy) + Math.abs(v * dx); if (f < 6) continue; const d = f + gap * 2.2 + side * .15; if (d < best) { best = d; to = e } } if (to) { to.focus(); play('ui_move') } }
export const press = () => { const a = document.activeElement; if (a?.matches?.('input[type=checkbox]')) a.click(); else if (a?.matches?.('button, a')) a.click() }

// medals: over the finish, on time, every jewel, not a dent
export const medals = (id, d = save.levels[id]) => { const f = feathersOf(id); return [['Finished', !!d?.done], [`Under ${clock(PAR[id]).replace(/\.0$/, '')}`, !!d?.quick], ['Nine jewels in ten', !!d?.rich], ['Not a dent', !!d?.clean], [`Feathers ${f} of 3`, f >= 3]] }
export const PAR = {}
const medalList = (el, id, d) => { el.innerHTML = medals(id, d).map(([t, on]) => `<li class="${on ? 'on' : ''}">${t}</li>`).join('') }
export const isOpen = i => i === 0 || !!save.levels[LEVELS[i - 1].id]?.done
export function hours() { const h = $('.hours'); h.innerHTML = LEVELS.map((l, i) => `<button data-hour="${i}" ${isOpen(i) ? '' : 'aria-disabled="true"'} class="${save.levels[l.id]?.done ? 'done' : ''}" aria-label="${l.n ? 'Hour ' + l.n + ', ' : ''}${l.name}${isOpen(i) ? '' : ', locked'}"></button>`).join('') }
export function caption(i) { const l = LEVELS[i], m = $('#map'), open = isOpen(i), d = save.levels[l.id]; $('.where', m).textContent = WORLDS[l.world] + (l.n ? ' · ' + l.n : ''); $('h2', m).textContent = l.name; $('.line', m).textContent = open ? l.line : 'Locked. Finish the hour before it.'; medalList($('.medals', m), l.id); if (d?.time) $('.medals', m).insertAdjacentHTML('beforeend', `<li class="time">Best time ${clock(d.time)}</li>`); $('[data-go=enter]', m).disabled = !open; $$('.hours button').forEach((b, k) => b.classList.toggle('now', k === i)) }
export function result(r, news, last) { const s = $('#done'), l = LEVELS.find(q => q.id === r.id); $('.where', s).textContent = WORLDS[l.world]; $('h2', s).textContent = l.name; medalList($('.medals', s), r.id); $('dl', s).innerHTML = `<div><dt>Time</dt><dd>${clock(r.time)}</dd></div><div><dt>Jewels</dt><dd>${r.jewels} / ${r.total}</dd></div><div><dt>Dents</dt><dd>${r.dents + r.falls}</dd></div>`; $('.news', s).textContent = news; $('[data-go=next]', s).textContent = last ? 'The end' : 'Next'; show('done')
  const n = $('[data-go=next]', s); n.disabled = true; setTimeout(() => { n.disabled = false; const a = document.activeElement; if (ui.open === 'done' && (!a || a === document.body || a === n)) n.focus({ preventScroll: true }) }, 700) } // whoever is still tapping jump should see the results first
export const NEED = { wren: 0, robin: 4, kingfisher: 9, goldfinch: 16, bullfinch: 24, tin: 34 }
const NAMES = { wren: 'Wren', robin: 'Robin', kingfisher: 'Kingfisher', goldfinch: 'Goldfinch', bullfinch: 'Bullfinch', tin: 'Bare tin' }
export function paints() { const have = allFeathers(); $('.paints').innerHTML = Object.keys(NEED).map(k => `<li><button data-paint="${k}" ${have >= NEED[k] ? '' : 'disabled'} aria-pressed="${save.paint === k}"><span class="dab ${k}"></span>${NAMES[k]}<em>${have >= NEED[k] ? (save.paint === k ? 'on her now' : '') : `${NEED[k]} feathers`}</em></button></li>`).join(''); $('#paint .line').textContent = `Tin feathers are hidden three to a level. You have ${have}.` }
export const how = () => { const s = say[input.kind]; const t = input.kind === 'touch' ? 'Run with the arrows on the left. Tap Jump, tap it again in the air to flap, and hold it to glide. Peck opens boxes and turns screws. Dive, in the air, opens boxes and stuns beetles.' : `Run with ${s.move}. Jump with ${s.jump}, press it again in the air to flap, and hold it to glide. Peck with ${s.peck}. Dive with ${s.dive} in the air: it opens boxes and stuns beetles.`; $('.how').textContent = t; $('#pause .line').textContent = t }
for (const e of $$('[data-set]')) { const k = e.dataset.set; if (e.type === 'checkbox') e.checked = save.set[k]; else e.value = save.set[k]; e.addEventListener('input', () => { save.set[k] = e.type === 'checkbox' ? e.checked : e.type === 'range' ? +e.value : e.value; keep(); ui.goes.set?.(k) }) }
export { hud as hudEl, words }
