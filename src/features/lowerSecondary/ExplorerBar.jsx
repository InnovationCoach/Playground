import { useMemo } from 'react';
import { BookOpen, ChartNoAxesCombined, ChevronDown, CircleHelp, Flower2, House, LogOut, Menu, Orbit, Settings, Sparkles } from 'lucide-react';
import { hrefFor } from '../../app/routes.js';
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import { SparkGlyph } from '../spark/SparkMark.jsx';
import { CoachHelp } from '../messages/CoachHelp.jsx';
import { NotificationBell } from '../studentProfile/NotificationBell.jsx';
import { useLearnerAvatar } from '../shell/useLearnerAvatar.js';
import { moreMenuItems, sectionHref } from './lowerSecondaryModel.js';
import { Avatar, Disclosure } from './shellParts.jsx';
import './lowerSecondary.css';
import '../shell/learnerFrame.css';

/** The four sections. Their addresses are the ones the layout always had, so saved links keep working. */
const NAV = [
  { id: 'dashboard', label: 'explorer.day', Icon: House },
  { id: 'learning', label: 'explorer.quest', Icon: BookOpen },
  { id: 'universe', label: 'explorer.universe', Icon: Orbit },
  { id: 'portfolio', label: 'explorer.progress', Icon: ChartNoAxesCombined }
];

const go = (href) => { window.location.hash = href; };

/** The menu for ages 11 to 14, the same on every page. `onCalm` only where calm mode applies. */
export function ExplorerBar({ uid, profile, isPrimary = false, current, calm, onCalm, calmNote, onSignOut }) {
  const { t } = useLocale();
  const avatar = useLearnerAvatar(uid);
  const more = useMemo(() => moreMenuItems({ isPrimary, onOpenCourses: () => go(hrefFor.courses()), onOpenGoals: () => go(hrefFor.goals()) }), [isPrimary]);
  return <header className="ls-top">
    <a className="ls-brand" href={sectionHref('dashboard')}><SparkGlyph size={26} /><span>WeLearn <b>Spark</b></span></a>
    <nav className="ls-nav" aria-label={t('explorer.main')}>
      {NAV.map(({ id, label, Icon }) => <a key={id} href={sectionHref(id)} aria-current={current === id ? 'page' : undefined}>
        <Icon size={20} aria-hidden="true" /><span>{t(label)}</span>
      </a>)}
      <Disclosure id="ls-more" className={`ls-more${current === 'more' ? ' is-current' : ''}`} label={t('explorer.more')} button={<><Menu size={20} aria-hidden="true" /><span>{t('explorer.more')}</span><ChevronDown className="ls-chev" size={16} aria-hidden="true" /></>}>
        <ul>{more.map((item) => <li key={item.key}><a href={item.href || '#'} onClick={item.onClick ? (e) => { e.preventDefault(); item.onClick(); } : undefined}>{t(item.label)}</a></li>)}</ul>
      </Disclosure>
    </nav>
    <div className="ls-tools">
      {!isPrimary && <Disclosure id="ls-help" className="ls-help-menu" label={t('help.title')} button={<><CircleHelp size={20} aria-hidden="true" /><span>{t('help.title')}</span></>}>
        <div className="ls-help-panel">
          <CoachHelp uid={uid} linkClass="ls-primary ls-primary-sm" />
          {window.senIntegration?.chatbot && <button type="button" onClick={() => window.senIntegration.manualHelpTrigger(document.querySelector('.ls-help-menu .ls-disclosure-button'))}><Sparkles size={18} aria-hidden="true" />{t('help.spark')}</button>}
        </div>
      </Disclosure>}
      {onCalm && <button type="button" className="ls-calm-toggle" role="switch" aria-checked={calm} onClick={onCalm} title={calmNote}>
        <Flower2 size={18} aria-hidden="true" /><span>{t('explorer.calm')}</span><i aria-hidden="true" />
      </button>}
      {uid && !isPrimary && <NotificationBell uid={uid} />}
      <Disclosure id="ls-account" className="ls-account" label="Account" button={<><Avatar url={avatar} name={profile?.displayName} /><ChevronDown className="ls-chev" size={16} aria-hidden="true" /></>}>
        <ul>
          {profile?.displayName && <li className="ls-menu-name">{profile.displayName}</li>}
          {onCalm && <li className="ls-calm-item"><button type="button" aria-pressed={calm} onClick={onCalm}><Flower2 size={16} aria-hidden="true" />{t('explorer.calm')}{calm ? ' ✓' : ''}</button></li>}
          <li><a href={hrefFor.settings()}><Settings size={16} aria-hidden="true" />{t('nav.settings')}</a></li>
          {onSignOut && <li><button type="button" onClick={onSignOut}><LogOut size={16} aria-hidden="true" />Sign out</button></li>}
        </ul>
      </Disclosure>
    </div>
  </header>;
}
