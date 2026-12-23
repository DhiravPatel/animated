const time = (t) => (t == null ? 'DNF' : `${t.toFixed(2)}s`);

export default function Results({ result, best, onAgain, onMenu }) {
  const { won, player: p, bot: b } = result;
  const rows = [
    ['Speed', `${p.wpm} wpm`, `${b.wpm} wpm`],
    ['Time', time(p.time), time(b.time)],
    ['Accuracy', `${p.accuracy}%`, `${b.accuracy}%`],
    ['Top speed', `${p.top} km/h`, `${b.top} km/h`],
    ['Best streak', p.combo, b.combo],
  ];
  const margin = won
    ? b.time == null
      ? `${b.name} still had ${result.behind}% of the track to go`
      : `Won by ${(b.time - p.time).toFixed(2)}s`
    : `Lost by ${result.gap.toFixed(2)}s`;

  return (
    <div className={`results ${won ? 'won' : 'lost'}`}>
      <div className="panel">
        <div className="eyebrow">
          {result.difficulty} rival · {margin}
        </div>
        <h2>{won ? 'VICTORY' : 'DEFEATED'}</h2>
        {result.record && <div className="badge">New personal best · {p.wpm} wpm</div>}

        <table>
          <thead>
            <tr>
              <th />
              <th className="me">{p.name}</th>
              <th className="rival">{b.name}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, a, c]) => (
              <tr key={label}>
                <td>{label}</td>
                <td className="me">{a}</td>
                <td>{c}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="actions">
          <button className="go" type="button" onClick={onAgain}>
            REMATCH <kbd>Enter</kbd>
          </button>
          <button className="ghost" type="button" onClick={onMenu}>
            Garage <kbd>Esc</kbd>
          </button>
        </div>
        <div className="foot">Personal best: {best} wpm</div>
      </div>
    </div>
  );
}
