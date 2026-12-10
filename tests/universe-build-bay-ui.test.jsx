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

describe('Build Bay: what to do and how to do it', () => {
  const cell = (row, col) => host.querySelector(`[aria-label^="Row ${row}, column ${col}:"]`);
  const btn = (re) => [...host.querySelectorAll('button')].find((b) => re.test(b.textContent));
  const key = async (k, opts = {}) => { await act(async () => host.querySelector('.bb-overlay').dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...opts }))); };
  const lab = (items) => <BuildBayModal state={withLayout(initialPlaygroundState(), items)} planet={planet} challengeId={LAB_BUILD_ID} onChallengeDone={() => {}} onClose={() => {}} motion={false} />;

  it('shows only the mission checklist, with live numbers, and the kit first', async () => {
    await render(lab([it_('wind-sensor', 6, 4), it_('wind-sensor', 7, 4)]));
    expect(host.textContent).toContain('Mission build');
    expect(host.textContent).not.toContain('Your build checklist');
    expect(host.textContent).not.toContain('Grow enough food for your crew');
    expect(host.textContent).toContain('Spacing: 1 / 3 plots');
    expect(host.textContent).toContain('Needed for this mission');
    expect(host.querySelector('.bb-other summary').textContent).toMatch(/Other base parts/);
    // The facts are on the card, not in a hover tooltip.
    const labCard = btn(/Field Lab/);
    expect(labCard.getAttribute('title')).toBeNull();
    expect(labCard.textContent).toContain('Tall');
    expect(labCard.textContent).toContain('-2 kW');
  });

  it('explains an unmet goal with "Show me"', async () => {
    await render(lab([it_('wind-sensor', 6, 4), it_('wind-sensor', 7, 4)]));
    const goal = [...host.querySelectorAll('.bb-checklist li')].find((li) => li.textContent.includes('wind sensors'));
    await act(async () => goal.querySelector('.bb-show').click());
    expect(goal.textContent).toMatch(/diagonal steps too/);
    expect(host.querySelectorAll('.bb-cell.is-focus')).toHaveLength(2);
  });

  it('shows water and battery storage in the base numbers', async () => {
    const s = { ...withLayout(initialPlaygroundState(), greenhouse), crewMissions: { 'crew-greenhouse-colony': { status: 'success' } } };
    await render(<BuildBayModal state={s} planet={planet} challengeId="crew-greenhouse-colony" onChallengeDone={() => {}} onClose={() => {}} motion={false} />);
    const stats = host.querySelector('.bb-stats').textContent;
    expect(stats).toContain('Battery storage');
    expect(stats).toContain('600 L');
  });

  it('previews on the first tap of the plot map and places on the second', async () => {
    await render(lab([]));
    expect(btn(/Field Lab/).getAttribute('aria-pressed')).toBe('true');
    await act(async () => cell(2, 2).click());
    expect(cell(2, 2).className).toContain('is-preview');
    expect(host.querySelector('.bb-message').textContent).toMatch(/Tap the same plot again/);
    await act(async () => cell(2, 2).click());
    expect(cell(2, 2).getAttribute('aria-label')).toContain('Field Lab');
  });

  it('turns with R, moves with M, and undoes with Ctrl+Z', async () => {
    await render(<BuildBayModal state={withLayout(initialPlaygroundState(), [it_('corridor', 5, 4)])} planet={planet} onClose={() => {}} motion={false} />);
    await act(async () => cell(5, 6).click()); // row 5 = z 4, column 6 = x 5
    expect(host.querySelector('.bb-message').textContent).toMatch(/Corridor selected/);
    await key('r');
    expect(cell(5, 6).getAttribute('aria-label')).toContain('facing east');
    expect(btn(/Turn selected/).textContent).toContain('90°');
    await key('m');
    expect(host.querySelector('.bb-message').textContent).toMatch(/Moving the Corridor/);
    await act(async () => cell(1, 1).click());
    expect(cell(1, 1).getAttribute('aria-label')).toContain('Corridor');
    expect(cell(5, 6).getAttribute('aria-label')).toContain('Empty');
    await key('z', { ctrlKey: true });
    expect(cell(5, 6).getAttribute('aria-label')).toContain('Corridor');
    expect(cell(1, 1).getAttribute('aria-label')).toContain('Empty');
    await key('z', { ctrlKey: true, shiftKey: true });
    expect(cell(1, 1).getAttribute('aria-label')).toContain('Corridor');
  });

  it('asks before closing with unsaved changes, and tells the host it is dirty', async () => {
    const onClose = vi.fn();
    const control = { current: null };
    await render(<BuildBayModal state={withLayout(initialPlaygroundState(), [it_('corridor', 5, 4)])} planet={planet} onClose={onClose} motion={false} controlRef={control} />);
    expect(control.current.dirty).toBe(false);
    await act(async () => cell(5, 6).click());
    await key('Delete');
    expect(control.current.dirty).toBe(true);
    await act(async () => host.querySelector('[aria-label="Close Build Bay"]').click());
    expect(onClose).not.toHaveBeenCalled();
    expect(host.textContent).toContain('not saved');
    await act(async () => btn(/Keep building/).click());
    expect(host.textContent).not.toContain('not saved');
    // Escape first puts down what is in hand, then asks.
    await act(async () => btn(/CORCorridor/).click());
    await key('Escape');
    expect(host.textContent).not.toContain('not saved');
    expect(btn(/CORCorridor/).getAttribute('aria-pressed')).toBe('false');
    await key('Escape');
    expect(host.textContent).toContain('not saved');
    await act(async () => btn(/Leave without saving/).click());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

