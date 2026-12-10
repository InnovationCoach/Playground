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
  ORIGIN_PLEDGES,
  hasSeenOriginComic,
  saveOriginComicProgress
} from '../src/features/universe/playground/story/originComic.js';
import { initialPlaygroundState } from '../src/features/universe/playground/playgroundModel.js';
import { storyPrelude } from '../src/features/universe/playground/journey.js';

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

describe('Year 2060 Origin Comic & Guided Milky Way Entry', () => {
  it('defines 4 Earth-to-2060 scenes without colliding with Storm Shelter storyPrelude', () => {
    expect(ORIGIN_COMIC_SCENES).toHaveLength(4);
    expect(ORIGIN_COMIC_SCENES[0].narrator).toMatch(/2025/i);
    expect(ORIGIN_COMIC_SCENES[0].narrator).toMatch(/scientists.*designers.*health specialists/i);
    expect(ORIGIN_COMIC_SCENES[0].narrator).toMatch(/AI/i);
    expect(ORIGIN_COMIC_SCENES[1].narrator).toMatch(/Earth/i);
    expect(ORIGIN_COMIC_SCENES[2].narrator).toMatch(/2060/);
    expect(ORIGIN_COMIC_SCENES[2].narrator).toMatch(/Fifteen years/i);
    expect(ORIGIN_PLEDGES).toHaveLength(3);

    const base = initialPlaygroundState('thalassa');
    expect(hasSeenOriginComic(base, 'learner-new')).toBe(false);
    const saved = saveOriginComicProgress(base, 'protect-life');
    expect(hasSeenOriginComic(saved, 'learner-new')).toBe(true);
    // Must never overwrite or skip the Storm Shelter comic prelude
    expect(storyPrelude(saved, 'lyra-spiral')).toBeNull();
  });

  it('lands in Universe with guided Milky Way banner, auto-plays 2060 comic on entering Milky Way, and launches First Mission prep', async () => {
    await act(async () => {
      root.render(
        <MyUniverseExplorer
          preview={true}
          enablePlayground={true}
          forceTextView={true}
          loadCatalog={async () => cosmos}
          uid="learner-2060"
          onClose={() => {}}
        />
      );
    });
    await settle();

    // 1. Lands directly in Universe view (no Crew Deck modal blocking the cosmos!)
    expect(document.body.querySelector('.cd-backdrop')).toBeNull();
    const guide = document.body.querySelector('.mx-origin-guide');
    expect(guide).not.toBeNull();
    expect(guide.textContent).toContain('Enter the Milky Way');
    expect(guide.textContent).toContain('15 years');

    // 2. Clicking "Enter Milky Way" enters lyra-spiral and auto-opens the 2060 Origin Comic
    const enterBtn = guide.querySelector('.mx-origin-cta');
    await act(async () => enterBtn.click());
    await settle();

    const comic = document.body.querySelector('.oc-backdrop');
    expect(comic).not.toBeNull();
    expect(comic.textContent).toContain('The Great Collaboration');
    expect(comic.textContent).toContain('2025');

    // 3. Step through panels 1 -> 2 -> 3 -> 4
    for (let i = 0; i < 3; i += 1) {
      const nextBtn = [...comic.querySelectorAll('button')].find((b) => b.textContent.includes('Next panel'));
      expect(nextBtn).toBeTruthy();
      await act(async () => nextBtn.click());
    }

    expect(comic.textContent).toContain('Your First Mission Begins');
    // Pick a 2060 crew pledge
    const pledgeBtn = [...comic.querySelectorAll('.oc-pledge-btn')].find((b) => b.textContent.includes('real NASA data'));
    await act(async () => pledgeBtn.click());
    expect(pledgeBtn.getAttribute('aria-pressed')).toBe('true');

    // 4. Launch First Mission -> closes Origin Comic and opens Crew Deck directly in prep mode for Milky Way
    const launchBtn = comic.querySelector('.oc-btn-launch');
    expect(launchBtn.textContent).toContain('Launch First Mission');
    await act(async () => launchBtn.click());
    await settle();

    expect(document.body.querySelector('.oc-backdrop')).toBeNull();
    expect(localStorage.getItem('spark_universe_origin_2060_v1_learner-2060')).toBe('1');
    // Crew Deck opens directly into Explorer / First Mission setup (not the 4-galaxy dashboard)
    expect(document.body.textContent).toMatch(/explorer|Pick your|Milky Way/i);
  });

  it('respects Calm Visuals stillness on OriginComicModal and skips auto-opening for returning learners', async () => {
    await act(async () => {
      root.render(
        <OriginComicModal
          motion={false}
          onLaunchMission={() => {}}
          onSkip={() => {}}
        />
      );
    });
    const calmBackdrop = document.body.querySelector('.oc-backdrop');
    expect(calmBackdrop.classList.contains('is-calm')).toBe(true);

    // Returning learner who already saw the 2060 comic should not see the first-time Universe banner
    localStorage.setItem('spark_universe_origin_2060_v1_returning-learner', '1');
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

    expect(document.body.querySelector('.mx-origin-guide')).toBeNull();
    expect(document.body.querySelector('.oc-backdrop')).toBeNull();
  });
});
