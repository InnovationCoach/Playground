// @vitest-environment jsdom
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import fs from 'node:fs';
import path from 'node:path';
import { buildCosmos } from '../src/features/universe/explore/cosmosCatalog.js';
import { MyUniverseExplorer } from '../src/features/universe/explore/MyUniverseExplorer.jsx';
import { OriginComicModal } from '../src/features/universe/playground/story/OriginComicModal.jsx';
import {
  ORIGIN_COMIC_SCENES,
  ORIGIN_ROLE_GUIDES,
  ORIGIN_SHIP_CHECKS,
  hasSeenOriginComic,
  saveOriginComicProgress
} from '../src/features/universe/playground/story/originComic.js';
import { initialPlaygroundState } from '../src/features/universe/playground/playgroundModel.js';
import { journeyCrew, storyPrelude } from '../src/features/universe/playground/journey.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const CATALOG_PATH = path.resolve(import.meta.dirname, '..', 'public', 'cosmos', 'v2', 'catalog.json');
const catalogV2 = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
const cosmos = buildCosmos(catalogV2);

const settle = () => act(async () => {
  await new Promise((r) => setTimeout(r, 20));
});

let container;
let root;

beforeEach(() => {
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe('Year 2060 Origin Story, 7-Role Job Guide & Pathfinder Onboarding', () => {
  it('defines 5 guided steps, all 7 role job guides, and persists chosen role without touching Storm Shelter storyPrelude', () => {
    expect(ORIGIN_COMIC_SCENES).toHaveLength(5);
    expect(ORIGIN_ROLE_GUIDES).toHaveLength(7);
    expect(ORIGIN_SHIP_CHECKS).toHaveLength(3);
    expect(ORIGIN_COMIC_SCENES[0].narrator).toMatch(/2025/i);
    expect(ORIGIN_COMIC_SCENES[0].purposeNote).toMatch(/real NASA/i);
    expect(ORIGIN_COMIC_SCENES[1].narrator).toMatch(/2060/);
    expect(ORIGIN_COMIC_SCENES[1].narrator).toMatch(/15 years/i);
    expect(ORIGIN_COMIC_SCENES[2].narrator).toMatch(/operate the SPARK Pathfinder/i);

    for (const r of ORIGIN_ROLE_GUIDES) {
      expect(r.shipJob.length).toBeGreaterThan(20);
      expect(r.planetJob.length).toBeGreaterThan(20);
      expect(r.firstAction.length).toBeGreaterThan(15);
    }

    const base = initialPlaygroundState('thalassa');
    expect(hasSeenOriginComic(base, 'learner-new')).toBe(false);
    const saved = saveOriginComicProgress(base, 'medic');
    expect(hasSeenOriginComic(saved, 'learner-new')).toBe(true);
    expect(saved.crewRole).toBe('medic');
    expect(journeyCrew(saved, 'lyra-spiral')?.roleId).toBe('medic');
    // Must never overwrite or skip the Storm Shelter comic prelude
    expect(storyPrelude(saved, 'lyra-spiral')).toBeNull();
  });

  it('opens the 2060 Origin Story immediately on arrival, explains every role job, lets the learner arm the ship, and launches Milky Way prep', async () => {
    await act(async () => {
      root.render(
        <MyUniverseExplorer
          preview={true}
          enablePlayground={true}
          forceTextView={true}
          loadCatalog={async () => cosmos}
          uid="learner-2060-v2"
          onClose={() => {}}
        />
      );
    });
    await settle();

    // 1. Opens immediately on arrival (no confusion staring at dark space!)
    const comic = document.body.querySelector('.oc-backdrop');
    expect(comic).not.toBeNull();
    expect(comic.textContent).toContain('Welcome to My Universe');
    expect(comic.textContent).toContain('What is My Universe?');

    // Step 1 -> Step 2 (2060, 15 years beyond Earth) -> Step 3 (First Goal: Operate Starship) -> Step 4 (Choose Your Role)
    for (let i = 0; i < 3; i += 1) {
      const nextBtn = comic.querySelector('.oc-btn-primary');
      expect(nextBtn).toBeTruthy();
      await act(async () => nextBtn.click());
    }

    // 2. Step 4: Interactive 7-role job guide
    const roleBtns = [...comic.querySelectorAll('.oc-role-btn')];
    expect(roleBtns).toHaveLength(7);
    const medicBtn = roleBtns.find((b) => b.textContent.includes('Health Officer'));
    await act(async () => medicBtn.click());
    expect(medicBtn.getAttribute('aria-checked')).toBe('true');
    const brief = comic.querySelector('.oc-role-brief');
    expect(brief.textContent).toContain('On the spaceship');
    expect(brief.textContent).toContain('On the exoplanet');
    expect(brief.textContent).toContain('2.06 g');

    // Advance to Step 5: Pathfinder Pre-Flight Ship Console
    const contBtn = comic.querySelector('.oc-btn-primary');
    expect(contBtn.textContent).toContain('Continue as Health Officer');
    await act(async () => contBtn.click());

    // 3. Arm remaining ship console switches -> reaches 100% Armed
    const switches = [...comic.querySelectorAll('.oc-ship-switch')];
    expect(switches).toHaveLength(3);
    expect(comic.querySelector('.oc-ship-pct').textContent).toBe('33% Armed');
    await act(async () => switches[1].click());
    await act(async () => switches[2].click());
    expect(comic.querySelector('.oc-ship-pct').textContent).toBe('100% Armed');

    // 4. Launch Pathfinder -> closes Origin Comic, saves Health Officer role, enters Milky Way & opens First Mission prep
    const launchBtn = comic.querySelector('.oc-btn-launch');
    expect(launchBtn.textContent).toContain('Launch Pathfinder');
    await act(async () => launchBtn.click());
    await settle();

    expect(document.body.querySelector('.oc-backdrop')).toBeNull();
    expect(localStorage.getItem('spark_universe_origin_2060_v2_learner-2060-v2')).toBe('1');
    const stored = JSON.parse(localStorage.getItem('spark_universe_playground_v1_learner-2060-v2'));
    expect(stored.crewRole).toBe('medic');
    expect(stored.journey?.crews?.['lyra-spiral']?.roleId).toBe('medic');
  });

  it('respects Calm Visuals stillness and does not auto-interrupt returning learners', async () => {
    await act(async () => {
      root.render(
        <OriginComicModal
          motion={false}
          initialRoleId="scientist"
          onLaunchMission={() => {}}
          onSkip={() => {}}
        />
      );
    });
    const calmBackdrop = document.body.querySelector('.oc-backdrop');
    expect(calmBackdrop.classList.contains('is-calm')).toBe(true);

    localStorage.setItem('spark_universe_origin_2060_v2_returning-learner', '1');
    await act(async () => {
      root.render(
        <MyUniverseExplorer
          preview={true}
          enablePlayground={true}
          forceTextView={true}
          loadCatalog={async () => cosmos}
          uid="returning-learner"
          onClose={() => {}}
        />
      );
    });
    await settle();

    expect(document.body.querySelector('.oc-backdrop')).toBeNull();
  });
});
