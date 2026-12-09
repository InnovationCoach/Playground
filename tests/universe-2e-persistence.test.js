import { describe, expect, it } from 'vitest';
import { sanitizeJourney, mergeJourneyState } from '../server/routes/universePlayground.js';

describe('My Universe 2e & Gifted persistence (sanitizeJourney & mergeJourneyState)', () => {
  it('sanitizes 2e accommodations, compacted galaxies, stretchWins, reflections, and storm hazard metadata', () => {
    const raw = {
      active: 'aurora-elliptical',
      accommodations: {
        tts: true,
        untimed: true,
        calmVisuals: false,
        readableType: true,
        hideStrategySpoilers: true,
        unknownFlag: true,
        nonBool: 'yes'
      },
      compacted: {
        'aurora-elliptical': 1796800000000,
        'not-a-galaxy': 1796800000000,
        'cygnus-nebula': -5
      },
      stretchWins: {
        'stretch-lyra-all-wind': 1796800000100,
        'bad id with spaces': 1796800000200,
        'stretch-aurora-closed-loop': 0
      },
      reflections: {
        'story-lyra': {
          text: '  Contact me at student@example.com\nI moved the frame upwind to shelter the pods.  ',
          at: 1796800000300
        },
        'empty-one': { text: '   ', at: 1796800000400 }
      },
      storms: {
        thalassa: { best: 88, runs: 3, lastAt: 1796800000500, allWindsPassed: true, hazardMode: 'storm' },
        aurelia: { best: 76, runs: 1, lastAt: 1796800000600, hazardMode: 'frost' },
        nyxara: { best: 65, runs: 2, lastAt: 1796800000700, allWindsPassed: 'nope', hazardMode: 'invalid-mode' }
      }
    };

    const clean = sanitizeJourney(raw);
    expect(clean.accommodations).toEqual({
      tts: true,
      untimed: true,
      calmVisuals: false,
      readableType: true,
      hideStrategySpoilers: true
    });
    expect(clean.compacted).toEqual({ 'aurora-elliptical': 1796800000000 });
    expect(clean.stretchWins).toEqual({ 'stretch-lyra-all-wind': 1796800000100 });
    expect(clean.reflections).toEqual({
      'story-lyra': {
        text: 'Contact me at [redacted] I moved the frame upwind to shelter the pods.',
        at: 1796800000300
      }
    });
    expect(clean.storms.thalassa).toEqual({
      best: 88,
      runs: 3,
      lastAt: 1796800000500,
      allWindsPassed: true,
      hazardMode: 'storm'
    });
    expect(clean.storms.aurelia).toEqual({
      best: 76,
      runs: 1,
      lastAt: 1796800000600,
      hazardMode: 'frost'
    });
    expect(clean.storms.nyxara).toEqual({
      best: 65,
      runs: 2,
      lastAt: 1796800000700
    });
  });

  it('caps reflections at 24 entries and 300 characters each and caps stretchWins at 32 entries', () => {
    const reflections = {};
    for (let i = 0; i < 30; i += 1) {
      reflections[`ref-${i}`] = { text: 'a'.repeat(400), at: 1796800000000 + i };
    }
    const stretchWins = {};
    for (let i = 0; i < 40; i += 1) {
      stretchWins[`stretch-${i}`] = 1796800000000 + i;
    }

    const clean = sanitizeJourney({ reflections, stretchWins });
    expect(Object.keys(clean.reflections)).toHaveLength(24);
    expect(clean.reflections['ref-0'].text).toHaveLength(300);
    expect(Object.keys(clean.stretchWins)).toHaveLength(32);
  });

  it('merges 2e journey fields safely across devices without losing progress or preferences', () => {
    const existing = {
      accommodations: { tts: true, untimed: true, calmVisuals: false },
      compacted: { 'aurora-elliptical': 2000 },
      stretchWins: { 'stretch-lyra-all-wind': 2000 },
      reflections: {
        'story-lyra': { text: 'Earlier note', at: 1000 },
        'storm-lyra': { text: 'Kept from device A', at: 3000 }
      },
      storms: {
        thalassa: { best: 75, runs: 2, lastAt: 1500, allWindsPassed: true, hazardMode: 'storm' }
      }
    };

    const incoming = {
      accommodations: { calmVisuals: true, hideStrategySpoilers: true },
      compacted: { 'aurora-elliptical': 5000, 'cygnus-nebula': 4000 },
      stretchWins: { 'stretch-lyra-all-wind': 6000, 'stretch-aurora-closed-loop': 4500 },
      reflections: {
        'story-lyra': { text: 'Updated note on device B', at: 2500 },
        'storm-lyra': { text: 'Stale note from device B', at: 1200 }
      },
      storms: {
        thalassa: { best: 90, runs: 4, lastAt: 3500 },
        aurelia: { best: 80, runs: 1, lastAt: 3600, hazardMode: 'frost' }
      }
    };

    const merged = mergeJourneyState(existing, incoming);
    expect(merged.accommodations).toEqual({
      tts: true,
      untimed: true,
      calmVisuals: true,
      hideStrategySpoilers: true
    });
    expect(merged.compacted).toEqual({
      'aurora-elliptical': 2000,
      'cygnus-nebula': 4000
    });
    expect(merged.stretchWins).toEqual({
      'stretch-lyra-all-wind': 2000,
      'stretch-aurora-closed-loop': 4500
    });
    expect(merged.reflections).toEqual({
      'story-lyra': { text: 'Updated note on device B', at: 2500 },
      'storm-lyra': { text: 'Kept from device A', at: 3000 }
    });
    expect(merged.storms.thalassa).toEqual({
      best: 90,
      runs: 4,
      lastAt: 3500,
      allWindsPassed: true,
      hazardMode: 'storm'
    });
    expect(merged.storms.aurelia).toEqual({
      best: 80,
      runs: 1,
      lastAt: 3600,
      hazardMode: 'frost'
    });
  });

  it('remains 100% backwards-compatible with legacy journey payloads without 2e fields', () => {
    const legacy = {
      active: 'lyra-spiral',
      landed: { 'lyra-spiral': true },
      labs: { thalassa: 1796700000000 },
      storms: { thalassa: { best: 72, runs: 2, lastAt: 1796700001000 } },
      maths: { 'mm-lyra-lab': 1796700002000 }
    };
    const clean = sanitizeJourney(legacy);
    expect(clean).toEqual(legacy);
  });
});
