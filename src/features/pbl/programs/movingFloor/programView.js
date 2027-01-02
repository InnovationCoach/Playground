/** How the program page describes the moving-floor project. Don's source, ids, session numbers and saved work stay as they are. */
import { KINETIC_ENERGY_PROGRAM as SOURCE } from '../../../../../prototypes/DonPBL/kineticEnergyProgram.ts';
import { CAMPUS_STAGES } from './campusContent.js';
import { PARTS, SAFETY } from './content.js';
import { KINETIC_ID, STAGE_WORDS, frontWords, stageWords, unlessEdited } from './frontWords.js';
import { AI_STARTERS, COACH_GUIDANCE, PROJECT_FACTS, sessionEvidence, sessionWords } from './coachGuide.js';

const FIRST_MAKES = ['A results table', 'A claim, evidence and reason', 'A small moving floor'];
const KIT = {
  microcontrollers: ['micro:bit V2 with its own battery box. It is the only board in this project.'],
  sensorsAndActuators: ['Small DC gear motor, or a magnet and coil wire', 'Foil switch: kitchen foil, tape and two wires', ...PARTS.filter((p) => /diode|capacitor|LED/i.test(p))],
  fabricationMaterials: ['Cardboard or plywood for the small floor in stage 1', 'Two boards, about 30 × 30 cm, for the campus tile', 'Four springs or firm foam, and four hard stops (5 mm)', 'Rack and pinion, or a stiff lever', 'A top that is not slippery, and strong tape'],
  softwareAndTools: ['Multimeter and ruler', 'The simulators in each stage', 'micro:bit Python editor']
};
const GUIDE = { ...COACH_GUIDANCE, safetyProtocol: [...SAFETY, 'The panel moves 5 mm or less, and the voltage stays below 12 V.', 'The micro:bit uses its own battery box only.', 'Something hot, smoking or sparking? Stop. Do not touch it. Call your coach.'] };
const rawSession = new Map(SOURCE.phases.flatMap((ph) => ph.sessions).map((x) => [x.sessionNumber, x]));

/** Only a session that still has the source's title gets the new plan, so a coach's own session stays whole. */
function session(x) {
  const raw = rawSession.get(x.sessionNumber);
  const words = sessionWords(x.sessionNumber);
  if (!raw || !words || x.title !== raw.title) return x;
  return { ...unlessEdited(x, raw, words), evidenceToCollect: { ...x.evidenceToCollect, ...sessionEvidence(x.sessionNumber) } };
}

/** Coaches get the new session plan. Learners keep the old session titles, which only appear above notes they already wrote. */
export function programView(program, isCoach = false) {
  if (program?.id !== KINETIC_ID) return program;
  const p = frontWords(program, SOURCE);
  const phases = p.phases.map((ph) => {
    const words = STAGE_WORDS[ph.id];
    if (!words) return ph;
    const makes = CAMPUS_STAGES[ph.id]?.makes || FIRST_MAKES;
    const next = stageWords(ph, SOURCE.phases.find((x) => x.id === ph.id), { strap: '', tasks: makes, evidence: makes, aiPromptStarters: AI_STARTERS[ph.id] });
    return isCoach ? { ...next, sessions: ph.sessions.map(session) } : next;
  });
  return {
    ...unlessEdited(p, SOURCE, { materialsAndKit: KIT, teacherGuidance: GUIDE, ...PROJECT_FACTS }),
    description: p.subtitle,
    countStages: true,
    phases,
    ...(isCoach ? { sessions: phases.flatMap((ph) => ph.sessions).sort((a, b) => a.sessionNumber - b.sessionNumber) } : {})
  };
}
