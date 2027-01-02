import { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Check } from 'lucide-react';
import { COACH_BADGES, awardDate, changeBadgeAward, readBadgeAwards } from '../pbl/programs/badgeAwards.js';
import { BADGES } from '../pbl/programs/tools/kineticEnergy.js';
import { CAMPUS_ID, campusSummary, cleanCampus, stagesDone } from '../pbl/programs/movingFloor/campusWork.js';
import { WORK_ID, allDone, cleanWork, summary } from '../pbl/programs/movingFloor/work.js';

/** What the learner saved for each stage, from the same rules the learner's own page uses. */
function stageWork(record) {
  const first = cleanWork(record?.tools?.[WORK_ID]);
  const campus = cleanCampus(record?.tools?.[CAMPUS_ID]);
  const finished = new Set([...(allDone(first) ? ['explore'] : []), ...stagesDone(campus)]);
  return (stage) => ({ finished: finished.has(stage), text: stage === 'explore' ? summary(first) : campusSummary(campus, stage) });
}

function failText(err, action) {
  if (err?.code === 'FORBIDDEN') return 'You do not have access to change badges for this learner. Ask your administrator to check your class.';
  if (err?.status === 404 || err?.code === 'NOT_FOUND') return 'Coach badges are not switched on for this site yet. Nothing was changed.';
  if (err?.code === 'UNAUTHENTICATED') return 'Please sign in again. Nothing was changed.';
  return `We could not confirm the badge was ${action === 'award' ? 'awarded' : 'removed'}. Check your connection and try again. Trying twice is safe.`;
}

/** Coach: award or remove the Kinetic Energy badges for one learner. The server checks access every time. */
export function ProgramBadgesPanel({ learnerUid, learnerName, programId, record }) {
  const [load, setLoad] = useState('loading');
  const [awards, setAwards] = useState({});
  const [busy, setBusy] = useState(null);
  const [asking, setAsking] = useState(null);
  const [note, setNote] = useState({ id: null, text: '', bad: false });
  const buttons = useRef({});
  const alive = useRef(true);
  const sending = useRef(false); // state is too slow to stop a double click
  const focusOn = useRef(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const read = useCallback(async () => {
    setLoad('loading');
    try {
      const next = await readBadgeAwards(learnerUid, programId);
      if (!alive.current) return;
      setAwards(next); setLoad('ready');
    } catch (err) {
      if (alive.current) setLoad(err?.code === 'permission-denied' ? 'off' : 'error');
    }
  }, [learnerUid, programId]);
  useEffect(() => { read(); }, [read]);

  const list = COACH_BADGES[programId].map((c) => ({ ...c, ...BADGES.find((b) => b.id === c.id) }));
  const workFor = stageWork(record);
  const own = Array.isArray(record?.badges) ? record.badges : [];

  async function change(b, action) {
    if (sending.current) return;
    sending.current = true;
    setBusy(b.id); setNote({ id: null, text: '', bad: false });
    try {
      const next = await changeBadgeAward({ uid: learnerUid, programId, badgeId: b.id, action });
      if (!alive.current) return;
      setAwards(next);
      setNote({ id: b.id, text: action === 'award' ? `${b.name} awarded to ${learnerName}.` : `${b.name} removed.`, bad: false });
    } catch (err) {
      if (alive.current) setNote({ id: b.id, text: failText(err, action), bad: true });
    } finally {
      sending.current = false;
      if (alive.current) { setBusy(null); close(b.id); }
    }
  }
  // Removing asks once more; keyboard focus goes back to the badge's own button afterwards.
  function close(id) { focusOn.current = id; setAsking(null); }
  useEffect(() => {
    if (busy || asking || !focusOn.current) return;
    buttons.current[focusOn.current]?.focus();
    focusOn.current = null;
  });

  return (
    <section className="cw-badges" aria-labelledby="cw-badges-title">
      <h3 id="cw-badges-title" className="cw-section-title"><Award size={17} aria-hidden="true" /> Kinetic Energy badges</h3>
      {load === 'loading' && <p className="cw-muted" role="status">Loading badges…</p>}
      {load === 'off' && <p className="cw-muted" role="status">Coach badges are not available for this learner yet. They may not be switched on for this site.</p>}
      {load === 'error' && <p className="cw-warning" role="alert">Badges could not be loaded. <button type="button" className="gh-btn gh-btn-sm" onClick={read}>Try again</button></p>}
      {load === 'ready' && <>
        <p className="cw-muted">Check the real work first. You decide, not the app.</p>
        <ul>
          {list.map((b) => {
            const got = awards[b.id], work = workFor(b.stage), working = busy === b.id;
            return (
              <li key={b.id} data-awarded={got ? true : undefined}>
                <span className="cw-badge-icon" aria-hidden="true">{b.icon}</span>
                <div className="cw-badge-body">
                  <strong>{b.name}</strong>
                  <small>Stage {b.no} · {work.finished ? 'All steps marked done in the app' : work.text ? 'Started in the app, not finished' : 'No saved work yet'}</small>
                  <p>{b.condition}</p>
                  {work.text && <details><summary>See saved work<span className="cw-sr"> for {b.name}</span></summary><p className="cw-evidence-body">{work.text}</p></details>}
                  {got && <p className="cw-badge-got"><Check size={15} aria-hidden="true" /> Awarded{awardDate(got) && ` on ${awardDate(got)}`}</p>}
                  {!got && own.includes(b.id) && <p className="cw-muted">The learner already sees this badge from an earlier save.</p>}
                  {asking === b.id ? (
                    <div className="cw-badge-ask" role="group" aria-label={`Remove ${b.name}?`}>
                      <span>Remove this badge?</span>
                      <button type="button" className="gh-btn gh-btn-sm" autoFocus disabled={Boolean(busy)} onClick={() => close(b.id)}>Keep it</button>
                      <button type="button" className="gh-btn gh-btn-sm cw-badge-remove" disabled={Boolean(busy)} onClick={() => change(b, 'remove')}>{working ? 'Removing…' : 'Yes, remove'}</button>
                    </div>
                  ) : (
                    <button type="button" ref={(el) => { buttons.current[b.id] = el; }} className={`gh-btn gh-btn-sm${got ? '' : ' gh-btn-primary'}`} disabled={Boolean(busy)}
                      aria-label={`${got ? 'Remove' : 'Award'} ${b.name}`} onClick={() => { if (!got) { change(b, 'award'); return; } setNote({ id: null, text: '', bad: false }); setAsking(b.id); }}>
                      {working ? 'Saving…' : got ? 'Remove' : 'Award badge'}
                    </button>
                  )}
                  <p role="status" className={note.id === b.id && note.bad ? 'cw-warning' : 'cw-badge-note'}>{note.id === b.id ? note.text : ''}</p>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="cw-muted">Long-Test Engineer is not here. It unlocks by itself in the Stress Test tool.</p>
      </>}
    </section>
  );
}
