import { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import { awardDate, hasCoachBadges, readBadgeAwards } from './badgeAwards.js';

const NONE = {};

/** The learner's coach awards for one program. A failed read shows nothing, so the page never breaks. */
export function useBadgeAwards(uid, programId) {
  const key = uid && hasCoachBadges(programId) ? `${uid}/${programId}` : null;
  const [state, setState] = useState({ key: null, awards: NONE });
  useEffect(() => {
    if (!key) return undefined;
    let cancelled = false;
    readBadgeAwards(uid, programId).then((awards) => { if (!cancelled) setState({ key, awards }); }).catch(() => {});
    return () => { cancelled = true; };
  }, [key, uid, programId]);
  return key && state.key === key ? state.awards : NONE;
}

/** Says "new" once on this device for each award. */
export function useAwardNews(uid, programId, awards, badges, onNew) {
  const ids = Object.keys(awards).sort().join(',');
  useEffect(() => {
    if (!ids) return;
    const key = `hearisland.badgeAwardsSeen.v1:${uid}:${programId}`;
    let seen = [];
    try { seen = JSON.parse(localStorage.getItem(key)) || []; } catch { /* first visit */ }
    const fresh = badges.filter((b) => awards[b.id] && !seen.includes(b.id));
    if (!fresh.length) return;
    try { localStorage.setItem(key, JSON.stringify(ids.split(','))); } catch { return; }
    onNew(fresh);
  }, [uid, programId, ids]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function CoachAwards({ awards, badges }) {
  const mine = badges.filter((b) => awards[b.id]);
  if (!mine.length) return null;
  return (
    <section className="gh-card pg-awards" aria-labelledby="pg-awards-title">
      <h2 id="pg-awards-title"><Award size={18} aria-hidden="true" />Badges from your coach</h2>
      <ul>
        {mine.map((b) => (
          <li key={b.id}>
            <span className="pg-award-icon" aria-hidden="true">{b.icon}</span>
            <span><strong>{b.name}</strong>{awardDate(awards[b.id]) && <small>{awardDate(awards[b.id])}</small>}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
