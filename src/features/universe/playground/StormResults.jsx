import { damageBand } from './stormModel.js';
import './buildBay.css';

/**
 * Storm results shared by the Build Bay and the planet surface: who is safe,
 * clean water, and each part's damage with the reasons, worst first.
 */
export function StormResults({ storm, note = 'Turn or move parts and the test updates.' }) {
  if (!storm) return null;
  return <>
    {storm.checks ? <ul className="bb-storm-sum" role="status">
      {storm.checks.map((c) => <li key={c.id} className={c.ok ? 'is-ok' : 'is-warn'}><strong>{c.label}{c.ok ? ' ✓' : ''}</strong> {c.detail}</li>)}
    </ul> : storm.scoreLabel === 'Shelter score' ? <ul className="bb-storm-sum" role="status">
      <li className={storm.people.warned ? 'is-ok' : 'is-warn'}>{storm.people.warned ? 'The alarm warned everyone in time.' : 'No alarm: settlers may be caught outside.'}</li>
      <li className={storm.people.allFit ? 'is-ok' : 'is-warn'}>Safe shelter seats: {storm.people.seats} of {storm.people.settlers}</li>
      <li className={storm.water.clean ? 'is-ok' : 'is-warn'}>{storm.water.clean ? 'Drinking water stays clean in the sealed tank.' : 'No sealed tank: drinking water is at risk.'}</li>
    </ul> : <p className="bb-note" role="status">Base score is 100 minus the average damage. Add storm shelter pods to test a shelter.</p>}
    <ol className="bb-storm-list">
      {storm.parts.map((p) => <li key={`${p.x},${p.z}`}>
        <div className="bb-storm-row"><span>{p.name} <span className="bb-storm-cell">row {p.z + 1}, col {p.x + 1}</span></span><strong>{p.damage}% damage</strong></div>
        <div className="bb-storm-bar" aria-hidden="true"><span className={`is-${damageBand(p.damage)}`} style={{ width: `${Math.max(2, p.damage)}%` }} /></div>
        <p className="bb-storm-why">{p.reasons.map((r) => r.replace(/\.$/, '')).join('. ')}.</p>
      </li>)}
    </ol>
    {storm.checks ? <p className="bb-note">Score: {storm.scoreParts.checks} points from the rules above (out of 75) + {storm.scoreParts.parts} for how well the parts came through (out of 25). {note}</p>
    : <p className="bb-note">Wind push grows with speed squared: a {storm.gust} km/h gust pushes {Math.round((storm.gust / 60) ** 2 * 10) / 10}× as hard as a 60 km/h one. Storm damage is to buildings only. {note}</p>}
  </>;
}
