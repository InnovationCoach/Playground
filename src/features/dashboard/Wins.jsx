import { useEffect, useState } from 'react';
import { ArrowRight, BadgeCheck, FolderOpen, Orbit, Rocket, Target } from 'lucide-react';
import { auth } from '../../firebase.js';
import { topWins } from './achievements.js';
import './wins.css';

export const WIN_ICONS = { universe: Orbit, coach: BadgeCheck, project: Rocket, goal: Target, portfolio: FolderOpen };

/**
 * My Universe progress: this device's copy first, then the account's. Loaded on
 * demand so the mission content stays out of the main bundle. `refresh` re-reads
 * it when the learner comes back from My Universe.
 */
export function useUniverseProgress(uid, refresh) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!uid || refresh) return undefined;
    let active = true;
    const show = (value) => { if (active) setResult({ uid, value }); };
    import('../universe/playground/progressSummary.js').then(async (universe) => {
      show(universe.readLocalUniverse(uid));
      if (!active || auth.currentUser?.uid !== uid) return;
      const summary = await universe.readUniverse(uid, auth);
      if (auth.currentUser?.uid === uid) show(summary);
    }).catch(() => { /* leave it out: a missing win is better than a wrong one */ });
    return () => { active = false; };
  }, [uid, refresh]);
  return result?.uid === uid ? result.value : null;
}

export function WinsCard({ wins, max = 3, title = 'Look what you did', empty = null }) {
  const shown = topWins(wins, max);
  if (!shown.length && !empty) return null;
  return <section className="wn-card" aria-label={title}>
    <h3>{title}</h3>
    {shown.length ? <ul>{shown.map((win) => {
      const Icon = WIN_ICONS[win.kind];
      return <li key={win.id}><a href={win.href} data-kind={win.kind}>
        <span className="wn-icon" aria-hidden="true"><Icon size={18} /></span>
        <span className="wn-text"><strong>{win.title}</strong><small>{win.detail}</small></span>
        <ArrowRight className="wn-go" size={15} aria-hidden="true" />
      </a></li>;
    })}</ul> : <p>{empty}</p>}
  </section>;
}
