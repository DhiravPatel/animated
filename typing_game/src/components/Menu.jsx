import { useState } from 'react';
import { CODE_LENGTH, cleanCode } from '../game/net.js';
import { DIFFICULTIES, LENGTHS } from '../game/sim.js';
import { VEHICLES } from '../game/vehicles.js';

export const MODES = [
  { id: 'words', label: 'Words', blurb: 'lowercase, no punctuation' },
  { id: 'sentences', label: 'Sentences', blurb: 'capitals and punctuation' },
];

const AGAINST = [
  { id: 'computer', label: 'Computer' },
  { id: 'friend', label: 'A friend' },
];

export function Choice({ options, value, onPick, sub }) {
  return (
    <div className="choice" style={{ '--n': options.length }}>
      {options.map((o) => (
        <button key={o.id} type="button" className={o.id === value ? 'on' : ''} onClick={() => onPick(o.id)}>
          <b>{o.label}</b>
          {sub && <small>{sub(o)}</small>}
        </button>
      ))}
    </div>
  );
}

export default function Menu({ save, update, onStart, onHost, onJoin, invite, colors }) {
  const friend = save.against === 'friend';
  const [code, setCode] = useState(invite);
  const [short, setShort] = useState(false);
  const diff = DIFFICULTIES.find((d) => d.id === save.difficulty) || DIFFICULTIES[1];
  return (
    <div className="menu">
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          if (!friend) onStart();
          else if (!code) onHost();
          else if (code.length === CODE_LENGTH) onJoin(code);
          else setShort(true);
        }}
      >
        <h1 className="logo">
          Nitro Keys
        </h1>
        <p className="tagline">Every keystroke is throttle. Two cars, one empty highway.</p>

        <label className="field">
          <span>Driver name</span>
          <input
            autoFocus
            maxLength={14}
            placeholder="Player One"
            value={save.name}
            onChange={(e) => update({ name: e.target.value })}
            spellCheck={false}
            autoComplete="off"
          />
        </label>

        <div className="field">
          <span>Vehicle</span>
          <Choice options={VEHICLES} value={save.vehicle} onPick={(id) => update({ vehicle: id })} sub={(o) => o.blurb} />
        </div>

        <div className="field">
          <span>Paint</span>
          <div className="swatches">
            {colors.map((c) => (
              <button
                key={c.id}
                type="button"
                title={c.label}
                aria-label={c.label}
                className={c.id === save.color ? 'on' : ''}
                style={{ '--c': c.hex }}
                onClick={() => update({ color: c.id })}
              />
            ))}
          </div>
        </div>

        <div className="field">
          <span>Race against</span>
          <Choice options={AGAINST} value={friend ? 'friend' : 'computer'} onPick={(id) => update({ against: id })} />
        </div>

        {friend && (
          <div className="field">
            <span>Room code from your friend</span>
            <input
              className="codein"
              value={code}
              onChange={(e) => {
                setShort(false);
                setCode(cleanCode(e.target.value));
              }}
              placeholder="Leave empty to make a room"
              aria-label="Room code"
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="characters"
            />
            {short && <p className="note">Room codes have {CODE_LENGTH} characters.</p>}
          </div>
        )}

        {!friend && <><div className="field">
          <span>
            Rival <em>{diff.blurb}</em>
          </span>
          <Choice options={DIFFICULTIES} value={save.difficulty} onPick={(id) => update({ difficulty: id })} sub={(o) => `${o.wpm} wpm`} />
        </div>

        <div className="field">
          <span>Distance</span>
          <Choice options={LENGTHS} value={save.length} onPick={(id) => update({ length: id })} sub={(o) => o.blurb} />
        </div>

        <div className="field">
          <span>Text</span>
          <Choice options={MODES} value={save.mode} onPick={(id) => update({ mode: id })} sub={(o) => o.blurb} />
        </div></>}

        <button className="go" type="submit">
          {!friend ? 'Start race' : code ? 'Join room' : 'Create room'} <kbd>Enter</kbd>
        </button>

        <div className="record">
          <div>
            <b>{save.best || '—'}</b>
            <small>best wpm</small>
          </div>
          <div>
            <b>{save.wins}</b>
            <small>wins</small>
          </div>
          <div>
            <b>{save.races}</b>
            <small>races</small>
          </div>
        </div>
      </form>

      <ul className="howto">
        <li>
          <kbd>A–Z</kbd> Correct keys accelerate your car
        </li>
        <li>
          <kbd>Streak</kbd> Clean typing fills the nitro tank
        </li>
        <li>
          <kbd>Enter</kbd> Fire nitro when the tank is full
        </li>
        <li>
          <kbd>Typo</kbd> Costs speed and drains the tank
        </li>
      </ul>
    </div>
  );
}
