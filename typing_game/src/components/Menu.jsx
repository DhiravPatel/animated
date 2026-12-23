import { DIFFICULTIES, LENGTHS } from '../game/sim.js';
import { VEHICLES } from '../game/vehicles.js';

const MODES = [
  { id: 'words', label: 'Words', blurb: 'lowercase, no punctuation' },
  { id: 'sentences', label: 'Sentences', blurb: 'capitals and punctuation' },
];

function Choice({ options, value, onPick, sub }) {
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

export default function Menu({ save, update, onStart, colors }) {
  const diff = DIFFICULTIES.find((d) => d.id === save.difficulty) || DIFFICULTIES[1];
  return (
    <div className="menu">
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          onStart();
        }}
      >
        <div className="eyebrow">Type to race</div>
        <h1 className="logo">
          NITRO<span>KEYS</span>
        </h1>
        <p className="tagline">Every keystroke is throttle. Race down Sindhu Bhavan Road, Ahmedabad.</p>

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
        </div>

        <button className="go" type="submit">
          START RACE <kbd>Enter</kbd>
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
