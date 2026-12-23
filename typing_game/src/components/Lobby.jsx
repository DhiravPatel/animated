import { useState } from 'react';
import { LENGTHS } from '../game/sim.js';
import { Choice, MODES } from './Menu.jsx';

const LOCAL = /^(localhost|127\.|\[::1\])/.test(window.location.host);

export default function Lobby({ room, me, save, update, colors, onStart, onLeave }) {
  const [copied, setCopied] = useState('');
  const host = room.role === 'host';
  const link = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
  const hex = (id) => (colors.find((c) => c.id === id) || colors[0]).hex;
  const copy = async (what, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      setCopied('fail');
    }
    setTimeout(() => setCopied(''), 1800);
  };
  const shown = host ? { length: save.length, mode: save.mode } : room.settings;
  const label = (list, id) => list.find((o) => o.id === id)?.label;
  const busy = room.peer?.status === 'race';

  return (
    <div className="menu">
      <form
        className="panel lobby"
        onSubmit={(e) => {
          e.preventDefault();
          if (host && room.peer && !busy) onStart();
        }}
      >
        <h1 className="logo">{room.error ? 'No room' : 'Your room'}</h1>

        {room.error ? (
          <p className="tagline" role="alert">
            {room.error}
          </p>
        ) : (
          <>
            <div className="code" aria-label={`Room code ${room.code || ''}`}>
              {(room.code || '·····').split('').map((c, i) => (
                <b key={i}>{c}</b>
              ))}
            </div>
            {host && room.code && (
              <>
                <div className="pair">
                  <button type="button" className="ghost" onClick={() => copy('code', room.code)}>
                    {copied === 'code' ? 'Copied' : 'Copy code'}
                  </button>
                  <button type="button" className="ghost" onClick={() => copy('link', link)}>
                    {copied === 'link' ? 'Copied' : 'Copy invite link'}
                  </button>
                </div>
                {copied === 'fail' && <p className="note">Could not copy. Read the code out to your friend instead.</p>}
                {LOCAL && <p className="note">This game is open on localhost, so the invite link only works on this computer. A friend needs the game on a shared address to join.</p>}
              </>
            )}

            <ul className="drivers" aria-live="polite">
              <li>
                <i style={{ background: hex(save.color) }} />
                <b>{me}</b>
                <span>you</span>
              </li>
              <li className={room.peer ? '' : 'empty'}>
                <i style={{ background: room.peer ? hex(room.peer.color) : 'transparent' }} />
                <b>{room.peer ? room.peer.name : host ? (room.code ? 'Waiting for your friend…' : 'Opening the room…') : 'Connecting…'}</b>
                <span>{busy ? 'still racing' : room.peer ? 'here' : ''}</span>
              </li>
            </ul>

            {host ? (
              <>
                <div className="field">
                  <span>Distance</span>
                  <Choice options={LENGTHS} value={save.length} onPick={(id) => update({ length: id })} sub={(o) => o.blurb} />
                </div>
                <div className="field">
                  <span>Text</span>
                  <Choice options={MODES} value={save.mode} onPick={(id) => update({ mode: id })} sub={(o) => o.blurb} />
                </div>
                <button className="go" type="submit" disabled={!room.peer || busy}>
                  Start race
                </button>
              </>
            ) : (
              <p className="tagline">
                {room.peer ? `${room.peer.name} starts the race${shown ? `: ${label(LENGTHS, shown.length)}, ${label(MODES, shown.mode)?.toLowerCase()}` : ''}. Keep your hands on the keys.` : 'Finding the room. This can take a few seconds.'}
              </p>
            )}
          </>
        )}
        <button type="button" className="ghost" onClick={onLeave}>
          {room.error ? 'Back' : 'Leave room'}
        </button>
      </form>
    </div>
  );
}
