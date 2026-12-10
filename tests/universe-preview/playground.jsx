import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { buildCosmos } from '../../src/features/universe/explore/cosmosCatalog.js';
import catalogV2 from '../../public/cosmos/v2/catalog.json';
import { PlaygroundPanel } from '../../src/features/universe/playground/PlaygroundPanel.jsx';
import { BuildBayModal } from '../../src/features/universe/playground/BuildBayModal.jsx';
import { CrewDeckModal } from '../../src/features/universe/playground/CrewDeckModal.jsx';
import { CrewInviteToast } from '../../src/features/universe/playground/CrewInviteToast.jsx';
import { createLocalCrewTransport, crewDisplayName, newId } from '../../src/features/universe/playground/crewLink.js';
import { useCrewLink } from '../../src/features/universe/playground/useCrewLink.js';
import { markMissionBuilt } from '../../src/features/universe/playground/missionBuilds.js';
import { MATHS_CHALLENGES } from '../../src/features/universe/playground/mathsChallenges.js';
import { setArtReviewMode } from '../../src/features/universe/playground/story/storyArt.js';
import { ExplorerTextView } from '../../src/features/universe/explore/ExplorerTextView.jsx';
import { buildFeature, completeGoal, getPlanetRecord, initialPlaygroundState } from '../../src/features/universe/playground/playgroundModel.js';
import '../../src/features/universe/explore/explorer.css';

// Phase 4 harness: synthetic playground state only (Firebase is stubbed by this preview's Vite config).
// ?hazard=0 starts without the hazard; ?text=1 shows the Text View parity badges instead of the panel.
const flags = new URLSearchParams(location.search);
// Comic art still pending review is shown here so it can be checked in place; ?art=approved shows only
// what learners would see (approved art, else the SVG scenes and role badges).
setArtReviewMode(flags.get('art') !== 'approved');
const cosmos = buildCosmos(catalogV2);
// Live crews between tabs: open this page in two tabs with ?name=Ana and ?name=Ravi.
// Each tab is one learner; they find each other through a BroadcastChannel on this computer only.
const crewMe = { id: newId('learner'), name: crewDisplayName(flags.get('name') || 'Explorer') };
const crewTransport = createLocalCrewTransport();
const galaxyNames = Object.fromEntries(cosmos.galaxies.map((g) => [g.id, g.name]));

// ?planet=aurelia|nyxara|tempestra starts on another world (default Thalassa).
const PLANET = flags.get('planet') || 'thalassa';
// ?demo=1 seeds a synthetic base with every mission kit, to review the 3D parts in the Build Bay.
const at = (partId, x, z, rot = 0) => ({ partId, x, z, rot });
const DEMO = [
  at('corridor', 4, 3), at('corridor', 4, 2), at('corridor', 3, 2), at('corridor', 5, 4), at('corridor', 4, 5), at('corridor', 4, 6), at('corridor', 3, 4),
  at('field-lab', 4, 1), at('crew-pod', 2, 2), at('solar-float-array', 3, 1), at('battery-bank', 6, 4), at('wind-turbine', 5, 1),
  at('greenhouse-module', 5, 5), at('geodesic-biodome', 3, 6), at('clinic', 5, 6), at('rover-garage', 4, 7, 2), at('storm-frame', 6, 3),
  at('lightning-rod', 6, 1), at('soil-probe', 6, 5), at('rain-gauge', 1, 6), at('wind-sensor', 2, 4), at('wind-sensor', 7, 7), at('storm-alarm', 2, 3),
  at('corridor', 0, 0), at('crew-pod', 8, 1)
];

function seed() {
  let s = completeGoal(initialPlaygroundState(PLANET), 'goal-hazard-drill');
  s = buildFeature(s, PLANET, 'geodesic-biodome', {}).state;
  if (flags.get('hazard') !== '0') {
    const rec = getPlanetRecord(s, PLANET);
    s = { ...s, planets: { ...s.planets, [PLANET]: { ...rec, activeHazard: { id: 'flare', name: 'Solar Flare', summary: 'A synthetic flare for this preview.', damage: 12 } } } };
  }
  if (flags.get('demo') === '1') {
    const won = { status: 'success' };
    s = {
      ...s,
      mathsSolved: ['wind-turbine', 'rover-garage'].map((r) => MATHS_CHALLENGES.find((c) => c.reward === r)?.id).filter(Boolean),
      crewMissions: { 'crew-storm-shelter': won, 'crew-greenhouse-colony': won, 'crew-ice-rescue': won, 'crew-storm-grid': won },
      planets: { ...s.planets, [PLANET]: { ...getPlanetRecord(s, PLANET), features: ['geodesic-biodome', 'solar-float-array', 'hydroponics-bay'] } },
      buildLayouts: { ...(s.buildLayouts || {}), [PLANET]: { items: DEMO } }
    };
  }
  return s;
}

function Harness() {
  const [state, setState] = useState(seed);
  // ?buildbay=1 opens the Build Bay straight away (synthetic state, nothing is saved anywhere).
  const [bay, setBay] = useState(flags.get('buildbay') === '1' ? { ids: [], challengeId: flags.get('challenge') || null } : null);
  // ?crew=1 opens the Crew Deck (synthetic classmates, nothing leaves the page).
  const [crew, setCrew] = useState(flags.get('crew') === '1');
  const link = useCrewLink(crewTransport, crewMe);
  if (flags.get('text') === '1') {
    return <div className="pg-text mx-text"><ExplorerTextView cosmos={cosmos} opts={{ preview: true }} canUse3d={false} playgroundPlanets={state.planets} /></div>;
  }
  return <>
    <PlaygroundPanel cosmos={cosmos} state={state} onChange={setState} onClose={() => {}} onOpenBuildBay={(ids, opts) => setBay({ ids, challengeId: opts?.challengeId || null })} onOpenCrewDeck={() => setCrew(true)} />
    {crew && <CrewDeckModal state={state} onChange={setState} onClose={() => setCrew(false)} peers={[{ peerId: 'p1', stewardName: 'Ana L.' }, { peerId: 'p2', stewardName: 'Ravi K.' }]}
      link={link} galaxyNames={galaxyNames} onBuild={(ids, opts) => { if (link.mode === 'captain') link.leave(); setCrew(false); setBay({ ids, challengeId: opts?.challengeId || null }); }} />}
    {link.incoming.length > 0 && link.mode !== 'captain' && <CrewInviteToast invite={link.incoming[0]} more={link.incoming.length - 1} now={link.now} galaxyNames={galaxyNames}
      onDecline={(inv) => link.reply(inv, false)} onAccept={(inv) => { if (link.mode === 'member') link.leave(); link.reply(inv, true); setCrew(true); }} />}
    {bay && <BuildBayModal state={state} planet={cosmos.planetById(state.claimedPlanetId)} newPartIds={bay.ids} challengeId={bay.challengeId}
      onChallengeDone={(next) => setState(markMissionBuilt(next, bay.challengeId).state)} onSave={setState} onClose={() => setBay(null)} />}
  </>;
}
createRoot(document.getElementById('root')).render(<Harness />);
