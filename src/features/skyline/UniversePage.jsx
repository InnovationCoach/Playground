/**
 * My Universe, for every learner except a primary account (YoungPages.jsx has theirs):
 * the explorer, the ready missions and Mission Builder, without the earlier dashboard
 * around them. Planets, bases and mission work are saved by the explorer, not here.
 */
import { lazy, Suspense, useMemo, useState } from 'react';
import { ArrowRight, MapPin, Star } from 'lucide-react';
import { hrefFor } from '../../app/routes.js';
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import { MAX_INTERESTS, toggleInterest } from '../dashboard/dashboardModel.js';
import { useDashboardPrefs } from '../dashboard/dashboardStore.js';
import { splitGoals } from '../dashboard/slideModel.js';
import { MISSIONS, missionTime } from '../dashboard/SparkUniverse.jsx';
import { useGoalPlan } from '../goals/useGoalPlan.js';
import { INTERESTS } from '../pbl/content/pblModel.js';
import { ProjectReturnBar } from '../pbl/ProjectReturnBar.jsx';
import { MissionBuilder } from '../universe/builder/MissionBuilder.jsx';
import { allRoutes, isReviewedRelease, reviewedRoutes } from '../universe/builder/missionBuilder.js';
import { ARRIVAL_VIDEOS, cloudinarySceneFrame } from '../universe/explore/arrivalVideos.js';
import { PILOT_RELEASES } from '../universe/pilot/pilotRegistry.js';
import exodus from './art/places/exodus.webp?url&no-inline';
import { BigCard } from './BigCard.jsx';
import { useSkylineText } from './skylineText.js';
import './universePage.css';

const MyUniverseExplorer = lazy(() => import('../universe/explore/MyUniverseExplorer.jsx').then((m) => ({ default: m.MyUniverseExplorer })));
const arrivalOf = ({ planetId, missionId, routeId }) => ({ planetId, missionId, routeId });

export function UniversePage({ uid, orgId = null, onOpenActivity, registry = PILOT_RELEASES }) {
  const x = useSkylineText();
  const { t } = useLocale();
  const { prefs, update, syncState } = useDashboardPrefs(uid);
  const { plan, loaded } = useGoalPlan(uid);
  const [visit, setVisit] = useState(null); // { arrival, plan } while the explorer is open
  const routes = useMemo(() => reviewedRoutes(registry), [registry]);
  const everyRoute = useMemo(() => allRoutes(registry), [registry]);
  const finished = splitGoals(plan).completed.slice(0, 6);
  const full = prefs.interests.length >= MAX_INTERESTS;
  const saved = { saving: 'universeSaving', saved: 'universeSaved', 'local-only': 'universeLocal' }[syncState];
  return <main className="ls-shell sky-shell sky-page sky-uni">
    {visit && <Suspense fallback={<p className="ls-sr" role="status">{x('universeOpening')}</p>}>
      <MyUniverseExplorer preview={false} enablePlayground catalogUrl="/cosmos/v2/catalog.json" allowInReviewMissions={false} missionRegistry={registry}
        achievedGoals={finished.map((g) => g.id || g.title)} initialArrival={visit.arrival} missionPlan={visit.plan || null}
        uid={uid} viewer={uid && orgId ? { uid, orgId } : null} calm={prefs.calm === true} active onClose={() => setVisit(null)}
        onOpenActivity={onOpenActivity ? (id, options) => { setVisit(null); onOpenActivity(id, options); } : undefined} />
    </Suspense>}
    <div className="sky-wrap">
      <ProjectReturnBar />
      <div className="sky-title"><h1>{t('nav.myUniverse')}</h1></div>
      <BigCard art={exodus} calm={prefs.calm === true} title={x('universeTitle')} line={x('universeLine')} go={x('universeGo')} onGo={() => setVisit({ arrival: null })} />
      <section className="sky-block" aria-labelledby="sky-uni-missions">
        <h2 id="sky-uni-missions">{x('universeMissions')}</h2>
        {!registry.every(isReviewedRelease) && <p className="ls-note" role="note">{x('universeChecking')}</p>}
        <ul className="sky-uni-missions">{MISSIONS.map((m) => {
          const video = ARRIVAL_VIDEOS[`${m.missionId}|${m.routeId}`], time = missionTime(everyRoute, m);
          return <li key={m.id}>
            {video?.src && <div className="sky-uni-art"><img src={cloudinarySceneFrame(video.src, m.frame)} alt="" loading="lazy" onError={(e) => { e.currentTarget.parentElement.hidden = true; }} /></div>}
            <div className="sky-uni-copy">
              <h3>{m.title}</h3>
              <p className="sky-uni-where"><MapPin size={16} aria-hidden="true" />{m.where}</p>
              <p>{m.description}</p>
              <p className="sky-uni-facts">Grades {m.grades} · Challenge {m.challenge} of 5{time ? ` · ${time}` : ''}</p>
              <button type="button" className="sky-solid" aria-label={`${x('universeStart')}: ${m.title}`} onClick={() => setVisit({ arrival: arrivalOf(m) })}>{x('universeStart')}<ArrowRight size={18} aria-hidden="true" /></button>
            </div>
          </li>;
        })}</ul>
      </section>
      <MissionBuilder routes={routes} uid={uid} interests={prefs.interests} onStart={(p) => setVisit({ arrival: arrivalOf(p), plan: p })} />
      <div className="sky-desk">
        <section className="sky-block" aria-labelledby="sky-uni-interests">
          <h2 id="sky-uni-interests">{x('universeInterests')}</h2>
          <div className="sky-desk-card">
            <p>{x('universeInterestsLine', { n: MAX_INTERESTS })}</p>
            <div className="sky-chips">{INTERESTS.map((name) => { const on = prefs.interests.includes(name);
              return <button key={name} type="button" aria-pressed={on} disabled={!on && full} onClick={() => update((state) => toggleInterest(state, name))}>{name}</button>; })}</div>
            <p className="sky-soft" role="status">{saved ? x(saved) : ''}</p>
          </div>
        </section>
        <section className="sky-block" aria-labelledby="sky-uni-goals">
          <h2 id="sky-uni-goals">{x('universeMilestones')}</h2>
          <div className="sky-desk-card">
            {finished.length > 0 ? <><ul className="sky-uni-goals">{finished.map((goal) => <li key={goal.id}><Star size={16} fill="currentColor" aria-hidden="true" />{goal.explore}</li>)}</ul><p className="sky-soft">{x('universeOwn')}</p></>
              : loaded && <p>{x('universeNoGoals')}</p>}
            <a className="sky-plain" href={hrefFor.goals()}>{x('universeGoals')}<ArrowRight size={18} aria-hidden="true" /></a>
          </div>
        </section>
      </div>
    </div>
  </main>;
}
