/** Self-paced mission steps for Project Arachne. Lesson text and quizzes live in arachneProgram.js. */
import { ARACHNE_STAGES } from './arachneProgram.js';

const CODING_LAB = { id: 'coding', label: '🤖 Micro:bit & Coding Lab', phaseTarget: 'coding', toolKind: 'microbit' };
const microbit = (label, description) => ({ toolKind: 'microbit', label, description, actionType: 'phase', phaseTarget: 'coding' });
const route = (toolKind, routeHash) => (label, description) => ({ toolKind, label, description, actionType: 'route', routeHash });
const tinker = route('tinker', '#/tinker'), canva = route('canva', '#/canva'), edmentum = route('edmentum', '#/edmentum');

const EXTRA = {
  'phase-1': {
    lab: null,
    minutes: '4 min visual brief',
    steps: {
      guided: ['Watch one animal walk in slow motion and shade when each foot is down.', 'Mark the support triangle for one lifted foot on the grid.', 'Measure the margin with a ruler and send your drawing.'],
      standard: ['Make a gait chart for two animals.', 'Draw all four support triangles for your robot, with margins in mm.', 'Choose a lifting order and ask for Checkpoint 1.'],
      stretch: ['Calculate the smallest lean that gives a 10 mm margin in every step.', 'Test the plan with a card robot and compare it with your calculation.', 'Explain what a 15° slope does to each margin.']
    },
    link: { subject: 'Physics & Geometry', topic: 'Centre of mass, support shapes and distance to a line', edmentumKeywords: ['physics', 'geometry', 'math'], coachFallbackGuide: 'Practise finding a centre of mass and measuring the distance from a point to a line on squared paper.' },
    tools: [canva('Draw your gait plan in Canva', 'Lay out four support triangles with labels.'), tinker('Model a four-legged body in 3D TinkerStudio', 'Place four feet and look at the shape from above.')],
    rubric: [['knowledge', 'Balance reasoning', 'Shows the centre of mass and margin for every lifted foot.'], ['project', 'Gait plan', 'Four triangles, a lifting order and units.']],
    universe: 'See how explorers plan safe routes over ground they have never touched.'
  },
  'phase-2': {
    lab: CODING_LAB,
    minutes: '4 min visual brief',
    steps: {
      guided: ['Finish "Wake the robot" and "Power up the servos" in the Robot Lab.', 'Fill in the power budget for one servo, then multiply by eight.', 'Wire one servo with the power off and ask for an inspection.'],
      standard: ['Finish the first three Robot Lab missions you need: display, servos and Remote control.', 'Make a power budget for standing, walking and the worst case.', 'Pass Checkpoint 2, then move your first servo.'],
      stretch: ['Compare the pulse sums for the lab (77) and the driver board (307).', 'With your coach, measure the real current for one servo.', 'Improve your budget with the measured value.']
    },
    link: { subject: 'Physics & Electronics', topic: 'Turning force, electrical power and current', edmentumKeywords: ['physics', 'electricity', 'science', 'algebra'], coachFallbackGuide: 'Practise P = V × I and turning force = force × distance, writing the unit at every step.' },
    tools: [microbit('Open the Micro:bit & Coding Lab', 'Practise pulses and loops on a simulated rover.'), canva('Draw your wiring diagram in Canva', 'Use red for 5 V, black for ground and yellow for signal.')],
    rubric: [['knowledge', 'Power budget', 'Includes the worst case, with units.'], ['project', 'Safe system', 'Separate servo power, a shared ground and a signed inspection.']],
    universe: 'Spacecraft engineers make the same kind of power budget before launch.'
  },
  'phase-3': {
    lab: null,
    minutes: '3 min visual brief',
    steps: {
      guided: ['Choose one terrain and test the original foot three times.', 'Change one thing on the block foot and model it.', 'Test the new foot three times and compare.'],
      standard: ['Measure grip or sinking for the original foot.', 'Model a new foot with four labelled dimensions and a prediction.', 'Pass Checkpoint 3, make it, then compare it fairly.'],
      stretch: ['Set a target for two terrains.', 'Design one foot for both and test it on each.', 'Use your data to defend what you gave up.']
    },
    link: { subject: 'Physics & Statistics', topic: 'Friction, pressure, mean and spread', edmentumKeywords: ['physics', 'statistics', 'math', 'science'], coachFallbackGuide: 'Practise pressure = force ÷ area and comparing two sets of results with a mean and a range.' },
    tools: [tinker('Design your foot in 3D TinkerStudio', 'Model it, label it and save each version.'), canva('Make a before and after sheet in Canva', 'Show both feet with their results.')],
    rubric: [['project', 'Foot design', 'Aimed at one terrain, with dimensions and versions.'], ['knowledge', 'Fair test', 'Three or more trials each, one change at a time.']],
    universe: 'Rover wheels and lander feet are shaped for the ground they will meet.'
  },
  'phase-4': {
    lab: CODING_LAB,
    minutes: '4 min visual brief',
    steps: {
      guided: ['Test one leg on the stand.', 'Finish "Climb and park" in the Robot Lab to see how tilt works.', 'Run three trials, change one number, and run three more.'],
      standard: ['Match each line of the crawl code to your gait plan.', 'Record three or more baseline runs, including falls.', 'Make one change, prove what it did and ask for Checkpoint 4.'],
      stretch: ['Compare a crawl and a trot on firm ground.', 'Estimate the energy each one uses per metre.', 'Say when you would choose each gait.']
    },
    link: { subject: 'Coding & Data', topic: 'Loops, lists, sensors and comparing results', edmentumKeywords: ['computer', 'coding', 'math', 'statistics'], coachFallbackGuide: 'Trace a loop by hand on paper, writing the value of each list item after every step.' },
    tools: [microbit('Open the Micro:bit & Coding Lab', 'Practise loops and the tilt sensor before the real robot.'), edmentum('Practise data skills in Edmentum', 'Review the mean, the range and percentage change.')],
    rubric: [['project', 'Evidence of change', 'Before and after runs, with one change.'], ['independence', 'Fault finding', 'Shows how the cause was found.']],
    universe: 'Engineers fix distant rovers this way: one careful change at a time.'
  },
  'phase-5': {
    lab: CODING_LAB,
    minutes: '3 min visual brief',
    steps: {
      guided: ['Try each terrain once and write down what happens.', 'Finish one claim using the sentence starters.', 'Practise your defence with one person you trust.'],
      standard: ['Run the Gauntlet and record every run.', 'Make a one-page dossier: claim, evidence, limit, next step.', 'Defend it, then write your own reflection.'],
      stretch: ['Write to a rescue team about where your robot should not be used.', 'Answer three hard questions without notes.', 'Plan the tests your next version would need.']
    },
    link: { subject: 'English & Communication', topic: 'Claims, evidence and presenting', edmentumKeywords: ['english', 'writing', 'speech', 'science'], coachFallbackGuide: 'Practise turning one result into three sentences: a claim, the evidence and a limit.' },
    tools: [canva('Make your dossier in Canva', 'One page: claim, evidence, limit and next step.'), microbit('Return to the Micro:bit & Coding Lab', 'Show how your code works if the robot cannot run on the day.')],
    rubric: [['project', 'Honest results', 'Every run is reported, including falls.'], ['independence', 'Defence', 'Answers questions about the whole robot.']],
    universe: 'Mission teams share what failed so the next crew is safer.'
  }
};

export const ARACHNE_PHASES = Object.fromEntries(ARACHNE_STAGES.map((stage) => {
  const x = EXTRA[stage.id];
  return [stage.id, {
    embeddedSteamLab: x.lab,
    introHook: stage.intro,
    videoSpotlight: { title: stage.miniLesson.title, duration: x.minutes, keyTakeaways: stage.learn },
    selfPacedSteps: x.steps,
    academicConnections: [x.link],
    creativeTools: x.tools,
    conceptCheck: stage.quiz.map(({ id, prompt, options, answers, explanation }) => ({ id, prompt, options, correctIndex: answers[0], explanation })),
    rubricCriteria: x.rubric.map(([pillar, criterion, target]) => ({ pillar, criterion, target })),
    aiCoachPrompts: stage.ai,
    universeLink: { title: 'Connect to My Universe', description: x.universe }
  }];
}));
