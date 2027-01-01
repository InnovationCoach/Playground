/** Stage cards for the program page, made from the same words the lessons use. */
import { CAMPUS_STAGES } from './campusContent.js';

const SAFETY_CHECK = {
  title: 'Check with your coach before anyone stands on the floor', coachRequired: true,
  items: ['Low voltage only: below 12 V, with the clamp in place. Never use wall electricity.', 'The panel moves 5 mm or less, and the hard stops hold it.', 'Every wire is taped down and no part feels hot.', 'The micro:bit has its own battery and does not touch the motor wires.']
};
const pack = (id, s) => ({
  ...(id === 'prototype' || id === 'test' ? { safetyCheck: SAFETY_CHECK } : {}),
  movingFloor: true,
  challenge: { name: s.name, title: s.title, goal: s.goal, time: s.time, makes: s.makes },
  introHook: s.scenario,
  videoSpotlight: { title: s.question, duration: s.time, keyTakeaways: s.doneWhen.map((d) => d.text) },
  selfPacedSteps: { guided: s.screens.map((x) => x.title), standard: s.screens.map((x) => x.title), stretch: s.screens.map((x) => x.title) },
  academicConnections: [], creativeTools: [],
  conceptCheck: [{ id: `ke-campus-${id}`, prompt: s.check[0], options: s.check[1], correctIndex: s.check[2], explanation: s.check[3] }],
  rubricCriteria: [{ pillar: 'project', criterion: s.rubric[0], target: s.rubric[1] }, { pillar: 'knowledge', criterion: 'Honest numbers', target: 'Says if each number was measured, calculated or simulated.' }],
  aiCoachPrompts: ['Ask me one question that helps me start.', 'Give me a clue, not the answer.']
});
export const CAMPUS_PACKS = Object.fromEntries(Object.entries(CAMPUS_STAGES).map(([id, s]) => [id, pack(id, s)]));
