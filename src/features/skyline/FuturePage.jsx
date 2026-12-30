/**
 * Future, the seven Future Skills as a map, bright where the learner
 * has added work in the stages that practise that skill. It counts pieces of work and
 * nothing else: never a level, a score or a judgement, which belong to the coach.
 * The full explanation of each skill follows below, unchanged.
 */
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Brain, Cpu, FileText, HeartHandshake, Lightbulb, Megaphone, Mountain, RefreshCw, ShieldCheck } from 'lucide-react';
import { hrefFor } from '../../app/routes.js';
import { loadSignals } from '../dashboard/dashboardModel.js';
import { scatterStars } from '../dashboard/DashboardScenes.jsx';
import { deviceStorage, readCloudProject, useDashboardPrefs } from '../dashboard/dashboardStore.js';
import { newerProject } from '../dashboard/useNextAction.js';
import { SKILLS } from '../futureSkills/content.js';
import { FutureSkillsPage } from '../futureSkills/FutureSkillsPage.jsx';
import '../lowerSecondary/lowerSecondary.css';
import { PHASES } from '../pbl/content/pblModel.js';
import { usePersonalization } from '../personalization/usePersonalization.js';
import { skillWork } from './skylineModel.js';
import { useSkylineText } from './skylineText.js';
import './skyline.css';
import './skylinePages.css';
import './skylineDark.css';

const ICONS = { Brain, Lightbulb, Cpu, Megaphone, HeartHandshake, Mountain, ShieldCheck };
const stageName = (id) => PHASES.find((p) => p.id === id)?.title || id;
const DUST = scatterStars(110, 7);
const SHOWN = 4;
/** Seven places around the middle of the map, in percent. */
const AT = SKILLS.map((_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / SKILLS.length; return { x: 50 + 38.4 * Math.cos(a), y: 47.5 + 35 * Math.sin(a) }; });

/** The term project, from this device or the account, whichever is newer. */
function useTermProject(uid) {
  const [local] = useState(() => loadSignals(uid, deviceStorage()).project);
  const [state, setState] = useState({ loading: true, failed: false, cloud: null });
  const [again, setAgain] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, failed: false }));
    readCloudProject(uid).then((cloud) => { if (live) setState({ loading: false, failed: false, cloud }); })
      .catch(() => { if (live) setState((s) => ({ ...s, loading: false, failed: true })); });
    return () => { live = false; };
  }, [uid, again]);
  return { ...state, project: newerProject(local, state.cloud), retry: () => setAgain((n) => n + 1) };
}

function Detail({ skill, work, waiting, onWhy }) {
  const x = useSkylineText();
  const stages = skill.phases.map(stageName);
  return <div className="sky-skill" id="sky-skill">
    <h2>{skill.name}</h2>
    <p>{skill.tagline}</p>
    <p className="sky-soft">{x('practise', { stages: stages.length > 1 ? x('and', { list: stages.slice(0, -1).join(', '), last: stages.at(-1) }) : stages[0] })}</p>
    <div className="sky-skill-work"><h3>{x('fromStages')}</h3>
      {work.length ? <ul>{work.slice(0, SHOWN).map((w) => <li key={w.id}><a className="sky-link" href={w.href}><FileText size={20} aria-hidden="true" />{w.title}</a></li>)}{work.length > SHOWN && <li className="sky-soft">{x('morePieces', { n: work.length - SHOWN })}</li>}</ul>
        : <p>{waiting ? x('workLoading') : x('noneYet', { stage: stages[0] })}</p>}
    </div>
    <a className="ls-primary" href={hrefFor.pbl('portfolio')}>{x(work.length ? 'addMore' : 'goProject')}<ArrowRight size={20} aria-hidden="true" /></a>
    <button type="button" className="sky-link" onClick={onWhy}>{x('whyMatters')}<ArrowRight size={18} aria-hidden="true" /></button>
  </div>;
}

export function FuturePage({ uid, isPrimary = false }) {
  const x = useSkylineText();
  const calm = useDashboardPrefs(uid).prefs.calm;
  const term = useTermProject(uid), space = usePersonalization(uid);
  const work = useMemo(() => skillWork(SKILLS, term.project, space.saved?.items), [term.project, space.saved]);
  const [picked, setPicked] = useState(null);
  const firstLit = SKILLS.findIndex((s) => work[s.id].length);
  const at = picked === null ? Math.max(0, firstLit) : SKILLS.findIndex((s) => s.id === picked);
  const waiting = term.loading || space.loading, failed = term.failed || (!space.loading && !space.saved);
  const retry = () => { if (term.failed) term.retry(); if (!space.saved) space.reload(); };
  const count = (n) => (n ? x(n === 1 ? 'pieceOne' : 'pieces', { n }) : waiting ? '…' : x('piecesNone'));
  const why = () => { const el = document.getElementById('fs-skills'); el?.setAttribute('tabindex', '-1'); el?.scrollIntoView({ block: 'start' }); el?.focus({ preventScroll: true }); };

  return <main className="sky-future">
    <div className="ls-shell sky-shell sky-page sky-space">
      {!calm && <svg className="sky-dust" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">{DUST.map((s, i) => <path key={i} d={`M${s.x.toFixed(1)} ${s.y.toFixed(1)}h0`} strokeWidth={s.r * 7} />)}</svg>}
      <div className="sky-wrap">
        <div className="sky-title"><h1>{x('futureTitle')}</h1><p>{x('futureLine')}</p></div>
        {failed && <div className="ls-note ls-note-warn" role="alert"><span>{x('workFailed')}</span><button type="button" className="ls-retry" onClick={retry}><RefreshCw size={15} aria-hidden="true" />{x('retry')}</button></div>}
        <p className="ls-sr" role="status">{waiting ? x('workLoading') : ''}</p>
        <div className="sky-map-row">
          <ul className="sky-map">
            <li className="sky-map-lines" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">{AT.map((p, i) => { const q = AT[(i + 1) % AT.length]; return <g key={i}><line x1="50" y1="47.5" x2={p.x} y2={p.y} data-lit={work[SKILLS[i].id].length ? '' : undefined} /><line className="is-ring" x1={p.x} y1={p.y} x2={q.x} y2={q.y} /></g>; })}</svg><span>{x('yourFuture')}</span></li>
            {SKILLS.map((skill, i) => { const Icon = ICONS[skill.icon], n = work[skill.id].length;
              return <li key={skill.id} className="sky-node" style={{ '--x': AT[i].x / 100, '--y': `${AT[i].y}%`, '--in': [0, 30, 48, 30, 0, 30, 48][i] + 'px' }} data-lit={n ? '' : undefined}>
                <button type="button" aria-pressed={i === at} onClick={() => setPicked(skill.id)}><span className="sky-dot"><Icon size={30} aria-hidden="true" /></span><span className="sky-node-words"><strong>{skill.name}</strong><span>{count(n)}</span></span></button>
                {i === at && <div className="sky-inline"><Detail skill={skill} work={work[skill.id]} waiting={waiting} onWhy={why} /></div>}
              </li>; })}
          </ul>
        </div>
        <p className="sky-fine">{x('notGrade')} <a href={hrefFor.pbl('competencies')}>{x('seeCompetencies')}</a></p>
      </div>
    </div>
    <FutureSkillsPage isPrimary={isPrimary} map skill={SKILLS[at].id} onSkill={setPicked} />
  </main>;
}
