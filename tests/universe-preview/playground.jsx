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

function seed() {
  let s = completeGoal(initialPlaygroundState('thalassa'), 'goal-hazard-drill');
  s = buildFeature(s, 'thalassa', 'geodesic-biodome', {}).state;
  if (flags.get('hazard') !== '0') {
    const rec = getPlanetRecord(s, 'thalassa');
    s = { ...s, planets: { ...s.planets, thalassa: { ...rec, activeHazard: { id: 'flare', name: 'Solar Flare', summary: 'A synthetic flare for this preview.', damage: 12 } } } };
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
