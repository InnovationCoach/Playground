/** Stages 2 to 7: saved work, sums and "done" rules. Each stage reads what the learner made in the stage before. */
import { CAMPUS_IDS, CAMPUS_STAGES, CHANGES, CODE_LINES, CODE_START, DEMO, GUESSES, IDEAS, JOBS, PANEL_QUESTIONS, PARTS_LIST, PART_QUESTIONS, PLACES, ROLES, SAFE_CHECKS, SCORE, STORY, TIMES, WHO, tileSteps } from './campusContent.js';
import { CLAMP_V, DESIGN_KG, IMPROVE_SHARE, JOB_J, LED_MIN_V, LIMITS, TEST_STEPS, captureShare } from './assumptions.js';
import { capacitorJ, capacitorVolts, checkReading, show, simulate, stepEnergyJ } from './model.js';

export const CAMPUS_ID = 'campus-floor';
const IDEA_IDS = Object.keys(IDEAS);
const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const one = (v, allowed) => (allowed.includes(v) ? v : null);
const ids = (v, allowed) => [...new Set((Array.isArray(v) ? v : []).filter((x) => allowed.includes(x)))];
const idsOf = (list) => list.map((x) => x.id);
const map = (keys, f) => Object.fromEntries(keys.map((k) => [k, f(k)]));
export const num = (v) => (String(v ?? '').trim() === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const whole = (v, min, max) => { const n = num(v); return n !== null && Number.isInteger(n) && n >= min && n <= max ? n : null; };
const answers = (d, questions) => map(Object.keys(questions), (k) => (Number.isInteger(d?.[k]) && questions[k].options[d[k]] ? d[k] : null));
const right = (picked, questions) => Object.keys(questions).every((k) => questions[k].options[picked[k]]?.right);
const TILE_IDS = idsOf(tileSteps('gear', 5));

export function cleanCampus(d) {
  const readings = (r) => [0, 1, 2].map((i) => str(r?.[i], 8));
  const side = (r) => ({ sim: r?.sim === true, real: readings(r?.real) });
  const order = ids(d?.code, idsOf(CODE_LINES));
  return {
    screens: map(CAMPUS_IDS, (s) => one(d?.screens?.[s], idsOf(CAMPUS_STAGES[s].screens)) || CAMPUS_STAGES[s].screens[0].id),
    people: [0, 1, 2].map((i) => ({ who: one(d?.people?.[i]?.who, WHO), need: str(d?.people?.[i]?.need, 240) })),
    places: PLACES.map((p, i) => ({ id: p.id, name: typeof d?.places?.[i]?.name === 'string' ? str(d.places[i].name, 30) : p.name, counts: map(idsOf(TIMES), (t) => str(d?.places?.[i]?.counts?.[t], 5)) })),
    campus: { now: str(d?.campus?.now, 6), next: str(d?.campus?.next, 6), busy: str(d?.campus?.busy, 4) || (d?.campus ? '' : '60') },
    place: one(d?.place, idsOf(PLACES)),
    safe: map(idsOf(PLACES), (p) => map(idsOf(SAFE_CHECKS), (c) => (typeof d?.safe?.[p]?.[c] === 'boolean' ? d.safe[p][c] : null))),
    placeWhy: str(d?.placeWhy, 300),
    job: one(d?.job, idsOf(JOBS)),
    parts: answers(d?.parts, PART_QUESTIONS),
    spec: { problem: str(d?.spec?.problem, 300), travel: str(d?.spec?.travel, 5), kg: str(d?.spec?.kg, 5), steps: str(d?.spec?.steps, 5) },
    tried: ids(d?.tried, IDEA_IDS),
    sketches: [0, 1].map((i) => ({ idea: one(d?.sketches?.[i]?.idea, IDEA_IDS), how: str(d?.sketches?.[i]?.how, 300), drawn: d?.sketches?.[i]?.drawn === true, score: map(idsOf(SCORE), (s) => one(d?.sketches?.[i]?.score?.[s], [1, 2, 3])) })),
    pick: one(d?.pick, [0, 1]),
    have: map(idsOf(PARTS_LIST), (p) => one(d?.have?.[p], ['have', 'need'])),
    roles: ids(d?.roles, idsOf(ROLES)),
    tile: { mode: d?.tile?.mode === 'real' ? 'real' : 'sim', simDone: ids(d?.tile?.simDone, TILE_IDS), realDone: ids(d?.tile?.realDone, TILE_IDS) },
    code: order.length === CODE_LINES.length ? order : CODE_START,
    count: { sim: d?.count?.sim === true, real: str(d?.count?.real, 4) },
    first: side(d?.first), again: side(d?.again),
    change: one(d?.change, idsOf(CHANGES)), guess: one(d?.guess, idsOf(GUESSES)),
    // `older`: stage 6 was finished before the weight and the way around were on the list, so it stays finished.
    check: { travel: str(d?.check?.travel, 5), led: str(d?.check?.led, 5), kg: str(d?.check?.kg, 5), around: d?.check?.around === true,
      older: d?.check?.older === true || (Boolean(d?.check) && !('kg' in d.check) && Array.isArray(d?.stagesDone) && d.stagesDone.includes('test')) },
    story: map(idsOf(STORY), (s) => str(d?.story?.[s], 300)),
    demo: ids(d?.demo, idsOf(DEMO)),
    panel: answers(d?.panel, PANEL_QUESTIONS),
    talkSecs: whole(d?.talkSecs, 1, 1800)
  };
}

/* ---- Stage 2: footsteps ---- */
export const COUNT_MINUTES = 5;
export const countOf = (v) => whole(v, 0, 2000);
export function placeTotals(w) {
  const now = whole(w.campus.now, 1, 99999), next = whole(w.campus.next, 1, 99999), busy = whole(w.campus.busy, 1, 600);
  const grow = now && next ? next / now : 1;
  return w.places.map((p) => {
    const counts = TIMES.map((t) => countOf(p.counts[t.id])).filter((n) => n !== null);
    const perMin = counts.length ? counts.reduce((a, b) => a + b, 0) / counts.length / COUNT_MINUTES : 0;
    return { ...p, name: p.name.trim() || 'Place without a name', times: counts.length, perMin, perDay: busy ? Math.round(perMin * busy * grow) : 0, grow };
  });
}
export const isSafe = (w, id) => SAFE_CHECKS.every((c) => w.safe[id]?.[c.id] === true);
export const chosenPlace = (w) => placeTotals(w).find((p) => p.id === w.place) || null;

/* ---- Stage 3: what footsteps can do ---- */
export const travelOf = (w) => { const n = num(w.spec.travel); return n !== null && n >= LIMITS.travelMm.min && n <= LIMITS.travelMm.max ? n : null; };
/** Steps for one job from an empty capacitor. An LED needs the capacitor to pass its lowest voltage first. */
export function jobSteps(jobId, travelMm = LIMITS.travelMm.max) {
  const perStepJ = stepEnergyJ(DESIGN_KG, travelMm) * captureShare.induction;
  const led = jobId === 'flash' || jobId === 'glow';
  const needJ = JOB_J[jobId] + (led ? capacitorJ(LED_MIN_V) : 0);
  return { needJ, perStepJ, steps: Math.ceil(needJ / perStepJ), possible: needJ <= capacitorJ(CLAMP_V) };
}
export function specCheck(w) {
  const kg = num(w.spec.kg), steps = whole(w.spec.steps, 1, 500), travel = travelOf(w);
  const need = w.job ? jobSteps(w.job, travel ?? undefined).steps : null;
  return {
    travel: travel !== null, travelMsg: w.spec.travel && travel === null ? 'Choose 1 to 5 mm. More than 5 mm can trip people.' : '',
    kg: kg !== null && kg >= 80 && kg <= 200, kgMsg: w.spec.kg && !(kg >= 80 && kg <= 200) ? 'Choose 80 to 200 kg. Adults will stand on it too.' : '',
    steps: steps !== null && need !== null && steps >= need, need, stepsMsg: w.spec.steps && need && !(steps >= need) ? `Your job needs about ${need} steps (simulated). Choose ${need} to 500.` : ''
  };
}

/* ---- Stages 4 and 5 ---- */
export const scoreOf = (s) => (SCORE.every((c) => s.score[c.id]) ? SCORE.reduce((a, c) => a + s.score[c.id], 0) : null);
export const chosenIdea = (w) => (w.pick === null ? null : w.sketches[w.pick].idea);
export const stepsFor = (w) => tileSteps(chosenIdea(w) || 'gear', travelOf(w) ?? LIMITS.travelMm.max);
export const codeRight = (w) => w.code.every((id, i) => id === CODE_LINES[i].id);
export const realCount = (w) => whole(w.count.real, 0, 999);
export const countOk = (w) => realCount(w) !== null && Math.abs(realCount(w) - TEST_STEPS) <= 2;

/* ---- Stage 6 ---- */
export const readingFor = (value) => checkReading(value, { steps: TEST_STEPS, massKg: LIMITS.massKg.max, travelMm: LIMITS.travelMm.max });
/** Practice readings. `after` uses the invented gain for the learner's one change. */
export function simReadings(w, after = false) {
  const r = simulate({ method: 'induction', massKg: DESIGN_KG, travelMm: travelOf(w) ?? LIMITS.travelMm.max, steps: TEST_STEPS });
  const joules = Math.min(r.storedJ * (after && w.change ? IMPROVE_SHARE[w.change] : 1), r.inJ);
  return [0.97, 1.02, 1.01].map((wobble) => Math.min(CLAMP_V, capacitorVolts(joules) * wobble));
}
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
export function average(w, side) {
  const real = w[side].real.map(readingFor);
  if (real.every((r) => r.ok)) return { volts: mean(real.map((r) => r.volts)), from: 'measured' };
  return w[side].sim ? { volts: mean(simReadings(w, side === 'again')), from: 'simulated' } : null;
}
/** Two averages can only be compared when both were measured, or both were simulated. */
export function improvement(w) {
  const a = average(w, 'first'), b = average(w, 'again');
  if (!a || !b || a.from !== b.from) return null;
  const change = b.volts - a.volts;
  // The learner sees rounded voltages, so the difference is the one between those.
  const gap = show(Math.abs(Number(show(b.volts)) - Number(show(a.volts))));
  return { before: a.volts, after: b.volts, change, gap, from: a.from, word: Math.abs(change) < 0.05 ? 'about the same' : change > 0 ? 'higher' : 'lower' };
}
/** Every rule from stage 3. The coach checks `coach` rules by hand, so there is no number for them. */
export function ruleResults(w) {
  const spec = specCheck(w), travel = num(w.check.travel), led = whole(w.check.led, 1, 999);
  const volts = [...w.first.real, ...w.again.real].map(readingFor).filter((r) => r.state !== 'empty');
  const held = num(w.check.kg), kg = num(w.spec.kg);
  return [
    { id: 'travel', rule: spec.travel ? `The panel moves ${travelOf(w)} mm or less` : null, got: travel !== null && travel >= 0 ? `${travel} mm` : null, ok: travel !== null && travel >= 0 && spec.travel && travel <= travelOf(w) },
    { id: 'kg', coach: true, rule: spec.kg ? `It holds ${kg} kg` : null, got: spec.kg && held !== null && held >= kg ? 'checked with our coach' : null, ok: spec.kg && held !== null && held >= kg },
    { id: 'volts', rule: 'The voltage stays below 12 V', got: volts.length ? `${show(Math.max(...[...w.first.real, ...w.again.real].map((v) => num(v) ?? 0)))} V highest` : null, ok: volts.length > 0 && volts.every((r) => r.ok) },
    { id: 'led', rule: spec.steps ? `The LED lights within ${w.spec.steps} steps` : null, got: led !== null ? `${led} steps` : null, ok: led !== null && spec.steps && led <= Number(w.spec.steps) },
    { id: 'count', rule: 'The counter is right, within 2 of 20', got: realCount(w) !== null ? `${realCount(w)} of ${TEST_STEPS}` : null, ok: countOk(w) },
    { id: 'around', coach: true, rule: 'People can go around the floor', got: w.check.around ? 'checked with our coach' : null, ok: w.check.around }
  ];
}

const filled = (text, start = '') => text.replace(start.trim(), '').trim().length > 2;
export function campusDone(w) {
  const spec = specCheck(w), ideas = w.sketches.map((s) => s.idea);
  return {
    empathise: {
      people: w.people.every((p) => p.who && filled(p.need)) && new Set(w.people.map((p) => p.need.trim().toLowerCase())).size === 3,
      count: placeTotals(w).filter((p) => p.times >= 2).length >= 3,
      place: Boolean(w.place) && isSafe(w, w.place) && filled(w.placeWhy)
    },
    define: { power: Boolean(w.job) && jobSteps(w.job).possible, parts: right(w.parts, PART_QUESTIONS), spec: spec.travel && spec.kg && spec.steps && filled(w.spec.problem, problemStart(w)) },
    ideate: {
      ideas: w.tried.length === IDEA_IDS.length,
      sketch: w.sketches.every((s) => s.idea && s.drawn && filled(s.how)) && ideas[0] !== ideas[1],
      pick: w.pick !== null && w.sketches.every((s) => s.idea && scoreOf(s) !== null),
      plan: Object.values(w.have).every(Boolean) && w.roles.length === ROLES.length
    },
    prototype: { build: TILE_IDS.every((s) => w.tile.realDone.includes(s)), code: codeRight(w), count: countOk(w) },
    test: {
      first: average(w, 'first')?.from === 'measured', improve: Boolean(w.change && w.guess), again: average(w, 'again')?.from === 'measured',
      rules: ruleResults(w).every((r) => (r.rule && r.got) || (r.coach && w.check.older))
    },
    share: { story: STORY.every((s) => filled(w.story[s.id], s.start)), demo: w.demo.length === DEMO.length, answers: right(w.panel, PANEL_QUESTIONS), practise: w.talkSecs >= 110 && w.talkSecs <= 200 }
  };
}
export const stageDone = (w, stage, done = campusDone(w)) => CAMPUS_STAGES[stage].doneWhen.every((d) => done[stage][d.id]);
export const stagesDone = (w) => { const done = campusDone(w); return CAMPUS_IDS.filter((s) => stageDone(w, s, done)); };
/** Real parts, a working counter and an LED that lights: nothing simulated counts here. */
export const workingPrototype = (w) => { const d = campusDone(w); const r = ruleResults(w); return d.prototype.build && d.prototype.count && ['volts', 'led'].every((id) => r.find((x) => x.id === id).ok); };
/** Practice work that still needs the real floor. Shown beside "not done yet". */
export const practised = (w) => ({
  prototype: { build: TILE_IDS.every((s) => w.tile.simDone.includes(s)), count: w.count.sim }, test: { first: w.first.sim, again: w.again.sim }
});

export const problemStart = (w) => `People at the ${chosenPlace(w)?.name.toLowerCase() || 'new campus'} need `;
const jobName = (w) => JOBS.find((j) => j.id === w.job)?.name || null;
const many = (n) => (n >= 10000 ? Number(n.toPrecision(2)) : Math.round(n)).toLocaleString('en-US');

/** What a stage uses from the stages before. `value: null` means it is still missing. */
export function carriedIn(w, stage, lesson1) {
  const place = chosenPlace(w), safePlace = place && isSafe(w, place.id) ? place.name : null, spec = specCheck(w), idea = chosenIdea(w), better = improvement(w);
  const f = {
    method: { from: 1, label: 'What we learned', value: lesson1 },
    place: { from: 2, label: 'Our place', value: safePlace },
    steps: { from: 2, label: 'Steps each day', value: place?.perDay ? `about ${many(place.perDay)} (estimate)` : null },
    need: { from: 2, label: 'What people need', value: w.people.find((p) => filled(p.need))?.need || null },
    job: { from: 3, label: 'The job', value: w.job && jobSteps(w.job).possible ? jobName(w) : null },
    rules: { from: 3, label: 'Our rules', value: spec.travel && spec.kg && spec.steps ? `moves ${travelOf(w)} mm or less; holds ${num(w.spec.kg)} kg; stays below 12 V; LED lights within ${w.spec.steps} steps; people can go around it` : null },
    idea: { from: 4, label: 'Our design', value: idea ? IDEAS[idea].name : null },
    missing: { from: 4, label: 'Parts we still need', value: Object.values(w.have).every(Boolean) ? (PARTS_LIST.filter((p) => w.have[p.id] === 'need').map((p) => p.name).join('; ') || 'None. We have them all') : null },
    counter: { from: 5, label: 'Step counter', value: realCount(w) !== null ? `${realCount(w)} of ${TEST_STEPS} steps (measured)` : w.count.sim ? 'practised on screen only' : null },
    tile: { from: 5, label: 'Our floor', value: campusDone(w).prototype.build ? 'built and checked' : practised(w).prototype.build ? 'practised on screen only' : null },
    result: { from: 6, label: 'Our test results', value: better ? `${show(better.before)} V before, ${show(better.after)} V after (${better.from})` : null }
  };
  const use = { empathise: ['method'], define: ['place', 'steps', 'need'], ideate: ['place', 'job', 'rules'], prototype: ['idea', 'rules', 'missing'], test: ['tile', 'rules', 'counter'], share: ['place', 'idea', 'tile', 'result'] };
  return use[stage].map((k) => ({ id: k, ...f[k] }));
}
/** The learner's own facts beside each part of the talk. */
export function storyFacts(w) {
  const f = (stage) => Object.fromEntries(carriedIn(w, stage, null).map((x) => [x.id, x.value]));
  const a = f('define'), b = f('ideate'), c = f('share'), rules = ruleResults(w), met = rules.filter((r) => r.got), left = rules.length - met.length;
  return {
    need: a.need, place: a.place && `${a.place}${a.steps ? `. Steps each day: ${a.steps}` : ''}`, how: c.idea && `${c.idea}, then diodes, a capacitor and an LED`,
    demo: b.job, proof: c.result, honest: met.length ? `We met ${met.filter((r) => r.ok).length} of ${rules.length} rules${left ? `. Not checked yet: ${left}` : ''}` : null
  };
}

const LINES = {
  empathise: (w) => [
    ...w.people.filter((p) => p.who && p.need.trim()).map((p) => `${p.who}: ${p.need.trim()}`),
    ...placeTotals(w).filter((p) => p.times).map((p) => `${p.name}: ${show(p.perMin)} people each minute (measured, ${p.times} counts); about ${many(p.perDay)} steps a day at the new campus (estimate)`),
    w.place && `Our place: ${chosenPlace(w).name}. ${w.placeWhy.trim()}`
  ],
  define: (w) => [
    w.spec.problem.trim() && `The problem: ${w.spec.problem.trim()}`,
    w.job && `The job: ${jobName(w)}. It needs about ${many(jobSteps(w.job, travelOf(w) ?? undefined).steps)} steps (simulated).`,
    specCheck(w).travel && `Rule: the panel moves ${travelOf(w)} mm or less.`, specCheck(w).kg && `Rule: it holds ${num(w.spec.kg)} kg.`, 'Rule: the voltage stays below 12 V.', specCheck(w).steps && `Rule: the LED lights within ${w.spec.steps} steps.`, 'Rule: people can go around the floor.'
  ],
  ideate: (w) => [
    ...w.sketches.filter((s) => s.idea).map((s, i) => `Design ${i + 1}, ${IDEAS[s.idea].name}: ${s.how.trim()}${scoreOf(s) ? ` Score ${scoreOf(s)} of 12.` : ''}`),
    chosenIdea(w) && `We chose: ${IDEAS[chosenIdea(w)].name}.`, w.roles.length > 0 && `Jobs shared: ${ROLES.filter((r) => w.roles.includes(r.id)).map((r) => r.name).join(', ')}.`
  ],
  prototype: (w) => [
    campusDone(w).prototype.build ? 'We built the real floor tile and our coach checked it.' : w.tile.realDone.length ? `Real build: ${w.tile.realDone.length} of ${TILE_IDS.length} steps done.` : practised(w).prototype.build && 'We practised the build on screen (simulated).',
    codeRight(w) && 'The micro:bit code counts each step once.', realCount(w) !== null ? `Our counter showed ${realCount(w)} for ${TEST_STEPS} steps (measured).` : w.count.sim && `On screen it counted ${TEST_STEPS} steps (simulated).`
  ],
  test: (w) => {
    const b = improvement(w), first = average(w, 'first');
    return [first && `Before: ${show(first.volts)} V average after ${TEST_STEPS} steps (${first.from}).`, w.change && `One change: ${CHANGES.find((c) => c.id === w.change).text}.`,
      b && `After: ${show(b.after)} V average (${b.from}). That is ${b.word}.`, ...ruleResults(w).filter((r) => r.rule && r.got).map((r) => `${r.rule}: ${r.ok ? 'met' : 'not yet'} (${r.coach ? r.got : `${r.got}, measured`}).`)];
  },
  share: (w) => [...STORY.filter((s) => filled(w.story[s.id], s.start)).map((s) => `${s.title}: ${w.story[s.id].trim()}`), w.talkSecs && `Practice talk: ${Math.floor(w.talkSecs / 60)} min ${w.talkSecs % 60} s.`, `Working prototype: ${workingPrototype(w) ? 'yes, measured on the real floor' : 'not yet'}.`]
};
export const campusSummary = (w, stage) => (stagesStarted(w, stage) ? LINES[stage](w).filter(Boolean).join('\n') : '');
const stagesStarted = (w, stage) => { const blank = cleanCampus({}); return LINES[stage](w).filter(Boolean).join() !== LINES[stage](blank).filter(Boolean).join(); };
