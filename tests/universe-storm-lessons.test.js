import { describe, expect, it } from 'vitest';
import { runStorm } from '../src/features/universe/playground/stormModel.js';
import {
  PREDICT_BANDS, bandFor, checkPrediction, compareLayouts, layoutChanges, predictChoices, predictionReady, stormStory
} from '../src/features/universe/playground/stormLessons.js';

const pod = (x, z) => ({ partId: 'shelter-pod', x, z, rot: 0 });
const frame = (x, z, rot = 0) => ({ partId: 'storm-frame', x, z, rot });
const crew = (x, z, rot = 0) => ({ partId: 'crew-pod', x, z, rot });

describe('storm lessons: predict first', () => {
  it('bands scores', () => {
    expect(PREDICT_BANDS.map((b) => b.id)).toEqual(['strong', 'some', 'weak']);
    expect(bandFor(85)).toBe('strong');
    expect(bandFor(70)).toBe('strong');
    expect(bandFor(69)).toBe('some');
    expect(bandFor(40)).toBe('some');
    expect(bandFor(5)).toBe('weak');
    expect(bandFor(null)).toBeNull();
  });

  it('needs a score band before the storm; the hardest-hit part is optional', () => {
    expect(predictionReady(null)).toBe(false);
    expect(predictionReady({ worstKey: '4,3' })).toBe(false);
    expect(predictionReady({ band: 'some' })).toBe(true);
    expect(predictionReady({ band: 'nope' })).toBe(false);
  });

  it('offers placed parts but not storm frames as the hardest-hit guess', () => {
    const c = predictChoices([crew(2, 4), frame(4, 2), { partId: 'nope', x: 0, z: 0 }]);
    expect(c).toEqual([{ key: '2,4', label: 'Crew Pod · row 5, col 3' }]);
  });

  it('checks the prediction against the storm', () => {
    const res = runStorm([pod(4, 3), pod(1, 1)], { site: 'ridge', windFrom: 'N' });
    const actual = bandFor(res.score);
    const right = checkPrediction({ band: actual, worstKey: `${res.worst.x},${res.worst.z}` }, res);
    expect(right.bandRight).toBe(true);
    expect(right.worst.right).toBe(true);
    const other = PREDICT_BANDS.find((b) => b.id !== actual).id;
    const loser = res.parts[res.parts.length - 1];
    const wrong = checkPrediction({ band: other, worstKey: `${loser.x},${loser.z}` }, res);
    expect(wrong.bandRight).toBe(false);
    expect(wrong.worst.right).toBe(loser.damage === res.worst.damage);
    expect(checkPrediction({ band: actual, worstKey: '8,8' }, res).worst.guess).toBeNull();
    expect(checkPrediction(null, res)).toBeNull();
  });
});

describe('storm lessons: compare two layouts', () => {
  it('describes what changed', () => {
    const a = [crew(4, 3), crew(2, 4), frame(4, 1)];
    const b = [crew(4, 3, 1), crew(6, 4), frame(4, 1), frame(3, 1)];
    const ch = layoutChanges(a, b);
    expect(ch.lines).toEqual(['Added 1 Braced Storm Frame', 'Moved 1 Crew Pod', 'Turned 1 Crew Pod']);
    expect(layoutChanges(a, a).same).toBe(true);
    expect(layoutChanges(a, [crew(4, 3)]).lines).toEqual(['Removed 1 Crew Pod, 1 Braced Storm Frame']);
  });

  it('runs both layouts in the same storm so it is a fair test', () => {
    const a = [pod(4, 3)];
    const b = [pod(4, 3), frame(4, 2)];
    const cmp = compareLayouts(a, b, { site: 'ridge', windFrom: 'N' });
    expect(cmp.a.windFrom).toBe('N');
    expect(cmp.b.windFrom).toBe('N');
    expect(cmp.delta).toBe(cmp.b.score - cmp.a.score);
    expect(cmp.delta).toBeGreaterThan(0);
    expect(cmp.verdict).toMatch(/scores \d+ more than Layout A/);
    // The wind matters: the same frame does little against an east wind.
    expect(compareLayouts(a, b, { site: 'ridge', windFrom: 'E' }).delta).toBeLessThan(cmp.delta);
    expect(compareLayouts(a, a, { site: 'ridge', windFrom: 'N' }).verdict).toMatch(/same/);
  });

  it('warns when the scores measure different things', () => {
    const cmp = compareLayouts([crew(4, 3)], [pod(4, 3)], { site: 'ridge', windFrom: 'N' });
    expect(cmp.fair).toBe(false);
    expect(cmp.verdict).toMatch(/different things/);
  });
});

describe('storm lessons: story panels', () => {
  it('tells the storm in order, ending with what to think about next', () => {
    const res = runStorm([pod(4, 3), pod(1, 1), frame(4, 2)], { site: 'sea', windFrom: 'N' });
    const panels = stormStory(res, { nextWind: 'E' });
    expect(panels.map((p) => p.id)).toEqual(['warning', 'hit', 'worst', 'safest', 'after']);
    expect(panels[0].text).toMatch(/from the north/);
    expect(panels[1].text).toMatch(/Waves crash over the north edge/);
    expect(panels[2].text).toMatch(new RegExp(`${res.worst.damage}% damage`));
    expect(panels.at(-1).text).toMatch(/next storm comes from the east/);
    expect(panels.every((p) => ['calm', 'storm', 'bad', 'good', 'think'].includes(p.tone))).toBe(true);
  });

  it('adds the prediction and the comparison when there are any', () => {
    const items = [pod(4, 3), frame(4, 2)];
    const res = runStorm(items, { site: 'plain', windFrom: 'N' });
    const compare = compareLayouts([pod(4, 3)], items, { site: 'plain', windFrom: 'N' });
    const panels = stormStory(res, { prediction: { band: bandFor(res.score) }, compare });
    expect(panels.map((p) => p.id)).toContain('prediction');
    expect(panels.find((p) => p.id === 'prediction').text).toMatch(/you were right/);
    expect(panels.find((p) => p.id === 'compare').text).toMatch(/Layout A scores/);
    expect(panels.find((p) => p.id === 'hit').text).toMatch(/runs downhill/);
  });

  it('has nothing to tell without a storm', () => {
    expect(stormStory(null)).toEqual([]);
    expect(stormStory(runStorm([]))).toEqual([]);
  });
});
