import { partById } from './buildBay.js';
import { WIND_DIRS, runStorm } from './stormModel.js';
import { runHazard } from './hazardModel.js';

/**
 * Phase 3 of the storm test: predict first, compare two layouts in the same storm,
 * and tell what happened as a short story. Pure helpers only. Nothing here is saved
 * to the server or gives credits; predictions and Layout A live only in the session.
 */

/** Score bands a learner can predict before the storm. */
export const PREDICT_BANDS = [
  { id: 'strong', label: 'Holds up well', range: '70 or more', min: 70 },
  { id: 'some', label: 'Some damage', range: '40 to 69', min: 40 },
  { id: 'weak', label: 'Badly hit', range: 'under 40', min: -Infinity }
];

export function bandFor(score) {
  if (score == null) return null;
  return PREDICT_BANDS.find((b) => score >= b.min).id;
}

export const cellKey = (x, z) => `${x},${z}`;
export const cellLabel = (x, z) => `row ${z + 1}, col ${x + 1}`;

/** The parts a learner can pick as "will be hit hardest": everything placed except storm frames. */
export function predictChoices(items) {
  return (items || [])
    .filter((it) => partById(it.partId) && it.partId !== 'storm-frame')
    .map((it) => ({ key: cellKey(it.x, it.z), label: `${partById(it.partId).name} · ${cellLabel(it.x, it.z)}` }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** A prediction is ready once the learner picked a score band (the hardest-hit part is optional). */
export function predictionReady(prediction) {
  return Boolean(prediction && PREDICT_BANDS.some((b) => b.id === prediction.band));
}

/**
 * Compares a prediction with the storm result.
 * The hardest-hit guess counts as right if that part ties for the most damage.
 */
export function checkPrediction(prediction, result) {
  if (!predictionReady(prediction) || !result || result.score == null) return null;
  const actual = bandFor(result.score);
  const band = PREDICT_BANDS.find((b) => b.id === prediction.band);
  const actualBand = PREDICT_BANDS.find((b) => b.id === actual);
  const out = { bandRight: prediction.band === actual, band, actualBand, worst: null };
  if (prediction.worstKey) {
    const guess = result.parts.find((p) => cellKey(p.x, p.z) === prediction.worstKey);
    const top = result.parts.filter((p) => p.partId !== 'storm-frame')[0] || null;
    out.worst = {
      right: Boolean(guess && top && guess.damage === top.damage),
      guess: guess ? { name: guess.name, cell: cellLabel(guess.x, guess.z), damage: guess.damage } : null,
      actual: top ? { name: top.name, cell: cellLabel(top.x, top.z), damage: top.damage } : null
    };
  }
  return out;
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * What changed from layout A to layout B, in words a learner can check:
 * parts added, removed, moved (same part, new plot) and turned.
 */
export function layoutChanges(aItems = [], bItems = []) {
  const a = new Map(aItems.map((it) => [cellKey(it.x, it.z), it]));
  const b = new Map(bItems.map((it) => [cellKey(it.x, it.z), it]));
  const added = [], removed = [], turned = [];
  for (const [k, it] of b) {
    const old = a.get(k);
    if (!old || old.partId !== it.partId) added.push(it);
    else if ((old.rot || 0) % 4 !== (it.rot || 0) % 4) turned.push(it);
  }
  for (const [k, it] of a) {
    const now = b.get(k);
    if (!now || now.partId !== it.partId) removed.push(it);
  }
  // A part removed in one place and added in another counts as moved.
  const moved = [];
  for (let i = added.length - 1; i >= 0; i -= 1) {
    const j = removed.findIndex((r) => r.partId === added[i].partId);
    if (j >= 0) { moved.push(added[i]); added.splice(i, 1); removed.splice(j, 1); }
  }
  const words = (list, verb) => {
    if (!list.length) return null;
    const counts = new Map();
    for (const it of list) { const n = partById(it.partId)?.name || 'part'; counts.set(n, (counts.get(n) || 0) + 1); }
    return `${verb} ${[...counts].map(([n, c]) => plural(c, n)).join(', ')}`;
  };
  const lines = [words(added, 'Added'), words(moved, 'Moved'), words(turned, 'Turned'), words(removed, 'Removed')].filter(Boolean);
  return { added, removed, moved, turned, same: lines.length === 0, lines };
}

/**
 * A fair test: both layouts face the same storm (same site, wind and ground).
 * Layout A is run again under this storm's wind, so a change in score comes from the layout.
 */
export function compareLayouts(aItems, bItems, { site, windFrom, heights = null, hazard = null }) {
  const run = (items) => (hazard ? runHazard(items, hazard, { windFrom }) : runStorm(items, { site, windFrom, heights }));
  const a = run(aItems);
  const b = run(bItems);
  const changes = layoutChanges(aItems, bItems);
  const delta = a.score == null || b.score == null ? null : b.score - a.score;
  const fairLabel = a.scoreLabel === b.scoreLabel;
  let verdict;
  if (changes.same) verdict = 'The layouts are the same, so the scores match.';
  else if (delta == null) verdict = 'One layout has nothing to score.';
  else if (!fairLabel) verdict = 'One layout has storm shelter pods and the other does not, so the scores measure different things.';
  else if (delta > 0) verdict = `This layout scores ${delta} more than Layout A in the same storm.`;
  else if (delta < 0) verdict = `This layout scores ${-delta} less than Layout A in the same storm.`;
  else verdict = 'Both layouts score the same in this storm.';
  return { a, b, delta, changes, fair: fairLabel, verdict, windWord: b.windWord };
}

function hitLine(result) {
  const n = result.windWord;
  if (result.hazardMode === 'frost') return `The temperature falls all night, then hail drums down from the ${n}.`;
  if (result.hazardMode === 'blizzard') return `A blizzard roars in from the ${n} at −67 °C and snow piles up against the base.`;
  if (result.hazardMode === 'supercell') return `The supercell arrives from the ${n}: lightning strikes again and again.`;
  if (result.site === 'sea') return `Waves crash over the ${n} edge of the platform and roll across the deck.`;
  if (result.site === 'plain') return 'Rain hammers the plain and runs downhill into puddles.';
  if (result.site === 'quarry') return 'Heavy rain pours into the quarry and pools in the low corner.';
  return `Gusts howl over the ridge from the ${n}.`;
}

/**
 * The storm as a short story, one panel at a time. Each panel: { id, title, text, tone }.
 * tone is 'calm', 'storm', 'bad', 'good' or 'think' for the panel colour.
 */
export function stormStory(result, { prediction = null, compare = null, nextWind = null } = {}) {
  if (!result || !result.parts.length) return [];
  const panels = [];
  panels.push({
    id: 'warning', tone: 'calm', title: 'The warning',
    text: result.hazardMode ? `The forecast warns of a ${result.hazardName.toLowerCase()} from the ${result.windWord}. The crew checks the base against the rules.`
      : `The forecast says a storm is coming from the ${result.windWord}, with gusts of ${result.gust} km/h. ${result.people.warned ? 'The storm alarm sounds and the settlers head for shelter.' : 'There is no storm alarm, so some settlers are still outside.'}`
  });
  const badly = result.parts.filter((p) => p.damage >= 60).length;
  panels.push({
    id: 'hit', tone: 'storm', title: 'The storm hits',
    text: `${hitLine(result)} ${badly ? `${plural(badly, 'part')} ${badly === 1 ? 'is' : 'are'} badly damaged.` : 'Nothing is badly damaged.'}`
  });
  const worst = result.parts.find((p) => p.partId !== 'storm-frame') || result.parts[0];
  if (worst) {
    panels.push({
      id: 'worst', tone: worst.damage >= 60 ? 'bad' : 'storm', title: 'Hardest hit',
      text: `The ${worst.name} at ${cellLabel(worst.x, worst.z)} takes ${worst.damage}% damage. ${worst.reasons.slice(0, 2).map((r) => r.replace(/\.$/, '')).join('. ')}.`
    });
  }
  const safest = [...result.parts].reverse().find((p) => p.partId !== 'storm-frame' && p !== worst);
  if (safest) {
    const why = safest.reasons.find((r) => /Sheltered|Behind|holds back|Braced/.test(r)) || safest.reasons[0];
    panels.push({
      id: 'safest', tone: 'good', title: 'Best protected',
      text: `The ${safest.name} at ${cellLabel(safest.x, safest.z)} takes ${safest.damage}% damage. ${why}.`
    });
  }
  const check = checkPrediction(prediction, result);
  if (check) {
    const band = check.bandRight
      ? `You predicted "${check.band.label}" and you were right: the score was ${result.score}.`
      : `You predicted "${check.band.label}" (${check.band.range}), but the score was ${result.score}: "${check.actualBand.label}".`;
    let worstText = '';
    if (check.worst) {
      if (!check.worst.guess) worstText = ' The part you picked as hardest hit was moved before the storm.';
      else if (check.worst.right) worstText = ` You also spotted the hardest-hit part: the ${check.worst.guess.name}.`;
      else worstText = ` You picked the ${check.worst.guess.name} (${check.worst.guess.damage}%), but the ${check.worst.actual.name} took the most (${check.worst.actual.damage}%).`;
    }
    panels.push({ id: 'prediction', tone: check.bandRight ? 'good' : 'think', title: 'Your prediction', text: band + worstText });
  }
  if (compare) {
    panels.push({
      id: 'compare', tone: compare.delta > 0 ? 'good' : compare.delta < 0 ? 'bad' : 'think', title: 'Layout A or this one?',
      text: `In the same storm from the ${compare.windWord}, ${compare.from ? `Layout A (${compare.from}'s layout)` : 'Layout A'} scores ${compare.a.score ?? '–'} and this layout scores ${compare.b.score ?? '–'}. ${compare.verdict}`
    });
  }
  const settled = result.scoreLabel === 'Shelter score'
    ? `Shelter score ${result.score}. Safe seats for ${result.people.seats} of ${result.people.settlers} settlers. ${result.water.clean ? 'The drinking water stays clean.' : 'The drinking water is at risk.'}`
    : `Base score ${result.score}.`;
  const next = nextWind ? ` The next storm comes from the ${WIND_DIRS[nextWind]?.word || nextWind}. Which parts will face it?` : '';
  panels.push({ id: 'after', tone: 'think', title: 'After the storm', text: `${settled}${next}` });
  return panels;
}
