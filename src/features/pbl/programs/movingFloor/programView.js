/** How the program page describes the moving-floor project. The source program, its ids and saved work stay as they are. */
import { CAMPUS_STAGES } from './campusContent.js';
import { PARTS, SAFETY } from './content.js';

const KINETIC_ID = 'kinetic-smart-energy-2026';
const FIRST = { no: 1, name: 'Discover', title: 'Can our floor power a small light?', goal: 'Learn how footsteps can make electricity, and prove it with your own tests.', makes: ['A results table', 'A claim, evidence and reason', 'A small moving floor'] };
const KIT = {
  microcontrollers: ['micro:bit V2 with its own battery box. It is the only board in this project.'],
  sensorsAndActuators: ['Small DC gear motor, or a magnet and coil wire', 'Foil switch: kitchen foil, tape and two wires', ...PARTS.filter((p) => /diode|capacitor|LED/i.test(p))],
  fabricationMaterials: ['Cardboard or plywood for the small floor in stage 1', 'Two boards, about 30 × 30 cm, for the campus tile', 'Four springs or firm foam, and four hard stops (5 mm)', 'Rack and pinion, or a stiff lever', 'A top that is not slippery, and strong tape'],
  softwareAndTools: ['Multimeter and ruler', 'The simulators in each stage', 'micro:bit Python editor']
};
/** Learners see the new stages. Coaches keep Don's guide and sessions, with the parts list this build really needs. */
export function programView(p, isCoach = false) {
  if (p?.id !== KINETIC_ID) return p;
  if (isCoach) return { ...p, materialsAndKit: KIT };
  return {
    ...p, materialsAndKit: KIT,
    drivingQuestion: 'How can a floor that moves when we step on it make electricity for our new campus?',
    subtitle: 'Your school is building a new campus. Learn how footsteps make electricity, study where people walk, plan a floor, build one that works, test it and show it to the building team.',
    description: 'Your school is building a new campus. Learn how footsteps make electricity, study where people walk, plan a floor, build one that works, test it and show it to the building team.',
    teacherGuidance: { ...p.teacherGuidance, safetyProtocol: [...SAFETY, 'The panel moves 5 mm or less, and the voltage stays below 12 V.', 'Something hot, smoking or sparking? Stop. Do not touch it. Call your coach.'] },
    phases: p.phases.map((ph) => {
      const s = ph.id === 'explore' ? FIRST : CAMPUS_STAGES[ph.id];
      if (!s || !/^Phase \d/.test(ph.title)) return ph; // a coach's own title wins
      return { ...ph, title: `${s.name}: ${s.title}`, goal: s.goal, strap: '', tasks: s.makes, evidence: s.makes };
    })
  };
}
