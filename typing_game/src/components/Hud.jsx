import { KMH, NITRO_TIME, accuracyOf, wpmOf } from '../game/sim.js';

const MAX_KMH = 360;
const ARC = 2 * Math.PI * 52 * 0.75; // 270 degree gauge

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = (t % 60).toFixed(1).padStart(4, '0');
  return `${m}:${s}`;
}

export default function Hud({ race, chat, onQuit }) {
  const { player: p, bot: b, text, i } = race;
  const pct = (r) => Math.min(100, (r.pos / race.trackLen) * 100);
  const kmh = Math.round(p.vel * KMH);
  const boosting = p.nitro > 0;
  const ready = p.charge >= 1 && !boosting;
  const leading = p.pos >= b.pos;
  const missed = performance.now() - race.missAt < 220;
  const start = Math.max(0, i - 36);
  const counting = race.phase === 'countdown';
  const count = Math.min(3, Math.ceil(race.countdown));
  const showGo = race.phase === 'racing' && race.t < 0.9;
  const gapM = Math.round(Math.abs(p.pos - b.pos));

  const waiting = race.remote && p.finish != null && race.phase === 'racing';
  return (
    <div className={`hud${boosting ? ' boosting' : ''}`}>
      <header className="topbar">
        <div className={`place ${leading ? 'first' : 'second'}`}>
          <b>{leading ? '1' : '2'}</b>
          <sup>{leading ? 'ST' : 'ND'}</sup>
          <small>
            {leading ? '+' : '-'}
            {gapM} m
          </small>
        </div>
        <div className="progress">
          <div className="rail">
            <i className="fill me" style={{ width: `${pct(p)}%` }} />
            <span className="pin rival" style={{ left: `${pct(b)}%` }}>
              <em>{b.name}</em>
            </span>
            <span className="pin me" style={{ left: `${pct(p)}%` }}>
              <em>{p.name}</em>
            </span>
            <span className="flag" />
          </div>
        </div>
        <div className="clock">
          <b>{fmtTime(race.t)}</b>
          <button type="button" tabIndex={-1} onClick={onQuit}>
            ESC · quit
          </button>
        </div>
      </header>

      {counting && race.countdown <= 3 && (
        <div className="count" key={count}>
          {count}
        </div>
      )}
      {showGo && <div className="count go">GO!</div>}
      {b.left && b.finish == null && p.finish == null && <div className="banner">{b.name} left the race. Finish it to take the win.</div>}
      {waiting && <div className="banner">Checking the finish…</div>}
      {b.finish != null && p.finish == null && <div className="banner">{b.name} finished — bring it home!</div>}

      <aside className="rivalbox">
        <div className="who">
          <i />
          {b.name}
        </div>
        <div className="nums">
          <span>
            <b>{wpmOf(b, race.t)}</b> wpm
          </span>
          <span>
            <b>{Math.round(b.vel * KMH)}</b> km/h
          </span>
        </div>
        {chat && (
          <div className="bubble" key={chat.id}>
            {chat.text}
          </div>
        )}
      </aside>

      <footer className="dash">
        <div className="gauge">
          <svg viewBox="0 0 120 120">
            <circle className="bg" cx="60" cy="60" r="52" strokeDasharray={`${ARC} 999`} />
            <circle className="val" cx="60" cy="60" r="52" strokeDasharray={`${ARC * Math.min(1, kmh / MAX_KMH)} 999`} />
          </svg>
          <div className="read">
            <b>{kmh}</b>
            <small>km/h</small>
          </div>
        </div>

        <div className="deck">
          <div className={`tape${missed ? ' miss' : ''}`}>
            <div className="strip" style={{ transform: `translateX(calc(${-i}ch - 0.5ch))` }}>
              <span className="done" style={{ paddingLeft: `${start}ch` }}>
                {text.slice(start, i)}
              </span>
              <span className="cur">{text[i]}</span>
              <span className="todo">{text.slice(i + 1, i + 60)}</span>
            </div>
            <div className="needle" />
          </div>
          <div className="meters">
            <div className={`nitro${ready ? ' ready' : ''}${boosting ? ' firing' : ''}`}>
              <label>NITRO</label>
              <div className="tank">
                <i style={{ width: `${(boosting ? p.nitro / NITRO_TIME : p.charge) * 100}%` }} />
              </div>
              <span className="hint">{boosting ? 'BOOSTING' : ready ? 'PRESS ENTER' : 'type clean to fill'}</span>
            </div>
            <div className="stats">
              <span>
                <b>{wpmOf(p, race.t)}</b> wpm
              </span>
              <span>
                <b>{accuracyOf(p)}</b>% acc
              </span>
              <span className={p.combo >= 20 ? 'hot' : ''}>
                <b>{p.combo}</b> streak
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
