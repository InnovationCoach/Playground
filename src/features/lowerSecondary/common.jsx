import { hrefFor } from '../../app/routes.js';
import { useExplorerText } from './explorerText.js';
import { ArrowRight, Award, Check, FileText, Flame, Layers, PenLine, RefreshCw, Search, Target, Trophy } from 'lucide-react';

const BADGE_ICONS = { file: FileText, layers: Layers, refresh: RefreshCw, search: Search, pen: PenLine, check: Check, target: Target, trophy: Trophy, flame: Flame };

/** `section` names a set of translated words in explorerText.js; otherwise pass the words. */
export function PageTitle({ section, title, subtitle }) {
  const x = useExplorerText();
  // Not a <header>: the legacy page in index.html paints every header element dark blue.
  return <div className="ls-title"><svg className="ls-flourish" viewBox="0 0 34 34" aria-hidden="true" focusable="false"><path d="M18 3L21 13M6 9L14 16M2 23L12 23" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg>
    <h1 tabIndex={-1}>{section ? x(section) : title}</h1><p>{section ? x(`${section}Sub`) : subtitle}</p></div>;
}

export const ArrowLink = ({ href, children, className = 'ls-link', onClick }) => <a className={className} href={href} onClick={onClick}>{children}<ArrowRight size={18} aria-hidden="true" /></a>;

export const Loading = ({ children }) => <p className="ls-note" role="status">{children}</p>;

export function Failure({ children, onRetry }) {
  return <div className="ls-note ls-note-warn" role="alert"><span>{children}</span>{onRetry && <button type="button" className="ls-retry" onClick={onRetry}><RefreshCw size={15} aria-hidden="true" />Try again</button>}</div>;
}

export function Badge({ badge }) {
  const Icon = BADGE_ICONS[badge.icon] || Award;
  return <li className="ls-badge"><span className="ls-badge-hex"><Icon size={24} aria-hidden="true" /></span><span>{badge.name}</span></li>;
}

/** Coach feedback on the learner's own work, newest first. Only what a coach has written. */
export function CoachFeedback({ submissions, limit = 3 }) {
  const x = useExplorerText();
  const items = (submissions || []).filter((item) => item.coachFeedback && ['approved', 'revision_requested'].includes(item.status)).slice(0, limit);
  return <section className="ls-card ls-feedback" aria-labelledby="ls-feedback-title">
    <h2 id="ls-feedback-title">{x('coach')}</h2>
    {submissions === null && <Loading>{x('coachLoading')}</Loading>}
    {submissions && !items.length && <p className="ls-muted">{x('coachNone')}</p>}
    {items.length > 0 && <ul>{items.map((item) => <li key={item.id}>
      <strong>{item.milestoneTitle || item.projectTitle || x('work')}</strong>
      <span className={`ls-chip ${item.status === 'approved' ? 'ls-chip-mint' : 'ls-chip-peach'}`}>{item.status === 'approved' ? x('approved') : x('change')}</span>
      <p>{item.coachFeedback}</p>
      {item.programId && <a href={hrefFor.program(item.programId, 'plan')}>{x('open')}<span className="ls-sr">: {item.milestoneTitle || item.projectTitle || x('work')}</span></a>}
    </li>)}</ul>}
  </section>;
}
