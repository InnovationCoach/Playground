import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { STORIES, storyForMission } from '../src/features/universe/playground/story/stories.js';
import {
  MOODS, STORY_ROLES, advanceStory, canGoBack, findLeaks, speakerFor, startStory, storyBack, tallyVotes, validateStory, visiblePanels
} from '../src/features/universe/playground/story/storyModel.js';
import { APPROVED_ART, CHARACTER_ART, PANEL_ART, SCENE_ART, characterArtFor, moodArtSrcFor, panelArtFor, portraitSrcFor, sceneArtFor, servableArt, setArtReviewMode } from '../src/features/universe/playground/story/storyArt.js';
import manifest from '../src/features/universe/playground/story/art-manifest.json';
import { badPanelKeys, bannedWordsIn, manifestProblems, referencedArt, releaseBlockers } from '../src/features/universe/playground/story/artManifest.js';
import { CREW_ROLES, assembleCrew, evaluateCrewMission, missionById, taskId } from '../src/features/universe/playground/crewMissions.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
const storm = () => clone(storyForMission('crew-storm-shelter'));

describe('comic stories', () => {
  it('every approved story passes the validator against its mission', () => {
    expect(STORIES.length).toBeGreaterThanOrEqual(1);
    for (const s of STORIES) expect(validateStory(s, missionById(s.missionId))).toEqual([]);
  });

  it('has 4 to 8 shared scenes before the roles gate on every path', () => {
    const s = storm();
    let at = startStory(s);
    let count = 1;
    for (let guard = 0; guard < 20; guard += 1) {
      const r = advanceStory(s, at, { optionId: 'ridge' });
      if (r.pause) break;
      at = r.at; count += 1;
    }
    expect(count).toBeGreaterThanOrEqual(4);
    expect(count).toBeLessThanOrEqual(8);
  });

  it('catches dead ends, missing scenes, loops and unreachable scenes', () => {
    const s = storm();
    s.scenes.s2.next = { to: 'nowhere' };
    expect(validateStory(s, missionById(s.missionId)).join(' ')).toMatch(/missing scene "nowhere"/);
    const loop = storm();
    loop.scenes.s3.next = { to: 's2' };
    expect(validateStory(loop, missionById(loop.missionId)).join(' ')).toMatch(/Loop/);
    const orphan = storm();
    orphan.scenes.extra = { stage: 'briefing', title: 'Extra', mood: 'base', panels: [{ alt: 'x', narrator: 'x' }], next: { to: 's2' } };
    expect(validateStory(orphan, missionById(orphan.missionId)).join(' ')).toMatch(/extra: cannot be reached/);
  });

  it('requires the roles gate exactly once before the result gate', () => {
    const s = storm();
    s.scenes.s6.next = { to: 's7' };
    const errs = validateStory(s, missionById(s.missionId)).join(' ');
    expect(errs).toMatch(/roles gate 0 times|result gate comes before the roles gate/);
  });

  it('refuses unknown speakers, long lines and missing alt text', () => {
    const s = storm();
    s.scenes.s2.panels[0].dialogue[0].who = 'pirate';
    s.scenes.s2.panels[1].dialogue[0].line = 'x'.repeat(120);
    delete s.scenes.s1.panels[0].alt;
    const errs = validateStory(s, missionById(s.missionId)).join(' ');
    expect(errs).toMatch(/unknown speaker "pirate"/);
    expect(errs).toMatch(/longer than 90/);
    expect(errs).toMatch(/alt text missing/);
  });

  it('never lets a story give away a task answer', () => {
    const m = missionById('crew-storm-shelter');
    const s = storm();
    expect(findLeaks(s, m)).toEqual([]);
    s.scenes.s6.panels[0].narrator = 'Each settler gets 2 bottles of water.';
    s.scenes.s7.panels[0].narrator = 'Our rule: IF wind >= 60 THEN ring alarm.';
    const leaks = findLeaks(s, m).join(' ');
    expect(leaks).toMatch(/"2" is a task answer/);
    expect(leaks).toMatch(/if wind >= 60 then ring alarm/);
  });

  it('walks the story: decision, pause for tasks, then branch on the real result', () => {
    const s = storm();
    let at = startStory(s);
    at = advanceStory(s, at).at; // s2
    at = advanceStory(s, at).at; // s3
    at = advanceStory(s, at).at; // s4 decision
    expect(advanceStory(s, at).at.sceneId).toBe('s4'); // Next does nothing without a choice
    at = advanceStory(s, at, { optionId: 'quarry' }).at;
    expect(at.sceneId).toBe('s5-quarry');
    expect(at.decisions).toEqual({ site: 'quarry' });
    at = advanceStory(s, at).at; // s6
    const paused = advanceStory(s, at);
    expect(paused.pause).toBe('roles');
    expect(paused.at.sceneId).toBe('s7');
    const resume = paused.at;
    expect(advanceStory(s, resume).at.sceneId).toBe('s7'); // no result yet: stays
    const fail = advanceStory(s, resume, { result: { success: false } }).at;
    expect(fail.sceneId).toBe('s8-fail');
    expect(advanceStory(s, fail).end).toBe('fail');
    const win = advanceStory(s, resume, { result: { success: true } }).at;
    expect(win.sceneId).toBe('s8-win');
    const shown = visiblePanels(s.scenes['s8-win'], win.decisions);
    expect(shown).toHaveLength(2);
    expect(shown[1].dialogue[0].who).toBe('scientist');
    const end = advanceStory(s, advanceStory(s, win).at);
    expect(end.end).toBe('success');
  });

  it('lets learners go back, but never across a decision or the tasks', () => {
    const s = storm();
    let at = advanceStory(s, startStory(s)).at;
    expect(canGoBack(at)).toBe(true);
    expect(storyBack(at).sceneId).toBe('s1');
    at = advanceStory(s, advanceStory(s, at).at).at; // s4
    at = advanceStory(s, at, { optionId: 'ridge' }).at; // s5-ridge, new segment
    expect(canGoBack(at)).toBe(false);
    expect(storyBack(at)).toBe(at);
  });

  it('keeps scoring separate: the same answers give the same result with or without a story', () => {
    const m = missionById('crew-storm-shelter');
    const crew = assembleCrew('engineer');
    const answers = { [taskId('engineer', 0)]: '4', [taskId('engineer', 1)]: '1' };
    const before = evaluateCrewMission(m, crew, answers, {}, {});
    // Playing the whole story changes nothing that the evaluator reads.
    const s = storm();
    let at = startStory(s);
    for (let i = 0; i < 10; i += 1) { const r = advanceStory(s, at, { optionId: 'ridge', result: before }); if (r.end || r.pause) break; at = r.at; }
    expect(evaluateCrewMission(m, crew, answers, {}, {})).toEqual(before);
  });

  it('names speakers by their crew role: you, a classmate, or the AI crewmate', () => {
    const crew = assembleCrew('engineer', [{ name: 'Ana', roleId: 'navigator' }]);
    expect(speakerFor('engineer', crew, {}).name).toBe('You');
    expect(speakerFor('navigator', crew, {}).name).toBe('Ana');
    expect(speakerFor('scientist', crew, {}).name).toBe('Mira');
    expect(speakerFor('control', crew, { control: { name: 'Thalassa Control' } }).name).toBe('Thalassa Control');
  });

  it('decides crew votes by majority, with ties going to the captain', () => {
    const options = [{ id: 'ridge' }, { id: 'quarry' }];
    expect(tallyVotes(options, { a: 'ridge', b: 'quarry', c: 'quarry' }, 'a').optionId).toBe('quarry');
    expect(tallyVotes(options, { a: 'ridge', b: 'quarry' }, 'a')).toMatchObject({ optionId: 'ridge', tie: true });
    expect(tallyVotes(options, {}, 'a').optionId).toBe('ridge');
  });

  it('covers every crew role in stories, Health Officer included, each with approved hero art', () => {
    expect([...STORY_ROLES].sort()).toEqual(CREW_ROLES.map((r) => r.id).sort());
    for (const who of STORY_ROLES) expect(APPROVED_ART.has(CHARACTER_ART[who].src), who).toBe(true);
    expect(CHARACTER_ART.medic).toMatchObject({ heroName: 'Nira', roleTitle: 'Health Officer' });
  });

  it('ships a character portrait on disk for every AI crew role and Mission Control', () => {
    for (const who of [...STORY_ROLES, 'control']) {
      const art = CHARACTER_ART[who];
      expect(art).toBeTruthy();
      expect(art.src).toMatch(/^\/cosmos\/story\/characters\/.+\.webp$/);
      expect(characterArtFor(who).src).toBe(art.src);
      const diskPath = path.join(process.cwd(), 'public', art.src.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `missing character asset: ${diskPath}`).toBe(true);
    }
    expect(characterArtFor('unknown-speaker')).toEqual(CHARACTER_ART.control);
  });

  it('gives every crew role its hero portrait, students included, and keeps their own name', () => {
    setArtReviewMode(true);
    const crew = [
      { roleId: 'navigator', kind: 'learner', name: 'You' },
      { roleId: 'engineer', kind: 'classmate', name: 'Ben' },
      { roleId: 'scientist', kind: 'remote', name: 'Ada', userId: 'u2' }
    ];
    const cast = { control: { name: 'Thalassa Control' } };
    for (const who of STORY_ROLES) {
      expect(portraitSrcFor(speakerFor(who, crew, cast), who)).toBe(CHARACTER_ART[who].src);
    }
    expect(speakerFor('engineer', crew, cast).name).toBe('Ben');
    expect(speakerFor('navigator', crew, cast).name).toBe('You');
    expect(portraitSrcFor(speakerFor('control', crew, cast), 'control')).toBe(CHARACTER_ART.control.src);
    expect(portraitSrcFor(speakerFor('mayor', crew, { mayor: { name: 'Mayor' } }), 'mayor')).toBeNull();
  });

  it('ships a scene illustration on disk for every story mood', () => {
    for (const mood of MOODS) {
      const art = SCENE_ART[mood];
      expect(art).toBeTruthy();
      expect(art.src).toMatch(/^\/cosmos\/story\/scenes\/.+\.webp$/);
      expect(sceneArtFor(mood)?.src).toBe(art.src);
      const diskPath = path.join(process.cwd(), 'public', art.src.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `missing scene asset: ${diskPath}`).toBe(true);
    }
    expect(sceneArtFor('nonexistent-mood')).toBeNull();
  });

  it('records every story image in the art manifest, with a valid review status', () => {
    expect(manifestProblems(manifest)).toEqual([]);
    const listed = new Set(manifest.assets.map((a) => a.file));
    for (const src of referencedArt()) expect(listed.has(src), `not in art-manifest.json: ${src}`).toBe(true);
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    const root = path.join(process.cwd(), 'public');
    for (const file of walk(path.join(root, 'cosmos', 'story')).filter((f) => f.endsWith('.webp'))) {
      const src = '/' + path.relative(root, file).split(path.sep).join('/');
      expect(listed.has(src), `image on disk but not in art-manifest.json: ${src}`).toBe(true);
    }
    for (const a of manifest.assets) {
      const onDisk = a.kind === 'sheet' ? path.join(process.cwd(), a.file) : path.join(root, a.file.replace(/^\//, ''));
      expect(fs.existsSync(onDisk), `listed but missing: ${a.file}`).toBe(true);
    }
  });

  it('rejects manifest entries that name a real franchise or skip approval details', () => {
    const bad = { assets: [{ id: 'x', kind: 'portrait', file: '/cosmos/story/characters/x.webp', reviewStatus: 'approved', prompt: 'a hero in the style of Marvel', model: 'm' }] };
    const problems = manifestProblems(bad);
    expect(problems.some((p) => p.includes('approvedBy'))).toBe(true);
    expect(problems.some((p) => p.includes('marvel'))).toBe(true);
    expect(bannedWordsIn('A marvellous sunrise; crew carrying one piece of the frame past an iron mantle')).toEqual([]);
    expect(bannedWordsIn('In the style of Marvel and Pokémon, a Spider-Man pose')).toEqual(['marvel', 'spider-man', 'pokémon']);
    expect(releaseBlockers({ assets: [{ id: 'a', kind: 'scene', reviewStatus: 'pending' }, { id: 's', kind: 'sheet', reviewStatus: 'pending' }] })).toEqual(['a: not approved yet']);
  });

  it('maps panel art only to real panels, and falls back when a panel has none', () => {
    expect(badPanelKeys(STORIES)).toEqual([]);
    expect(PANEL_ART['crew-storm-shelter']).toBeTruthy();
    expect(panelArtFor('crew-storm-shelter', 'no-such-scene', 1)).toBeNull();
    expect(panelArtFor('no-such-story', 's1', 1)).toBeNull();
  });

  afterEach(() => setArtReviewMode(false));

  it('shows learners only approved art, and pending art only in preview review mode', () => {
    setArtReviewMode(false);
    const pending = manifest.assets.find((a) => a.kind !== 'sheet' && a.reviewStatus !== 'approved');
    if (pending) {
      expect(APPROVED_ART.has(pending.file)).toBe(false);
      expect(servableArt(pending.file)).toBeNull();
    }
    const crew = [{ roleId: 'navigator', kind: 'learner', name: 'You' }];
    for (const who of STORY_ROLES) {
      const src = portraitSrcFor(speakerFor(who, crew, {}), who);
      expect(src === null || APPROVED_ART.has(src)).toBe(true);
    }
    for (const mood of MOODS) {
      const src = moodArtSrcFor(mood);
      expect(src === null || APPROVED_ART.has(src)).toBe(true);
    }
    for (const [storyId, byPanel] of Object.entries(PANEL_ART)) {
      for (const key of Object.keys(byPanel)) {
        const [, sceneId, n] = /^(.+)-(\d+)$/.exec(key);
        const src = panelArtFor(storyId, sceneId, Number(n));
        expect(src === null || APPROVED_ART.has(src)).toBe(true);
      }
    }
    setArtReviewMode(true);
    expect(portraitSrcFor(speakerFor('engineer', crew, {}), 'engineer')).toBe(CHARACTER_ART.engineer.src);
    expect(moodArtSrcFor('storm')).toBe(SCENE_ART.storm.src);
    expect(servableArt(null)).toBeNull();
  });

  it('keeps APPROVED_ART in step with the approved entries in the art manifest', () => {
    const approved = manifest.assets.filter((a) => a.kind !== 'sheet' && a.reviewStatus === 'approved').map((a) => a.file).sort();
    expect([...APPROVED_ART].sort()).toEqual(approved);
  });
});
