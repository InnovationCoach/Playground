/** Names and short descriptions of the moving-floor project, for every page that lists it. Small on purpose: the program list loads it. */
export const KINETIC_ID = 'kinetic-smart-energy-2026';
export const STAGE_WORDS = {
  explore: { name: 'Discover', title: 'Can our floor power a small light?', goal: 'Learn how footsteps can make electricity, and prove it with your own tests.' },
  empathise: { name: 'Empathize', title: 'Who will use the floor, and where?', goal: 'Talk to people and count footsteps. Then choose the best place on the new campus.' },
  define: { name: 'Define', title: 'What must our floor do?', goal: 'Use your counts to choose a job the floor can really do. Then write the rules it must follow.' },
  ideate: { name: 'Ideate', title: 'How will our floor work?', goal: 'Try three ideas, draw two of them, then choose one and plan the build.' },
  prototype: { name: 'Prototype', title: 'Build a floor that works', goal: 'Build your tile for the new campus. Add a micro:bit that counts every step.' },
  test: { name: 'Test', title: 'Test it, improve it, test again', goal: 'Measure your floor three times, change one thing, and measure again.' },
  share: { name: 'Pitch', title: 'Show it to the building team', goal: 'Give a 3-minute talk with your working floor, real numbers and an honest answer.' }
};
const LINE = 'Your school is building a new campus. Learn how footsteps make electricity, study where people walk, plan a floor, build one that works, test it and show it to the building team.';
const PAGE = { subtitle: LINE, drivingQuestion: 'How can a floor that moves when we step on it make electricity for our new campus?' };

/** The database may return the fields of an object in another order. That is not an edit. */
const same = (a, b) => JSON.stringify(a, inOrder) === JSON.stringify(b, inOrder);
const inOrder = (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v);
/** Replaces a field only while it still has the source's wording, so a coach's own edit always wins. */
export const unlessEdited = (item, source, words) => {
  const out = { ...item };
  for (const [key, value] of Object.entries(words)) if (same(item[key], source?.[key])) out[key] = value;
  return out;
};
/** A stage read from the database repeats its goal, results and tasks under other names (pblService.js). Each copy must change too. */
const toChecklist = (tasks) => tasks.map((t, i) => ({ id: `task-${i + 1}`, label: t, required: true }));
export const withCopies = (ph) => ph && {
  ...ph,
  ...(ph.goal && { learningGoal: ph.goal, instructions: ph.goal }),
  ...(ph.evidence && { deliverables: ph.evidence }),
  ...(ph.tasks && { checklist: toChecklist(ph.tasks) })
};
/** The new words for one stage, in every place the stage keeps them. Fields the stage does not have are not added. */
export function stageWords(ph, source, words) {
  const all = Object.entries(withCopies(words)).filter(([key]) => key in words || key in ph);
  return unlessEdited(ph, withCopies(source), Object.fromEntries(all));
}
export function frontWords(p, source) {
  if (p?.id !== KINETIC_ID) return p;
  const old = new Map(source.phases.flatMap((ph) => ph.sessions.map((x) => [x.sessionNumber, { title: x.title, stage: STAGE_WORDS[ph.id] }])));
  // "Next: …" on the dashboards names the stage, because the lessons replaced the old sessions.
  // A session read from the database does not always say which stage it is in, so its number decides.
  const named = (x) => { const was = old.get(x.sessionNumber); return was?.stage && was.title === x.title ? { ...x, nextTitle: `${was.stage.name}: ${was.stage.title}` } : x; };
  return {
    ...unlessEdited(p, source, PAGE),
    sessions: (p.sessions || []).map(named),
    phases: (Array.isArray(p.phases) ? p.phases : []).map((ph) => {
      const w = STAGE_WORDS[ph.id];
      if (!w) return ph;
      const title = `${w.name}: ${w.title}`, next = stageWords(ph, source.phases.find((x) => x.id === ph.id), { title, goal: w.goal });
      return next.title === title ? { ...next, shortName: w.name } : next; // beside "Stage 1 of 7"; a coach's own title is shown whole
    })
  };
}
