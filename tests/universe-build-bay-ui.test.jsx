// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// No WebGL in tests: the 3D view is left out, the panels and buttons are real.
vi.mock('@react-three/fiber', () => ({ Canvas: () => null, useFrame: () => {}, useThree: () => ({}) }));
vi.mock('@react-three/drei', () => ({ Html: () => null, OrbitControls: () => null }));
vi.mock('../src/features/universe/playground/missionStage3d.jsx', () => ({ Celebration: () => null, GoalMarker: () => null }));
vi.mock('../src/features/universe/playground/buildParts3d.jsx', () => ({ BaseLayout3D: () => null, HomePad: () => null, PartModel: () => null, StudioLook: () => null }));
vi.mock('../src/features/universe/playground/stormReplay3d.jsx', () => ({ DamageRing: () => null, StormReplay: () => null, WindArrow: () => null }));

import { BuildBayModal } from '../src/features/universe/playground/BuildBayModal.jsx';
import { LAB_BUILD_ID } from '../src/features/universe/playground/missionBuilds.js';
import { initialPlaygroundState } from '../src/features/universe/playground/playgroundModel.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const planet = { id: 'thalassa', name: 'Thalassa', kind: 'ocean' };
const it_ = (partId, x, z) => ({ partId, x, z, rot: 0 });
const goodLab = [it_('rain-gauge', 1, 4), it_('corridor', 2, 4), it_('wind-sensor', 3, 4), it_('field-lab', 5, 4), it_('wind-sensor', 6, 4)];
const withLayout = (state, items) => ({ ...state, buildLayouts: { thalassa: { items } } });
const greenhouse = [it_('greenhouse-module', 5, 4), it_('greenhouse-module', 6, 4), it_('greenhouse-module', 7, 4), it_('irrigation-tank', 5, 5), it_('soil-probe', 6, 5)];

let host; let root;
beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
const render = async (el) => { await act(async () => root.render(el)); };
const saveButton = () => [...host.querySelectorAll('button')].find((b) => /Save and finish|Save base|Saved/.test(b.textContent));

describe('Build Bay: Save and finish', () => {
  it('is ready as soon as every goal is met, with nothing new to save', async () => {
    const onChallengeDone = vi.fn();
    await render(<BuildBayModal state={withLayout(initialPlaygroundState(), goodLab)} planet={planet} challengeId={LAB_BUILD_ID} onChallengeDone={onChallengeDone} onClose={() => {}} motion={false} />);
    expect(host.textContent).toContain('Mission build 4/4');
    const btn = saveButton();
    expect(btn.textContent).toContain('Save and finish');
    expect(btn.disabled).toBe(false);
    await act(async () => btn.click());
    expect(onChallengeDone).toHaveBeenCalledTimes(1);
    expect(onChallengeDone.mock.calls[0][0].buildLayouts.thalassa.items).toHaveLength(5);
    // Pressing it again does nothing: the build is finished.
    expect(saveButton().disabled).toBe(true);
  });

  it('shows Saved when the lab is already set up', async () => {
    const s = { ...withLayout(initialPlaygroundState(), goodLab), journey: { labs: { thalassa: 1 } } };
    await render(<BuildBayModal state={s} planet={planet} challengeId={LAB_BUILD_ID} onChallengeDone={() => {}} onClose={() => {}} motion={false} />);
    expect(saveButton().textContent).toContain('Saved');
    expect(saveButton().disabled).toBe(true);
  });

  it('finishes a crew mission build and skips the power check for a kit with no generator', async () => {
    const onChallengeDone = vi.fn();
    const s = { ...withLayout(initialPlaygroundState(), greenhouse), crewMissions: { 'crew-greenhouse-colony': { status: 'success' } } };
    await render(<BuildBayModal state={s} planet={planet} challengeId="crew-greenhouse-colony" onChallengeDone={onChallengeDone} onClose={() => {}} motion={false} />);
    expect(host.textContent).toContain('Grow food for all 36 settlers');
    expect(host.textContent).not.toContain('Make at least as much power as you use');
    expect(host.textContent).toContain('no generator');
    await act(async () => saveButton().click());
    expect(onChallengeDone).toHaveBeenCalledTimes(1);
  });

  it('explains a click on the landing pad in the plot map', async () => {
    await render(<BuildBayModal state={initialPlaygroundState()} planet={planet} onClose={() => {}} motion={false} />);
    expect(host.textContent).toContain('Pick a part, then pick a plot.');
    expect(host.textContent).toMatch(/Braced Storm Frame|Corridor/);
  });
});
