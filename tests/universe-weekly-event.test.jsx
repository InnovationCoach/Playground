// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@react-three/fiber', () => ({ Canvas: ({ children }) => <div data-testid="r3f-canvas">{children}</div>, useFrame: () => {}, useThree: () => ({}) }));
vi.mock('@react-three/drei', () => ({ Html: ({ children }) => <div>{children}</div>, OrbitControls: () => null }));

import catalogV2 from '../public/cosmos/v2/catalog.json';
import { API_CONTRACT_VERSION, UNIVERSE_SEASON } from '../shared/universe/index.js';
import { withSeason } from './helpers/universeSeason.js';
import { buildCosmos } from '../src/features/universe/explore/cosmosCatalog.js';
import { MyUniverseExplorer } from '../src/features/universe/explore/MyUniverseExplorer.jsx';
import { PlaygroundPanel } from '../src/features/universe/playground/PlaygroundPanel.jsx';
import { runWeeklyEventRemote } from '../src/features/universe/playground/playgroundClient.js';
import { initialPlaygroundState, runWeeklyUniverseEvent } from '../src/features/universe/playground/playgroundModel.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const cosmos = buildCosmos(catalogV2);
const allIds = cosmos.planets.map((p) => p.id);
const auth = { currentUser: { getIdToken: async () => 'tok-1' } };

let host; let root;
beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  localStorage.clear();
});
const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
};
const byText = (sel, text, scope = document.body) => [...scope.querySelectorAll(sel)].find((el) => el.textContent.includes(text));
const openEventsTab = async () => {
  await act(async () => byText('[role="tab"]', 'Co-Op').click());
};
const weekButton = () => byText('button', 'Simulate Next Week') || byText('button', 'Running the Universe Creator');

describe('runWeeklyEventRemote', () => {
  it('posts the planet ids with the contract version and bearer token', async () => {
    const serverState = runWeeklyUniverseEvent(initialPlaygroundState('thalassa'), allIds);
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true, state: serverState }) }));
    vi.stubGlobal('fetch', withSeason(fetchMock));
    const res = await runWeeklyEventRemote({ auth, baseUrl: 'https://api.test', planetIds: ['thalassa', 'ignis'] });
    expect(res).toEqual({ status: 'ok', state: serverState });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.test/api/universe/playground/weekly-event');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer tok-1');
    expect(init.headers['X-Universe-Contract-Version']).toBe(API_CONTRACT_VERSION);
    expect(JSON.parse(init.body)).toEqual({ contractVersion: API_CONTRACT_VERSION, season: UNIVERSE_SEASON, planetIds: ['thalassa', 'ignis'] });
  });

  it('maps 429 to too-soon and other failures to unavailable', async () => {
    vi.stubGlobal('fetch', withSeason(vi.fn(async () => ({ ok: false, status: 429, json: async () => ({ error: { code: 'RATE_LIMITED' } }) }))));
    expect(await runWeeklyEventRemote({ auth, planetIds: allIds })).toEqual({ status: 'too-soon' });
    vi.stubGlobal('fetch', withSeason(vi.fn(async () => ({ ok: false, status: 503, json: async () => ({}) }))));
    expect(await runWeeklyEventRemote({ auth, planetIds: allIds })).toEqual({ status: 'unavailable' });
    vi.stubGlobal('fetch', withSeason(vi.fn(async () => { throw new Error('offline'); })));
    expect(await runWeeklyEventRemote({ auth, planetIds: allIds })).toEqual({ status: 'unavailable' });
  });

  it('does not call the server when signed out', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', withSeason(fetchMock));
    expect(await runWeeklyEventRemote({ auth: { currentUser: null }, planetIds: allIds })).toEqual({ status: 'unavailable' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('PlaygroundPanel weekly event', () => {
  const renderPanel = (props) => act(() => root.render(
    <PlaygroundPanel cosmos={cosmos} state={initialPlaygroundState('thalassa')} onClose={() => {}} motion={false} {...props} />
  ));

  it('runs the week on the device when there is no server (signed out or preview)', async () => {
    const onChange = vi.fn();
    await renderPanel({ onChange });
    await openEventsTab();
    await act(async () => weekButton().click());
    expect(onChange).toHaveBeenCalledOnce();
    expect(onChange.mock.calls[0][0].week).toBe(2);
    expect(host.querySelector('.upg-toast-bar').textContent).toContain('Week 2 Universe Event');
  });

  it('asks the server instead of advancing the week on the device', async () => {
    const onChange = vi.fn();
    const serverState = runWeeklyUniverseEvent(initialPlaygroundState('thalassa'), allIds);
    const onRunWeeklyEvent = vi.fn(async () => ({ status: 'ok', state: serverState }));
    await renderPanel({ onChange, onRunWeeklyEvent });
    await openEventsTab();
    await act(async () => weekButton().click());
    await settle(2);
    expect(onRunWeeklyEvent).toHaveBeenCalledWith(allIds);
    expect(onChange).not.toHaveBeenCalled();
    expect(host.querySelector('.upg-toast-bar').textContent).toContain('Week 2 Universe Event: 3 planets affected');
  });

  it('shows a friendly message when the next week is not ready yet', async () => {
    const onChange = vi.fn();
    await renderPanel({ onChange, onRunWeeklyEvent: async () => ({ status: 'too-soon' }) });
    await openEventsTab();
    await act(async () => weekButton().click());
    await settle(2);
    expect(onChange).not.toHaveBeenCalled();
    expect(host.querySelector('.upg-toast-bar').textContent).toContain("The next week isn't ready yet");
  });

  it('says so when the server cannot be reached, and disables the button while waiting', async () => {
    let finish;
    const onRunWeeklyEvent = vi.fn(() => new Promise((resolve) => { finish = resolve; }));
    await renderPanel({ onChange: vi.fn(), onRunWeeklyEvent });
    await openEventsTab();
    await act(async () => weekButton().click());
    expect(weekButton().disabled).toBe(true);
    expect(weekButton().textContent).toContain('Running the Universe Creator');
    await act(async () => weekButton().click());
    expect(onRunWeeklyEvent).toHaveBeenCalledOnce();
    await act(async () => finish({ status: 'unavailable' }));
    await settle(2);
    expect(weekButton().disabled).toBe(false);
    expect(host.querySelector('.upg-toast-bar').textContent).toContain("Couldn't reach the Universe Creator");
  });
});

describe('MyUniverseExplorer weekly event for a signed-in learner', () => {
  it('uses the server state for the new week', async () => {
    const serverState = { ...runWeeklyUniverseEvent(initialPlaygroundState('thalassa'), allIds), week: 7 };
    const runWeeklyEvent = vi.fn(async () => ({ status: 'ok', state: serverState }));
    localStorage.setItem('spark_universe_intro_seen_s2_learner-leo', '1');
    await act(async () => {
      root.render(
        <MyUniverseExplorer
          preview={false}
          enablePlayground={true}
          forceTextView={true}
          loadCatalog={async () => cosmos}
          viewer={{ uid: 'learner-leo', orgId: 'org-spark' }}
          uid="learner-leo"
          coopClient={{ loadClassmates: async () => [], runWeeklyEvent }}
          onClose={() => {}}
        />
      );
    });
    await settle();
    await act(async () => document.body.querySelector('.mx-tools-btn').click()); // Playground lives in Tools
    await act(async () => document.body.querySelector('.upg-toggle-btn').click());
    await settle();
    await openEventsTab();
    await act(async () => weekButton().click());
    await settle();
    expect(runWeeklyEvent).toHaveBeenCalledOnce();
    expect(runWeeklyEvent.mock.calls[0][0].planetIds).toEqual(allIds);
    expect(document.body.querySelector('.upg-toast-bar').textContent).toContain('Week 7 Universe Event');
    expect(byText('.upg-tag', 'Week 7')).toBeTruthy();
  });
});
