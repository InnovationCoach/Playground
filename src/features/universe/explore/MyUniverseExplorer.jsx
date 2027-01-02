import { useLivingBase } from '../playground/LivingBase.jsx';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Canvas } from '@react-three/fiber';
import { ArrowLeft, ChevronRight, ChevronDown, ChevronUp, List, Box, RotateCcw, LogOut, Lock, PlayCircle, Sparkles, RefreshCw, Hammer, Users, CloudLightning, Gauge, Settings2 } from 'lucide-react';
import { SpaceLevel, Starfield, MilkyWay, Nebulae, CameraRig, SpikeMetrics, shotFor } from './ExplorerScene.jsx';
import { CATALOG_URL, loadCosmos } from './cosmosCatalog.js';
import * as firebase from '../../../firebase.js';
import { API_BASE } from '../../../services/apiBase.js';
import { PUBLISHED_RELEASES } from '../../../../shared/universe/index.js';
import { createDefaultUniverseClient, scopeKey } from '../pilot/universeClient.js';
import { findPilotMission } from '../pilot/missionSession.js';
import { PilotMissionSheet, MissionSignInNotice } from '../pilot/PilotMissionSheet.jsx';
import {
  initialNav, reduce, current, childrenOf, itemFor, breadcrumbs, describeView, planetAccess, canLand,
  pathTo, transitionBetween, framedSelection, LEVEL_LABEL
} from './explorerModel.js';
import { ExplorerTextView, SurfaceTextView, StatusChip, FactList } from './ExplorerTextView.jsx';
import { NasaTelemetryStrip } from './NasaTelemetryStrip.jsx';
import { dataBadge, galaxyLine } from './realAstronomy.js';
import { ArrivalCard, usePlanetArrival, resolveExpedition, arrivalChoices } from './PlanetArrival.jsx';
import { getPlanetArrivalDesign } from '../../../../shared/universe/planetArrival.js';
import { ARRIVAL_VIDEOS, videoFor } from './arrivalVideos.js';
import { MissionSheet } from '../missions/MissionSheet.jsx';
import { MISSIONS, visibleMission } from '../missions/registry.js';
import { MissionList } from '../missions/MissionList.jsx';
import { Workstations } from '../missions/Workstations.jsx';
import { PlaygroundPanel } from '../playground/PlaygroundPanel.jsx';
import { UniverseOnboardingModal } from '../playground/UniverseOnboardingModal.jsx';
import { loadPlaygroundState, mergeRemotePlaygroundState, savePlaygroundState, starModifiersForClass, syncAchievedGoals } from '../playground/playgroundModel.js';
import { newlyUnlockedParts, getLayout } from '../playground/buildBay.js';
import { PIER_NOTE, SURFACE_BASES, stormShot, surfaceBaseFor } from '../playground/surfaceStorm.js';
import { NasaSurfaceCard } from '../playground/NasaSurfaceCard.jsx';
import { SurfaceStormHud, useSurfaceStormSession } from '../playground/SurfaceStormHud.jsx';
import { createRemoteGalleryStore } from '../playground/stormGallery.js';
import { CREW_GALAXIES, galaxyInfo, missionById } from '../playground/crewMissions.js';
import { BUILD_CREDITS, isLabBuild, labBuildFor, markMissionBuilt } from '../playground/missionBuilds.js';
import { accommodationsOf, saveReflection as saveReflectionTo, setAccommodation } from '../playground/comfort.js';
import { ComfortProvider } from '../playground/ComfortKit.jsx';
import { ToolsMenu } from '../playground/ToolsMenu.jsx';
import { GoalPill } from '../playground/GoalPill.jsx';
import { activeGalaxy, activeGoal, awardGalaxyBonuses, galaxyLockMessage, galaxyProgress, hasLanded, isGalaxyUnlocked, journeyPlanet, labInfo, labStatus, markLabDone, roleForGalaxy, recordStormResult, solveMissionMaths, storyPrelude } from '../playground/journey.js';
import { OriginComicModal } from '../playground/story/OriginComicModal.jsx';
import { hasSeenOriginComic, markOriginComicSeen, saveOriginComicProgress } from '../playground/story/originComic.js';
import { JourneyMaths, PlanetMissionSheet } from '../playground/JourneyMaths.jsx';
import { planetMissionById } from '../playground/planetMissions.js';
import { missionMathsById } from '../playground/journeyMaths.js';
import { JourneyTracker } from '../playground/JourneyTracker.jsx';
import { createRemoteCrewTransport, crewDisplayName, isBusySession } from '../playground/crewLink.js';
import { useCrewLink } from '../playground/useCrewLink.js';
import { CrewInviteToast } from '../playground/CrewInviteToast.jsx';

import {
  loadClassmatePlanets,
  loadRemotePlaygroundState,
  livingRequest,
  loadAstronomyBulletin,
  runWeeklyEventRemote,
  saveRemotePlaygroundState,
  sendCoopAidRemote,
  sendHazardAidRemote,
  visitClassmatePlanet
} from '../playground/playgroundClient.js';
import './explorer.css';

// The Build Bay and Crew Deck are loaded only when a learner opens them.
const BuildBayModal = lazy(() => import('../playground/BuildBayModal.jsx').then((m) => ({ default: m.BuildBayModal })));
const CrewDeckModal = lazy(() => import('../playground/CrewDeckModal.jsx').then((m) => ({ default: m.CrewDeckModal })));

/** The real galaxy behind a charted one (Real Cosmos), with its data badge. Nothing without astronomy data. */
function RealGalaxyLine({ galaxy }) {
  const line = galaxyLine(galaxy?.astronomy), badge = dataBadge(galaxy?.astronomy);
  if (!line) return null;
  return <p className="mx-galaxy-real">{badge && <span className="nasa-pill" data-mode={badge.mode}>{badge.short}</span>}Real galaxy: {line}</p>;
}

function RankLine({ galaxyId }) {
  const g = galaxyInfo(galaxyId);
  return g ? <p className="mx-rank">Crew rank {g.tier} · {g.rank} · {g.grades}</p> : null;
}

// Production uses published self-directed releases and the signed-in user's token.
let productionClient = null;
const defaultClient = () => (productionClient ||= createDefaultUniverseClient({ auth: firebase.auth, baseUrl: API_BASE }));

export function hasWebGL2() {
  try { return typeof document !== 'undefined' && !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}
function autoLowQuality() {
  if (typeof navigator === 'undefined') return true;
  const touch = navigator.maxTouchPoints > 1;
  return touch || (navigator.hardwareConcurrency || 4) < 6;
}

/**
 * Starting detail level. Tablets and small machines start at Standard; desktop-class
 * machines with many cores and a high-density screen (Apple-silicon Macs such as M-series
 * MacBooks, gaming PCs) start at Ultra. The learner can always change it, and Ultra drops
 * to High if the browser reports a software renderer.
 */
export function autoQuality() {
  if (autoLowQuality()) return 'standard';
  const cores = navigator.hardwareConcurrency || 4;
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  return cores >= 8 && dpr >= 2 ? 'ultra' : 'high';
}
/** Camera move into and out of the surface storm test: from where the camera is now, not a new landing. */
const STORM_TRAVEL = { from: 'current', duration: 1.2 };
const QUALITY_NEXT = { standard: 'high', high: 'ultra', ultra: 'standard' };
const QUALITY_LABEL = { standard: 'Standard', high: 'High', ultra: 'Ultra' };

/**
 * Where a normal learner entry starts: on the planet's surface when it can be landed on (the
 * world first, no mission over it), otherwise at the planet so its access message is shown.
 */
export function arrivalNav(arrival, cosmos, opts) {
  const planet = arrival?.planetId ? cosmos.planetById(arrival.planetId) : null;
  if (!planet) return initialNav();
  const path = canLand(planet, opts) ? pathTo('environment', planet.environmentId, cosmos) : pathTo('planet', planet.id, cosmos);
  return path ? { path, selected: null } : initialNav();
}

/** True when this view is a surface that opens with the arrival card: the details dock then starts collapsed. */
export function arrivesOn(nav, cosmos) {
  const here = current(nav);
  if (here.level !== 'environment') return false;
  const design = getPlanetArrivalDesign(cosmos.environmentById(here.id)?.planetId);
  return !!design && design.environmentId === here.id;
}

/**
 * Decides whether the details panel should be open after a navigation step.
 * Opens automatically when moving to another level or selecting a new destination,
 * stays closed after the learner hides it until the next selection or level change,
 * and never reopens while the learner is dragging the camera.
 */
export function nextPanelOpen(open, prevNav, nextNav, { dragging = false } = {}) {
  if (dragging || !nextNav || nextNav === prevNav) return open;
  const prevHere = current(prevNav), nextHere = current(nextNav);
  const levelChanged = prevNav.path.length !== nextNav.path.length
    || prevHere.level !== nextHere.level
    || prevHere.id !== nextHere.id;
  const selectionChanged = nextNav.selected !== null && nextNav.selected !== prevNav.selected;
  if (levelChanged || selectionChanged) return true;
  return open;
}

// Surface renderers by the catalog's environment sceneKind; each is its own lazy chunk.
const SCENE_LOADERS = {
  'ocean-station': () => import('./ExplorerEnvironment.jsx'),
  'basalt-fissures': () => import('./ExplorerBasaltEnvironment.jsx'),
  'ice-shelf': () => import('./ExplorerIceEnvironment.jsx')
};
const defaultLoader = ({ fail, sceneKind }) => (fail ? Promise.reject(new Error('Simulated landing failure'))
  : SCENE_LOADERS[sceneKind] ? SCENE_LOADERS[sceneKind]() : Promise.reject(new Error(`No renderer for ${sceneKind}`)));

/** Always visible: previews say they are samples; the live app still says the worlds are fictional and clarifies what is saved. */
function Banner({ preview, missions = false, playground = false }) {
  if (playground) {
    return <p className="mx-banner">{preview
      ? 'Sample universe · fictional worlds · Playground progress is saved to your browser & account'
      : 'Self-directed Universe · fictional worlds · AI mission reports & Playground progress save to your account'}</p>;
  }
  // With pilot missions, mission work can be saved to the learner's account; exploring itself still saves nothing.
  const saved = missions ? 'exploring saves nothing · mission work is saved only to your account' : 'nothing is saved';
  return <p className="mx-banner">{preview ? `Sample universe · fictional worlds · ${saved} · no XP, rewards or unlocks`
    : `Fictional worlds for exploring · ${saved} · no XP, rewards or unlocks`}</p>;
}

function Chrome({ onClose, preview, missions, playground, children }) {
  const ui = <div className="mx-root" role="region" aria-label="My Universe explorer" onKeyDown={(e) => e.stopPropagation()}>
    <header className="mx-top">
      <div className="mx-brand"><Sparkles size={16} aria-hidden="true" /><span>WeLearn <b>SPARK</b></span></div>
      <div className="mx-crumbs"><span className="mx-crumb-solo">My Universe</span></div>
      <div className="mx-actions"><button type="button" className="mx-leave" onClick={onClose}><LogOut size={16} aria-hidden="true" />Leave universe</button></div>
    </header>
    <Banner preview={preview} missions={missions} playground={playground} />
    <div className="mx-stage"><div className="mx-status">{children}</div></div>
  </div>;
  return typeof document === 'undefined' ? ui : createPortal(ui, document.body);
}

/**
 * My Universe: loads the published cosmos catalog (one version per visit),
 * then opens the explorer. A missing or invalid catalog shows a clear error
 * with Retry instead of a partial universe.
 */
export function MyUniverseExplorer({ catalogUrl = CATALOG_URL, loadCatalog = loadCosmos, ...props }) {
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setState({ status: 'loading' });
    loadCatalog(catalogUrl).then((cosmos) => { if (live) setState({ status: 'ready', cosmos }); }).catch((error) => { if (live) setState({ status: 'failed', error }); });
    return () => { live = false; };
  }, [catalogUrl, loadCatalog, attempt]);
  // Called when a learner returns to the overview: is a newer catalog published? Never interrupts a visit.
  const checkNewer = useCallback(async (version) => {
    try { const next = await loadCatalog(catalogUrl, { fresh: true }); return next.version !== version ? next : null; } catch { return null; }
  }, [catalogUrl, loadCatalog]);
  if (state.status === 'ready') return <ExplorerShell key={state.cosmos.version} cosmos={state.cosmos} checkNewer={checkNewer} onAdopt={(cosmos) => setState({ status: 'ready', cosmos })} {...props} />;
  // The same saving message as the open explorer, so it never says "nothing is saved" first.
  const frame = { onClose: props.onClose, preview: props.preview ?? true, missions: props.missionRegistry?.length > 0, playground: props.enablePlayground };
  if (state.status === 'loading') return <Chrome {...frame}><p role="status">Charting your universe…</p></Chrome>;
  return <Chrome {...frame}>
    <div className="mx-fail" role="alert"><p>The universe map didn’t load, so nothing is shown rather than an incomplete universe.</p>
      <button type="button" className="mx-primary" onClick={() => setAttempt((n) => n + 1)}><RefreshCw size={16} aria-hidden="true" />Try again</button>
      {(props.preview ?? true) && state.error?.problems && <details><summary>Catalog problems ({state.error.problems.length})</summary><ul>{state.error.problems.slice(0, 20).map((p) => <li key={p}>{p}</li>)}</ul></details>}
    </div>
  </Chrome>;
}


/**
 * The explorer itself: Universe → Galaxy → Star system → Planet → Surface, with a
 * complete text view.
 */
function ExplorerShell({ cosmos, checkNewer, onAdopt, onOpenActivity, preview = true, calm = false, active = true, onClose, showMetrics = false, forceTextView = false, failLanding = false, loadEnvironment = defaultLoader,
  missionRegistry = [], missionClient, coopClient = null, crewTransport = undefined, galleryStore = undefined, viewer = null, uid = null, initialMission = null, initialArrival = null, allowInReviewMissions = false,
  arrivalVideos = ARRIVAL_VIDEOS, trustArrivalVideos = false, missionPlan = null, enablePlayground = false, achievedGoals = [] }) {
  // Mission service calls are bound to one learner in one verified organization. Until the host
  // supplies both, nothing is requested and no mission opens (fail closed).
  const viewerKey = scopeKey(viewer);
  const storageUid = viewer?.uid || uid || null;
  const directMissionArrival = Boolean(initialMission?.id || initialArrival?.missionId);
  const [playgroundOpen, setPlaygroundOpen] = useState(false);
  const [buildBay, setBuildBay] = useState(null); // { partIds } while the Build Bay is open
  const [stormOpen, setStormOpen] = useState(false); // surface storm test open on this surface
  const [stormTravelKey, setStormTravelKey] = useState(null); // shot key of the last storm open/close (camera moves from where it is)
  // My Universe lands cleanly in the Universe view so learners can enter the Milky Way first
  // (where the 2060 Origin Comic starts before launching their first mission).
  const [crewDeck, setCrewDeck] = useState(false);
  const [originComicOpen, setOriginComicOpen] = useState(false);
  const originAutoTriggered = useRef(false);
  // Mission maths checkpoint open from the on-planet card: { id, stepTitle } or null.
  const [journeyMathsOpen, setJourneyMathsOpen] = useState(null);
  // Planet mission open from the on-planet card: its id, or null.
  const [planetMissionOpen, setPlanetMissionOpen] = useState(null);
  // Live crews: presence and invites while My Universe is open. Signed-in learners use the class
  // relay; a host can pass its own transport (previews use tabs on one computer), or null for off.
  const crewMe = useMemo(() => (viewer?.uid ? { id: viewer.uid, name: crewDisplayName(firebase.auth?.currentUser?.displayName) } : null), [viewer?.uid]);
  // Optional NASA space weather (a real recent solar flare) for M-dwarf aurora. Signed-in only; ignored if absent.
  const [spaceWeather, setSpaceWeather] = useState(null);
  useEffect(() => {
    if (!viewer?.uid) { setSpaceWeather(null); return undefined; }
    let live = true;
    loadAstronomyBulletin({ auth: firebase.auth, baseUrl: API_BASE }).then((b) => { if (live) setSpaceWeather(b?.spaceWeather || null); });
    return () => { live = false; };
  }, [viewer?.uid]);
  const linkTransport = useMemo(() => {
    if (!enablePlayground || !crewMe) return null;
    if (crewTransport !== undefined) return crewTransport;
    return createRemoteCrewTransport({ auth: firebase.auth, baseUrl: API_BASE });
  }, [enablePlayground, crewMe, crewTransport]);
  const crewLink = useCrewLink(linkTransport, crewMe);
  // Build Bay reports whether it has unsaved changes, so accepting an invite never throws work away silently.
  const buildBayControl = useRef(null);
  const [pendingInvite, setPendingInvite] = useState(null);
  const acceptInvite = (inv) => {
    setPendingInvite(null);
    // A captain alone in an empty crew leaves it to join someone else's.
    if (crewLink.mode) crewLink.leave();
    crewLink.reply(inv, true); setBuildBay(null); setCrewDeck({});
  };
  // Class storm gallery: signed-in learners use the class API; a host can pass its own store
  // (the preview uses one on this device with sample entries), or null for off.
  const stormGallery = useMemo(() => {
    if (!enablePlayground) return null;
    if (galleryStore !== undefined) return galleryStore;
    return crewMe ? createRemoteGalleryStore({ auth: firebase.auth, baseUrl: API_BASE }) : null;
  }, [enablePlayground, galleryStore, crewMe]);
  // The explainer no longer opens on its own: the dashboard is the landing page. It stays on the Guide button.
  const [introOpen, setIntroOpen] = useState(false);
  // Short reward and status messages (credits earned, builds saved, locked galaxies).
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg) => { if (msg) setToast({ msg, id: Date.now() + Math.random() }); }, []);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);
  const [playgroundState, setPlaygroundState] = useState(() => loadPlaygroundState(storageUid, cosmos.planets[0]?.id || 'thalassa'));
  const [classmatePeers, setClassmatePeers] = useState([]);
  const [visitingPeer, setVisitingPeer] = useState(null);
  const [remoteHydrated, setRemoteHydrated] = useState(!viewer?.uid);
  const playgroundBtnRef = useRef(null);

  const cachePlayground = useCallback((next) => {
    setPlaygroundState(next);
    savePlaygroundState(storageUid, next);
  }, [storageUid]);

  const lastPlaygroundSave = useRef(null);
  const updatePlayground = useCallback((next) => {
    cachePlayground(next);
    if (viewer?.uid) {
      const save = saveRemotePlaygroundState({ auth: firebase.auth, baseUrl: API_BASE, state: next });
      lastPlaygroundSave.current = { key: viewerKey, planetId: next.claimedPlanetId, save };
      save.then(saved => { if (!saved) notify('Saved on this device only. Check your connection before leaving.'); });
    }
  }, [cachePlayground, viewer?.uid, viewerKey, notify]);

  // Comfort & Focus (2e) settings and reflections live in journey, so they follow the learner.
  const comfortAcc = useMemo(() => accommodationsOf(playgroundState), [playgroundState]);
  const comfortRef = useRef(playgroundState);
  comfortRef.current = playgroundState;
  const comfortValue = useMemo(() => ({
    acc: comfortAcc,
    setAcc: enablePlayground ? (key, value) => updatePlayground(setAccommodation(comfortRef.current, key, value)) : null,
    reflections: playgroundState.journey?.reflections || {},
    saveReflection: enablePlayground ? (key, text) => updatePlayground(saveReflectionTo(comfortRef.current, key, text)) : null
  }), [comfortAcc, enablePlayground, updatePlayground, playgroundState.journey?.reflections]);

  // Signed-in learners advance the week on the server (it owns the week and the hazards).
  // Save the device copy first so progress made since the last save is not replaced.
  const handleRunWeeklyEvent = useCallback(async (planetIds) => {
    if (!viewer?.uid) return { status: 'unavailable' };
    await saveRemotePlaygroundState({ auth: firebase.auth, baseUrl: API_BASE, state: playgroundState });
    const runFn = coopClient?.runWeeklyEvent || runWeeklyEventRemote;
    const res = await runFn({ auth: firebase.auth, baseUrl: API_BASE, planetIds });
    if (res?.status !== 'ok' || !res.state) return { status: res?.status === 'too-soon' ? 'too-soon' : 'unavailable' };
    const merged = mergeRemotePlaygroundState(playgroundState, res.state);
    setPlaygroundState(merged);
    savePlaygroundState(storageUid, merged);
    return { status: 'ok', state: merged };
  }, [viewer?.uid, playgroundState, coopClient, storageUid]);

  // Signed-in learners send hazard aid through the server, which checks the stored hazard and pays.
  // Save the device copy first so progress made since the last save is not replaced.
  const handleSendHazardAid = useCallback(async (planetId) => {
    if (!viewer?.uid || !planetId) return { status: 'unavailable' };
    await saveRemotePlaygroundState({ auth: firebase.auth, baseUrl: API_BASE, state: playgroundState });
    const sendFn = coopClient?.sendHazardAid || sendHazardAidRemote;
    const res = await sendFn({ auth: firebase.auth, baseUrl: API_BASE, targetPlanetId: planetId });
    if (res?.status === 'rejected') {
      // The device copy is behind the server (aid already sent, or the hazard is gone): catch up.
      const remote = await loadRemotePlaygroundState({ auth: firebase.auth, baseUrl: API_BASE });
      if (remote) {
        setPlaygroundState((prev) => {
          const caughtUp = mergeRemotePlaygroundState(prev, remote);
          savePlaygroundState(storageUid, caughtUp);
          return caughtUp;
        });
      }
      return { status: 'rejected', reason: res.reason };
    }
    if (res?.status !== 'ok' || !res.state) return { status: 'unavailable' };
    const merged = mergeRemotePlaygroundState(playgroundState, res.state);
    setPlaygroundState(merged);
    savePlaygroundState(storageUid, merged);
    return { status: 'ok', state: merged, creditDelta: res.creditDelta };
  }, [viewer?.uid, playgroundState, coopClient, storageUid]);

  const refreshRemotePlayground = useCallback(async () => {
    if (!enablePlayground || !viewer?.uid) return null;
    const remote = await loadRemotePlaygroundState({ auth: firebase.auth, baseUrl: API_BASE });
    if (remote) {
      setPlaygroundState((prev) => {
        const merged = mergeRemotePlaygroundState(prev, remote);
        savePlaygroundState(storageUid, merged);
        return merged;
      });
    }
    return remote;
  }, [enablePlayground, viewer?.uid, storageUid]);

  const [livingOwner, setLivingOwner] = useState(null);
  const livingPlanetId = playgroundState.claimedPlanetId;
  const livingGalaxy = cosmos.systemById(cosmos.planetById(livingPlanetId)?.systemId)?.galaxyId;
  const eligible = Boolean(viewerKey && livingOwner?.key === viewerKey && enablePlayground && remoteHydrated &&
    isGalaxyUnlocked(playgroundState, livingGalaxy));
  const assigned = eligible && livingOwner.ids.includes(livingPlanetId);
  const registering = eligible && livingOwner.canRegister && !assigned && livingOwner.blocked !== livingPlanetId;
  useEffect(() => {
    if (!registering) return;
    let live = true;
    const pending = lastPlaygroundSave.current;
    async function register() {
      // A planet switch is queued behind earlier saves. Wait until the server
      // has stored this selection before asking it to verify stewardship.
      if (pending?.key === viewerKey && pending.planetId === livingPlanetId && !await pending.save)
        throw new Error('Save your planet selection before opening Living Base.');
      if (!live) return;
      await livingRequest({ uid: viewer.uid, auth: firebase.auth, baseUrl: API_BASE, planetId: livingPlanetId }, '/stewardship', {});
      if (live) setLivingOwner(old => old?.key === viewerKey
        ? { ...old, ids: [...new Set([...old.ids, livingPlanetId])], blocked: null } : old);
    }
    register().catch(error => {
      if (!live) return;
      const message = error.status ? error.message : 'Unable to confirm stewardship. Reopen My Universe to retry.';
      setLivingOwner(old => old?.key === viewerKey ? { ...old, blocked: livingPlanetId, message } : old);
      notify(message);
    });
    return () => { live = false; };
  }, [registering, viewerKey, viewer?.uid, livingPlanetId, notify]);
  const living = useLivingBase(
    assigned ? viewer.uid : null,
    firebase.auth, API_BASE, refreshRemotePlayground, livingPlanetId, viewerKey
  );

  useEffect(() => {
    if (!enablePlayground || !viewer?.uid) {
      setRemoteHydrated(true);
      return undefined;
    }
    let live = true;
    setRemoteHydrated(false);
    setLivingOwner(null);
    loadRemotePlaygroundState({ auth: firebase.auth, baseUrl: API_BASE, onLivingPlanet: (planet, canRegister) => {
      if (live) setLivingOwner({ key: viewerKey, ids: planet, canRegister });
    } }).then((remote) => {
      if (!live) return;
      if (remote) {
        setPlaygroundState((prev) => {
          const merged = mergeRemotePlaygroundState(prev, remote);
          savePlaygroundState(storageUid, merged);
          return merged;
        });
      }
      setRemoteHydrated(true);
    });
    return () => { live = false; };
  }, [enablePlayground, viewer?.uid, storageUid, viewerKey]);

  useEffect(() => {
    if (!enablePlayground || !viewer?.uid) {
      setClassmatePeers([]);
      setVisitingPeer(null);
      return undefined;
    }
    let live = true;
    const loader = coopClient?.loadClassmates || loadClassmatePlanets;
    loader({ auth: firebase.auth, baseUrl: API_BASE }).then((peers) => {
      if (live && Array.isArray(peers)) setClassmatePeers(peers);
    });
    return () => { live = false; };
  }, [enablePlayground, viewer?.uid, coopClient]);

  useEffect(() => {
    if (!enablePlayground || !achievedGoals?.length || !remoteHydrated) return;
    setPlaygroundState((prev) => {
      const synced = syncAchievedGoals(prev, achievedGoals);
      if (synced.newlyAwarded > 0) {
        savePlaygroundState(storageUid, synced.state);
        if (viewer?.uid) saveRemotePlaygroundState({ auth: firebase.auth, baseUrl: API_BASE, state: synced.state });
      }
      return synced.newlyAwarded > 0 ? synced.state : prev;
    });
  }, [enablePlayground, achievedGoals, remoteHydrated, storageUid, viewer?.uid]);

  const base = missionClient || defaultClient();
  const client = useMemo(() => (viewerKey ? base.withScope({ uid: viewer.uid, orgId: viewer.orgId }) : null), [base, viewerKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // Access answers are tagged with the scope that asked; a different viewer never sees them, even for one render.
  const [accessReply, setAccessReply] = useState(null);
  const serverAccess = accessReply && accessReply.key === viewerKey ? accessReply.destinations : null;
  // Mission journey: planets in galaxies the learner has not opened yet are view only (no landing).
  const lockKey = enablePlayground ? CREW_GALAXIES.map((g) => (isGalaxyUnlocked(playgroundState, g.galaxyId) ? 1 : 0)).join('') : '';
  const journeyLock = useMemo(() => {
    if (!enablePlayground) return null;
    const st = playgroundState;
    const nameOf = (gid) => cosmos.galaxyById?.(gid)?.name || gid;
    return (p) => {
      const gid = p ? cosmos.systemById?.(p.systemId)?.galaxyId : null;
      return gid ? galaxyLockMessage(st, gid, nameOf) : null;
    };
  }, [enablePlayground, lockKey, cosmos]); // eslint-disable-line react-hooks/exhaustive-deps
  const opts = useMemo(() => ({ preview, serverAccess, pilotRegistry: missionRegistry, journeyLock }), [preview, serverAccess, missionRegistry, journeyLock]);
  const webgl = useMemo(() => !forceTextView && hasWebGL2(), [forceTextView]);
  // initialMission is the explicit technical deep link (tests, drafts, device checks); it wins over an arrival.
  const arrivalEntry = initialMission ? null : initialArrival;
  const [state, setState] = useState(() => {
    const nav = arrivalNav(arrivalEntry, cosmos, { preview, serverAccess: null, pilotRegistry: missionRegistry });
    return { nav, travel: { from: 'approach', duration: 1.8 }, panelOpen: !arrivesOn(nav, cosmos), sheetExpanded: false };
  });
  const { nav, travel, panelOpen, sheetExpanded } = state;
  const [view, setView] = useState(webgl ? '3d' : 'text');
  const [contextLost, setContextLost] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [restoring3d, setRestoring3d] = useState(false);
  const [restoreFailed, setRestoreFailed] = useState(false);
  const canvasElRef = useRef(null);

  const handleContextLost = useCallback((e) => {
    e.preventDefault();
    setContextLost(true);
    setRestoreFailed(false);
    setRestoring3d(false);
  }, []);

  const handleContextRestored = useCallback(() => {
    setContextLost(false);
    setRestoreFailed(false);
    setRestoring3d(false);
    setView((v) => (v === '3d' ? '3d' : v));
  }, []);

  const registerCanvas = useCallback((gl) => {
    const el = gl?.domElement;
    if (!el) return;
    try { // A software renderer cannot keep up with Ultra.
      const ctx = gl.getContext(), info = ctx.getExtension('WEBGL_debug_renderer_info');
      const name = info ? String(ctx.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
      if (/swiftshader|llvmpipe|software|basic render/i.test(name)) setQuality((q) => (q === 'ultra' ? 'high' : q));
    } catch { /* detail detection is best effort */ }
    if (canvasElRef.current && canvasElRef.current !== el) {
      canvasElRef.current.removeEventListener('webglcontextlost', handleContextLost);
      canvasElRef.current.removeEventListener('webglcontextrestored', handleContextRestored);
    }
    canvasElRef.current = el;
    el.addEventListener('webglcontextlost', handleContextLost);
    el.addEventListener('webglcontextrestored', handleContextRestored);
  }, [handleContextLost, handleContextRestored]);

  useEffect(() => {
    return () => {
      if (canvasElRef.current) {
        canvasElRef.current.removeEventListener('webglcontextlost', handleContextLost);
        canvasElRef.current.removeEventListener('webglcontextrestored', handleContextRestored);
        canvasElRef.current = null;
      }
    };
  }, [handleContextLost, handleContextRestored]);

  const retry3d = useCallback(() => {
    if (restoring3d) return;
    setRestoring3d(true);
    setRestoreFailed(false);
    setTimeout(() => {
      if (!mounted.current) return;
      if (hasWebGL2()) {
        setRetryKey((k) => k + 1);
        setContextLost(false);
        setRestoring3d(false);
        setRestoreFailed(false);
        setView('3d');
      } else {
        setRestoring3d(false);
        setRestoreFailed(true);
        setContextLost(true);
      }
    }, 150);
  }, [restoring3d]);

  const [reduced, setReduced] = useState(false);
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.visibilityState === 'hidden'); // opened in a background tab counts as hidden
  const [quality, setQuality] = useState(autoQuality);
  const low = quality === 'standard', ultra = quality === 'ultra';
  const [traveling, setTraveling] = useState(false);
  const [env, setEnv] = useState({ status: 'idle', Comp: null, kind: null });
  const [newer, setNewer] = useState(null);
  const [missionId, setMissionId] = useState(initialMission?.id ?? null); // deep link (previews and device tests)
  const [missionInitial, setMissionInitial] = useState(initialMission); // the route (and deep-link state) to open with
  // Set below to the lock message of the planet being viewed (missions there do not start while it is locked).
  const missionLock = useRef(null);
  const openMission = useCallback((id, start = null) => {
    if (missionLock.current) { notify(missionLock.current); return; }
    setMissionInitial(start); setMissionId(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pilotEntry = missionId ? findPilotMission(missionRegistry, missionId) : null;
  const mission = !pilotEntry && MISSIONS.find((m) => m.id === missionId) || null;
  const [metrics, setMetrics] = useState(null);
  const [, tick] = useState(0);
  useEffect(() => { if (!showMetrics) return undefined; const id = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(id); }, [showMetrics]);
  const api = useRef(null), live = useRef(null), heading = useRef(null), root = useRef(null), mounted = useRef(true);
  const toggleBtn = useRef(null), dragging = useRef(false), wasPanelOpen = useRef(true);

  const here = current(nav);
  const motion = !reduced && !calm;
  const environment = here.level === 'environment' ? cosmos.environmentById(here.id) : null;
  const planet = here.level === 'planet' ? cosmos.planetById(here.id) : null;
  const landable = canLand(planet, opts);
  const in3d = view === '3d' && webgl && !contextLost;

  // Arrival on a supported surface: time, placement and choice belong to this learner/org and planet only.
  const arrivalPlanetId = environment?.planetId || null;
  const designFor = arrivalPlanetId ? getPlanetArrivalDesign(arrivalPlanetId) : null;
  const arrivalDesign = designFor && designFor.environmentId === environment.id ? designFor : null;
  const missionOpen = !!(mission || pilotEntry);
  const surfaceReady = !environment ? false : in3d ? env.status === 'ready' && env.kind === environment.sceneKind && !traveling : true;
  // The how-to clip for this visit's single mission, if one is uploaded. Watching it is not exploring time.
  const [videoStates, setVideoStates] = useState({});
  const visitKey = `${viewerKey || 'guest'}|${arrivalPlanetId}`;
  const videoState = videoStates[visitKey] || null;
  const [arrival, arrivalDo, arrivalHold] = usePlanetArrival({ owner: viewerKey || 'guest', planetId: arrivalPlanetId, design: arrivalDesign,
    flags: { active, visible: !hidden, ready: surfaceReady && videoState !== 'playing', missionOpen } });
  const expedition = useMemo(() => resolveExpedition(arrivalEntry, missionRegistry, opts), [arrivalEntry, missionRegistry, opts]);
  const choices = useMemo(() => (arrivalPlanetId ? arrivalChoices(arrivalPlanetId, expedition, opts) : []), [arrivalPlanetId, expedition, opts]);
  const video = useMemo(() => (choices.length === 1 ? videoFor(choices[0], arrivalVideos, { trusted: trustArrivalVideos }) : null), [choices, arrivalVideos, trustArrivalVideos]);
  const siteAt = (id) => {
    const site = arrivalDesign?.sites.find((x) => x.id === id), loc = site && environment.locations.find((l) => l.id === site.locationId);
    return loc ? { id, x: loc.position[0] + site.offset[0], z: loc.position[2] + site.offset[2] } : null;
  };
  const equipment = arrivalDesign && arrival ? {
    kind: arrivalDesign.equipment.id,
    placed: arrival.placedSiteId ? siteAt(arrival.placedSiteId) : null,
    preview: arrival.phase === 'placing' && arrival.siteId && arrival.siteId !== arrival.placedSiteId ? siteAt(arrival.siteId) : null
  } : null;

  const playgroundOpenRef = useRef(playgroundOpen);
  playgroundOpenRef.current = playgroundOpen;

  const go = useCallback((action) => setState((s) => {
    const next = reduce(s.nav, { ...action, opts, cosmos });
    if (next === s.nav) return s;
    const t = transitionBetween(s.nav, next);
    const landing = arrivesOn(next, cosmos) && !arrivesOn(s.nav, cosmos);
    const open = playgroundOpenRef.current ? false
      : landing ? false : action.quiet ? s.panelOpen : nextPanelOpen(s.panelOpen, s.nav, next, { dragging: dragging.current });
    const resetExpand = open && (!s.panelOpen || s.nav.path.length !== next.path.length || s.nav.selected !== next.selected);
    return {
      nav: next,
      travel: t.kind === 'none' ? s.travel : t,
      panelOpen: open,
      sheetExpanded: resetExpand ? false : s.sheetExpanded
    };
  }), [opts, cosmos]);

  const togglePanel = useCallback(() => {
    setState((s) => {
      if (dragging.current) return s;
      const nextOpen = !s.panelOpen;
      if (nextOpen) setPlaygroundOpen(false);
      return { ...s, panelOpen: nextOpen, sheetExpanded: false };
    });
  }, []);

  const togglePlayground = useCallback(() => {
    setPlaygroundOpen((prev) => {
      const next = !prev;
      if (next) setState((s) => (s.panelOpen ? { ...s, panelOpen: false, sheetExpanded: false } : s));
      return next;
    });
  }, []);

  const onDragChange = useCallback((isDragging) => {
    dragging.current = isDragging;
  }, []);

  useEffect(() => {
    mounted.current = true;
    const opener = typeof document !== 'undefined' ? document.activeElement : null;
    const appRoot = typeof document !== 'undefined' ? document.getElementById('root') : null;
    const madeInert = Boolean(appRoot && (!root.current || !appRoot.contains(root.current)) && !appRoot.inert);
    if (madeInert) appRoot.inert = true;

    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(!!mq?.matches); sync(); mq?.addEventListener?.('change', sync);
    const vis = () => setHidden(document.visibilityState === 'hidden'); vis(); document.addEventListener('visibilitychange', vis);
    const overflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    heading.current?.focus();
    return () => {
      mounted.current = false;
      if (madeInert && appRoot) appRoot.inert = false;
      mq?.removeEventListener?.('change', sync);
      document.removeEventListener('visibilitychange', vis);
      document.body.style.overflow = overflow;
      document.body.style.cursor = '';
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) {
        opener.focus();
      }
    };
  }, []);

  // Announce each new view, and keep keyboard focus inside the explorer when the focused button disappears.
  useEffect(() => {
    if (live.current) live.current.textContent = describeView(nav, opts, cosmos);
    if (root.current && !root.current.contains(document.activeElement)) {
      (panelOpen ? heading.current : toggleBtn.current)?.focus();
    }
  }, [nav, opts, cosmos, panelOpen]);

  // When the details panel hides, move focus to the toggle button so focus stays inside the explorer.
  useEffect(() => {
    if (wasPanelOpen.current && !panelOpen && in3d) {
      toggleBtn.current?.focus();
    }
    wasPanelOpen.current = panelOpen;
  }, [panelOpen, in3d]);

  // Ensure landing errors and the newer-version offer are always visible in the panel.
  useEffect(() => {
    if (env.status === 'failed' || (newer && here.level === 'universe')) {
      setState((s) => (s.panelOpen ? s : { ...s, panelOpen: true }));
    }
  }, [env.status, newer, here.level]);

  // Destination access from the mission service when conditional planets exist.
  const planetIds = useMemo(() => (cosmos.planets || []).map((p) => p.id), [cosmos]);
  const hasRestrictedPlanets = useMemo(
    () => (cosmos.planets || []).some((p) => p.access && p.access !== 'public'),
    [cosmos]
  );
  useEffect(() => {
    let alive = true;
    setAccessReply(null);
    if (!planetIds.length || !client || !hasRestrictedPlanets) return undefined;
    client.access(planetIds).then((res) => {
      if (alive) setAccessReply(res.state === 'loaded' && res.data?.destinations ? { key: viewerKey, destinations: res.data.destinations } : null);
    });
    return () => { alive = false; };
  }, [planetIds, hasRestrictedPlanets, missionId, client, viewerKey]);

  // Session pinning: the visit keeps the catalog it opened with. Coming back to the overview checks quietly
  // for a newer published version and offers it; it is never swapped in mid-journey.
  const wentDeeper = useRef(false);
  useEffect(() => {
    if (nav.path.length > 1) { wentDeeper.current = true; return; }
    if (!wentDeeper.current || !checkNewer) return;
    wentDeeper.current = false;
    checkNewer(cosmos.version).then((next) => { if (next && mounted.current) setNewer(next); });
  }, [nav.path.length, checkNewer, cosmos.version]);

  // Browser Back follows the explorer's back stack: each level inward adds a same-URL history entry
  // (the hash router ignores these). Leaving or jumping outward removes them again quietly.
  const histDepth = useRef(0), skipPop = useRef(0), closing = useRef(false), onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const depth = nav.path.length - 1;
    while (histDepth.current < depth) { histDepth.current += 1; window.history.pushState({ mxDepth: histDepth.current, mxPath: nav.path.slice(0, histDepth.current + 1) }, ''); }
    if (histDepth.current > depth) { skipPop.current += 1; window.history.go(depth - histDepth.current); histDepth.current = depth; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav.path.length]);
  useEffect(() => {
    const onPop = (e) => {
      const depth = e.state?.mxDepth ?? 0;
      if (closing.current) { closing.current = false; histDepth.current = 0; onCloseRef.current?.(); return; }
      if (skipPop.current) { skipPop.current -= 1; return; }
      // Back keeps the place you came from focused; Forward restores the deeper path saved with the entry.
      const forward = depth > histDepth.current && Array.isArray(e.state?.mxPath);
      histDepth.current = depth;
      go(forward ? { type: 'jump', path: e.state.mxPath } : { type: 'goto', depth });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [go]);
  const leave = useCallback(() => {
    if (!histDepth.current) { onCloseRef.current?.(); return; }
    closing.current = true; window.history.go(-histDepth.current);
    setTimeout(() => { if (closing.current) { closing.current = false; onCloseRef.current?.(); } }, 600);
  }, []);
  const handleOpenActivity = useCallback((actId, actOpts) => {
    if (!onOpenActivity) return;
    histDepth.current = 0;
    try { window.history.replaceState(null, ''); } catch { /* non-fatal */ }
    onOpenActivity(actId, actOpts);
  }, [onOpenActivity]);

  const handleVisitPeer = useCallback(async (peer) => {
    if (!peer?.peerId) return;
    const visitFn = coopClient?.visitPeer || visitClassmatePlanet;
    const remoteVisit = viewer?.uid
      ? await visitFn({ auth: firebase.auth, baseUrl: API_BASE, peerId: peer.peerId, planetId: peer.claimedPlanetId })
      : null;
    const snapshot = remoteVisit || {
      peerId: peer.peerId,
      stewardName: peer.stewardName || 'Classmate',
      planetId: peer.claimedPlanetId || 'thalassa',
      record: peer.planet || { planetId: peer.claimedPlanetId || 'thalassa', habitability: 35, features: [] },
      unlockedFacilities: peer.unlockedFacilities || []
    };
    setVisitingPeer(snapshot);
    const p = cosmos.planetById(snapshot.planetId);
    const path = p && canLand(p, opts)
      ? pathTo('environment', p.environmentId, cosmos)
      : pathTo('planet', snapshot.planetId, cosmos);
    if (path) {
      go({ type: 'jump', path });
      if (webgl && !contextLost) setView('3d');
    }
    if (typeof window !== 'undefined' && window.innerWidth <= 820) {
      setPlaygroundOpen(false);
    }
  }, [coopClient, viewer?.uid, cosmos, opts, go, webgl, contextLost]);

  const handleExitVisit = useCallback(() => {
    setVisitingPeer(null);
    const ownId = playgroundState.claimedPlanetId || cosmos.planets[0]?.id;
    const p = ownId ? cosmos.planetById(ownId) : null;
    const path = p && canLand(p, opts)
      ? pathTo('environment', p.environmentId, cosmos)
      : (ownId ? pathTo('planet', ownId, cosmos) : null);
    if (path) go({ type: 'jump', path });
  }, [playgroundState.claimedPlanetId, cosmos, opts, go]);

  const handleSendCoopAid = useCallback(async (peer) => {
    if (!peer?.peerId || !peer?.claimedPlanetId) return { ok: false };
    const sendFn = coopClient?.sendAid || sendCoopAidRemote;
    const res = await sendFn({
      auth: firebase.auth,
      baseUrl: API_BASE,
      targetPlanetId: peer.claimedPlanetId,
      targetPeerId: peer.peerId
    });
    if (res?.ok && res.state) {
      setPlaygroundState(res.state);
      savePlaygroundState(storageUid, res.state);
      setClassmatePeers((prev) => prev.map((item) => (
        item.peerId === peer.peerId
          ? {
              ...item,
              planet: {
                ...(item.planet || {}),
                habitability: Math.min(100, ((item.planet?.habitability) ?? 35) + 10),
                activeHazard: null
              }
            }
          : item
      )));
      setVisitingPeer((prev) => (
        prev?.peerId === peer.peerId
          ? {
              ...prev,
              record: {
                ...(prev.record || {}),
                habitability: Math.min(100, ((prev.record?.habitability) ?? 35) + 10),
                activeHazard: null
              }
            }
          : prev
      ));
    }
    return res;
  }, [coopClient, storageUid]);

  // The surface to prepare: the one we are on, or the landing site of the planet being inspected.
  const targetKind = (environment || (landable ? cosmos.environmentById(planet.environmentId) : null))?.sceneKind || null;
  const load = useCallback((kind = targetKind) => {
    if (!kind) return;
    setEnv({ status: 'loading', Comp: null, kind });
    loadEnvironment({ fail: failLanding, sceneKind: kind })
      .then((m) => { if (mounted.current) setEnv({ status: 'ready', Comp: m.default, kind }); })
      .catch(() => { if (mounted.current) setEnv({ status: 'failed', Comp: null, kind }); });
  }, [loadEnvironment, failLanding, targetKind]);

  // Prefetch the surface while its planet is inspected (or when arriving straight from the text view).
  useEffect(() => {
    if (in3d && targetKind && (env.kind !== targetKind || env.status === 'idle') && env.status !== 'loading') load(targetKind);
  }, [targetKind, in3d, env.kind, env.status, load]);

  const shotKey = JSON.stringify([nav.path, framedSelection(nav)]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shot = useMemo(() => shotFor(here, framedSelection(nav), environment, cosmos), [shotKey]);

  function onKeyDown(e) {
    e.stopPropagation(); // the dashboard deck must not change slides underneath
    if (mission || pilotEntry || introOpen || playgroundOpen || buildBay || crewDeck) return; // active overlays handle their own keys
    if (e.target.closest?.('input, textarea, select')) return;
    const k = e.key;
    if (k === 'Escape') { if (nav.path.length > 1 || nav.selected) { e.preventDefault(); go({ type: 'back' }); } return; }
    if (k === 'l' || k === 'L') {
      if (webgl && !contextLost) setView((v) => (v === '3d' ? 'text' : '3d'));
      else if (contextLost) retry3d();
      return;
    }
    if (!in3d) return;
    if ((k === 'd' || k === 'D') && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); togglePanel(); return; }
    if (!api.current) return;
    if (k === 'ArrowLeft') { e.preventDefault(); api.current.orbit(-12, 0); }
    else if (k === 'ArrowRight') { e.preventDefault(); api.current.orbit(12, 0); }
    else if (k === 'ArrowUp') { e.preventDefault(); api.current.orbit(0, -10); }
    else if (k === 'ArrowDown') { e.preventDefault(); api.current.orbit(0, 10); }
    else if (k === '+' || k === '=') api.current.zoom(0.85);
    else if (k === '-' || k === '_') api.current.zoom(1.18);
    else if (k === 'r' || k === 'R') api.current.reset();
  }

  const running = active && !hidden && (traveling || (here.level === 'environment' && motion));
  const select = (id) => { if (!dragging.current) go({ type: 'select', id }); };
  const selectQuietly = (id) => go({ type: 'select', id, quiet: true }); // a site chosen in the card frames it without reopening the dock

  const activePlanetsMap = useMemo(() => {
    if (!enablePlayground) return null;
    if (!visitingPeer?.planetId || !visitingPeer?.record) return playgroundState.planets;
    return { ...(playgroundState.planets || {}), [visitingPeer.planetId]: visitingPeer.record };
  }, [enablePlayground, playgroundState.planets, visitingPeer]);

  const isVisitingSurface = Boolean(visitingPeer && environment?.planetId === visitingPeer.planetId);
  const surfaceRecord = enablePlayground
    ? (isVisitingSurface ? visitingPeer.record : (playgroundState.planets?.[environment?.planetId] || null))
    : null;
  const surfaceFacilities = enablePlayground
    ? (isVisitingSurface ? (visitingPeer.unlockedFacilities || []) : (playgroundState.unlockedFacilities || []))
    : [];

  // The learner's own Build Bay base stands on their planet (classmates' bases are not shared yet).
  const liveSurface = !isVisitingSurface && environment?.planetId === livingPlanetId ? living?.world : null;
  const surfaceLayout = liveSurface?.items ?? (enablePlayground && !isVisitingSurface && environment ? getLayout(playgroundState, environment.planetId) : []);
  const ownPlanet = cosmos.planetById(playgroundState.claimedPlanetId) || cosmos.planets[0];
  const buildPlanet = buildBay?.planetId ? cosmos.planetById(buildBay.planetId) : null;
  const pendingParts = enablePlayground && ownPlanet ? newlyUnlockedParts(playgroundState, ownPlanet.id) : [];
  // Storm test on the planet surface: build on the real ground, then face a forecast storm.
  // Thalassa: the storm tests the site the crew chose in the comic story (ridge or quarry).
  const storySite = environment?.planetId === 'thalassa' ? storyPrelude(playgroundState, 'lyra-spiral')?.decisions?.site || null : null;
  const stormBase = useMemo(() => {
    const b = environment ? surfaceBaseFor(environment.sceneKind, storySite, environment.planetId) : null;
    return b && environment.planetId === 'thalassa' && !b.note ? { ...b, note: PIER_NOTE } : b;
  }, [environment, storySite]);
  const canStormTest = enablePlayground && !isVisitingSurface && Boolean(stormBase) && in3d;
  // A different surface (or leaving the surface) closes the storm test.
  useEffect(() => { setStormOpen(false); }, [environment?.id]);
  const stormActive = canStormTest && stormOpen;
  const closeStormTest = () => { setStormOpen(false); setStormTravelKey(shotKey); };
  // Surface edits and the Build Bay share the same versioned command.
  const stormState = useMemo(() => liveSurface?.items ? {
    ...playgroundState, buildLayouts: { ...playgroundState.buildLayouts, [livingPlanetId]: { items: liveSurface.items } }
  } : playgroundState, [liveSurface, playgroundState]);
  const saveSurface = async next => {
    if (registering && environment?.planetId === livingPlanetId) return notify('Wait for stewardship to sync.');
    if (!assigned || environment?.planetId !== livingPlanetId) return updatePlayground(next);
    if (!living || living.busy) return notify('Wait for the grid to sync before placing another part.');
    const saved = await living.commit('/build', { items: getLayout(next, livingPlanetId) }, living.world.version);
    if (saved) cachePlayground(next);
    else notify('Surface change not saved. Check the grid in the Build Bay.');
  };
  const stormRun = useSurfaceStormSession({ active: stormActive, state: stormState, planetId: environment?.planetId, base: stormBase || SURFACE_BASES['ocean-station'], onChange: saveSurface,
    untimed: comfortAcc.untimed, calm: comfortAcc.calmVisuals || reduced });
  const stormCam = useMemo(() => (stormBase ? stormShot(stormBase) : null), [stormBase]);
  const openStormTest = () => {
    setPlaygroundOpen(false);
    setState((s) => (s.panelOpen ? { ...s, panelOpen: false, sheetExpanded: false } : s));
    setStormOpen(true); setStormTravelKey(shotKey);
  };
  const openBuildBay = (partIds = [], o = {}) => {
    const target = o.planetId ? cosmos.planetById(o.planetId) : ownPlanet;
    const lock = target && journeyLock ? journeyLock(target) : null;
    if (lock) { notify(lock); return; }
    setBuildBay({ partIds: partIds.length ? partIds : pendingParts.map((p) => p.id), challengeId: o.challengeId || null, planetId: o.planetId || null });
  };
  const viewedPlanet = environment ? cosmos.planetById(environment.planetId) : planet;
  missionLock.current = viewedPlanet && journeyLock ? journeyLock(viewedPlanet) : null;
  /** A finished mission build: save it, pay the build bonus once, say so, and go back to the planet. */
  const finishBuild = (next) => {
    const id = buildBay?.challengeId;
    const target = buildPlanet || ownPlanet;
    if (isLabBuild(id)) {
      updatePlayground(journeyGalaxy ? markLabDone(next, journeyGalaxy) : next);
      notify(`${journeyGalaxy ? labInfo(journeyGalaxy).title.replace(/^Set up your /, '').replace(/^./, (c) => c.toUpperCase()) : 'Field lab'} set up! Your mission kit is ready for the next step.`);
    } else {
      const res = markMissionBuilt(next, id);
      updatePlayground(res.state);
      notify(`${missionById(id)?.title || 'Mission build'} saved!${res.first ? ` +${BUILD_CREDITS} Cr` : ''}`);
    }
    setBuildBay(null);
    if (target && environment?.planetId !== target.id) flyToPlanet(target);
  };

  // Mission journey: the galaxy being played, its planet and the task card on the planet.
  const journeyGalaxy = enablePlayground ? activeGalaxy(playgroundState) : null;
  const journeyPlanetId = journeyGalaxy ? journeyPlanet(journeyGalaxy) : null;
  const journeyPlanetObj = journeyPlanetId ? cosmos.planetById(journeyPlanetId) : null;
  // While the Build Bay or a storm test covers the journey card, pin that step's goal at the top.
  // A storm or hazard test on another planet is not this journey's storm step, so nothing is pinned then.
  const goalStepId = !journeyGalaxy || !(buildBay || stormActive) || (stormActive && environment?.planetId !== journeyPlanetId) ? null
    : stormActive ? 'storm'
      : isLabBuild(buildBay.challengeId) ? 'lab'
        : (() => { const pr = galaxyProgress(playgroundState, journeyGalaxy); return pr.steps.find((st) => st.build && st.build === buildBay.challengeId)?.id || pr.next?.id || null; })();
  const goalPill = goalStepId ? activeGoal(playgroundState, journeyGalaxy, goalStepId, journeyPlanetObj?.name) : null;
  const flyToPlanet = (planet) => {
    if (!planet) return;
    setVisitingPeer(null); setPlaygroundOpen(false);
    const path = canLand(planet, opts) ? pathTo('environment', planet.environmentId, cosmos) : pathTo('planet', planet.id, cosmos);
    if (path) { go({ type: 'jump', path }); if (webgl && !contextLost) setView('3d'); }
  };
  const openJourneyLab = () => { if (journeyPlanetId) openBuildBay([], { challengeId: labBuildFor(journeyGalaxy), planetId: journeyPlanetId }); };

  // Guided 2060 Origin Story & Role Guide: opens automatically at the very start of My Universe
  // for first-time learners so they understand the 2060 backstory, each crew role's job,
  // and their first goal (operate the Pathfinder & land on Thalassa in the Milky Way).
  const originSeen = enablePlayground ? hasSeenOriginComic(playgroundState, storageUid) : true;
  const enterMilkyWay = () => {
    const path = pathTo('galaxy', 'lyra-spiral', cosmos);
    if (path) go({ type: 'jump', path });
  };
  const finishOriginComic = (roleId, launchFirstMission) => {
    markOriginComicSeen(storageUid);
    const next = saveOriginComicProgress(playgroundState, roleId);
    updatePlayground(next);
    setOriginComicOpen(false);
    if (launchFirstMission) {
      enterMilkyWay();
      if (hasLanded(next, 'lyra-spiral')) {
        flyToPlanet(cosmos.planetById(journeyPlanet('lyra-spiral')));
      } else {
        setCrewDeck({ start: { galaxyId: 'lyra-spiral', mode: 'prep' } });
      }
    }
  };
  useEffect(() => {
    if (!enablePlayground || directMissionArrival || !remoteHydrated || originSeen || originAutoTriggered.current) return;
    if ((here.level === 'universe' || (here.level === 'galaxy' && here.id === 'lyra-spiral')) && !crewDeck && !buildBay && !playgroundOpen) {
      originAutoTriggered.current = true;
      setOriginComicOpen(true);
    }
  }, [enablePlayground, directMissionArrival, remoteHydrated, originSeen, here.level, here.id, crewDeck, buildBay, playgroundOpen]);

  // Galaxy complete: pay the galaxy bonus once (journey.galaxiesRewarded) and say so.
  useEffect(() => {
    if (!enablePlayground || !remoteHydrated) return;
    const res = awardGalaxyBonuses(playgroundState);
    if (!res.awarded.length) return;
    updatePlayground(res.state);
    const names = res.awarded.map((gid) => cosmos.galaxyById?.(gid)?.name || gid).join(' and ');
    notify(`${names} complete! +${res.credits} Cr galaxy bonus.`);
  }, [enablePlayground, remoteHydrated, playgroundState, updatePlayground, notify, cosmos]);

  // A finished lab checklist sends the mission kit for the storm (once).
  useEffect(() => {
    if (!journeyGalaxy || !journeyPlanetId) return;
    const kitId = galaxyInfo(journeyGalaxy)?.missionId;
    if (labStatus(playgroundState, journeyPlanetId).done && !playgroundState.journey?.kits?.[kitId]) {
      updatePlayground(markLabDone(playgroundState, journeyGalaxy));
    }
  }, [journeyGalaxy, journeyPlanetId, playgroundState, updatePlayground]);

  // Keep the best storm score on this planet when a storm has passed (no credits).
  const recordedRun = useRef(0);
  useEffect(() => {
    const s = stormRun.session;
    if (s.phase !== 'done' || !s.result || s.runId === recordedRun.current || !stormRun.planetId) return;
    recordedRun.current = s.runId;
    updatePlayground(recordStormResult(playgroundState, stormRun.planetId, s.result));
  }, [stormRun.session, stormRun.planetId, playgroundState, updatePlayground]);

  const scene = webgl && (in3d || contextLost) && <div className="mx-canvas" key={retryKey} style={!in3d ? { display: 'none' } : undefined}>
    <Canvas dpr={low ? [1, 1.25] : ultra ? [1, 2] : [1, 1.75]} gl={{ antialias: !low, powerPreference: 'high-performance' }}
      frameloop={!active ? 'never' : running ? 'always' : 'demand'} camera={{ fov: 45, near: 0.1, far: 1200, position: shot.position }}
      onCreated={({ gl }) => registerCanvas(gl)}>
      <color attach="background" args={['#05101f']} />
      {here.level !== 'environment' && <><Starfield key={`stars-${quality}`} low={low} ultra={ultra} />{!low && <MilkyWay key={`milky-${quality}`} ultra={ultra} />}<Nebulae low={low} /><SpaceLevel cosmos={cosmos} entry={here} selected={nav.selected} onSelect={select} low={low} ultra={ultra} motion={motion} playgroundPlanets={activePlanetsMap} /></>}
      {environment && env.status === 'ready' && env.kind === environment.sceneKind && <env.Comp environment={environment} selected={nav.selected} onSelect={select} motion={motion} low={low} ultra={ultra} equipment={isVisitingSurface ? null : equipment} playgroundFeatures={surfaceRecord?.features || []} unlockedFacilities={surfaceFacilities} activeHazard={surfaceRecord?.activeHazard || null} baseLayout={surfaceLayout} basePowered={!liveSurface?.grid || liveSurface.grid.balance >= 0}
        surfaceBuild={stormRun.sceneBuild} surfaceStorm={stormRun.sceneStorm} onBaseHeights={stormRun.setHeights} />}
      <CameraRig shot={stormActive && stormCam ? stormCam : shot} travel={stormTravelKey === shotKey ? STORM_TRAVEL : travel} motion={motion} onTravel={setTraveling} onDragChange={onDragChange} panelOpen={panelOpen} rightRailWidth={playgroundOpen ? 440 : panelOpen ? 392 : 0} api={api} />
      {showMetrics && <SpikeMetrics onSample={(m) => setMetrics((prev) => (prev && Object.keys(m).every((k) => prev[k] === m[k]) ? prev : m))} />}
    </Canvas>
  </div>;

  const textNotice = contextLost ? (
    restoreFailed
      ? '3D graphics could not be restored on this device. You can continue using the text view. Your place is kept.'
      : 'The 3D view stopped on this device, so here is the text view. Your place is kept.'
  ) : !webgl ? '3D isn’t available on this device, so here is the text view. It has the same destinations and details.' : null;

  const retryButtonNode = contextLost && (
    <button type="button" className="mx-primary mx-retry-3d" onClick={retry3d} disabled={restoring3d}>
      <RefreshCw size={14} className={restoring3d ? 'is-spinning' : ''} aria-hidden="true" />
      {restoring3d ? 'Restoring 3D…' : 'Try 3D again'}
    </button>
  );

  const noticeElement = textNotice ? (
    <span className="mx-notice-wrap">
      <span>{textNotice}</span>
      {retryButtonNode}
    </span>
  ) : null;

  // The text view's explicit way onto a surface; the same access rule as the 3D landing button.
  const land = (planetId) => {
    const p = cosmos.planetById(planetId), path = canLand(p, opts) && pathTo('environment', p.environmentId, cosmos);
    if (path) go({ type: 'jump', path });
  };
  // On the planet of the galaxy being played, the journey task card leads; the older arrival card is not shown.
  const onJourneyPlanet = Boolean(journeyPlanetId && (environment?.planetId === journeyPlanetId || planet?.id === journeyPlanetId));
  const arrivalCard = (inline) => !visitingPeer && !onJourneyPlanet && arrivalDesign && arrival && !missionOpen && <ArrivalCard key={`${viewerKey}|${arrivalPlanetId}`} inline={inline}
    design={arrivalDesign} state={arrival} dispatch={arrivalDo} hold={arrivalHold}
    video={video} videoState={videoState} onVideo={(v) => setVideoStates((all) => ({ ...all, [visitKey]: v }))} planetName={cosmos.planetById(arrivalPlanetId)?.name} choices={choices}
    onSelectSite={selectQuietly} onStart={(c) => openMission(c.id, c.routeId ? { id: c.id, route: c.routeId } : null)} />;

  const crumbs = breadcrumbs(nav, cosmos);
  const newerNotice = newer && <div className="mx-newer" role="status"><p>A newer version of this universe is available.</p>
    <button type="button" className="mx-primary" onClick={() => onAdopt(newer)}><RefreshCw size={16} aria-hidden="true" />Load it</button></div>;
  const ui = <ComfortProvider value={comfortValue}><div className={`mx-root${motion ? '' : ' is-still'}${comfortAcc.readableType ? ' is-readable' : ''}`} ref={root} onKeyDown={onKeyDown} role="region" aria-label="My Universe explorer">
    <header className="mx-top">
      <div className="mx-brand"><Sparkles size={16} aria-hidden="true" /><span>WeLearn <b>SPARK</b></span></div>
      <nav aria-label="Where you are" className="mx-crumbs"><ol>
        {crumbs.map((c, i) => <li key={c.depth}>{i > 0 && <ChevronRight size={14} aria-hidden="true" />}
          {i === crumbs.length - 1 ? <span aria-current="location">{c.label}</span> : <button type="button" onClick={() => go({ type: 'goto', depth: c.depth })}>{c.label}</button>}
        </li>)}
      </ol></nav>
      <div className="mx-actions">
        {nav.path.length > 1 && <button type="button" onClick={() => go({ type: 'back' })}><ArrowLeft size={16} aria-hidden="true" />Back</button>}
        {contextLost && (
          <button type="button" onClick={retry3d} disabled={restoring3d} className="mx-primary mx-retry-3d">
            <RefreshCw size={15} aria-hidden="true" className={restoring3d ? 'is-spinning' : ''} />
            {restoring3d ? 'Restoring 3D…' : 'Try 3D again'}
          </button>
        )}
        {enablePlayground ? (
          <>
            <button type="button" className="mx-zone" onClick={() => setOriginComicOpen(true)} title="Watch the 2060 Earth origin comic, explore all 7 crew roles, and arm the SPARK Pathfinder">
              <PlayCircle size={15} aria-hidden="true" />2060 Story
            </button>
            <button type="button" className="mx-zone" onClick={() => setCrewDeck({})} title="Galaxy hub and team missions: pick a galaxy, your explorer and your crew">
              <Users size={15} aria-hidden="true" />Crew Deck
            </button>
            <button type="button" className={`mx-zone mx-build-btn${pendingParts.length ? ' has-new' : ''}`} onClick={() => openBuildBay()} title="Place your parts on your base in 3D">
              <Hammer size={15} aria-hidden="true" />3D Build Bay{pendingParts.length ? <span className="mx-build-count" aria-label={`${pendingParts.length} new parts`}>{pendingParts.length}</span> : null}
            </button>
            <button type="button" className="mx-zone" aria-pressed={stormActive} title="Build on the ground and face a forecast storm"
              onClick={() => (stormActive ? closeStormTest() : canStormTest ? openStormTest()
                : notify(`Hazard tests run on a planet surface with a storm site. Land on ${journeyPlanetObj?.name || 'Thalassa'} in 3D first.`))}>
              <CloudLightning size={15} aria-hidden="true" />Hazard Test
            </button>
            <ToolsMenu items={[
              { id: 'origin-story', label: '2060 Story & Role Guide', icon: PlayCircle, onSelect: () => setOriginComicOpen(true) },
              { id: 'playground', label: `Playground (Forge & Maths Lab) · ${playgroundState.credits} Cr`, icon: Sparkles, className: 'upg-toggle-btn', pressed: playgroundOpen, onSelect: togglePlayground },
              { id: 'comfort', label: 'Comfort & Focus', icon: Settings2 },
              { id: 'guide', label: 'Guide', icon: PlayCircle, onSelect: () => setIntroOpen(true) },
              ...(webgl && !contextLost ? [{ id: 'view', label: in3d ? 'Text view' : '3D view', icon: in3d ? List : Box, pressed: !in3d, onSelect: () => setView(in3d ? 'text' : '3d') }] : []),
              ...(in3d ? [{ id: 'reset', label: 'Reset view', icon: RotateCcw, onSelect: () => api.current?.reset() }] : []),
              ...(in3d ? [{ id: 'detail', label: `Detail: ${QUALITY_LABEL[quality]} (tap to change)`, icon: Gauge, onSelect: () => setQuality((q) => QUALITY_NEXT[q]) }] : []),
              { id: 'leave', label: 'Leave universe', icon: LogOut, className: 'mx-leave', onSelect: leave }
            ]} />
          </>
        ) : (
          <>
            {webgl && !contextLost && <button type="button" onClick={() => setView(in3d ? 'text' : '3d')} aria-pressed={!in3d}>{in3d ? <><List size={16} aria-hidden="true" />Text view</> : <><Box size={16} aria-hidden="true" />3D view</>}</button>}
            {in3d && <button type="button" onClick={() => api.current?.reset()}><RotateCcw size={16} aria-hidden="true" />Reset view</button>}
            {in3d && <button type="button" onClick={() => setQuality((q) => QUALITY_NEXT[q])} title="Rendering detail: Standard for tablets, High for laptops, Ultra for strong graphics chips">Detail: {QUALITY_LABEL[quality]}</button>}
            <button type="button" className="mx-leave" onClick={leave}><LogOut size={16} aria-hidden="true" />Leave universe</button>
          </>
        )}
      </div>
    </header>
    <Banner preview={preview} missions={missionRegistry.length > 0} playground={enablePlayground} />
    {visitingPeer && (
      <div className="mx-coop-visit-banner" role="region" aria-label="Classroom Co-Op planet visit">
        <span>
          <strong>Classroom Co-Op · Privacy Mode:</strong> Visiting <strong>{visitingPeer.stewardName}</strong>’s {cosmos.planetById(visitingPeer.planetId)?.name || visitingPeer.planetId} (Read-only · {visitingPeer.record?.habitability ?? 35}% Habitability · {(visitingPeer.record?.features || []).length} feature{(visitingPeer.record?.features || []).length === 1 ? '' : 's'} built)
        </span>
        <button type="button" className="mx-primary" onClick={handleExitVisit}>Return to My Planet</button>
      </div>
    )}
    <div className={`mx-stage${enablePlayground && playgroundOpen ? ' has-upg-drawer' : ''}`}>
      {scene}
      {journeyGalaxy && journeyPlanetObj && !crewDeck && !buildBay && !journeyMathsOpen && !planetMissionOpen && !stormActive && !playgroundOpen && !mission && !pilotEntry && !visitingPeer && (
        <JourneyTracker state={playgroundState} galaxyId={journeyGalaxy} galaxyName={cosmos.galaxyById?.(journeyGalaxy)?.name || journeyGalaxy}
          planetName={journeyPlanetObj.name} onPlanet={environment?.planetId === journeyPlanetId} canStorm={canStormTest}
          onLab={openJourneyLab} onStorm={openStormTest} onFly={() => flyToPlanet(journeyPlanetObj)}
          onCrew={() => setCrewDeck({ start: { galaxyId: journeyGalaxy } })}
          crowded={!!(in3d && !onJourneyPlanet && arrivalDesign && arrival && !missionOpen && !(arrival.phase === 'exploring' && arrival.postponed))}
          onMaths={(id, stepTitle) => setJourneyMathsOpen({ id, stepTitle })}
          onMission={(id) => setPlanetMissionOpen(id)}
          onBuildMission={(buildId) => openBuildBay([], { challengeId: buildId, planetId: journeyPlanetId })}
          onDashboard={() => setCrewDeck({})} />
      )}
      {journeyMathsOpen && missionMathsById(journeyMathsOpen.id) && (
        <JourneyMaths challenge={missionMathsById(journeyMathsOpen.id)} stepTitle={journeyMathsOpen.stepTitle}
          solved={Boolean(playgroundState.journey?.maths?.[journeyMathsOpen.id])}
          onSolve={(id) => updatePlayground(solveMissionMaths(playgroundState, id))}
          onClose={() => setJourneyMathsOpen(null)} />
      )}
      {planetMissionOpen && planetMissionById(planetMissionOpen) && (() => {
        const pm = planetMissionById(planetMissionOpen);
        return (
          <PlanetMissionSheet key={pm.id} mission={pm}
            solvedIds={pm.steps.map((st) => st.id).filter((id) => playgroundState.journey?.maths?.[id])}
            built={Boolean(pm.build && playgroundState.crewMissions?.[pm.build]?.built)}
            onSolve={(id) => updatePlayground(solveMissionMaths(playgroundState, id))}
            onBuild={(buildId) => { setPlanetMissionOpen(null); openBuildBay([], { challengeId: buildId, planetId: journeyPlanetId }); }}
            onClose={() => setPlanetMissionOpen(null)} />
        );
      })()}
      {in3d && <div className={`mx-fade${traveling ? '' : ' is-done'}`} key={`${nav.path.length}-${here.id || ''}`} aria-hidden="true" />}
      {!in3d && environment && <SurfaceTextView cosmos={cosmos} environment={environment} opts={opts} selected={nav.selected} onSelect={select} headingRef={heading}
        notice={noticeElement} canUse3d={webgl && !contextLost} onShow3d={() => setView('3d')} onBack={() => go({ type: 'back' })}
        onOpenMission={openMission} onOpenActivity={onOpenActivity ? handleOpenActivity : undefined} arrivalCard={arrivalCard(true)}
        playgroundRecord={surfaceRecord} />}
      {!in3d && !environment && <ExplorerTextView cosmos={cosmos} opts={opts} header={newerNotice} onOpenMission={openMission} onOpenActivity={onOpenActivity ? handleOpenActivity : undefined} canUse3d={webgl && !contextLost}
        notice={noticeElement} onLand={land} playgroundPlanets={activePlanetsMap}
        onShow3d={(level, id) => { const path = pathTo(level, id, cosmos); if (path) { go({ type: 'jump', path }); setView('3d'); } }} />}
      {goalPill && <GoalPill goal={goalPill} onBack={() => {
        if (stormActive) closeStormTest();
        if (buildBay) { setBuildBay(null); if (journeyPlanetObj) flyToPlanet(journeyPlanetObj); }
      }} />}
      {in3d && !stormActive && arrivalCard(false)}
      {in3d && environment && !stormActive && <NasaSurfaceCard className="mx-nsf" astronomy={cosmos.planetById(environment.planetId)?.astronomy} spaceWeather={spaceWeather} />}
      {stormActive && <SurfaceStormHud planetName={cosmos.planetById(environment.planetId)?.name || 'your planet'} base={stormBase} run={stormRun} gallery={stormGallery} meId={crewMe?.id || (galleryStore ? 'preview-me' : null)}
        onClose={closeStormTest} />}
      {enablePlayground && here.level === 'universe' && !originSeen && !crewDeck && !buildBay && !playgroundOpen && !introOpen && !originComicOpen && !stormActive && (
        <aside className="mx-origin-guide" aria-label="Start your 2060 Odyssey">
          <div className="mx-origin-guide-copy">
            <span className="mx-origin-eyebrow">Year 2060 · Start Here</span>
            <strong>Enter the Milky Way to begin your 2060 Odyssey</strong>
            <p>See Earth’s 2025–2060 starship origin comic — 15 years after leaving home — and launch your first exoplanet mission.</p>
          </div>
          <button type="button" className="mx-origin-cta" onClick={enterMilkyWay}>
            Enter Milky Way
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </aside>
      )}
      {enablePlayground && originComicOpen && (
        <OriginComicModal
          motion={motion}
          initialRoleId={roleForGalaxy(playgroundState, 'lyra-spiral') || playgroundState.crewRole || null}
          onLaunchMission={(roleId) => finishOriginComic(roleId, true)}
          onSkip={(roleId) => finishOriginComic(roleId, false)}
        />
      )}
      {enablePlayground && introOpen && (
        <UniverseOnboardingModal
          uid={storageUid}
          credits={playgroundState.credits}
          motion={motion}
          onOpenPlayground={() => {
            setIntroOpen(false);
            setState((s) => (s.panelOpen ? { ...s, panelOpen: false, sheetExpanded: false } : s));
            setPlaygroundOpen(true);
          }}
          onClose={() => setIntroOpen(false)}
        />
      )}
      {enablePlayground && playgroundOpen && (
        <PlaygroundPanel
          cosmos={cosmos}
          state={playgroundState}
          onChange={updatePlayground}
          peers={classmatePeers}
          visitingPeer={visitingPeer}
          onVisitPeer={handleVisitPeer}
          onExitVisit={handleExitVisit}
          onSendCoopAid={handleSendCoopAid}
          onRunWeeklyEvent={viewer?.uid ? handleRunWeeklyEvent : null}
          onSendHazardAid={viewer?.uid ? handleSendHazardAid : null}
          onOpenBuildBay={openBuildBay}
          onOpenCrewDeck={() => setCrewDeck({})}
          motion={motion}
          onFlyToPlanet={(planetId) => {
            setVisitingPeer(null);
            const p = cosmos.planetById(planetId);
            const hasFeatures = (playgroundState.planets?.[planetId]?.features?.length || 0) > 0;
            const path = p && hasFeatures && canLand(p, opts)
              ? pathTo('environment', p.environmentId, cosmos)
              : pathTo('planet', planetId, cosmos);
            if (path) {
              go({ type: 'jump', path });
              if (webgl && !contextLost) setView('3d');
            }
            if (typeof window !== 'undefined' && window.innerWidth <= 820) {
              setPlaygroundOpen(false);
            }
          }}
          onClose={() => {
            setPlaygroundOpen(false);
            playgroundBtnRef.current?.focus?.();
          }}
        />
      )}
      {in3d && <div className={`mx-panel-dock${panelOpen ? ' is-open' : ' is-collapsed'}${sheetExpanded ? ' is-expanded' : ''}`}>
        <div className="mx-panel-controls">
          {panelOpen && <button type="button" className="mx-sheet-size" aria-expanded={sheetExpanded} aria-controls="mx-panel" onClick={() => setState((s) => ({ ...s, sheetExpanded: !s.sheetExpanded }))}>
            <span className="mx-sheet-grip" aria-hidden="true" />
            <span>{sheetExpanded ? 'Compact view' : 'Expand details'}</span>
          </button>}
          <button ref={toggleBtn} type="button" className="mx-panel-toggle" aria-expanded={panelOpen} aria-controls="mx-panel" onClick={togglePanel}>
            {panelOpen ? <><ChevronDown size={15} aria-hidden="true" />Hide details</> : <><ChevronUp size={15} aria-hidden="true" />Show details</>}
          </button>
        </div>
        <aside id="mx-panel" className="mx-panel" aria-labelledby="mx-panel-title" hidden={!panelOpen}>
          <span className="mx-eyebrow">{LEVEL_LABEL[here.level]}</span>
          <h2 id="mx-panel-title" ref={heading} tabIndex={-1}>{here.level === 'universe' ? 'My Universe' : itemFor(here, cosmos)?.name}</h2>
          {here.level === 'universe' && newerNotice}
          <Panel cosmos={cosmos} nav={nav} opts={opts} originSeen={originSeen} onReplayOrigin={enablePlayground ? () => setOriginComicOpen(true) : null} onOpenMission={openMission} onOpenActivity={onOpenActivity ? handleOpenActivity : undefined} go={go} select={select} env={env} onRetry={load} onTextView={() => setView('text')} />
          <p className="mx-hint">Drag to look around · pinch or scroll to zoom · arrow keys rotate · D toggles details · Esc goes back · L for text view</p>
        </aside>
      </div>}
      {!in3d && !environment && <h2 className="mx-sr" ref={heading} tabIndex={-1}>My Universe text view</h2>}
      {mission && <MissionSheet mission={mission} onClose={() => setMissionId(null)} />}
      {enablePlayground && buildBay && !remoteHydrated && <div className="mx-build-loading" role="status">Loading your saved base…</div>}
      {enablePlayground && remoteHydrated && buildBay && (buildPlanet || ownPlanet) && <Suspense fallback={<div className="mx-build-loading" role="status">Opening the Build Bay…</div>}>
        <BuildBayModal key={(buildPlanet || ownPlanet).id} living={(buildPlanet || ownPlanet).id === livingPlanetId ? living : null} roleId={roleForGalaxy(playgroundState, cosmos.systemById((buildPlanet || ownPlanet).systemId)?.galaxyId)} state={playgroundState} planet={buildPlanet || ownPlanet} newPartIds={buildBay.partIds} motion={motion}
          challengeId={buildBay.challengeId}
          onChallengeDone={finishBuild}
          solarFactor={starModifiersForClass(cosmos.systemById((buildPlanet || ownPlanet).systemId)?.starClass).solarBonus}
          stewardshipNotice={eligible && livingOwner.blocked === (buildPlanet || ownPlanet).id ? livingOwner.message : null}
          syncPending={!remoteHydrated || ((assigned || registering) && (buildPlanet || ownPlanet).id === livingPlanetId && !living)}
          onSave={living && (buildPlanet || ownPlanet).id === livingPlanetId ? cachePlayground : updatePlayground} onClose={() => setBuildBay(null)} controlRef={buildBayControl}
          spaceWeather={spaceWeather}
          onViewOnPlanet={() => { setBuildBay(null); flyToPlanet(buildPlanet || ownPlanet); }} />
      </Suspense>}
      {enablePlayground && crewDeck && <Suspense fallback={<div className="mx-build-loading" role="status">Opening the Crew Deck…</div>}>
        <CrewDeckModal key={crewDeck?.start ? `${crewDeck.start.galaxyId}-${crewDeck.start.mode || 'mission'}` : 'home'} state={playgroundState} onChange={updatePlayground} peers={classmatePeers} link={crewLink} notify={notify}
          galaxyNames={Object.fromEntries(cosmos.galaxies.map((g) => [g.id, g.name]))}
          astronomyFor={(gid) => cosmos.planetById(journeyPlanet(gid))?.astronomy || null}
          onClose={() => setCrewDeck(false)}
          motion={motion}
          journey={{
            start: crewDeck?.start || null,
            onLand: (gid) => { setCrewDeck(false); flyToPlanet(cosmos.planetById(journeyPlanet(gid))); },
            onContinue: (gid) => { setCrewDeck(false); flyToPlanet(cosmos.planetById(journeyPlanet(gid))); },
            onView: (gid) => { setCrewDeck(false); const path = pathTo('galaxy', gid, cosmos); if (path) { go({ type: 'jump', path }); if (webgl && !contextLost) setView('3d'); } }
          }}
          onBuild={ownPlanet ? (ids, opts) => { if (crewLink.mode === 'captain') crewLink.leave(); setCrewDeck(false); openBuildBay(ids, opts); } : null} />
      </Suspense>}
      {enablePlayground && crewLink.incoming.length > 0 && !(crewLink.mode === 'captain' && isBusySession(crewLink.session)) && !pendingInvite && (
        <CrewInviteToast invite={crewLink.incoming[0]} more={crewLink.incoming.length - 1} now={crewLink.now}
          galaxyNames={Object.fromEntries(cosmos.galaxies.map((g) => [g.id, g.name]))}
          onDecline={(inv) => crewLink.reply(inv, false)}
          onAccept={(inv) => { if (buildBay && buildBayControl.current?.dirty) setPendingInvite(inv); else acceptInvite(inv); }} />
      )}
      {pendingInvite && (
        <div className="mx-confirm" role="alertdialog" aria-labelledby="mx-confirm-h">
          <p id="mx-confirm-h"><strong>Your base has changes that are not saved.</strong> Save them before you join {pendingInvite.captainName}’s crew?</p>
          <div className="mx-confirm-actions">
            <button type="button" className="bb-btn bb-btn-primary" onClick={async () => { if (await buildBayControl.current?.save?.() !== false) acceptInvite(pendingInvite); else setPendingInvite(null); }}>Save and join</button>
            <button type="button" className="bb-btn" onClick={() => acceptInvite(pendingInvite)}>Join without saving</button>
            <button type="button" className="bb-btn" onClick={() => setPendingInvite(null)}>Not yet</button>
          </div>
        </div>
      )}
      {pilotEntry && !client && <MissionSignInNotice mission={pilotEntry.mission} onClose={() => setMissionId(null)} />}
      {pilotEntry && client && <PilotMissionSheet key={`${viewerKey}|${pilotEntry.mission.id}`} entry={pilotEntry} initial={missionInitial?.id === pilotEntry.mission.id ? missionInitial : null} allowInReview={allowInReviewMissions} registry={missionRegistry} client={client} preview={preview} plan={missionPlan} onMissionApproved={() => { refreshRemotePlayground(); }} onClose={() => { setMissionId(null); refreshRemotePlayground(); }} />}
      {showMetrics && in3d && <div className="mx-metrics" aria-hidden="true">
        {metrics ? <>{metrics.at && performance.now() - metrics.at < 1600 ? `${metrics.fps} fps` : 'idle · renders on demand'} · {metrics.calls} draw calls · {metrics.triangles.toLocaleString()} tris · {metrics.geometries} geometries · {metrics.textures} textures · {quality} detail</> : 'measuring…'}
      </div>}
    </div>
    {toast && <div className="mx-toast" role="status" key={toast.id}><span>{toast.msg}</span>
      <button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification">×</button></div>}
    <p className="mx-sr" aria-live="polite" ref={live} />
  </div></ComfortProvider>;

  return typeof document === 'undefined' ? ui : createPortal(ui, document.body);
}

function Destinations({ cosmos, nav, opts, select, highlightStart = false }) {
  const here = current(nav);
  const kids = childrenOf(here, cosmos);
  if (!kids.length) return null;
  const title = { universe: 'Galaxies', galaxy: 'Star systems', system: 'Planets', environment: 'Places to inspect' }[here.level];
  return <div className="mx-dest"><h3>{title}</h3><ul>
    {kids.map(({ id, level, item }) => <li key={id}>
      <button type="button" aria-pressed={nav.selected === id} onClick={() => select(id)}>
        <span>{item.name}{highlightStart && level === 'galaxy' && id === 'lyra-spiral' && <span className="mx-start-pill">Start here</span>}</span>{level === 'planet' && <StatusChip access={planetAccess(item, opts)} />}
      </button>
    </li>)}
  </ul></div>;
}

function Panel({ cosmos, nav, opts, originSeen = true, onReplayOrigin = null, go, select, env, onRetry, onTextView, onOpenMission, onOpenActivity }) {
  const here = current(nav);
  const item = itemFor(here, cosmos);
  const kids = childrenOf(here, cosmos);
  const chosen = kids.find((k) => k.id === nav.selected)?.item;
  if (here.level === 'universe') return <>
    <p>Deep space, not to scale. Start in the Milky Way to fly the SPARK Pathfinder, pick your crew role, and land on your first exoplanet.</p>
    {onReplayOrigin && (
      <button type="button" className="mx-origin-replay" onClick={onReplayOrigin}>
        <PlayCircle size={15} aria-hidden="true" />
        2060 Story &amp; Role Guide
      </button>
    )}
    <Destinations cosmos={cosmos} nav={nav} opts={opts} select={select} highlightStart={!originSeen} />
    {chosen && <div className="mx-detail"><h3>{chosen.name}</h3><RankLine galaxyId={chosen.id} /><RealGalaxyLine galaxy={chosen} /><p>{chosen.summary}</p>
      <button type="button" className="mx-primary" onClick={() => go({ type: 'open', id: chosen.id })}>Explore {chosen.name}<ChevronRight size={16} aria-hidden="true" /></button></div>}
  </>;
  if (here.level === 'galaxy') return <>
    <RankLine galaxyId={item.id} />
    <RealGalaxyLine galaxy={item} />
    <p>{item.summary}</p>
    {item.id === 'lyra-spiral' && onReplayOrigin && (
      <button type="button" className="mx-origin-replay" onClick={onReplayOrigin}>
        <PlayCircle size={15} aria-hidden="true" />
        2060 Story &amp; Role Guide
      </button>
    )}
    <Destinations cosmos={cosmos} nav={nav} opts={opts} select={select} />
    {!kids.length && <p className="mx-muted">No star systems are charted here yet.</p>}
    {item.uncharted > 0 && <p className="mx-muted">{item.uncharted} more systems are visible but not charted.</p>}
    {chosen && <div className="mx-detail"><h3>{chosen.name}</h3><p>{chosen.starClass}. {chosen.summary}</p>
      <button type="button" className="mx-primary" onClick={() => go({ type: 'open', id: chosen.id })}>Visit {chosen.name}<ChevronRight size={16} aria-hidden="true" /></button></div>}
  </>;
  if (here.level === 'system') return <>
    <p>{item.starClass}. Orbits are drawn closer together than real ones.</p>
    <Destinations cosmos={cosmos} nav={nav} opts={opts} select={select} />
    {chosen && <div className="mx-detail"><h3>{chosen.name}</h3><p>{chosen.summary}</p>
      <button type="button" className="mx-primary" onClick={() => go({ type: 'open', id: chosen.id })}>Inspect {chosen.name}<ChevronRight size={16} aria-hidden="true" /></button></div>}
  </>;
  if (here.level === 'planet') {
    const access = planetAccess(item, opts);
    const land = canLand(item, opts);
    return <>
      <StatusChip access={access} />
      <p>{item.summary}</p>
      <NasaTelemetryStrip astronomy={item.astronomy} />
      <h3>What it’s like</h3>
      <FactList facts={item.facts} />
      {access.status === 'locked' && <p className="mx-req"><Lock size={14} aria-hidden="true" />{access.requirementText}</p>}
      {access.status === 'not-connected' && <p className="mx-muted">Access to this planet will come from your learning record once that service is connected.</p>}
      {!item.environmentId && access.status !== 'locked' && <p className="mx-muted">No landing site is charted yet.</p>}
      <MissionList planetId={item.id} opts={opts} onOpen={onOpenMission} />
      {land && env.status === 'failed' && <div className="mx-fail" role="alert"><p>Landing failed. The surface didn’t load.</p>
        <button type="button" className="mx-primary" onClick={onRetry}>Try again</button>
        <button type="button" onClick={onTextView}>Explore in text view</button></div>}
      {land && env.status !== 'failed' && <button type="button" className="mx-primary" disabled={env.status !== 'ready'} onClick={() => go({ type: 'open' })}>
        {env.status === 'ready' ? <>Land on {item.name}<ChevronRight size={16} aria-hidden="true" /></> : 'Preparing landing…'}</button>}
    </>;
  }
  if (here.level === 'environment') return <>
    <p>{item.summary}</p>
    {env.status === 'loading' && <p role="status">Loading the surface…</p>}
    {env.status === 'failed' && <div className="mx-fail" role="alert"><p>The surface didn’t load.</p><button type="button" className="mx-primary" onClick={onRetry}>Try again</button><button type="button" onClick={() => go({ type: 'back' })}>Back to orbit</button></div>}
    <Destinations cosmos={cosmos} nav={nav} opts={opts} select={select} />
    {chosen && <div className="mx-detail"><h3>{chosen.name}</h3><p>{chosen.purpose}</p>
      <ul className="mx-facts">{chosen.observations.map((o) => <li key={o}>{o}</li>)}</ul>
      <Workstations location={chosen} opts={opts} onOpenMission={onOpenMission} onOpenActivity={onOpenActivity} /></div>}
  </>;
  return null;
}
