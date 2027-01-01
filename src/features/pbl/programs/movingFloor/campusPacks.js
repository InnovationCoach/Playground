/** Stage cards for the program page, made from the same words the lessons use. */
import { CAMPUS_STAGES } from './campusContent.js';

const SAFETY_CHECK = {
  title: 'Check with your coach before anyone stands on the floor', coachRequired: true,
  items: ['Low voltage only: below 12 V, with the clamp in place. Never use wall electricity.', 'The panel moves 5 mm or less, and the hard stops hold it.', 'Every wire is taped down and no part feels hot.', 'The micro:bit has its own battery and does not touch the motor wires.']
};
/** School subject, topic, search words, a note for the coach, and a Canva page that helps with this stage. */
const LINKS = {
  empathise: ['Maths and social studies', 'Counting, averages and fair samples', ['math', 'statistics', 'social'], 'Count at quiet and busy times. Do not use only the busiest five minutes.', 'Make a footstep map'],
  define: ['Physics', 'Energy, joules and stored energy', ['physics', 'energy', 'science'], 'One step: 50 × 9.81 × 0.005 = 2.45 J at most. Compare it with what a job needs.', 'Make a one-page design plan'],
  ideate: ['Physics and design', 'Levers, gears and springs', ['physics', 'force', 'science'], 'A lever makes the movement bigger and the push smaller. It never adds energy.', 'Draw your two designs'],
  prototype: ['Computing and physics', 'Inputs, variables and circuits', ['computer', 'coding', 'electric'], 'Keep the micro:bit on its own battery. Check every build before anyone stands on it.', 'Make a build photo diary'],
  test: ['Science and maths', 'Fair tests and averages', ['science', 'statistics', 'math'], 'Same person, same shoes, 20 steps, start at 0 V. Change one thing only.', 'Make a before-and-after chart'],
  share: ['English', 'Explaining with evidence', ['english', 'speaking', 'writing'], 'Listen for one measured number and one honest limit.', 'Make your talk slides']
};
/** A video for a stage. It opens on the first screen and folds away after that. */
const VIDEOS = {
  ideate: {
    id: 'kinetic-idea-example',
    title: 'See one idea: a floor with crystal discs',
    description: 'A video by Maker Science, about 4 minutes. This floor uses crystal discs, not a motor. Look for the parts you know: diodes, a capacitor and an LED. The video says “free electricity”. Is that true? Where does the energy really come from?',
    url: 'https://youtu.be/ukAteH8uAL4',
    embedUrl: 'https://www.youtube-nocookie.com/embed/ukAteH8uAL4'
  },
  prototype: {
    id: 'kinetic-build-example',
    title: 'See how another maker built a footstep floor',
    description: 'A 12-minute video by MK Smart creations. This maker uses different parts: an Arduino, crystal discs and loose batteries. Do not copy those parts. Use your own plan, a motor, and a micro:bit with its battery box. While you watch, ask: what is the same as our floor, and what is different?',
    url: 'https://youtu.be/YZ4OBxyyqOg',
    embedUrl: 'https://www.youtube-nocookie.com/embed/YZ4OBxyyqOg'
  }
};
const pack = (id, s) => ({
  ...(VIDEOS[id] ? { introVideo: VIDEOS[id] } : {}),
  ...(id === 'prototype' || id === 'test' ? { safetyCheck: SAFETY_CHECK } : {}),
  movingFloor: true,
  challenge: { name: s.name, title: s.title, goal: s.goal, time: s.time, makes: s.makes },
  introHook: s.scenario,
  videoSpotlight: { title: s.question, duration: s.time, keyTakeaways: s.doneWhen.map((d) => d.text) },
  selfPacedSteps: { guided: s.screens.map((x) => x.title), standard: s.screens.map((x) => x.title), stretch: s.screens.map((x) => x.title) },
  academicConnections: [{ subject: LINKS[id][0], topic: LINKS[id][1], edmentumKeywords: LINKS[id][2], coachFallbackGuide: LINKS[id][3] }],
  creativeTools: [{ toolKind: 'canva', label: LINKS[id][4], description: 'Open Canva and use your own results.', actionType: 'route', routeHash: '#/canva' },
    { toolKind: 'tinker', label: 'Try it in 3D', description: 'Open Tinker Studio and make a 3D model of your floor.', actionType: 'route', routeHash: '#/tinker' }],
  conceptCheck: [{ id: `ke-campus-${id}`, prompt: s.check[0], options: s.check[1], correctIndex: s.check[2], explanation: s.check[3] }],
  rubricCriteria: [{ pillar: 'project', criterion: s.rubric[0], target: s.rubric[1] }, { pillar: 'knowledge', criterion: 'Honest numbers', target: 'Says if each number was measured, calculated or simulated.' }],
  aiCoachPrompts: ['Ask me one question that helps me start.', 'Give me a clue, not the answer.']
});
export const CAMPUS_PACKS = Object.fromEntries(Object.entries(CAMPUS_STAGES).map(([id, s]) => [id, pack(id, s)]));
