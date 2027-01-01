/** The learner's saved work for stage 1. It lives beside the other program tools, so old work is never touched. */
import { CHAIN, DONE_WHEN, LAB_STEPS, METHOD_INFO, REASONS, SCREENS, STARTERS } from './content.js';
import { LAB_RUNS, METHODS, checkReading, cleanSetup, fairTests, matchesTest, show, simulate } from './model.js';
import { LIMITS } from './assumptions.js';

export const WORK_ID = 'moving-floor';
const MAX_TESTS = 12;
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const ids = (v, allowed) => [...new Set((Array.isArray(v) ? v : []).filter((x) => allowed.includes(x)))];
const STEP_IDS = LAB_STEPS.map((s) => s.id);

export function cleanWork(d) {
  const answers = {};
  for (const k of ['see', 'test', 'compare']) if (Number.isInteger(d?.answers?.[k])) answers[k] = Math.min(2, Math.max(0, d.answers[k]));
  const table = {};
  for (const m of METHODS) table[m] = { in: str(d?.table?.[m]?.in, 12), out: str(d?.table?.[m]?.out, 12) };
  const sim = ids(d?.lab?.simRuns, LAB_RUNS);
  const real = {};
  for (const n of LAB_RUNS) real[n] = str(d?.lab?.real?.[n], 8);
  const { method: m, ...rest } = cleanSetup(d?.setup);
  return {
    screen: SCREENS.some((s) => s.id === d?.screen) ? d.screen : 'predict',
    predict: {
      method: METHODS.includes(d?.predict?.method) ? d.predict.method : null,
      reason: REASONS.some((r) => r.id === d?.predict?.reason) ? d.predict.reason : null
    },
    seen: ids(d?.seen, METHODS),
    answers,
    setup: { method: m, ...rest },
    tests: (Array.isArray(d?.tests) ? d.tests : []).filter((t) => METHODS.includes(t?.method)).slice(-MAX_TESTS).map(cleanSetup),
    table,
    explain: { claim: str(d?.explain?.claim, 500), evidence: str(d?.explain?.evidence, 500), reason: str(d?.explain?.reason, 500) },
    lab: { mode: d?.lab?.mode === 'real' ? 'real' : 'sim', simDone: ids(d?.lab?.simDone, STEP_IDS), realDone: ids(d?.lab?.realDone, STEP_IDS), simRuns: sim, real }
  };
}

const written = (w, k) => w.explain[k].replace(STARTERS[k].start.trim(), '').trim().length > 2;
export const labSetup = (w, steps) => ({ method: 'induction', massKg: w.setup.massKg, travelMm: LIMITS.travelMm.max, steps });
export const labReading = (w, steps) => simulate(labSetup(w, steps));
export const realReading = (w, steps) => checkReading(w.lab.real[steps], labSetup(w, steps));
export const tableOk = (w) => METHODS.every((m) => matchesTest(w.tests, m, 'in', w.table[m].in) === 'ok' && matchesTest(w.tests, m, 'out', w.table[m].out) === 'ok');

export function doneMap(w) {
  return {
    predict: Boolean(w.predict.method && w.predict.reason),
    see: w.seen.length === METHODS.length,
    test: fairTests(w.tests),
    compare: tableOk(w),
    explain: ['claim', 'evidence', 'reason'].every((k) => written(w, k)),
    build: LAB_RUNS.every((n) => w.lab.simRuns.includes(n)) || LAB_RUNS.every((n) => realReading(w, n).ok)
  };
}
export const allDone = (w) => { const d = doneMap(w); return DONE_WHEN.every((x) => d[x.id]); };

/** The latest test of each method, for the coach. Settings and results only. */
export const readingsText = (w) => METHODS.map((m) => w.tests.filter((t) => t.method === m).pop()).filter(Boolean).map((t) => {
  const r = simulate(t);
  return `${t.method} ${t.massKg} kg ${t.travelMm} mm ${t.steps} steps: in ${show(r.inJ)} J, stored ${show(r.storedJ * 1000)} mJ`;
}).join('; ');

/** The learner's own work, put together for the Portfolio. Every number says where it came from. */
export function summary(w) {
  const lines = [];
  if (w.predict.method) lines.push(`My prediction: ${METHOD_INFO[w.predict.method].name}. ${REASONS.find((r) => r.id === w.predict.reason)?.text || ''}`.trim());
  const rows = METHODS.filter((m) => w.table[m].in && w.table[m].out).map((m) => `${METHOD_INFO[m].name}: in ${w.table[m].in} J, stored ${w.table[m].out} mJ`);
  if (rows.length) lines.push(`My test results (simulated): ${rows.join('; ')}.`);
  for (const k of ['claim', 'evidence', 'reason']) if (written(w, k)) lines.push(`${k[0].toUpperCase()}${k.slice(1)}: ${w.explain[k].trim()}`);
  const real = LAB_RUNS.filter((n) => realReading(w, n).ok);
  if (real.length) lines.push(`Real floor (measured): ${real.map((n) => `${n} steps = ${Number(w.lab.real[n])} V`).join(', ')}.`);
  const sim = LAB_RUNS.filter((n) => w.lab.simRuns.includes(n));
  if (sim.length) lines.push(`Practice floor (simulated): ${sim.map((n) => `${n} steps = ${show(labReading(w, n).volts)} V`).join(', ')}.`);
  return lines.join('\n');
}
export const CHAIN_IDS = CHAIN.map((c) => c.id);
