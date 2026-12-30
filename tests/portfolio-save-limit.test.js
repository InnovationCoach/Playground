// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({ run: null }));
vi.mock('../src/firebase.js', async (original) => ({
  ...(await original()),
  db: { runTransaction: (fn) => store.run(fn) },
  doc: (...path) => path.slice(1).join('/')
}));

import { PORTFOLIO_SAVE_LIMIT_MS, saveToPortfolio } from '../src/features/pbl/programs/ProgramDetail.jsx';

const work = { phase: 'define', kind: 'note', title: 'Our success criteria', body: 'Three runs under 14 seconds.', sourceKey: 'solar:1:stage-evidence', competencies: [] };
const empty = { exists: () => false, data: () => null };

describe('saving mission work to the Portfolio', () => {
  beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); });
  afterEach(() => vi.useRealTimers());

  it('saves when the connection answers', async () => {
    const set = vi.fn();
    store.run = (fn) => fn({ get: async () => empty, set });
    await saveToPortfolio('learner-1', work);
    expect(set.mock.calls[0][1].evidence[0].title).toBe(work.title);
  });

  it('stops waiting on a stalled connection, and does not write later behind the learner', async () => {
    const set = vi.fn();
    let answer;
    let late;
    store.run = (fn) => { late = fn({ get: () => new Promise((resolve) => { answer = () => resolve(empty); }), set }); return late; };
    const outcome = expect(saveToPortfolio('learner-1', work)).rejects.toThrow('timed out');
    await vi.advanceTimersByTimeAsync(PORTFOLIO_SAVE_LIMIT_MS);
    await outcome;
    answer();
    await expect(late).rejects.toThrow('timed out');
    expect(set).not.toHaveBeenCalled();
  });
});
