import { BriefcaseBusiness, ChevronDown, Compass, Flower2, FolderKanban, House, Orbit, Printer, LogOut, Menu, MessageCircle, Settings, Sparkles, UserRound } from 'lucide-react';
import { hrefFor } from '../../app/routes.js';
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import { SparkGlyph } from '../spark/SparkMark.jsx';
import { Avatar, Disclosure } from '../lowerSecondary/shellParts.jsx';
import '../lowerSecondary/lowerSecondary.css';
import '../shell/learnerFrame.css';
import { CoachHelp } from '../messages/CoachHelp.jsx';
import { NotificationBell } from '../studentProfile/NotificationBell.jsx';
import { useLearnerAvatar } from '../shell/useLearnerAvatar.js';
import { moreGroups } from './skylineModel.js';
import { useSkylineText } from './skylineText.js';
import './skyline.css';
import './skylineDark.css';

const NAV = [
  { id: 'today', Icon: House, href: hrefFor.dashboard() },
  { id: 'projects', Icon: FolderKanban, href: hrefFor.courses() },
  { id: 'portfolio', Icon: BriefcaseBusiness, href: hrefFor.portfolio() },
  { id: 'future', Icon: Compass, href: hrefFor.futureSkills() }
];

/** A primary account's menu: no goal setting, projects library or community, as elsewhere in the app. */
const YOUNG_NAV = [NAV[0], NAV[1], { id: 'universe', label: 'nav.myUniverse', Icon: Orbit, href: '#/dashboard/universe' }, NAV[2]];
const YOUNG_MORE = [{ id: 'explore', items: [{ key: 'resources', icon: Printer, label: 'nav.primaryResources', href: hrefFor.resources() }] },
  { id: 'connect', items: [{ key: 'messages', icon: MessageCircle, label: 'nav.messages', href: hrefFor.messages() }] }];

/** The learner menu, the same on every page. `onCalm` only where calm view applies. */
export function SkylineBar({ uid, profile, isPrimary = false, current, calm, onCalm, onSignOut }) {
  const { t } = useLocale();
  const x = useSkylineText();
  const avatar = useLearnerAvatar(uid);
  return <div className="ls-top sky-top" role="banner">
    <a className="ls-brand" href={hrefFor.dashboard()}><SparkGlyph size={26} /><span>WeLearn <b>Spark</b></span></a>
    <nav className="ls-nav" aria-label={t('explorer.main')}>
      {(isPrimary ? YOUNG_NAV : NAV).map(({ id, label, Icon, href }) => <a key={id} href={href} aria-current={id === current ? 'page' : undefined}><Icon size={20} aria-hidden="true" /><span>{label ? t(label) : x(id)}</span></a>)}
      <Disclosure id="sky-more" className={`ls-more${current === 'more' ? ' is-current' : ''}`} label={t('explorer.more')} button={<><Menu size={20} aria-hidden="true" /><span>{t('explorer.more')}</span><ChevronDown className="ls-chev" size={16} aria-hidden="true" /></>}>
        <div className="sky-more">{(isPrimary ? YOUNG_MORE : moreGroups()).map((group) => <section key={group.id} aria-labelledby={`sky-more-${group.id}`}>
          <h2 id={`sky-more-${group.id}`}>{x(`group${group.id[0].toUpperCase()}${group.id.slice(1)}`)}</h2>
          <ul>{group.items.map(({ key, href, label, icon: Icon }) => <li key={key}><a href={href}><Icon size={19} aria-hidden="true" />{key === 'goals' ? x('weekGoals') : t(label)}</a></li>)}</ul>
        </section>)}</div>
      </Disclosure>
    </nav>
    <div className="ls-tools">
      {!isPrimary && <Disclosure id="sky-help" className="ls-help-menu" label={x('ask')} button={<><MessageCircle size={20} aria-hidden="true" /><span>{x('ask')}</span></>}>
        <div className="ls-help-panel">
          <CoachHelp uid={uid} linkClass="ls-primary ls-primary-sm" />
          {window.senIntegration?.chatbot && <button type="button" onClick={() => window.senIntegration.manualHelpTrigger(document.querySelector('.ls-help-menu .ls-disclosure-button'))}><Sparkles size={18} aria-hidden="true" />{t('help.spark')}</button>}
        </div>
      </Disclosure>}
      {uid && <NotificationBell uid={uid} />}
      <Disclosure id="sky-account" className="ls-account" label={x('account')} button={<><Avatar url={avatar} name={profile?.displayName} /><ChevronDown className="ls-chev" size={16} aria-hidden="true" /></>}>
        <ul>
          {profile?.displayName && <li className="ls-menu-name">{profile.displayName}</li>}
          {onCalm && <li><button type="button" role="switch" aria-checked={calm} onClick={onCalm}><Flower2 size={16} aria-hidden="true" />{t('explorer.calm')}<i className="sky-switch" aria-hidden="true" /></button></li>}
          {!isPrimary && <li><a href={hrefFor.space()}><UserRound size={16} aria-hidden="true" />{t('nav.mySpace')}</a></li>}
          <li><a href={hrefFor.settings()}><Settings size={16} aria-hidden="true" />{t('nav.settings')}</a></li>
          {onSignOut && <li><button type="button" onClick={onSignOut}><LogOut size={16} aria-hidden="true" />{x('signOut')}</button></li>}
        </ul>
      </Disclosure>
    </div>
  </div>;
}
