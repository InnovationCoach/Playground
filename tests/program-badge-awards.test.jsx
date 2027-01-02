// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/firebase.js', () => ({ db: {}, auth: { currentUser: { uid: 'coach-1' } }, getDoc: vi.fn(), doc: (_db, ...parts) => parts.join('/') }));
vi.mock('../src/services/api/apiClient.js', () => ({ schoolRequest: vi.fn(), apiRequest: vi.fn() }));
import { getDoc } from '../src/firebase.js';
import { schoolRequest } from '../src/services/api/apiClient.js';
import { COACH_BADGES, changeBadgeAward, cleanAwards, withAwards } from '../src/features/pbl/programs/badgeAwards.js';
import { BADGES, autoBadge, earnedBadges } from '../src/features/pbl/programs/tools/kineticEnergy.js';
import { CoachAwards, useAwardNews, useBadgeAwards } from '../src/features/pbl/programs/CoachAwards.jsx';
import { ProgramBadgesPanel } from '../src/features/coach/ProgramBadgesPanel.jsx';

const P = 'kinetic-smart-energy-2026', URL = `/api/coach/learners/anna/programs/${P}/badges/badge-human-watt`;
const AWARD = { 'badge-human-watt': { awardedBy: 'coach-1', awardedAt: '2027-01-02T05:00:00.000Z' } };
const stored = (awards) => ({ exists: () => Boolean(awards), data: () => ({ programId: P, awards }) });
let host, root;
const render = (el) => act(async () => root.render(el));
const button = (re) => [...host.querySelectorAll('button')].find((b) => re.test(b.getAttribute('aria-label') || b.textContent));
const click = (re) => act(async () => { button(re).click(); await new Promise((r) => setTimeout(r, 5)); });
const panel = (record = {}) => <ProgramBadgesPanel learnerUid="anna" learnerName="Anna" programId={P} record={record} />;
beforeEach(() => {
  vi.resetAllMocks(); localStorage.clear(); globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.body.appendChild(document.createElement('div')); root = createRoot(host);
  getDoc.mockResolvedValue(stored(null));
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe('the award record', () => {
  it('covers every badge except the one that unlocks by itself', () => {
    expect(COACH_BADGES[P].map((b) => b.id).sort()).toEqual(BADGES.filter((b) => !autoBadge(b.id)).map((b) => b.id).sort());
  });
  it('keeps known badges only and survives broken data', () => {
    expect(Object.keys(cleanAwards(P, { ...AWARD, 'badge-honest-roi-analyst': AWARD['badge-human-watt'], junk: 1 }))).toEqual(['badge-human-watt']);
    for (const bad of [null, [], 'x', { 'badge-human-watt': true }]) expect(cleanAwards(P, bad)).toEqual({});
    expect(cleanAwards(P, { 'badge-human-watt': { awardedAt: 'no date' } })['badge-human-watt'].awardedAt).toBeNull();
  });
  it('shows awards without changing the learner’s saved progress', () => {
    const progress = { badges: ['badge-honest-roi-analyst'], tools: {} };
    expect(earnedBadges(withAwards(progress, cleanAwards(P, AWARD)))).toEqual(['badge-human-watt', 'badge-honest-roi-analyst']);
    expect(progress.badges).toEqual(['badge-honest-roi-analyst']);
  });
  it('rejects a reply that is not an award list', async () => {
    await expect(changeBadgeAward({ uid: 'anna', programId: P, badgeId: 'x', action: 'award' }, async () => null)).rejects.toThrow();
  });
});

describe('the coach panel', () => {
  it('awards a badge, then asks before removing it', async () => {
    await render(panel());
    expect(host.querySelectorAll('li')).toHaveLength(6);
    schoolRequest.mockResolvedValueOnce({ programId: P, awards: AWARD });
    await click(/^Award Energy Explorer/);
    expect(schoolRequest).toHaveBeenCalledWith('POST', URL, { body: { action: 'award' } });
    expect(host.textContent).toContain('Energy Explorer awarded to Anna.');
    expect(host.textContent).toContain('Awarded on 2 Jan 2027');
    await click(/^Remove Energy Explorer/);
    expect(schoolRequest).toHaveBeenCalledTimes(1);
    await click(/^Keep it/);
    expect(document.activeElement).toBe(button(/^Remove Energy Explorer/));
    schoolRequest.mockResolvedValueOnce({ programId: P, awards: {} });
    await click(/^Remove Energy Explorer/);
    await click(/^Yes, remove/);
    expect(schoolRequest).toHaveBeenLastCalledWith('POST', URL, { body: { action: 'remove' } });
    expect(button(/^Award Energy Explorer/)).toBeTruthy();
  });
  it('never shows a badge as awarded when the save fails', async () => {
    await render(panel());
    for (const [err, words] of [[{ code: 'FORBIDDEN' }, 'do not have access'], [{ code: 'ANY', status: 404 }, 'not switched on'], [{ code: 'UNAVAILABLE' }, 'could not confirm']]) {
      schoolRequest.mockRejectedValueOnce(err);
      await click(/^Award Energy Explorer/);
      expect(host.textContent).toContain(words);
      expect(host.querySelector('[data-awarded]')).toBeNull();
    }
  });
  it('sends one request for a double click', async () => {
    await render(panel());
    schoolRequest.mockReturnValue(new Promise(() => {}));
    await act(async () => { const b = button(/^Award Energy Explorer/); b.click(); b.click(); });
    await act(async () => button(/^Award Campus Researcher/).click());
    expect(schoolRequest).toHaveBeenCalledTimes(1);
  });
  it('offers no buttons before the badge service is switched on', async () => {
    getDoc.mockRejectedValue({ code: 'permission-denied' });
    await render(panel());
    expect(host.textContent).toContain('not available for this learner yet');
    expect(host.querySelector('button')).toBeNull();
  });
  it('shows what the learner saved, so the coach can decide', async () => {
    await render(panel({ tools: { 'campus-floor': { spec: { problem: 'People at the canteen door need light' } } } }));
    const rule = [...host.querySelectorAll('li')].find((li) => li.textContent.includes('Rule Maker'));
    expect(rule.textContent).toContain('Started in the app, not finished');
    expect(rule.querySelector('details').textContent).toContain('canteen door');
    expect(host.textContent).toContain('No saved work yet');
  });
});

describe('the learner page', () => {
  const news = vi.fn();
  function Page({ uid = 'anna' }) {
    const awards = useBadgeAwards(uid, P);
    useAwardNews(uid, P, awards, BADGES, news);
    return <CoachAwards awards={awards} badges={BADGES} />;
  }
  it('shows the badge with its date and celebrates it once', async () => {
    getDoc.mockResolvedValue(stored(AWARD));
    await render(<Page />);
    expect(host.textContent).toContain('Badges from your coach');
    expect(host.textContent).toContain('Energy Explorer');
    expect(host.textContent).toContain('2 Jan 2027');
    await render(<Page key="again" />);
    expect(news).toHaveBeenCalledTimes(1);
  });
  it('shows nothing when there are no awards or the record cannot be read', async () => {
    await render(<Page />);
    expect(host.textContent).toBe('');
    getDoc.mockRejectedValue(new Error('denied'));
    await render(<Page key="again" />);
    expect(host.textContent).toBe('');
  });
});
