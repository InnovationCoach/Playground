/** Which picture and which project My Day opens on. Pure, tested in tests/explorer-mission.test.jsx. */
import neoBangkok from './art/neo-bangkok-2040-2026.webp?url&no-inline';
import openCountry from './art/open-country.svg?url&no-inline';

/** Programs without their own scene share the open landscape, never another program's picture. */
const SCENES = { 'neo-bangkok-2040-2026': neoBangkok };
export const sceneFor = (programId) => (Object.hasOwn(SCENES, programId || '') ? SCENES[programId] : openCountry);

/** The project the next action opens, or else the first project whose progress can be trusted. */
export const missionCourse = (courses, target) => target
  || courses.find((item) => !item.progressUnavailable && !item.needsRecheck && item.summary?.next) || null;

/** “Stage 1 (Wks 1–2): Heatwave Recon” is “Heatwave Recon” in a numbered list. */
export const shortStage = (title = '') => title.replace(/^stage\s+\d+\s*(\([^)]*\))?\s*:\s*/i, '') || title;
