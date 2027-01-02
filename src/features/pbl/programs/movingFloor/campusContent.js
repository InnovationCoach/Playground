/** Words for stages 2 to 7: research, plan, build, test and present a moving floor for the new campus. */
export const CAMPUS_STAGES = {
  empathise: {
    no: 2, name: 'Empathize', question: 'Who will walk on our floor, and where should it go?',
    title: 'Who will use the floor, and where?', goal: 'Talk to people and count footsteps. Then choose the best place on the new campus.',
    time: '3 missions, 45 minutes or less each', makes: ['Notes from 3 people', 'Your own footstep counts', 'One safe place for the floor'],
    scenario: 'The new campus is not built yet. So study the campus you have now. Where do people walk? What do they need?',
    screens: [
      { id: 'people', label: 'Ask', title: 'Ask three people', task: 'Talk to three different people. Listen more than you talk.' },
      { id: 'count', label: 'Count', title: 'Count the footsteps', task: 'Count people at three places or more, for 5 minutes each time.' },
      { id: 'place', label: 'Choose', title: 'Choose the best place', task: 'Look at your map. Then check that the place is safe for everyone.' },
      { id: 'save', label: 'Save', title: 'Save your work', task: 'Read your work one more time. Then save it.' }
    ],
    doneWhen: [{ id: 'people', text: 'I have notes from three people' }, { id: 'count', text: 'I counted at three places, two times each' }, { id: 'place', text: 'I chose a safe place and said why' }],
    left: { people: 'write a note for three people', count: 'count at three places, two times each', place: 'choose a place, check it is safe and say why' },
    next: 'Take your place and your footstep count to stage 3. There you will decide what the floor must do.',
    rubric: ['Research with people', 'Uses own interviews and counts, not guesses, to choose the place.'],
    check: ['The stairs have the most footsteps. Why is a moving panel a bad idea there?', ['People could trip and fall', 'Stairs make no footsteps', 'Stairs are too cold'], 0, 'Energy is never more important than safety. Choose a flat, dry place.']
  },
  define: {
    no: 3, name: 'Define', question: 'What exactly must our floor do?',
    title: 'What must our floor do?', goal: 'Use your counts to choose a job the floor can really do. Then write the rules it must follow.',
    time: '2 missions, 45 minutes or less each', makes: ['A job your floor can really do', 'The safe circuit, explained', 'A one-page design plan'],
    scenario: 'The building team wants the truth. What can footsteps really power? Use your own numbers to find out.',
    screens: [
      { id: 'power', label: 'Energy', title: 'What can footsteps power?', task: 'Choose a job. See how many steps it needs.' },
      { id: 'parts', label: 'Circuit', title: 'Why do we need each part?', task: 'Answer three questions about the circuit.' },
      { id: 'spec', label: 'Rules', title: 'Write your design rules', task: 'Fill in the rules. You will test your floor against them later.' },
      { id: 'save', label: 'Save', title: 'Save your work', task: 'Read your work one more time. Then save it.' }
    ],
    doneWhen: [{ id: 'power', text: 'I chose a job that footsteps can do' }, { id: 'parts', text: 'I know why each part is there' }, { id: 'spec', text: 'I wrote the problem and the design rules' }],
    left: { power: 'choose a job your floor can really do', parts: 'answer all three questions', spec: 'fill in every rule' },
    next: 'Take your design rules to stage 4. There you will find the best way to follow them.',
    rubric: ['Clear design rules', 'Every rule can be tested, and the job is possible with real numbers.'],
    check: ['Can one footstep charge a phone?', ['Yes, with a better motor', 'No, a phone needs far more energy', 'Yes, with a bigger capacitor'], 1, 'One step gives about 2.5 J at most. A full phone needs about 40,000 J.']
  },
  ideate: {
    no: 4, name: 'Ideate', question: 'What is the best way to turn a small push into electricity?',
    title: 'How will our floor work?', goal: 'Try three ideas, draw two of them, then choose one and plan the build.',
    time: '3 missions, 45 minutes or less each', makes: ['Two labelled sketches', 'A comparison table', 'A build plan for your team'],
    scenario: 'The panel moves only a few millimetres. Your design must turn that small push into a spinning motor or a moving magnet.',
    screens: [
      { id: 'ideas', label: 'Ideas', title: 'Try three ideas', task: 'Step on each one. Watch what moves.' },
      { id: 'sketch', label: 'Sketch', title: 'Draw two designs', task: 'Draw on paper. Then write how each design works.' },
      { id: 'pick', label: 'Compare', title: 'Compare and choose', task: 'Give each design a score. Then choose one.' },
      { id: 'plan', label: 'Plan', title: 'Plan the build', task: 'Check your parts and share the jobs.' },
      { id: 'save', label: 'Save', title: 'Save your work', task: 'Read your work one more time. Then save it.' }
    ],
    doneWhen: [{ id: 'ideas', text: 'I tried all three ideas' }, { id: 'sketch', text: 'I drew and explained two designs' }, { id: 'pick', text: 'I compared them and chose one' }, { id: 'plan', text: 'We checked the parts and shared the jobs' }],
    left: { ideas: 'try all three ideas', sketch: 'explain two different designs and draw them', pick: 'score both designs and choose one', plan: 'check every part and share every job' },
    next: 'Take your design and your parts to stage 5. It is time to build.',
    rubric: ['Choice based on reasons', 'Compares two designs with the same questions before choosing.'],
    check: ['The panel moves 5 mm. How can a lever help?', ['It makes more energy', 'It stops the spring', 'It turns a small movement into a bigger one'], 2, 'A lever makes the movement bigger but the push smaller. The energy stays the same.']
  },
  prototype: {
    no: 5, name: 'Prototype', question: 'Can we build a floor that works and counts its own steps?',
    title: 'Build a floor that works', goal: 'Build your tile for the new campus. Add a micro:bit that counts every step.',
    time: '4 missions, 45 minutes or less each', makes: ['A working floor tile', 'A micro:bit step counter', 'A count of 20 real steps'],
    scenario: 'This is the real thing: one tile, strong enough to stand on. Use the circuit you tested in stage 1.',
    screens: [
      { id: 'build', label: 'Build', title: 'Build your floor tile', task: 'Do one step, then check it. Work with your coach.' },
      { id: 'code', label: 'Code', title: 'Make the micro:bit count', task: 'Put the code in order. Then try it on screen.' },
      { id: 'count', label: 'Check', title: 'Check the counter', task: 'Take 20 steps. Does the micro:bit say 20?' },
      { id: 'save', label: 'Save', title: 'Save your work', task: 'Add a photo or video link of your floor. Then save it.' }
    ],
    doneWhen: [{ id: 'build', text: 'We built the real tile and our coach checked it' }, { id: 'code', text: 'The code is in the right order' }, { id: 'count', text: 'The real floor counted 20 steps, with 2 or fewer mistakes' }],
    left: { build: 'finish the real build with your coach', code: 'put the code in order', count: 'count 20 steps on the real floor' },
    next: 'Take your working floor to stage 6. There you will test it against your design rules.',
    rubric: ['Working prototype', 'The real tile moves, stores energy and counts steps safely.'],
    check: ['Where does the micro:bit get its power?', ['From the floor’s motor', 'From its own battery box', 'From a wall socket'], 1, 'The motor voltage jumps up and down. It could damage the micro:bit, so keep them apart.']
  },
  test: {
    no: 6, name: 'Test', question: 'Does our floor follow our design rules?',
    title: 'Test it, improve it, test again', goal: 'Measure your floor three times, change one thing, and measure again.',
    time: '3 missions, 45 minutes or less each', makes: ['Three readings before and after', 'One improvement with proof', 'A check of every design rule'],
    scenario: 'Engineers do not say “it works”. They show numbers. A result that is “not yet” is useful too.',
    screens: [
      { id: 'first', label: 'Test', title: 'Test your floor', task: `Start at 0 V. Take 20 steps. Write the voltage. Do this three times.` },
      { id: 'improve', label: 'Improve', title: 'Improve one thing', task: 'Choose only one change, so you know what made the difference.' },
      { id: 'again', label: 'Retest', title: 'Test again', task: 'Do the same test: 0 V, 20 steps, three times.' },
      { id: 'rules', label: 'Check', title: 'Check your design rules', task: 'Look at each rule from stage 3. Did you meet it?' },
      { id: 'save', label: 'Save', title: 'Save your work', task: 'Read your work one more time. Then save it.' }
    ],
    doneWhen: [{ id: 'first', text: 'I measured the real floor three times' }, { id: 'improve', text: 'I changed one thing and made a prediction' }, { id: 'again', text: 'I measured it again in the same way' }, { id: 'rules', text: 'I checked every design rule' }],
    left: { first: 'measure the real floor three times', improve: 'choose one change and make a prediction', again: 'measure the real floor three more times', rules: 'check every rule on the real floor' },
    next: 'Take your floor and your results to stage 7. Show them to the building team.',
    rubric: ['Honest testing', 'Changes one thing, repeats the test and reports what really happened.'],
    check: ['You change the spring and the gear together. The voltage goes up. What do you know?', ['The spring helped', 'The gear helped', 'Something helped, but not which one'], 2, 'Change one thing at a time. Then you know what made the difference.']
  },
  share: {
    no: 7, name: 'Pitch', question: 'Should our new campus have this floor?',
    title: 'Show it to the building team', goal: 'Give a 3-minute talk with your working floor, real numbers and an honest answer.',
    time: '2 missions, 45 minutes or less each', makes: ['A 3-minute talk', 'A live demo with a backup plan', 'Honest answers to hard questions'],
    scenario: 'The building team has three minutes. Show them your floor, your proof, and what you would do next.',
    screens: [
      { id: 'story', label: 'Talk', title: 'Write your 3-minute talk', task: 'Your facts are here already. Add one sentence of your own to each part.' },
      { id: 'demo', label: 'Demo', title: 'Get your demo ready', task: 'Check each thing before people arrive.' },
      { id: 'answers', label: 'Questions', title: 'Answer hard questions', task: 'Choose the most honest answer.' },
      { id: 'practise', label: 'Practise', title: 'Practise with a clock', task: 'Say your talk out loud. Aim for 3 minutes.' },
      { id: 'save', label: 'Save', title: 'Save your project', task: 'This is your whole project. Read it, then save it.' }
    ],
    doneWhen: [{ id: 'story', text: 'I wrote all six parts of my talk' }, { id: 'demo', text: 'My demo and my backup plan are ready' }, { id: 'answers', text: 'I can answer three hard questions' }, { id: 'practise', text: 'I practised for 2 to 3 minutes' }],
    left: { story: 'write one sentence for each part', demo: 'check every item', answers: 'find the honest answer to each question', practise: 'practise one talk of 2 to 3 minutes' },
    next: 'You learned, asked, planned, built, tested and presented. That is real engineering.',
    rubric: ['Honest, clear pitch', 'Shows the working floor, uses measured numbers and says what it cannot do.'],
    check: ['A visitor asks: “Can this floor power the school?” What do you say?', ['Yes, if many people walk', 'No. It can light a small LED and count steps', 'I do not know'], 1, 'People trust engineers who say clearly what their design can and cannot do.']
  }
};
export const CAMPUS_IDS = Object.keys(CAMPUS_STAGES);

export const WHO = ['Student', 'Teacher', 'Cleaner', 'Visitor', 'Wheelchair user', 'Young child', 'Someone else'];
export const ASK = ['Where do you walk most on a school day?', 'When is it crowded?', 'What makes a floor feel unsafe to you?', 'What should happen when you step on our floor?'];
export const PLACES = [{ id: 'p1', name: 'Canteen door' }, { id: 'p2', name: 'Main stairs' }, { id: 'p3', name: 'Library door' }, { id: 'p4', name: 'Main gate' }];
export const TIMES = [{ id: 'morning', label: 'Morning' }, { id: 'lunch', label: 'Lunch' }, { id: 'home', label: 'Going home' }];
export const SAFE_CHECKS = [
  { id: 'flat', text: 'Is it flat, with no stairs or ramp?', no: 'A moving panel on stairs or a ramp can make people fall. Choose another place.' },
  { id: 'dry', text: 'Is it dry, even when it rains?', no: 'Water and electricity do not mix. Choose a dry place.' },
  { id: 'round', text: 'Can people walk or roll past it?', no: 'Some people cannot use a moving floor. They need space to go around it.' }
];

export const JOBS = [
  { id: 'flash', name: 'Flash a small LED', detail: 'for half a second' },
  { id: 'glow', name: 'Light a small LED', detail: 'for 2 seconds' },
  { id: 'phone', name: 'Charge a phone', detail: 'from empty to full' },
  { id: 'room', name: 'Light a classroom', detail: 'one 10 W lamp for 1 hour' }
];
export const PART_QUESTIONS = {
  rectifier: { prompt: 'The motor turns one way, then back. Why do we need four diodes?', options: [
    { text: 'To make the voltage higher', why: 'Diodes use up a little voltage. They never add any.' },
    { text: 'To send the electricity one way only', right: true, why: 'Yes. Then both directions of the motor fill the capacitor.' },
    { text: 'To store the electricity', why: 'Storing is the job of the capacitor.' }] },
  capacitor: { prompt: 'Each step gives a tiny amount of energy. Why do we need a capacitor?', options: [
    { text: 'It collects many small steps', right: true, why: 'Yes. Then it can use them together for one flash.' },
    { text: 'It makes more energy', why: 'Nothing in the circuit makes more energy. It only stores what the step gave.' },
    { text: 'It slows the motor down', why: 'That is not why we use it. Think about where the energy waits.' }] },
  clamp: { prompt: 'Why does our circuit have a clamp (the Zener diode)?', options: [
    { text: 'To hold the wires still', why: 'It sounds like a clip, but this clamp is an electronic part.' },
    { text: 'To light the LED', why: 'The LED makes the light. Think about safety.' },
    { text: 'To stop the voltage getting too high', right: true, why: 'Yes. It holds the capacitor near 5 V, far below our 12 V limit.' }] }
};

export const IDEAS = {
  gear: { name: 'Gear', line: 'The panel pushes a toothed bar. The bar spins a gear and a motor.', good: 'You know this one from stage 1.', hard: 'The teeth must fit well.' },
  lever: { name: 'Lever', line: 'The panel pushes the short side. The long side moves much more.', good: 'A tiny push makes a big movement.', hard: 'The long side needs space.' },
  spring: { name: 'Spring and magnet', line: 'A magnet sits on a spring inside a coil. It bounces after every step.', good: 'Few parts can break.', hard: 'You must wind the coil yourself.' }
};
export const SCORE = [{ id: 'move', text: 'Gives a fast movement' }, { id: 'safe', text: 'Moves 5 mm or less' }, { id: 'easy', text: 'Easy to build' }, { id: 'cheap', text: 'We have the parts' }];
export const PARTS_LIST = [
  { id: 'boards', name: 'Two boards, about 30 × 30 cm' }, { id: 'springs', name: 'Four springs or firm foam' }, { id: 'stops', name: 'Four hard stops' },
  { id: 'motor', name: 'DC gear motor, or magnet and coil wire' }, { id: 'circuit', name: 'Our circuit from stage 1' }, { id: 'foil', name: 'Kitchen foil and tape' },
  { id: 'microbit', name: 'micro:bit and battery box' }, { id: 'meter', name: 'Multimeter' }
];
export const ROLES = [{ id: 'builder', name: 'Builder', line: 'boards, springs and moving parts' }, { id: 'electric', name: 'Electrician', line: 'wires and circuit, with the coach' }, { id: 'coder', name: 'Coder', line: 'micro:bit step counter' }, { id: 'recorder', name: 'Recorder', line: 'photos, readings and safety list' }];

const MOVE = {
  gear: { do: 'Join the toothed bar to the panel. Let it turn the motor gear.', see: 'Press the panel. The motor turns both ways.', fix: 'If the gear slips, move the motor closer.' },
  lever: { do: 'Put the short side under the panel. Join the long side to the motor.', see: 'A small press moves the long side a lot.', fix: 'If it bends, use a stiffer stick.' },
  spring: { do: 'Hang the magnet on its spring, inside the coil.', see: 'Press and let go. The magnet bounces and does not touch the coil.', fix: 'If it touches, move the coil to the middle.' }
};
/** One instruction each, 15 words or fewer (tested). `move` depends on the design the team chose. */
export const tileSteps = (idea, travelMm) => [
  { id: 'frame', title: 'Make the two boards', part: 'panel', do: 'Mark two boards, 30 by 30 cm. An adult cuts them.', see: 'The boards are the same size. The edges are smooth.', fix: 'If the edges are rough, sand them.' },
  { id: 'springs', title: 'Add springs and stops', part: 'spring', do: `Add springs and hard stops. The panel may move only ${travelMm} mm.`, see: 'It moves down, stops, and comes back up.', fix: 'If it moves too far, make the stops taller.' },
  { id: 'move', title: `Add your ${IDEAS[idea].name.toLowerCase()}`, part: 'gear', ...MOVE[idea] },
  { id: 'circuit', title: 'Add the circuit', part: 'rectifier', do: 'Fix your stage 1 circuit to the base. Your coach checks it.', see: 'Press a few times. The voltage climbs and stays below about 5 V.', fix: 'If it stays at zero, check each join. Stop if a part feels hot.' },
  { id: 'switch', title: 'Make the foil switch', part: 'panel', do: 'Stick foil under the panel and on the base. They touch when pressed.', see: 'The meter beeps when you press and stops when you let go.', fix: 'If it always beeps, add a little space between the foils.' },
  { id: 'microbit', title: 'Connect the micro:bit', part: 'microbit', do: 'Join one foil to pin 0. Join the other foil to GND.', see: 'The micro:bit has its own battery. No motor wire touches it.', fix: 'If it does not turn on, check the battery box.' },
  { id: 'cover', title: 'Make it safe to walk on', part: 'step', do: 'Tape down every wire. Add a top that is not slippery.', see: 'No wire can catch a foot. Nothing slides.', fix: 'If a wire shows, tape it again.' },
  { id: 'coach', title: 'Ask your coach to check', part: 'step', do: 'Show your coach. Stand on it only when they say yes.', see: 'Your coach says it is safe. The panel holds you and springs back.', fix: 'If it cracks or tips, step off and fix the frame.' }
];

export const CODE_LINES = [
  { id: 'zero', text: 'Start with steps = 0' }, { id: 'press', text: 'If the foil switch closes…' }, { id: 'add', text: '…add 1 to steps' }, { id: 'lift', text: 'Wait until the foot lifts' }
];
export const CODE_START = ['add', 'lift', 'zero', 'press'];
export const PYTHON = `from microbit import *

steps = 0
while True:
    if pin0.is_touched():
        steps = steps + 1
        while pin0.is_touched():
            sleep(20)
        sleep(50)
    if button_a.was_pressed():
        display.scroll(steps)`;

export const CHANGES = [
  { id: 'gear', text: 'Make the motor turn faster' }, { id: 'rail', text: 'Stop the panel rubbing or tipping' },
  { id: 'spring', text: 'Change the springs' }, { id: 'wires', text: 'Fix loose wires and joins' }
];
export const GUESSES = [{ id: 'up', text: 'The voltage will go up' }, { id: 'same', text: 'It will stay the same' }, { id: 'down', text: 'The voltage will go down' }];

export const STORY = [
  { id: 'need', title: 'The people', secs: 30, start: 'We talked to people and learned that ' },
  { id: 'place', title: 'The place', secs: 30, start: 'We chose this place because ' },
  { id: 'how', title: 'How it works', secs: 30, start: 'When you step on the floor, ' },
  { id: 'demo', title: 'Live demo', secs: 30, start: 'Now watch what happens when ' },
  { id: 'proof', title: 'Our proof', secs: 30, start: 'Our tests show that ' },
  { id: 'honest', title: 'The honest answer', secs: 30, start: 'Our floor cannot ' }
];
export const DEMO = [
  { id: 'works', text: 'The floor works today. We tried it 5 times.' }, { id: 'battery', text: 'The micro:bit has a new battery.' }, { id: 'zero', text: 'The capacitor is at 0 V, so people can see it fill.' },
  { id: 'safe', text: 'Wires are taped down and our coach is there.' }, { id: 'backup', text: 'We have a short video in case something breaks.' }
];
export const PANEL_QUESTIONS = {
  power: { prompt: '“Can this floor power the whole campus?”', options: [
    { text: 'Yes, if enough people walk on it', why: 'Look at stage 3 again. Even a phone needs millions of steps on our floor.' },
    { text: 'No. It can light a small LED and count steps.', right: true, why: 'Yes. A clear, true answer builds trust.' },
    { text: 'That is a secret', why: 'The building team needs the truth to decide.' }] },
  measured: { prompt: '“Where do your numbers come from?”', options: [
    { text: 'From the internet', why: 'Your own tests are stronger. Show them.' },
    { text: 'We think they are right', why: 'A feeling is not evidence. Point to your table.' },
    { text: 'We say which we measured and which we calculated', right: true, why: 'Yes. Then people can check your work.' }] },
  worth: { prompt: '“So why should we put it in the new campus?”', options: [
    { text: 'It counts steps and teaches people about energy', right: true, why: 'Yes. That is useful. Show your real test results to prove it.' },
    { text: 'It will make our electricity bill zero', why: 'Your own numbers show that it cannot.' },
    { text: 'Because we already built it', why: 'That is not a reason for the people who will use it.' }] }
};

/** A question, a clue, then an example about something else. They work with no internet. */
export const CAMPUS_HINTS = {
  people: ['Who walks there every day but is easy to forget?', 'Ask “why?” after the first answer. Write their words, not yours.', 'Example for a bus stop: “I use a stick. Loose tiles scare me.” Need: a floor that feels steady.'],
  count: ['When is this place busy, and when is it quiet?', 'Count the same way each time: 5 minutes, one line on the floor.', 'Example: a shop door had 60 people in 5 minutes. 60 ÷ 5 = 12 people each minute.'],
  place: ['Is the busiest place also the safest place?', 'Look at your interview notes. Who would find this place hard?', 'Example: a team chose the lift lobby, not the stairs. It had fewer steps, but it was flat.'],
  power: ['Is the job tiny, or does it run for a long time?', 'Look at the number of steps. Could your place get that many in one day?', 'Example: one job needs 10 mJ. Each step stores 0.5 mJ. 10 ÷ 0.5 = 20 steps.'],
  parts: ['What does the motor do when the panel goes down, and when it comes up?', 'Follow the energy: motor, diodes, capacitor, LED.', 'Example: a water tank collects small drops. Then you can use them together.'],
  spec: ['How could a friend test this rule?', 'A good rule has a number and a unit.', 'Example for a chair: “It holds 100 kg for 1 minute.” You can test that.'],
  ideas: ['Which part moves the most?', 'Compare how far the panel moves with how far the other part moves.', 'Example: a seesaw with one long side. Push the short side a little, and the long side goes high.'],
  sketch: ['Can someone else build it from your drawing?', 'Draw an arrow for each thing that moves. Then name each part.', 'Example for a bell: “My finger pushes the button. The button pulls a hammer. The hammer hits the bell.”'],
  pick: ['Which question matters most for your place?', 'A high score is good. A safe design is a must.', 'Example: bag A scored 9 and bag B scored 10. Bag B was chosen, and the team said why.'],
  plan: ['What can you not start without?', 'Find the missing parts today. Some take a week to arrive.', 'Example: a team waited for wheels, so they built the box first.'],
  build: ['Which part did you add last?', 'Look at the picture. Check one join at a time.', 'Example: a lamp did not work. The team checked the battery, then the wire, then the bulb.'],
  code: ['What should happen only once?', 'One footstep must add only 1. What stops it adding again and again?', 'Example: a door counter starts at 0, waits for the door to open, adds 1, then waits for it to close.'],
  count20: ['Did it count too many, or too few?', 'Too many: the foils may bounce. Too few: the foils may not touch.', 'Example: a door counter said 24 for 20 people. The sensor was loose, so they fixed it.'],
  first: ['Did every test start at 0 V?', 'Use the same person, the same shoes and the same 20 steps.', 'Example: three readings of 1.1, 1.3 and 1.2 V. Add them and divide by 3: 1.2 V.'],
  improve: ['Where is energy being lost: rubbing, slipping or loose wires?', 'Watch and listen while a friend steps. What sounds wrong?', 'Example: a toy car was slow. The team cleaned only the wheels, then tested again.'],
  again: ['What must stay the same as the first test?', 'Change nothing else. Use the same person and 20 steps.', 'Example: before 1.2 V, after 1.5 V. The change is 0.3 V.'],
  rules: ['Which rule is the hardest to meet?', '“Not yet” is an honest answer. Say what you would change next.', 'Example: “Our chair holds 80 kg, not 100 kg yet. Next we will use thicker legs.”'],
  story: ['What is the one thing they must remember?', 'Use one number in the proof part. Say if you measured it.', 'Example for a water filter: “We measured 2 litres in 10 minutes. It cannot clean sea water.”'],
  demo: ['What could go wrong, and what will you do then?', 'Put the floor where everyone can see it.', 'Example: a team’s robot stopped. They showed their video and kept talking.'],
  answers: ['Which answer could you prove with your table?', 'Look for the answer that says what you can and cannot do.', 'Example: “Our filter cleans tap water. We did not test river water.”'],
  practise: ['Which part took too long?', 'Six parts, 30 seconds each. Cut words, not the demo.', 'Example: a team read from paper for 5 minutes. With six cards, they took 3.']
};

export const CAMPUS_WORDS = [
  { en: 'campus', th: 'วิทยาเขต', note: 'all the school land and buildings' }, { en: 'interview', th: 'สัมภาษณ์', note: 'ask someone questions' }, { en: 'footstep', th: 'ก้าวเท้า' },
  { en: 'average', th: 'ค่าเฉลี่ย', note: 'add them, then divide' }, { en: 'design rule', th: 'ข้อกำหนดการออกแบบ', note: 'something your floor must do' }, { en: 'prototype', th: 'ต้นแบบ', note: 'a first model that works' },
  { en: 'lever', th: 'คาน' }, { en: 'gear', th: 'เฟือง' }, { en: 'spring', th: 'สปริง' }, { en: 'voltage', th: 'แรงดันไฟฟ้า', note: 'measured in volts (V)' }, { en: 'improve', th: 'ปรับปรุง', note: 'make better' }, { en: 'evidence', th: 'หลักฐาน', note: 'facts that support your answer' }
];
