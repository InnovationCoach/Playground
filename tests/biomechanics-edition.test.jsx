// @vitest-environment jsdom
/** Learners get the 24-mission robot; coaches' edits and learners' saved work are never replaced. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

let stored = null;
vi.mock('../src/firebase.js', async (original) => ({
  ...(await original()), db: {}, doc: (_db, ...path) => path.join('/'),
  getDoc: async () => ({ id: 'biomechanics-robotics-2026', exists: () => Boolean(stored), data: () => stored })
}));

import { getProgram, normaliseContractProgram } from '../src/services/pblService.js';
import { getAllPrograms, normaliseProgram, programById } from '../src/features/pbl/programs/catalog.js';
import { RETIRED_BIOMECHANICS_HAND as HAND } from '../src/features/pbl/programs/retiredBiomechanicsHand.js';
import { isRetiredEdition } from '../src/features/pbl/programs/programEditions.js';
import { confirmRecheck, hydrateProgress, needsRecheck, toggleSession } from '../src/features/pbl/programs/progress.js';

const ID = 'biomechanics-robotics-2026';
const copy = (change = () => {}) => { const c = JSON.parse(JSON.stringify(HAND)); change(c); return c; };
const older = () => copy((c) => {
  c.tags[5] = 'arduino';
  c.phases[4].sessions[0].activities[2] = 'Write Arduino / ESP32 code to map potentiometer / flex sensor input to servo angles.';
  c.phases[4].tools[1] = 'ESP32 / Arduino';
  c.phases[4].deliverables[1] = 'C++ / MicroPython control firmware';
});
const inBrowser = (p) => localStorage.setItem('hearisland.custom_pbl_programs.v1', JSON.stringify({ [ID]: p }));
/** What browsers saved before this change: the hand after the reader had filled in its defaults. */
const filledIn = () => ({ ...normaliseContractProgram({ ...copy(), id: 'x' }), id: ID });
beforeEach(() => { stored = null; localStorage.clear(); });

describe('which Biomechanics learners get', () => {
  it.each([['current wording', copy], ['older wording', older], ['a browser copy', filledIn]])('replaces an untouched hand: %s', async (_name, make) => {
    stored = make();
    expect((await getProgram(ID)).program.sessions).toHaveLength(24);
    expect(normaliseContractProgram(make()).sessions).toHaveLength(24);
    expect(normaliseProgram(make()).sessions).toHaveLength(24);
    stored = null; inBrowser(make());
    expect((await getProgram(ID)).program.sessions).toHaveLength(24);
    expect(programById(ID).sessions).toHaveLength(24);
    expect(getAllPrograms().filter((p) => p.id === ID).map((p) => p.sessions.length)).toEqual([24]);
  });

  it.each([
    ['a renamed mission', (c) => { c.phases[0].sessions[0].title = 'Our own lesson'; }],
    ['a changed step', (c) => { c.phases[2].sessions[0].activities[0] = 'Lift 300 g.'; }],
    ['an added video', (c) => { c.phases[0].videos = [{ id: 'v1' }]; }],
    ['a class version', (c) => { c.cohortOverrides = { classA: { title: 'Class A' } }; }]
  ])('keeps a coach’s copy with %s', async (_name, change) => {
    stored = copy(change);
    expect((await getProgram(ID)).program.sessions).toHaveLength(7);
  });

  it('does not bring back a copy a coach archived or put in Trash', () => {
    expect(isRetiredEdition({ ...copy(), status: 'archived' })).toBe(false);
    expect(isRetiredEdition({ ...copy(), deletedAt: 1 })).toBe(false);
  });
});

describe('work saved on the hand', () => {
  const robot = programById(ID), at = 1760000000000;
  const onHand = () => ({ version: 1, programId: ID, sessionKeys: 'course', startedAt: at, updatedAt: at, tools: {}, badges: [], sessions: { 1: { done: true, reflection: 'My lever notes', steps: [0, 1, 2] } } });

  it('is kept, and the learner is asked to re-check it once', () => {
    let p = hydrateProgress(onHand(), robot);
    expect(p.sessions[1].reflection).toBe('My lever notes');
    expect(needsRecheck(p)).toBe(true);
    // Saving something else first must not hide the question.
    p = hydrateProgress(JSON.parse(JSON.stringify(toggleSession(p, 2, at + 1))), robot);
    expect(needsRecheck(p)).toBe(true);
    p = hydrateProgress(JSON.parse(JSON.stringify(confirmRecheck(p, at + 2))), robot);
    expect(needsRecheck(p)).toBe(false);
  });

  it('is not questioned when it is clearly the robot’s, or on a coach’s edited hand', () => {
    expect(needsRecheck(hydrateProgress({ ...onHand(), sessions: { 9: { done: true } } }, robot))).toBe(false);
    expect(needsRecheck(hydrateProgress(onHand(), normaliseContractProgram(copy((c) => { c.title = 'Our hand'; }))))).toBe(false);
    const other = programById('robo-buddy-companion-2026');
    expect(needsRecheck(hydrateProgress({ ...onHand(), programId: other.id }, other))).toBe(false);
  });

  it('saves only fields the security rules accept', () => {
    const p = toggleSession(hydrateProgress(null, robot), 1, at);
    expect(Object.keys(p).sort()).toEqual(['badges', 'programId', 'sessionKeys', 'sessions', 'startedAt', 'tools', 'updatedAt', 'version']);
    expect(p.version).toBe(2);
  });
});
