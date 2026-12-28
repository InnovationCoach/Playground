/**
 * Biomechanics was shared in two versions under one id: the 24-mission robot in the
 * program registry, and a 7-mission robotic hand in the shared library. The robot is the
 * one learners get (Mani, 28 December 2026).
 *
 * Copies of the hand are still saved in Firestore and in browsers, so it is retired when
 * programs are read. Only an untouched copy is replaced: if a coach edited it, or moved it
 * to Trash or the archive, their version stays exactly as they left it.
 */
import { PROGRAM_REGISTRY } from '../../../../prototypes/DonPBL/programRegistry.ts';
import { RETIRED_BIOMECHANICS_HAND } from './retiredBiomechanicsHand.js';

const ID = 'biomechanics-robotics-2026';
const list = (v) => (Array.isArray(v) ? v : []);

/** What a coach can write in a program, as one comparable string. */
const wording = (p) => JSON.stringify([p.title, p.drivingQuestion, p.theme, list(p.phases).map((ph) => [
  ph.title, ph.learningGoal || ph.goal, ph.coachCue || '', list(ph.tools), list(ph.deliverables || ph.evidence),
  list(ph.sessions).map((s) => [s.title, Number(s.minutes || s.durationMin), list(s.activities)])
])]);

/** The hand was seeded before it moved to the micro:bit, so saved copies may have either wording. */
const swap = (p, pairs) => pairs.reduce((text, [now, before]) => text.replace(JSON.stringify(now), JSON.stringify(before)), wording(p));
const HAND_WORDINGS = new Set([
  wording(RETIRED_BIOMECHANICS_HAND),
  swap(RETIRED_BIOMECHANICS_HAND, [
    ['Practise servo code in the Micro:bit & Coding Lab simulator, then write MicroPython for the micro:bit that maps potentiometer / flex sensor input to servo angles.', 'Write Arduino / ESP32 code to map potentiometer / flex sensor input to servo angles.'],
    ['BBC micro:bit V2', 'ESP32 / Arduino'],
    ['MicroPython control code for the micro:bit', 'C++ / MicroPython control firmware']
  ])
]);

const ADDED = ['contentBlocks', 'videos', 'slides', 'quiz', 'resources'];
const hasAdditions = (p) => Object.keys(p.cohortOverrides || {}).length > 0
  || Boolean(p.introduction || p.overview || p.coverImage)
  || list(p.phases).some((ph) => ph.interactive || ADDED.some((key) => list(ph[key]).length > 0));

/** True for a saved copy of the hand that nobody has changed or put away. */
export function isRetiredEdition(raw) {
  return raw?.id === ID && !raw.deletedAt && (raw.status || 'published') === 'published'
    && !hasAdditions(raw) && HAND_WORDINGS.has(wording(raw));
}

/** The program to show for a saved record: the robot for an untouched hand, otherwise the record itself. */
export const currentEdition = (raw) => (isRetiredEdition(raw)
  ? { ...PROGRAM_REGISTRY[ID], status: 'published', visibility: raw.visibility || 'centre' }
  : raw);

const HAND_STAGES = new Set(RETIRED_BIOMECHANICS_HAND.phases.map((ph) => ph.title));

/**
 * The number saved as `version` with a learner's progress. The robot is 2, so ticks saved
 * on the hand (1) are re-checked by the learner instead of counting for other missions.
 * The security rules allow a whole number here, and no extra fields.
 */
export const progressVersion = (program) => (program?.id === ID && !list(program.phases).some((ph) => HAND_STAGES.has(ph.title)) ? 2 : 1);
