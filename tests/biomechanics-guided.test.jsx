// @vitest-environment jsdom
/** Biomechanics in the one-step-at-a-time layout: nothing learners had is lost. */
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/firebase.js', async (original) => ({
  ...(await original()), query: () => ({}), where: () => ({}), collection: () => ({}), doc: () => ({}),
  getDoc: async () => ({ exists: () => false }), getDocs: async () => ({ forEach() {}, docs: [] })
}));

import { programById } from '../src/features/pbl/programs/catalog.js';
import { ProgramDetail } from '../src/features/pbl/programs/ProgramDetail.jsx';
import { resolveInteractiveStagePack, stageVideos } from '../src/features/pbl/programs/ecocoolInteractive.js';
import { RETIRED_BIOMECHANICS_HAND } from '../src/features/pbl/programs/retiredBiomechanicsHand.js';
import { BIOMECHANICS_HAND, BIOMECHANICS_MISSION_NAMES } from '../src/features/pbl/programs/biomechanicsGuided.js';
import { GUIDED_PICTURES } from '../src/features/pbl/programs/guidedPictures.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const program = programById('biomechanics-robotics-2026');
let host, root;
beforeEach(() => { localStorage.clear(); window.scrollTo = () => {}; host = document.createElement('div'); document.body.append(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
const show = async () => { await act(async () => root.render(<ProgramDetail programId={program.id} section="plan" uid="u1" isCoach={false} />)); await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
const press = async (text) => { const b = [...host.querySelectorAll('.gs button')].find((x) => !x.closest('[hidden]') && x.textContent.trim().startsWith(text)); expect(b, text).toBeTruthy(); await act(async () => b.click()); };

describe('Biomechanics, one step at a time', () => {
  it('has a picture, plain words and a short name for every mission', () => {
    expect(program.phases).toHaveLength(7);
    for (const phase of program.phases) {
      const pack = resolveInteractiveStagePack(program, phase);
      expect(GUIDED_PICTURES[pack.guided.picture], phase.id).toBeTruthy();
      expect(pack.embeddedSteamLab || pack.creativeTools.length, phase.id).toBeTruthy();
      expect(JSON.stringify(pack.selfPacedSteps), phase.id).not.toMatch(/Step \d/);
    }
    expect(program.sessions.map((s) => s.title).filter((t) => !BIOMECHANICS_MISSION_NAMES[t])).toEqual([]);
    expect(Object.keys(BIOMECHANICS_MISSION_NAMES)).toHaveLength(program.sessions.length);
  });

  it('keeps every lesson, mission step and link a learner had', async () => {
    await show();
    const phase = program.phases[0], pack = resolveInteractiveStagePack(program, phase);
    for (const step of ['Next: Try', 'Next: Check', 'Next: Make', 'Next: Send']) await press(step);
    const text = host.textContent;
    for (const t of [...pack.videoSpotlight.keyTakeaways, ...phase.evidence, ...phase.sessions.flatMap((s) => [s.title, ...s.activities]), ...pack.creativeTools.map((x) => x.label), pack.conceptCheck[0].prompt, pack.universeLink.title]) expect(text).toContain(t);
    expect(host.querySelectorAll('.gs-missions button')).toHaveLength(phase.sessions.length);
    expect(text).not.toContain('Checkpoint');
    expect(host.querySelector('.gs-dots')).toBeNull();
  });

  it('talks about the robotic hand when a coach kept an edited copy of it', () => {
    const hand = RETIRED_BIOMECHANICS_HAND;
    expect(hand.phases.map((p) => p.title)).toEqual(Object.keys(BIOMECHANICS_HAND));
    for (const phase of hand.phases) {
      const { guided, embeddedSteamLab } = resolveInteractiveStagePack(hand, phase);
      expect(guided.lead, phase.title).toBe(BIOMECHANICS_HAND[phase.title].lead);
      expect(`${guided.lead} ${guided.tryNote}`).not.toMatch(/rescue|ocean|walking|class days/i);
      expect(embeddedSteamLab?.id).not.toBe('balance');
    }
    expect(resolveInteractiveStagePack(program, program.phases[3]).embeddedSteamLab.id).toBe('balance');
  });

  it('shows the stage video in the lesson and the video library, even in a saved copy without it', async () => {
    await show();
    const src = 'https://www.youtube-nocookie.com/embed/RuLAn3XpYAU';
    expect(host.querySelector('.gs-video iframe').getAttribute('src')).toBe(src);
    await act(async () => root.render(<ProgramDetail programId={program.id} section="videos" uid="u1" isCoach={false} />));
    expect(host.querySelector('.pb-video-iframe').getAttribute('src')).toBe(src);
    const mine = { id: 'mine', title: 'Mine', url: 'https://youtu.be/aaaaaaaaaaa' };
    expect(stageVideos(program, { ...program.phases[0], videos: [mine] }).map((v) => v.id)).toEqual(['harvard-bioinspired-robotics', 'mine']);
    expect(stageVideos(program, { ...program.phases[1], videos: [mine] })).toEqual([mine]);
  });

  it('lets a coach’s own opening replace ours', () => {
    const phase = { ...program.phases[0], interactive: { introHook: 'Welcome to our class project.' } };
    const pack = resolveInteractiveStagePack(program, phase);
    expect(pack.guided.lead || pack.introHook).toBe('Welcome to our class project.');
    expect(pack.guided.picture).toBe('scaling');
  });
});
