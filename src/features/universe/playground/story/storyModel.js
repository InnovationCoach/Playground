/**
 * Comic story missions: pure model.
 *
 * A story is a small graph of scenes for one crew mission. It decides only what learners read
 * between the existing steps and which branch comes next. It never holds task answers, and it
 * never scores: the `result` gate follows whatever `evaluateCrewMission` reported.
 *
 * Transitions (scene.next):
 *   { to }                                   Next button
 *   { gate: 'decision', id, options:[{ id, label, why?, to }] }   crew decision (2 or 3 options)
 *   { gate: 'roles', to }                    pause here; the role tasks run; resume at `to`
 *   { gate: 'result', success, fail }        branch on the evaluator's result
 *   { end: 'success' | 'fail' }              story ends; the normal result screen shows
 */

export const STORY_STAGES = ['briefing', 'discovery', 'investigation', 'roles', 'collaboration', 'decision', 'consequence', 'conclusion'];
export const STORY_ROLES = ['engineer', 'scientist', 'medic', 'technologist', 'designer', 'navigator', 'envoy'];
export const LIMITS = { title: 40, narrator: 140, line: 90, sfx: 16, alt: 160, option: 60, why: 90 };
export const MOODS = ['radio', 'storm', 'map', 'base', 'dawn'];

const targetsOf = (next = {}) => {
  if (next.to) return [next.to];
  if (next.gate === 'decision') return (next.options || []).map((o) => o.to);
  if (next.gate === 'result') return [next.success, next.fail];
  return [];
};

/** Every piece of text a learner reads in a story. */
export function storyText(story) {
  const out = [];
  for (const [id, s] of Object.entries(story.scenes || {})) {
    out.push([`${id}.title`, s.title]);
    if (s.context) out.push([`${id}.context`, s.context]);
    (s.panels || []).forEach((p, i) => {
      if (p.narrator) out.push([`${id}.${i}.narrator`, p.narrator]);
      if (p.sfx) out.push([`${id}.${i}.sfx`, p.sfx]);
      (p.dialogue || []).forEach((d, j) => out.push([`${id}.${i}.${j}`, d.line]));
    });
    if (s.next?.gate === 'decision') {
      if (s.next.prompt) out.push([`${id}.prompt`, s.next.prompt]);
      for (const o of s.next.options || []) { out.push([`${id}.${o.id}`, o.label]); if (o.why) out.push([`${id}.${o.id}.why`, o.why]); }
    }
  }
  (story.objectives || []).forEach((t, i) => out.push([`objective.${i}`, t]));
  (story.reflection || []).forEach((t, i) => out.push([`reflection.${i}`, t]));
  return out;
}

/**
 * Checks a story against its mission. Returns a list of problems; an empty list means it can ship.
 * story.cast: extra speakers besides the six roles, for example { control: { name: 'Thalassa Control' } }.
 */
export function validateStory(story, mission) {
  const errs = [];
  const err = (m) => errs.push(m);
  if (!story || typeof story !== 'object') return ['Story is missing.'];
  if (!mission || story.missionId !== mission.id) err('missionId does not match a crew mission.');
  const scenes = story.scenes || {};
  const ids = Object.keys(scenes);
  if (!scenes[story.start]) err('start scene is missing.');
  const cast = new Set([...STORY_ROLES, ...Object.keys(story.cast || {})]);
  if (!Array.isArray(story.objectives) || story.objectives.length < 2 || story.objectives.length > 4) err('Give 2 to 4 learning objectives.');
  if (!Array.isArray(story.reflection) || story.reflection.length < 2 || story.reflection.length > 3) err('Give 2 or 3 reflection prompts.');

  for (const [id, s] of Object.entries(scenes)) {
    if (!STORY_STAGES.includes(s.stage)) err(`${id}: unknown stage "${s.stage}".`);
    if (!s.title || s.title.length > LIMITS.title) err(`${id}: title missing or longer than ${LIMITS.title}.`);
    if (!MOODS.includes(s.mood)) err(`${id}: unknown mood "${s.mood}".`);
    if (!Array.isArray(s.panels) || s.panels.length < 1 || s.panels.length > 3) err(`${id}: needs 1 to 3 panels.`);
    (s.panels || []).forEach((p, i) => {
      if (!p.alt || p.alt.length > LIMITS.alt) err(`${id}.${i}: alt text missing or too long.`);
      if (p.narrator && p.narrator.length > LIMITS.narrator) err(`${id}.${i}: narrator longer than ${LIMITS.narrator}.`);
      if (p.sfx && p.sfx.length > LIMITS.sfx) err(`${id}.${i}: sound effect too long.`);
      if (p.mood && !MOODS.includes(p.mood)) err(`${id}.${i}: unknown mood "${p.mood}".`);
      for (const d of p.dialogue || []) {
        if (!cast.has(d.who)) err(`${id}.${i}: unknown speaker "${d.who}".`);
        if (!d.line || d.line.length > LIMITS.line) err(`${id}.${i}: a line is missing or longer than ${LIMITS.line}.`);
      }
      if (p.when) for (const [dec, opt] of Object.entries(p.when)) {
        const owner = Object.values(scenes).find((x) => x.next?.gate === 'decision' && x.next.id === dec);
        if (!owner || !owner.next.options.some((o) => o.id === opt)) err(`${id}.${i}: "when" names an unknown decision or option.`);
      }
    });
    const n = s.next || {};
    const kinds = [n.to && !n.gate, n.gate === 'decision', n.gate === 'roles' && n.to, n.gate === 'result', Boolean(n.end)].filter(Boolean).length;
    if (kinds !== 1) err(`${id}: next must be exactly one of to, decision, roles, result or end.`);
    if (n.end && !['success', 'fail'].includes(n.end)) err(`${id}: end must be success or fail.`);
    if (n.gate === 'decision') {
      if (!n.id) err(`${id}: a decision needs an id.`);
      if (!Array.isArray(n.options) || n.options.length < 2 || n.options.length > 3) err(`${id}: a decision needs 2 or 3 options.`);
      for (const o of n.options || []) {
        if (!o.id || !o.label || o.label.length > LIMITS.option) err(`${id}: option label missing or too long.`);
        if (o.why && o.why.length > LIMITS.why) err(`${id}: option reason too long.`);
      }
    }
    if (n.gate === 'roles' && !scenes[n.to]) err(`${id}: roles gate points to a missing scene.`);
    for (const t of targetsOf(n)) if (!scenes[t]) err(`${id}: points to missing scene "${t}".`);
  }

  // Reachability, no cycles, and every path: roles gate exactly once, then a result gate, then an end.
  const seen = new Set();
  let paths = 0;
  const walk = (id, trail, rolesSeen, resultSeen) => {
    if (paths > 500) return;
    const s = scenes[id];
    if (!s) return;
    if (trail.includes(id)) { err(`Loop through "${id}".`); return; }
    seen.add(id);
    const n = s.next || {};
    const t = [...trail, id];
    if (n.end) {
      paths += 1;
      if (rolesSeen !== 1) err(`Path ${t.join(' > ')} passes the roles gate ${rolesSeen} times; it must be once.`);
      if (!resultSeen) err(`Path ${t.join(' > ')} ends without a result gate.`);
      return;
    }
    if (n.gate === 'roles') return walk(n.to, t, rolesSeen + 1, resultSeen);
    if (n.gate === 'result') {
      if (rolesSeen !== 1) err(`${id}: result gate comes before the roles gate.`);
      walk(n.success, t, rolesSeen, 'success');
      walk(n.fail, t, rolesSeen, 'fail');
      return;
    }
    for (const x of targetsOf(n)) walk(x, t, rolesSeen, resultSeen);
  };
  if (scenes[story.start]) walk(story.start, [], 0, null);
  for (const id of ids) if (!seen.has(id)) err(`${id}: cannot be reached from the start.`);
  // Each result branch must end the way it says.
  for (const [id, s] of Object.entries(scenes)) {
    if (s.next?.gate !== 'result') continue;
    for (const [branch, want] of [[s.next.success, 'success'], [s.next.fail, 'fail']]) {
      const ends = new Set();
      const follow = (x, guard = 0) => { const sc = scenes[x]; if (!sc || guard > 40) return; if (sc.next?.end) ends.add(sc.next.end); else targetsOf(sc.next).forEach((y) => follow(y, guard + 1)); };
      follow(branch);
      if (ends.size !== 1 || !ends.has(want)) err(`${id}: the ${want} branch must end with end: "${want}".`);
    }
  }

  errs.push(...findLeaks(story, mission));
  return [...new Set(errs)];
}

/** The story must never give away a task answer. */
export function findLeaks(story, mission) {
  if (!mission?.tasks) return [];
  const numbers = new Set();
  const phrases = [];
  for (const tasks of Object.values(mission.tasks)) {
    for (const t of tasks) {
      if (t.kind === 'number') numbers.add(Number(t.answer));
      else if (t.kind === 'choice') { const s = t.options[t.correct]; if (s && s.length >= 4) phrases.push(s.toLowerCase()); }
    }
  }
  const out = [];
  for (const [where, text] of storyText(story)) {
    const low = String(text).toLowerCase();
    for (const m of low.matchAll(/\d+(?:[.,]\d+)?/g)) if (numbers.has(Number(m[0].replace(',', '.')))) out.push(`${where}: "${m[0]}" is a task answer.`);
    for (const p of phrases) if (low.includes(p)) out.push(`${where}: gives away the answer "${p}".`);
  }
  return out;
}

/** A fresh position at the start of a story. */
export const startStory = (story) => ({ storyId: story.storyId, version: story.version, sceneId: story.start, history: [], decisions: {}, segment: 0 });

/**
 * Moves the story on. input: { optionId } at a decision, { result } at a result gate.
 * Returns { at, pause?: 'roles', end?: 'success'|'fail' }.
 * `segment` counts gates passed, so Back never steps over a gate.
 */
export function advanceStory(story, at, input = {}) {
  const s = story.scenes[at.sceneId];
  const n = s?.next || {};
  const go = (sceneId, extra = {}) => ({ at: { ...at, ...extra, sceneId, history: [...at.history, { sceneId: at.sceneId, segment: at.segment }] } });
  if (n.end) return { at, end: n.end };
  if (n.to && !n.gate) return go(n.to);
  if (n.gate === 'decision') {
    const opt = n.options.find((o) => o.id === input.optionId);
    if (!opt) return { at };
    return go(opt.to, { decisions: { ...at.decisions, [n.id]: opt.id }, segment: at.segment + 1 });
  }
  if (n.gate === 'roles') return { at: { ...at, sceneId: n.to, history: [], segment: at.segment + 1 }, pause: 'roles' };
  if (n.gate === 'result') {
    if (!input.result) return { at };
    return go(input.result.success ? n.success : n.fail, { segment: at.segment + 1 });
  }
  return { at };
}

/** Back one scene, but never across a gate or decision. */
export function storyBack(at) {
  const prev = at.history[at.history.length - 1];
  if (!prev || prev.segment !== at.segment) return at;
  return { ...at, sceneId: prev.sceneId, history: at.history.slice(0, -1) };
}
export const canGoBack = (at) => Boolean(at?.history.length) && at.history[at.history.length - 1].segment === at.segment;

/** Panels shown for the crew's decisions so far. */
export const visiblePanels = (scene, decisions = {}) => (scene?.panels || []).filter((p) => !p.when || Object.entries(p.when).every(([k, v]) => decisions[k] === v));

/**
 * Crew vote (for live crews in a later phase): most votes wins; a tie goes to the captain's
 * vote, or to the first option if the captain did not vote.
 */
export function tallyVotes(options, votes = {}, captainId = null) {
  const count = Object.fromEntries(options.map((o) => [o.id, 0]));
  for (const v of Object.values(votes)) if (v in count) count[v] += 1;
  const top = Math.max(...Object.values(count));
  const leaders = options.filter((o) => count[o.id] === top).map((o) => o.id);
  if (leaders.length === 1) return { optionId: leaders[0], count };
  const cap = captainId ? votes[captainId] : null;
  return { optionId: leaders.includes(cap) ? cap : leaders[0], count, tie: true };
}

/** Who says a line: a role's crew member (you, a classmate or AI) or a story character. */
export function speakerFor(who, crew = [], cast = {}) {
  if (cast[who]) return { name: cast[who].name, roleId: null, kind: 'cast' };
  const m = crew.find((c) => c.roleId === who);
  if (!m) return { name: who, roleId: who, kind: 'ai' };
  return { name: m.kind === 'learner' ? 'You' : m.name, roleId: who, kind: m.kind };
}
