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
import { sendHazardAidRemote } from '../src/features/universe/playground/playgroundClient.js';
import { initialPlaygroundState, runWeeklyUniverseEvent, sendPlanetaryAid } from '../src/features/universe/playground/playgroundModel.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const cosmos = buildCosmos(catalogV2);
const auth = { currentUser: { getIdToken: async () => 'tok-1' } };
// Week 2 with hazards on three planets that are not the learner's own (thalassa).
const weekState = runWeeklyUniverseEvent(initialPlaygroundState('thalassa'), ['ignis', 'boreas', 'obsidian-reach'], { seed: 7 });
const target = weekState.weeklyBulletin[0].planetId;
const rejected = (status, reason) => ({
  ok: false,
  status,
  json: async () => ({ contractVersion: API_CONTRACT_VERSION, error: { code: 'AID_REJECTED', message: `Cannot send aid: ${reason}`, details: { reason } } })
});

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
const openEventsTab = async () => { await act(async () => byText('[role="tab"]', 'Co-Op').click()); };
const aidButtons = () => [...document.body.querySelectorAll('button')].filter((b) => /Send Aid|Sending aid|Aid Sent/.test(b.textContent));
const toast = () => document.body.querySelector('.upg-toast-bar')?.textContent || '';

describe('sendHazardAidRemote', () => {
  it('posts the planet with the contract version and bearer token, without a classmate id', async () => {
    const serverState = sendPlanetaryAid(weekState, target).state;
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true, creditDelta: 10, state: serverState }) }));
    vi.stubGlobal('fetch', withSeason(fetchMock));
    const res = await sendHazardAidRemote({ auth, baseUrl: 'https://api.test', targetPlanetId: target });
    expect(res).toEqual({ status: 'ok', state: serverState, creditDelta: 10 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.test/api/universe/playground/aid');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer tok-1');
    expect(init.headers['X-Universe-Contract-Version']).toBe(API_CONTRACT_VERSION);
    expect(JSON.parse(init.body)).toEqual({ contractVersion: API_CONTRACT_VERSION, season: UNIVERSE_SEASON, targetPlanetId: target });
  });

  it('reads the reason from error.details.reason, or from the message on older servers', async () => {
    for (const [status, reason] of [[409, 'already-aided'], [400, 'no-hazard'], [400, 'own-planet']]) {
      vi.stubGlobal('fetch', withSeason(vi.fn(async () => rejected(status, reason))));
      expect(await sendHazardAidRemote({ auth, targetPlanetId: target })).toEqual({ status: 'rejected', reason });
    }
    vi.stubGlobal('fetch', withSeason(vi.fn(async () => ({ ok: false, status: 400, json: async () => ({ error: { code: 'AID_REJECTED', message: 'Cannot send aid: no-hazard' } }) }))));
    expect(await sendHazardAidRemote({ auth, targetPlanetId: target })).toEqual({ status: 'rejected', reason: 'no-hazard' });
  });

  it('treats other failures, and being signed out, as unavailable', async () => {
    vi.stubGlobal('fetch', withSeason(vi.fn(async () => ({ ok: false, status: 400, json: async () => ({ error: { code: 'VALIDATION_ERROR' } }) }))));
    expect(await sendHazardAidRemote({ auth, targetPlanetId: target })).toEqual({ status: 'unavailable' });
    vi.stubGlobal('fetch', withSeason(vi.fn(async () => ({ ok: false, status: 503, json: async () => ({}) }))));
    expect(await sendHazardAidRemote({ auth, targetPlanetId: target })).toEqual({ status: 'unavailable' });
    vi.stubGlobal('fetch', withSeason(vi.fn(async () => { throw new Error('offline'); })));
    expect(await sendHazardAidRemote({ auth, targetPlanetId: target })).toEqual({ status: 'unavailable' });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', withSeason(fetchMock));
    expect(await sendHazardAidRemote({ auth: { currentUser: null }, targetPlanetId: target })).toEqual({ status: 'unavailable' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('PlaygroundPanel hazard aid', () => {
  const renderPanel = (props) => act(() => root.render(
    <PlaygroundPanel cosmos={cosmos} state={weekState} onClose={() => {}} motion={false} {...props} />
  ));

  it('aids on the device when there is no server (signed out or preview)', async () => {
    const onChange = vi.fn();
    await renderPanel({ onChange });
    await openEventsTab();
    await act(async () => aidButtons()[0].click());
    expect(onChange).toHaveBeenCalledOnce();
    expect(onChange.mock.calls[0][0].credits).toBe(weekState.credits + 10);
    expect(toast()).toContain('Sent emergency aid');
  });

  it('asks the server instead of paying on the device', async () => {
    const onChange = vi.fn();
    const onSendHazardAid = vi.fn(async () => ({ status: 'ok', creditDelta: 10, state: sendPlanetaryAid(weekState, target).state }));
    await renderPanel({ onChange, onSendHazardAid });
    await openEventsTab();
    await act(async () => aidButtons()[0].click());
    await settle(2);
    expect(onSendHazardAid).toHaveBeenCalledWith(target);
    expect(onChange).not.toHaveBeenCalled();
    expect(toast()).toContain('(+10 Teamwork Cr)');
  });

  it('shows a message for each refusal and for a failure', async () => {
    const cases = [
      [{ status: 'rejected', reason: 'already-aided' }, 'Aid already sent this week.'],
      [{ status: 'rejected', reason: 'no-hazard' }, 'That hazard has already passed.'],
      [{ status: 'rejected', reason: 'own-planet' }, "You can't send aid to your own planet."],
      [{ status: 'unavailable' }, "Couldn't send aid. Try again in a moment."]
    ];
    for (const [answer, message] of cases) {
      const onChange = vi.fn();
      await renderPanel({ onChange, onSendHazardAid: async () => answer });
      await openEventsTab();
      await act(async () => aidButtons()[0].click());
      await settle(2);
      expect(onChange).not.toHaveBeenCalled();
      expect(toast()).toContain(message);
    }
  });

  it('disables the aid buttons while one request is waiting', async () => {
    let finish;
    const onSendHazardAid = vi.fn(() => new Promise((resolve) => { finish = resolve; }));
    await renderPanel({ onChange: vi.fn(), onSendHazardAid });
    await openEventsTab();
    await act(async () => aidButtons()[0].click());
    expect(aidButtons()[0].textContent).toContain('Sending aid');
    expect(aidButtons().every((b) => b.disabled)).toBe(true);
    await act(async () => aidButtons()[1].click());
    expect(onSendHazardAid).toHaveBeenCalledOnce();
    await act(async () => finish({ status: 'unavailable' }));
    await settle(2);
    expect(aidButtons().every((b) => !b.disabled)).toBe(true);
  });
});

describe('MyUniverseExplorer hazard aid for a signed-in learner', () => {
  it('uses the server state after aid', async () => {
    localStorage.setItem('spark_universe_intro_seen_s2_learner-leo', '1');
    localStorage.setItem('spark_universe_playground_s2_learner-leo', JSON.stringify(weekState));
    const aidedState = { ...sendPlanetaryAid(weekState, target).state, credits: 777 };
    const sendHazardAid = vi.fn(async () => ({ status: 'ok', creditDelta: 10, state: aidedState }));
    await act(async () => {
      root.render(
        <MyUniverseExplorer
          preview={false}
          enablePlayground={true}
          forceTextView={true}
          loadCatalog={async () => cosmos}
          viewer={{ uid: 'learner-leo', orgId: 'org-spark' }}
          uid="learner-leo"
          coopClient={{ loadClassmates: async () => [], sendHazardAid }}
          onClose={() => {}}
        />
      );
    });
    await settle();
    await act(async () => document.body.querySelector('.mx-tools-btn').click()); // Playground lives in Tools
    await act(async () => document.body.querySelector('.upg-toggle-btn').click());
    await settle();
    await openEventsTab();
    await act(async () => aidButtons()[0].click());
    await settle();
    expect(sendHazardAid).toHaveBeenCalledOnce();
    expect(sendHazardAid.mock.calls[0][0].targetPlanetId).toBe(target);
    expect(toast()).toContain('(+10 Teamwork Cr)');
    expect(document.body.textContent).toContain('777');
    expect(aidButtons()[0].textContent).toContain('Aid Sent');
  });
});
