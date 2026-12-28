/** Which picture and which project My Day opens on. Pure, tested in tests/explorer-mission.test.jsx. */
import neoBangkok from './art/neo-bangkok-2040-2026.webp?url&no-inline';
import sharedScene from './art/shared.webp?url&no-inline';

/** Programs without their own scene share one landscape, never another program's picture. */
const SCENES = { 'neo-bangkok-2040-2026': neoBangkok };
export const sceneFor = (programId) => (Object.hasOwn(SCENES, programId || '') ? SCENES[programId] : sharedScene);

/** Where finished stages are marked, in picture pixels: along the riverside deck, or up the path to the flag. */
const TRAILS = { 'neo-bangkok-2040-2026': [[700, 1000], [1900, 1000]] };
const SHARED_TRAIL = [[1230, 1175], [1420, 1100], [1560, 1055], [1520, 1000], [1580, 950], [1700, 920], [1835, 895], [1850, 865], [1745, 825], [1790, 795]];

/** The point a share (0 to 1) of the way along a program's trail. */
export function trailPoint(programId, share) {
  const points = Object.hasOwn(TRAILS, programId || '') ? TRAILS[programId] : SHARED_TRAIL;
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  let left = Math.min(1, Math.max(0, share)) * lengths.reduce((a, b) => a + b, 0);
  const i = lengths.findIndex((length, k) => { if (left <= length || k === lengths.length - 1) return true; left -= length; return false; });
  const t = Math.min(1, left / lengths[i]), [[x1, y1], [x2, y2]] = [points[i], points[i + 1]];
  return [Math.round(x1 + (x2 - x1) * t), Math.round(y1 + (y2 - y1) * t)];
}

/** The project the next action opens, or else the first project whose progress can be trusted. */
export const missionCourse = (courses, target) => target
  || courses.find((item) => !item.progressUnavailable && !item.needsRecheck && item.summary?.next) || null;

/** “Stage 1 (Wks 1–2): Heatwave Recon” is “Heatwave Recon” in a numbered list. */
export const shortStage = (title = '') => title.replace(/^stage\s+\d+\s*(\([^)]*\))?\s*:\s*/i, '') || title;
