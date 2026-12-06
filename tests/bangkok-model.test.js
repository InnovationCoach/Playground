import { describe, expect, it } from 'vitest';
import {
  BEST_SHELTER, BYTES, SHELTERS, PEAK_WATER_M, byteValue, checkLetter, checkStep, cleanReply, converse, extractFacts,
  letterFeedback, newConversation, scoreRun, shelterStats, stormAt, PHYSICS_STEPS
} from '../src/features/activities/bangkok/bangkokModel.js';

const talk = (lines) => lines.reduce((acc, msg) => {
  const r = converse(acc.memory, msg);
  return { memory: r.memory, replies: [...acc.replies, r.reply], last: r };
}, { memory: newConversation(), replies: [] });

describe('binary alert', () => {
  it('decodes to STORM', () => {
    expect(BYTES.map((b) => String.fromCharCode(byteValue(b))).join('')).toBe('STORM');
    expect(checkLetter(0, 's')).toBe(true);
    expect(checkLetter(0, 'T')).toBe(false);
  });
  it('tells the learner which way they are off', () => {
    expect(letterFeedback(0, 'T')).toMatch(/code 84.*very close/);
    expect(letterFeedback(0, '7')).toMatch(/one letter/);
    expect(letterFeedback(0, 'S')).toBeNull();
  });
});

describe('Somchai', () => {
  const GOOD = [
    'Somchai, I understand. You built your boat over 40 years and survived 2011.',
    'The satellite shows Storm Nai is 280 km away at 35 km/h, the water will rise 3.7 m.',
    'Your stilt house floor is 1.8 m, so the water will flood your house.',
    'Bangkhunthian shelter is on high ground and stays dry.'
  ];

  it('agrees only after trust and the key worries, including a shelter', () => {
    const { memory, replies } = talk(GOOD);
    expect(memory.concerns).toEqual(['respect', 'facts', 'danger', 'shelter']);
    expect(memory.trust).toBeGreaterThanOrEqual(70);
    expect(memory.agreed).toBe(true);
    expect(replies.at(-1)).toMatch(/I trust you/);
    expect(talk(GOOD.slice(0, 3)).memory.agreed).toBe(false);
  });

  it('cannot be farmed by repeating the same point', () => {
    const { memory, replies } = talk(Array(8).fill(GOOD[1]));
    expect(memory.concerns).toEqual(['facts']);
    expect(memory.trust).toBeLessThan(55);
    expect(memory.agreed).toBe(false);
    expect(replies.at(-1)).toMatch(/told me this already/);
  });

  it('loses trust when ordered around or given wrong numbers', () => {
    const rude = converse(newConversation(), 'Just go now old man, you must leave!!!');
    expect(rude.memory.trust).toBeLessThan(20);
    expect(rude.assessment.flags.rude).toBe(true);
    const wrong = converse(newConversation(), 'The storm is 900 km away and moving fast');
    expect(wrong.assessment.flags.wrongFacts).toEqual(['900 km']);
    expect(wrong.reply).toMatch(/not what the radio says/);
  });

  it('a stray number is not storm evidence', () => {
    expect(extractFacts('the storm is 280 km away at 35 km/h').right).toEqual(['280 km', '35 km/h']);
    const r = converse(newConversation(), 'I have 35 cousins who live near you');
    expect(r.memory.concerns).not.toContain('facts');
  });

  it('always raises his next worry so the learner knows what to address', () => {
    const r = converse(newConversation(), GOOD[0]);
    expect(r.reply).toMatch(/storm|How far/i);
    expect(r.reply).not.toMatch(/^Somchai:/);
  });

  it('cleans a name prefix and the trust tag off live replies', () => {
    expect(cleanReply('Somchai: Hello there | TRUST: 12')).toBe('Hello there');
    expect(cleanReply('**Somchai:** Hi')).toBe('Hi');
  });
});

describe('shelters', () => {
  it('is physically consistent: flooded shelters can never win', () => {
    for (const s of SHELTERS) {
      const st = shelterStats(s);
      if (st.wet) expect(st.score).toBeLessThanOrEqual(30);
    }
    expect(BEST_SHELTER.id).toBe('A');
    expect(shelterStats(BEST_SHELTER).refugeM).toBeGreaterThan(PEAK_WATER_M);
  });
  it('river hall E floods by a hair at the peak but not at 3 m', () => {
    const e = SHELTERS.find((s) => s.id === 'E');
    expect(shelterStats(e).wet).toBe(true);
    expect(shelterStats(e, 3).wet).toBe(false);
  });
});

describe('surge timeline', () => {
  it('8 h travel, peak at 6 h, 4 h left, 240 minutes', () => {
    expect(PHYSICS_STEPS.map((p) => p.answer)).toEqual([8, 6, 4, 240]);
    expect(stormAt(6).water).toBeCloseTo(PEAK_WATER_M, 2);
    expect(stormAt(0)).toMatchObject({ km: 280, water: 0 });
  });
  it('diagnoses the usual slips', () => {
    expect(checkStep('total', 9800).feedback).toMatch(/multiplied/);
    expect(checkStep('peak', 2).feedback).toMatch(/0\.75/);
    expect(checkStep('left', 8).feedback).toMatch(/subtract/);
    expect(checkStep('minutes', 400).feedback).toMatch(/60 minutes/);
    expect(checkStep('minutes', 240).ok).toBe(true);
    expect(checkStep('total', '').ok).toBe(false);
  });
});

it('scores out of 550 with a speed bonus under 15 minutes', () => {
  const s = scoreRun({ trust: 90, concerns: ['a', 'b', 'c', 'd', 'e'], shelterId: 'A', physicsDone: true, seconds: 600 });
  expect(s).toMatchObject({ binary: 50, chat: 140, shelter: 135, physics: 150, speed: 50, max: 550 });
  expect(scoreRun({ seconds: 1800 }).speed).toBe(0);
});
