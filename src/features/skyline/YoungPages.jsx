/**
 * Skyline for primary accounts: fewer choices and plainer words. The limits are the
 * ones primary accounts have everywhere else: Junior Explorers is their learning, with
 * no secondary activities or projects, no goal setting and no AI helper.
 */
import { lazy, Suspense, useState } from 'react';
import { ArrowRight, Compass, FolderHeart, MessageCircle, Orbit, Printer, Waves } from 'lucide-react';
import { hrefFor } from '../../app/routes.js';
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import { useDashboardPrefs } from '../dashboard/dashboardStore.js';
import { JoinClassPanel } from '../enrolment/JoinClassPanel.jsx';
import '../enrolment/joinPanel.css';
import campus from './art/campus.webp?url&no-inline';
import campusPhone from './art/campus-phone.webp?url&no-inline';
import exodus from './art/places/exodus.webp?url&no-inline';
import { WORLDS } from '../lowerSecondary/lowerSecondaryModel.js';
import { PILOT_RELEASES } from '../universe/pilot/pilotRegistry.js';
import { SchoolLearningPanel } from '../school/SchoolLearningPanel.jsx';
import { Academic } from './ProjectsPage.jsx';
import { useSkylineText } from './skylineText.js';

const OCEAN = WORLDS.find((w) => w.id === 'science') || WORLDS[0];
const MyUniverseExplorer = lazy(() => import('../universe/explore/MyUniverseExplorer.jsx').then((m) => ({ default: m.MyUniverseExplorer })));

function BigCard({ art, phoneArt = art, calm, title, line, go, onGo }) {
  return <section className="sky-mission" aria-labelledby="sky-next">
    {!calm && <picture><source media="(max-width: 640px)" srcSet={phoneArt} /><img className="sky-campus" src={art} alt="" /></picture>}
    <div className="sky-mission-copy">
      <div className="sky-mission-words"><h2 id="sky-next" tabIndex={-1}>{title}</h2><p>{line}</p></div>
      <div className="sky-mission-go"><button type="button" className="ls-primary" onClick={onGo}>{go}<ArrowRight size={20} aria-hidden="true" /></button></div>
    </div>
  </section>;
}

function JuniorMission({ calm, onOpenActivity }) {
  const x = useSkylineText();
  return <BigCard art={campus} phoneArt={campusPhone} calm={calm} title={x('juniorTitle')} line={x('juniorLine')} go={x('juniorGo')} onGo={() => onOpenActivity('junior')} />;
}

/** My Universe, for a primary account: the same explorer Explorer gave them, without the older learners' dashboard around it. */
export function YoungUniverse({ uid, orgId = null, onOpenActivity }) {
  const x = useSkylineText();
  const { t } = useLocale();
  const calm = useDashboardPrefs(uid).prefs.calm === true;
  const [visit, setVisit] = useState(null);
  return <main className="ls-shell sky-shell sky-page" data-theme="light">
    {visit && <Suspense fallback={<p className="ls-sr" role="status">{x('universeOpening')}</p>}>
      <MyUniverseExplorer preview={false} enablePlayground catalogUrl="/cosmos/v2/catalog.json" allowInReviewMissions={false} missionRegistry={PILOT_RELEASES} initialArrival={visit.arrival}
        uid={uid} viewer={uid && orgId ? { uid, orgId } : null} calm={calm} active onClose={() => setVisit(null)}
        onOpenActivity={(id, options) => { setVisit(null); onOpenActivity(id, options); }} />
    </Suspense>}
    <div className="sky-wrap">
      <div className="sky-title"><h1>{t('nav.myUniverse')}</h1></div>
      <BigCard art={exodus} calm={calm} title={x('universeTitle')} line={x('universeLine')} go={x('universeGo')} onGo={() => setVisit({ arrival: null })} />
      <ul className="sky-tools sky-tools-two">
        <li><button type="button" className="sky-tool" onClick={() => setVisit({ arrival: OCEAN.arrival || null })}><span className="sky-tool-icon"><Waves size={24} aria-hidden="true" /></span><span className="sky-tool-words"><strong>{x('universeOcean')}</strong><span>{x('universeOceanLine')}</span></span></button></li>
        <li><a className="sky-tool" href={hrefFor.courses()}><span className="sky-tool-icon"><Compass size={24} aria-hidden="true" /></span><span className="sky-tool-words"><strong>{x('juniorTitle')}</strong><span>{x('universeJunior')}</span></span></a></li>
      </ul>
    </div>
  </main>;
}

/** Today, for a primary account. The page title and menu come from SkylineShell. */
export function YoungToday({ uid, classIds, calm, onJoined, onOpenActivity }) {
  const x = useSkylineText();
  const { t } = useLocale();
  const cards = [
    { id: 'week', Icon: Orbit, title: t('nav.myUniverse'), line: x('youngUniverse'), href: '#/dashboard/universe' },
    { id: 'creative', Icon: FolderHeart, title: x('portfolio'), line: x('youngPortfolio'), href: hrefFor.portfolio() },
    { id: 'academics', Icon: Printer, title: x('youngSheets'), line: x('youngSheetsLine'), href: hrefFor.resources() },
    { id: 'coach', Icon: MessageCircle, title: t('nav.messages'), line: x('youngMessages'), href: hrefFor.messages() }
  ];
  return <>
    <div className="sky-section"><JuniorMission calm={calm} onOpenActivity={onOpenActivity} /></div>
    {uid && classIds.length === 0 && <div className="sky-section"><JoinClassPanel uid={uid} classIds={classIds} onJoined={onJoined} /></div>}
    <section className="sky-section" aria-labelledby="sky-work">
      <h2 id="sky-work">{x('youngMore')}</h2>
      <ul className="sky-tools">{cards.map(({ id, Icon, title, line, href }) => <li key={id}><a className="sky-tool" href={href}>
        <span className="sky-tool-icon" data-tone={id}><Icon size={24} aria-hidden="true" /></span><span className="sky-tool-words"><strong>{title}</strong><span>{line}</span></span></a></li>)}</ul>
    </section>
  </>;
}

/** Projects, for a primary account: Junior Explorers, the school calendar, and Edmentum only once a coach has linked it. */
export function YoungProjects({ uid, classIds, joined, onJoined, onOpenActivity, edmentum, edStatus, onRetryEdmentum }) {
  const x = useSkylineText();
  const calm = useDashboardPrefs(uid).prefs.calm;
  const linked = edmentum.data?.providerStatus === 'connected' && edmentum.data.enrolledClasses?.length > 0;
  return <main className="ls-shell sky-shell sky-page" data-theme="light">
    <div className="sky-wrap">
      <div className="sky-title"><h1>{x('youngChoose')}</h1></div>
      {joined && <p className="ls-note" role="status">{joined.message}</p>}
      <JuniorMission calm={calm} onOpenActivity={onOpenActivity} />
      {uid && classIds.length === 0 && <JoinClassPanel uid={uid} classIds={classIds} onJoined={onJoined} />}
      {linked && <Academic edmentum={edmentum} status={edStatus} onRetry={onRetryEdmentum} />}
      <SchoolLearningPanel initialArea="calendar" hideTabs />
    </div>
  </main>;
}
