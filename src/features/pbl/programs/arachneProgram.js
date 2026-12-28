/**
 * Project Arachne: Engineering the Sesame Quadruped (ages 15-18, 10 weeks).
 *
 * Written from the Project Arachne handover (October 2026): five milestones,
 * teams of one to four, five checkpoints and the 30/25/25/20 rubric. The
 * handover names an Arduino; the school's controller is the BBC micro:bit, so
 * the robot here is a micro:bit V2 with a separate 16-channel servo driver.
 *
 * It ships as a DRAFT. Learners cannot open it until an educator has reviewed
 * it and `status` is changed to 'published'. Stage ids match the outline in
 * content/programCatalogue.js, so existing offerings point at the right stage.
 *
 * Checkpoints are coach inspections, not app locks. The lock used by Solar
 * Motion needs an enrolment record and a coach link that the app does not give
 * every class yet, so using it here could leave learners stuck.
 */
import robotCover from '../../skyline/art/robot.webp?url&no-inline';

export const ARACHNE_PROGRAM_ID = 'project-arachne';

const DRIVING_QUESTION = 'How can we design and modify a quadruped robot to navigate diverse and challenging terrains?';

export const ARACHNE_ROLES = [
  { id: 'gait', title: 'Lead Biomimicry & Gait Analyst', rotateWeeks: 'Swap at each stage', summary: 'Studies how animals walk, draws the support triangles and owns the gait plan.' },
  { id: 'power', title: 'Hardware & Power Systems Architect', rotateWeeks: 'Swap at each stage', summary: 'Owns the wiring diagram, the power budget and the power-on checklist.' },
  { id: 'cad', title: 'Terrain Adaptation & CAD Fabricator', rotateWeeks: 'Swap at each stage', summary: 'Designs the feet in Tinkercad or Blender, and tests grip and fit.' },
  { id: 'pilot', title: 'Test Pilot & Gauntlet Defence Lead', rotateWeeks: 'Swap at each stage', summary: 'Runs fair tests, keeps the test log and leads the defence.' }
];

export const ARACHNE_TEAM_POLICY =
  'Working alone: you hold all four roles, one at a time, with fewer trials and no peer score. You are marked on the same criteria and lose nothing for being solo. Working in a pair: one of you leads hardware and CAD, the other leads gait, testing and defence. In a team of three or four, everyone has a role, and everyone must be able to explain the whole robot.';

export const ARACHNE_RUBRIC = {
  scale: [
    { score: 1, label: 'Emerging' },
    { score: 2, label: 'Developing' },
    { score: 3, label: 'Proficient' },
    { score: 4, label: 'Exemplary' }
  ],
  scoringNote: 'Each criterion is marked on its own evidence. A robot that falls over can still reach Exemplary if the testing and reasoning are strong. Uploading a file is not evidence of understanding by itself.',
  criteria: [
    {
      id: 'kinematics', name: 'Biomimetic Kinematics & Stability Analysis (30%, HS-ETS1-2)', weight: 30,
      levels: [
        'Describes how an animal walks, but does not connect it to the robot.',
        'Draws support triangles for some steps. The centre of mass is guessed, or units are missing.',
        'Plans a full crawl gait with a support triangle, centre of mass and stability margin in millimetres for every step.',
        'Also compares the plan with the measured gait, explains the differences and uses them to choose a better gait.'
      ]
    },
    {
      id: 'power', name: 'Electrical & Power Systems Architecture (25%, HS-PS3-3)', weight: 25,
      levels: [
        'Lists parts without showing how energy reaches the servos.',
        'Draws the main connections. The power budget is incomplete, or misses the case where servos stall.',
        'Wiring diagram and power budget are correct, servo power is separate from the micro:bit, and the power-on checklist is complete.',
        'Also measures real current or battery use, compares it with the budget and changes the design because of it.'
      ]
    },
    {
      id: 'terrain', name: 'Terrain Adaptation & 3D Prototyping (25%, HS-ETS1-2)', weight: 25,
      levels: [
        'Makes a foot, but does not say which terrain problem it solves.',
        'Foot is aimed at one terrain and tested once. Dimensions or versions are missing.',
        'Foot is modelled with dimensions, tested against the original in repeated fair trials, and changed because of the results.',
        'Also explains the trade-offs (grip, weight, height, print time) and shows where the design stops working.'
      ]
    },
    {
      id: 'gauntlet', name: 'Grand Gauntlet Demonstration & Defense (20%, HS-ETS1-2)', weight: 20,
      levels: [
        'Shows the robot without evidence, or cannot explain its own part of the work.',
        'Shows results and answers simple questions, with gaps between claims and data.',
        'Runs the course by the rules, reports every run including failures, and defends decisions with data.',
        'Also answers unseen questions about the whole robot and proposes a realistic next version.'
      ]
    }
  ]
};

const AI_RULE = 'Only a person who has inspected the work can approve this. Spark AI cannot.';

const DRIVER_CODE = `from microbit import *

ADDR = 0x40                 # check the address in your board's manual

def driver_on():
    i2c.write(ADDR, bytes([0x00, 0x10]))   # sleep, so the speed can be set
    i2c.write(ADDR, bytes([0xFE, 121]))    # 50 pulses every second
    i2c.write(ADDR, bytes([0x00, 0x20]))   # wake up
    sleep(5)

def pulse(channel, us):
    us = max(1000, min(2000, us))          # safe range while you are learning
    count = us * 4096 // 20000
    i2c.write(ADDR, bytes([6 + 4 * channel, 0, 0, count % 256, count // 256]))

def off(channel):
    i2c.write(ADDR, bytes([6 + 4 * channel, 0, 0, 0, 16]))

driver_on()
pulse(0, 1500)              # one servo goes to its middle position
sleep(1000)
off(0)`;

const CRAWL_CODE = `# Add this under driver_on(), pulse() and off() from Stage 2.
# Legs: 0 front left, 1 front right, 2 rear left, 3 rear right
HIP = [0, 1, 2, 3]          # driver channels for the hips
FOOT = [4, 5, 6, 7]         # driver channels for the feet
SIDE = [1, -1, 1, -1]       # right-side servos are mirrored
ORDER = [3, 1, 2, 0]        # one leg at a time
SWING = 150
LIFT = 200
hip = [150, -50, 50, -150]  # start with the legs spread out

def set_hip(leg, offset):
    hip[leg] = offset
    pulse(HIP[leg], 1500 + SIDE[leg] * offset)

def crawl_step():
    for leg in ORDER:
        pulse(FOOT[leg], 1500 + SIDE[leg] * LIFT)   # lift one foot
        sleep(120)
        set_hip(leg, SWING)                         # swing it forward
        sleep(120)
        pulse(FOOT[leg], 1500)                      # put it down
        sleep(120)
        for other in range(4):                      # the other three push
            if other != leg:
                set_hip(other, hip[other] - 100)
        sleep(120)

def tipped():
    return abs(accelerometer.get_x()) > 700 or abs(accelerometer.get_y()) > 700

driver_on()
for leg in range(4):
    set_hip(leg, hip[leg])
    pulse(FOOT[leg], 1500)

while True:
    if button_a.is_pressed() and not tipped():
        crawl_step()
    if button_b.is_pressed() or tipped():
        for channel in range(8):
            off(channel)
    sleep(20)`;

export const ARACHNE_CODE = { driver: DRIVER_CODE, crawl: CRAWL_CODE };

const session = (sessionNumber, week, title, learningGoal, activities, kind, prompt, targetCompetencies, reflectionPrompt, teacherTips) => ({
  sessionNumber, week, title, minutes: 90, durationMin: 90, learningGoal, activities,
  evidenceToCollect: { kind, prompt, targetCompetencies }, reflectionPrompt, teacherTips
});

export const ARACHNE_STAGES = [
  {
    id: 'phase-1', stageNumber: 1, weeks: [1, 2], portfolioPhaseId: 'explore',
    title: 'The Mechanics of Biomimicry',
    strap: 'Weeks 1–2 · Gaits, balance and a plan for walking',
    question: 'How do animals with many legs cross ground that stops wheels?',
    goal: 'Study how spiders and four-legged animals stay balanced, then plan a walk for your robot that never lets it tip.',
    intro: 'After an earthquake, rescue robots meet loose bricks, sand and broken stairs. Wheels get stuck there. Spiders do not. You will find out why, then turn what you learn into a walking plan for a robot with four legs and eight motors.',
    learn: [
      'What a gait is, and how a crawl differs from a trot.',
      'Why a robot that moves slowly must keep its centre of mass above the triangle made by its feet.',
      'How to measure a stability margin in millimetres.'
    ],
    materials: [
      'A phone or laptop that can play video slowly.',
      'Card, four straws or skewers with blunt ends, tape, a coin, string and a small weight.',
      'Squared paper and a ruler marked in millimetres.',
      'No kit today? Everything in this stage can be done with paper and card.'
    ],
    miniLesson: {
      title: 'Three feet down, one foot moving',
      html: '<p>A <strong>gait</strong> is the order in which legs lift and land. A spider often moves four of its eight legs together while the other four hold it up, then swaps. A robot with four legs has fewer to spare. In a <strong>crawl</strong> it lifts one foot at a time, so three feet stay down. In a <strong>trot</strong> it moves two diagonal feet together: faster, but it balances on a line and has to catch itself.</p><p>Join the feet that are on the ground and you get the <strong>support polygon</strong>. If the centre of mass is above the inside of that shape, a slow robot stays up. The shortest distance from the centre of mass to an edge is the <strong>stability margin</strong>. Bigger is safer. Zero means about to tip.</p>'
    },
    worked: 'Feet are at (60, 45), (60, −45), (−60, 45) and (−60, −45) mm, measured from the middle of the body. Lift the front right foot, at (60, −45). The remaining triangle has an edge from (60, 45) to (−60, −45), and that edge passes exactly through (0, 0). The margin is 0 mm, so the robot is about to tip! Now lean the body 10 mm back and 10 mm left, away from the lifted foot. The distance from (−10, 10) to that edge is |45 × (−10) − 60 × 10| ÷ 75 = 14 mm. Leaning first is what makes the crawl safe.',
    table: {
      headers: ['Gait', 'Feet on the ground', 'Speed', 'Good for'],
      rows: [
        ['Crawl', '3 or 4', 'Slow', 'Loose or uneven ground'],
        ['Trot', '2, on a diagonal', 'Faster', 'Firm, flat ground'],
        ['Standing', '4', 'None', 'Checking the wiring and servo positions']
      ]
    },
    your: 'Draw all four support triangles for your own robot, one for each lifted foot. Mark the centre of mass, choose how far to lean, and write the margin for each step.',
    support: 'Use the printed grid with the feet already marked. Measure the margin with a ruler instead of calculating it.',
    stretch: 'Work out the smallest lean that gives a 10 mm margin in every step. Then explain what happens to the margin when the robot stands on a 15° slope.',
    misconceptions: [
      '"More legs always means faster." Extra legs mostly buy stability. Speed comes from step length and steps per second.',
      '"If it balances standing still, it will balance walking." Lifting one foot changes the support shape completely.',
      '"Copying an animal means looking like it." Biomimicry copies how something works, not how it looks.'
    ],
    checkpoint: {
      title: 'Checkpoint 1: Gait plan review',
      requirement: 'Your coach looks at your four support triangles and asks you to explain one of them before you move on to hardware.',
      items: [
        'All four support triangles are drawn, with units.',
        'The centre of mass and the margin are marked on each one.',
        'Our Need to Know list has at least three open questions.',
        'Everyone on the team can explain one triangle without notes.'
      ]
    },
    template: 'Animal studied and what we borrowed · Four support triangles with margins (mm) · Gait order · Three things we still need to find out · Roles, or solo plan',
    competencies: ['ctps-01', 'ctps-02', 'sdl-05', 'lc-04'], stretchCompetencies: ['ct-11'],
    sessions: [
      session(1, 1, 'Where wheels give up', 'Define the rescue problem and start an inquiry board for the project.', [
        '0–15 min: Push a toy car and walk your fingers over a tray of rubble. Note exactly where each one gets stuck.',
        '15–35 min: Read about one real search and rescue robot. Write down what the ground was like and what stopped it.',
        '35–60 min: Start your board with three columns: What We Know, Need to Know, Action Steps.',
        '60–80 min: Choose solo, pair or team, and agree roles. Solo learners write a short weekly plan instead.',
        '80–90 min: Pick the one question you most need answered this week.'
      ], 'note', 'Photo or copy of your inquiry board, with roles or your solo plan.', ['sdl-05', 'lc-04'], 'Which kind of ground do you think will be hardest for your robot, and why?', 'Keep the disaster context factual and calm. Some learners may have lived through a flood or an earthquake, so offer a different context, such as inspecting farms or caves, without asking why.'),
      session(2, 1, 'Slow the spider down', 'Collect evidence about how animals move their legs.', [
        '0–10 min: Predict which legs of a spider move together.',
        '10–45 min: Watch a spider and a walking dog, cat or lizard in slow motion. For ten moments, record which feet are down.',
        '45–65 min: Make a gait chart: one row for each leg, shaded when that foot is on the ground.',
        '65–80 min: Work out the share of time each foot is down. This is the duty factor.',
        '80–90 min: Move one card from Need to Know to What We Know, and write the evidence on it.'
      ], 'data', 'Two gait charts with the duty factor worked out for at least one leg.', ['ctps-01', 'ctps-02'], 'What did slow motion show you that you missed at normal speed?', 'Use recorded video, not live animals. Offer lizards or beetles to anyone who is afraid of spiders.'),
      session(3, 2, 'Find the tipping point', 'Measure how balance changes when one foot lifts.', [
        '0–15 min: Mini-lesson on support shapes and the worked example.',
        '15–40 min: Build a card robot with four straw legs. Find its centre of mass by hanging it from two points on a string.',
        '40–65 min: Remove one leg at a time. Tape a coin on the body until it stands on three legs, and measure how far the centre of mass moved.',
        '65–80 min: Compare your measurement with a calculated margin.',
        '80–90 min: Write one rule your robot must follow before it lifts a foot.'
      ], 'data', 'Table with the lifted leg, lean distance and margin in millimetres.', ['ctps-02', 'ctps-01'], 'How close was your calculation to what the card robot did?', 'If the card body bends, the results drift. Double the card or use foam board.'),
      session(4, 2, 'Draw the walk', 'Turn your evidence into a gait plan and pass Checkpoint 1.', [
        '0–20 min: Choose a lifting order for the four legs and draw all four support triangles.',
        '20–45 min: Add the lean before each lift, and the margin after it.',
        '45–60 min: Walk the plan with four people as the four feet, or with coins on a grid if you are solo.',
        '60–80 min: Checkpoint 1 with your coach. Fix one thing while you wait.',
        '80–90 min: Self-assess against the first rubric row and set a goal for Stage 2.'
      ], 'design', 'Your gait plan with four support triangles, margins and the lifting order.', ['ctps-02', 'lc-04'], 'What did you change after acting out the walk?', 'Ask each learner about a triangle they did not draw. That shows quickly who understands it.')
    ],
    quiz: [
      { id: 'ar-q1-1', prompt: 'A slow robot has three feet on the ground. When does it start to tip?', options: ['When its centre of mass moves outside the triangle made by the three feet', 'When it lifts any foot', 'When its legs are different colours'], answers: [0], explanation: 'It stays up while the centre of mass is above the support triangle.' },
      { id: 'ar-q1-2', prompt: 'Your stability margin is 0 mm just before a step. What should the robot do first?', options: ['Step faster', 'Lean away from the foot it is about to lift', 'Lift two feet'], answers: [1], explanation: 'Leaning moves the centre of mass inside the new triangle, so the margin grows.' },
      { id: 'ar-q1-3', prompt: 'Which gait keeps three feet on the ground?', options: ['Trot', 'Crawl', 'Jump'], answers: [1], explanation: 'A crawl lifts one foot at a time.' }
    ],
    ai: ['Quiz me on support triangles before my checkpoint.', 'Here is my gait order. Which step looks riskiest, and what should I check?', 'Help me turn a vague question into one I can test.'],
    coachCue: 'Listen for "centre of mass above the support shape". If learners say only "it needs balance", go back to the card robot.'
  },
  {
    id: 'phase-2', stageNumber: 2, weeks: [3, 4], portfolioPhaseId: 'define',
    title: 'Hardware & Systems Architecture',
    strap: 'Weeks 3–4 · Forces, power and the first movement',
    question: 'How do eight motors get enough energy without harming the brain that controls them?',
    goal: 'Work out the force and power your robot needs, design a safe power system, and move your first servo with a micro:bit.',
    intro: 'Your robot has a brain and eight muscles. The brain is a micro:bit, which runs on very little power. The muscles are servos, and together they need far more than the micro:bit can give. In this stage you design the system that keeps both of them working.',
    learn: [
      'How to check that a servo is strong enough to hold the robot up.',
      'How to make a power budget with P = V × I, including the worst case.',
      'Why the servos need their own supply, and why both supplies must share a ground.'
    ],
    materials: [
      'BBC micro:bit V2 and a USB cable.',
      'A 16-channel servo driver board that works with the micro:bit and has its own power input.',
      'Eight 180° metal-gear micro servos (MG90S size). Buy two spares.',
      'A regulated 5 V supply rated for at least 3 A, with a switch. Your coach chooses and checks it.',
      'No kit today? Do the calculations and the Robot Lab missions, and mark your results "Model, not measured".'
    ],
    miniLesson: {
      title: 'Two power paths, one ground',
      html: '<p>The micro:bit V2 can give about 270 mA to things plugged into it. One small servo can ask for more than that when it is stuck, and you have eight. So the servos get their own 5 V supply. The micro:bit sends only <strong>signals</strong> to a driver board, using two wires, and the driver board sends pulses to each servo.</p><p>The <strong>ground</strong> of the supply and the ground of the micro:bit must be joined. Without that, the signal has nothing to be measured against, and the servos twitch. Never join the 5 V line to the micro:bit 3V pin.</p><p>A servo reads a pulse 50 times a second. A 1.5 ms pulse sends it to the middle. The driver counts to 4096 in each 20 ms turn, so the middle is 1500 × 4096 ÷ 20000 = 307.</p>'
    },
    worked: 'Strength: the robot is 500 g, so its weight is 0.5 × 9.8 = 4.9 N. With three feet down, each leg holds about 1.6 N. If the foot is 45 mm from the servo, the turning force is 1.6 × 0.045 = 0.073 N·m, about 0.75 kg·cm. A servo rated 1.8 kg·cm at stall has room to spare, but aim to use less than half of its rating. Power: suppose each servo uses 0.25 A while moving. Eight use 2.0 A, and P = 5 × 2.0 = 10 W. If each can draw 0.7 A when stuck, all eight would ask for 5.6 A, more than a 3 A supply can give. So the code must never let every leg get stuck at once. These currents are examples: use the numbers for your own servo.',
    code: { title: 'Move one servo with the driver board (MicroPython)', text: DRIVER_CODE, note: 'This runs on a real micro:bit with a PCA9685 driver board. The Robot Lab does not have a driver board, so practise pulses there first in "Power up the servos".' },
    your: 'Make a power budget for your own robot. Use three rows: standing, walking, and the worst case. Show the current, the power, and whether your supply can cope.',
    support: 'Fill in the budget table one servo at a time, then multiply by eight. Use the colour-coded wiring card: red for 5 V, black for ground, yellow for signal.',
    stretch: 'Measure the real current for one servo with your coach, with and without a load. Work out how long a run you could do on a given amount of energy.',
    misconceptions: [
      '"5 V is safe, so nothing can go wrong." Low voltage will not give you a shock, but high current can heat a thin wire enough to burn.',
      '"The micro:bit can power the servos because it can move one." It may work for a moment, then reset or get damaged.',
      '"A bigger supply pushes more current in." Parts take the current they need. A 3 A rating is what the supply can give, not what it forces in.'
    ],
    checkpoint: {
      title: 'Checkpoint 2: Power-on inspection',
      requirement: 'A trained adult checks the wiring with the power off and says "go" before the supply is switched on for the first time, and again after any rewiring.',
      items: [
        'The power is off and unplugged while we wire.',
        'Red goes to 5 V and black goes to ground at every servo. A second person, or our coach, traced each wire.',
        'Nothing joins the 5 V line to the micro:bit 3V pin.',
        'The grounds are joined.',
        'The robot is on a stand with its legs clear of fingers and cables.',
        'We know who switches off, and we have practised it.'
      ]
    },
    template: 'Wiring diagram · Leg force calculation with units · Power budget (standing, walking, worst case) · Power-on checklist signed by an adult · Video or note of the first servo moving',
    competencies: ['ctps-02', 'ctps-03', 'ctps-05', 'ct-03'], stretchCompetencies: ['ctps-10'],
    sessions: [
      session(5, 3, 'Can this leg hold it up?', 'Calculate the turning force on a leg and choose servos that can cope.', [
        '0–15 min: Hold a book close to your body, then at arm\'s length. Explain the difference using force and distance.',
        '15–35 min: Look at the open-source Sesame robot and name every part: frame, eight servos, controller, power.',
        '35–60 min: Weigh your parts, or use the listed masses, and work out the force on each foot.',
        '60–80 min: Calculate the turning force on one servo and compare it with the rating.',
        '80–90 min: Predict what happens if the legs are made twice as long.'
      ], 'data', 'Your leg force calculation with units, and your decision about the servos.', ['ctps-02', 'ctps-03'], 'Which measurement would change your answer the most if it was wrong?', 'The usual slip is mm for m, which makes the answer 1,000 times too big. Ask "would that lift a car?"'),
      session(6, 3, 'Budget the power', 'Make a power budget and draw the wiring.', [
        '0–15 min: Mini-lesson on two power paths and a shared ground.',
        '15–40 min: Complete the budget for standing, walking and the worst case.',
        '40–65 min: Draw the wiring diagram: supply, switch, driver board, servos and micro:bit.',
        '65–80 min: Swap diagrams with another team, or trace your own backwards from the servo. Look for a missing ground.',
        '80–90 min: Correct the diagram and give it a version number.'
      ], 'data', 'Your power budget table and version 1 of the wiring diagram.', ['ctps-03', 'ct-03'], 'What did the worst-case row make you change?', 'No learner-built battery packs. If your school approves batteries later, use a ready-made pack with protection and its matching charger.'),
      session(7, 4, 'Practise before you plug in', 'Learn servo pulses and loops in the Robot Lab.', [
        '0–15 min: Open the Micro:bit & Coding Lab and finish "Wake the robot".',
        '15–40 min: Finish "Power up the servos". Explain why a 1.5 ms pulse becomes 77 there and 307 on the driver board.',
        '40–60 min: Finish "Remote control". Your walking code will need the same loop.',
        '60–80 min: Read the driver code line by line. Write what each line does in your own words.',
        '80–90 min: With the power off, lay out the real parts next to your diagram.'
      ], 'code', 'Your three finished missions and your notes on the driver code.', ['ctps-05', 'ctps-02'], 'Which line of the driver code was hardest to explain?', 'The lab robot is a rover on wheels. It is right for practising pulses, loops and sensors, but it does not show walking or balance.'),
      session(8, 4, 'First movement', 'Pass the power-on inspection and move one servo safely.', [
        '0–25 min: Wire one servo with the power off. Trace every wire.',
        '25–40 min: Checkpoint 2 with a trained adult. Nobody switches on before they say "go".',
        '40–60 min: Send one servo to the middle. Then try 1300 and 1700, with fingers clear.',
        '60–80 min: Switch off, add the next servo, check, and repeat. Stop at any heat, smell or buzzing.',
        '80–90 min: Update the diagram so it matches what you really built.'
      ], 'media', 'Short video or photos of the first controlled movement, with the signed checklist.', ['ct-03', 'ctps-05'], 'What did you do when something did not match your diagram?', 'Inspect each team yourself. Keep one powered bench at a time if you are the only trained adult in the room.')
    ],
    quiz: [
      { id: 'ar-q2-1', prompt: 'Why do the eight servos need their own power supply?', options: ['The micro:bit cannot supply enough current', 'Servos only work with batteries', 'It makes the code shorter'], answers: [0], explanation: 'A micro:bit V2 can give about 270 mA to attached parts. Eight servos can need several amps.' },
      { id: 'ar-q2-2', prompt: 'Eight servos each use 0.25 A at 5 V. What is the total power?', options: ['1.25 W', '10 W', '40 W'], answers: [1], explanation: '8 × 0.25 = 2.0 A, and P = 5 × 2.0 = 10 W.' },
      { id: 'ar-q2-3', prompt: 'The servos twitch and ignore your code. The supply works. What should you check first?', options: ['That the supply ground and the micro:bit ground are joined', 'That the legs are long enough', 'That the LED picture is right'], answers: [0], explanation: 'Without a shared ground, the servo cannot read the signal properly.' }
    ],
    ai: ['Check my units in this leg force calculation, but do not give me the answer.', 'Ask me questions to find what is missing from my wiring description.', 'Explain what a shared ground does, using water pipes.'],
    coachCue: 'Do not let any team power up without an inspection. Look for a power budget that includes the worst case.'
  },
  {
    id: 'phase-3', stageNumber: 3, weeks: [5, 6], portfolioPhaseId: 'prototype',
    title: 'The Adaptation Lab',
    strap: 'Weeks 5–6 · Design a foot for difficult ground',
    question: 'What should a foot look like if the ground slips, sinks or crumbles?',
    goal: 'Choose one difficult terrain, measure why it is difficult, then design, make and test a foot that copes better than the original.',
    intro: 'Camels have wide feet. Geckos have sticky ones. Goats have a hard edge and a soft pad. Every foot is an answer to a kind of ground. Choose the ground that worries you most and design the foot that answers it.',
    learn: [
      'How to measure grip with a tilting board.',
      'How foot area changes how far a robot sinks.',
      'How to design, print and test one change at a time.'
    ],
    materials: [
      'Three trays: dry sand, loose gravel, and a ramp with a smooth or carpet surface.',
      'A board, a protractor or phone level, a ruler and a 500 g test weight.',
      '3D TinkerStudio in SPARK, Tinkercad or Blender.',
      'A 3D printer with PLA. Rubber sheet, craft foam or hot glue for grip.',
      'No printer today? Cut feet from stiff foam or cork. A hand-made foot that is measured and tested earns the same marks.'
    ],
    miniLesson: {
      title: 'Grip and sinking',
      html: '<p><strong>Grip.</strong> Put a foot with a weight on a board and tilt the board slowly. At the angle where it slides, the grip number is μ = tan(angle). A foot that slides at 31° has μ of about 0.6.</p><p><strong>Sinking.</strong> Pressure is force divided by area. The same leg on a wider foot presses less on each square centimetre, so it sinks less in sand. But a wide foot is heavier and catches on edges. There is no perfect foot, only a good one for your ground.</p>'
    },
    worked: 'A leg presses down with 1.6 N. On a 2 cm² foot the pressure is 1.6 ÷ 0.0002 = 8,000 Pa. On an 8 cm² foot it is 1.6 ÷ 0.0008 = 2,000 Pa, four times less. In a sand tray the small foot might sink 9 mm and the wide one 3 mm. Those two depths are made-up examples. Measure your own.',
    table: {
      headers: ['Ground', 'What goes wrong', 'Ideas to test'],
      rows: [
        ['Sand', 'The foot sinks', 'Wide pad, rounded edges'],
        ['Gravel', 'The foot rolls or catches', 'Curved sole, spikes, a soft pad'],
        ['Smooth ramp', 'The foot slides', 'Rubber or foam sole, larger contact patch'],
        ['Small steps', 'The toe catches', 'Upturned toe, slimmer front']
      ]
    },
    your: 'Choose one terrain. Design a foot for it with at least four labelled dimensions, and predict in numbers how much better it will be than the original.',
    support: 'Start from a simple block foot and change one thing: width, sole or toe. Use the three-trial results table.',
    stretch: 'Design one foot that must work on two terrains. Show which quality you gave up, and use your data to defend that choice.',
    misconceptions: [
      '"More spikes means more grip." On a smooth, hard ramp, spikes can touch less and slip more.',
      '"The print will fit because the model fits." Printed holes often come out a little small. Print a test piece first.',
      '"One good run proves it." Repeat at least three times and look at how much the results vary.'
    ],
    checkpoint: {
      title: 'Checkpoint 3: Design review before making',
      requirement: 'Your coach checks the dimensions, print time and safety before anything is printed or cut.',
      items: [
        'The foot is aimed at one named terrain.',
        'At least four dimensions are labelled in millimetres.',
        'It leaves room for the servo and screw.',
        'We wrote a prediction with a number in it.',
        'The file name has a version, such as foot-v1.',
        'Our coach agreed the print time and material.'
      ]
    },
    template: 'Terrain and why it is hard · Grip or sinking measurements · Foot model link or file, with version · Prediction · Results: original against new, three or more trials each · What we will change next',
    competencies: ['ct-03', 'ct-06', 'ctps-03', 'ct-12'], stretchCompetencies: ['ct-11', 'ctps-07'],
    sessions: [
      session(9, 5, 'Measure the ground', 'Choose a terrain and measure what makes it hard.', [
        '0–10 min: Press your thumb, then your flat hand, into sand. Explain what you see.',
        '10–35 min: Tilt test: find the angle where the original foot slides. Do three trials and take the mean.',
        '35–60 min: Sink test: measure how far a 500 g weight on the foot sinks in sand or gravel.',
        '60–75 min: Choose your terrain, and give a reason from your data.',
        '75–90 min: Write what a better foot must do, with a number and a unit.'
      ], 'data', 'Grip and sinking results for the original foot, and one target for the new one.', ['ctps-03', 'ct-06'], 'Did the ground behave the way you expected?', 'Keep sand away from servos, printers and eyes. Sweep up at once, because sand on a hard floor is slippery.'),
      session(10, 5, 'Design the foot', 'Model a foot with real dimensions.', [
        '0–15 min: Sketch four quick ideas, including one that seems silly.',
        '15–25 min: Compare them against your target and choose one.',
        '25–70 min: Model it in 3D TinkerStudio, Tinkercad or Blender. Label width, length, height and hole size.',
        '70–80 min: Check that it clears the leg and the servo.',
        '80–90 min: Save foot-v1 and write your prediction.'
      ], 'design', 'Link to your model, or a picture of it, with dimensions and your prediction.', ['ct-03', 'ct-06'], 'Which idea did you reject, and what did it teach you?', 'If a shared link will not open, accept a screenshot with the dimensions and the exported file.'),
      session(11, 6, 'Review, then make', 'Pass the design review and make the first version.', [
        '0–20 min: Swap with another team for one warm comment and one cool comment. Solo learners use the review questions with their coach.',
        '20–40 min: Checkpoint 3. Change what the review shows you.',
        '40–50 min: Print a small test piece first: just the hole and the screw boss.',
        '50–80 min: Start the full print, or cut the foot by hand. Get the test rig ready.',
        '80–90 min: Record the material, print time and settings.'
      ], 'media', 'Photo of the first version, with material, print time and one change you made after review.', ['ct-12', 'ct-03'], 'What feedback did you use, and what did you decide not to use?', 'Only adults clear a hot nozzle or remove stuck parts with a blade. Queue the prints overnight if the class shares one printer.'),
      session(12, 6, 'Old foot, new foot', 'Run a fair comparison and decide what to do next.', [
        '0–10 min: List what must stay the same: weight, surface, tilt speed and the person measuring.',
        '10–45 min: Test the original and the new foot in turn, at least three trials each.',
        '45–65 min: Work out the mean and the spread. Is the improvement bigger than the spread?',
        '65–80 min: Decide to keep, change or drop the design. Save foot-v2 if you change it.',
        '80–90 min: Update your inquiry board and swap roles.'
      ], 'data', 'Comparison table with at least three trials for each foot, and your decision.', ['ctps-03', 'ct-12'], 'If your foot was not better, what do you know now that you did not know before?', 'Celebrate a clear negative result. A foot that fails for a known reason is strong evidence.')
    ],
    quiz: [
      { id: 'ar-q3-1', prompt: 'You make the foot four times larger in area. What happens to the pressure on the sand?', options: ['It is four times larger', 'It stays the same', 'It is four times smaller'], answers: [2], explanation: 'Pressure is force ÷ area. With the same force and four times the area, it is a quarter as big.' },
      { id: 'ar-q3-2', prompt: 'You change the width and the sole material at the same time, and grip improves. What do you know?', options: ['The sole caused it', 'You cannot tell which change caused it', 'The width caused it'], answers: [1], explanation: 'Change one thing at a time if you want to know what worked.' },
      { id: 'ar-q3-3', prompt: 'The mean improved by 1°, but the trials of each foot vary by 4°. What is the fair conclusion?', options: ['The new foot is clearly better', 'The difference is too small to be sure', 'The test was a waste of time'], answers: [1], explanation: 'An improvement smaller than the normal spread could be chance. Do more trials or make a bigger change.' }
    ],
    ai: ['Ask me five questions a design reviewer would ask about my foot.', 'Is my comparison fair? Ask me what I kept the same.', 'Give me three ideas from nature for walking on loose ground, and one weakness of each.'],
    coachCue: 'Ask "what did you keep the same?" at every bench. Do not approve a print without a prediction.'
  },
  {
    id: 'phase-4', stageNumber: 4, weeks: [7, 8], portfolioPhaseId: 'test',
    title: 'Iterative Design & Locomotion Tuning',
    strap: 'Weeks 7–8 · Make it walk, then make it walk better',
    question: 'How do engineers turn a robot that almost walks into one that does?',
    goal: 'Assemble the robot, code a crawl from your gait plan, measure it, and improve it one change at a time.',
    intro: 'The first time it walks, it will probably fall over. That is normal. This stage is about finding out why, changing one thing, and proving that the change helped.',
    learn: [
      'How to centre servos before fitting the legs.',
      'How to turn a gait plan into a loop.',
      'How to use a tilt sensor to stop the robot safely.',
      'How to find a fault by testing one part at a time.'
    ],
    materials: [
      'Your inspected electronics from Stage 2 and feet from Stage 3.',
      'The printed frame and legs, or a coach-approved frame that holds the micro:bit and driver board.',
      'A stand that holds the robot with its feet in the air.',
      'Tape marked every 10 cm for 1 metre, and a stopwatch.',
      'No robot today? Act out the loop with coins on a grid, finish the Robot Lab missions, and mark the results "Model, not measured".'
    ],
    miniLesson: {
      title: 'Lift, swing, lower, push',
      html: '<p>Each step has four parts: <strong>lift</strong> one foot, <strong>swing</strong> it forward, <strong>lower</strong> it, then let the other three <strong>push</strong> the body along. Repeat for the next leg.</p><p>In the code, one leg jumps from −150 to +150 while it is in the air. The other three each move back by 100. After three pushes a leg has gone from +150 to −150 and is ready to swing again. That is why the four legs start at different places.</p><p>The servos on the right are mounted as a mirror image, so the same number turns them the other way. The <code>SIDE</code> list fixes that.</p>'
    },
    worked: 'Three runs of 1 metre take 21 s, 24 s and 27 s. The mean time is 24 s, so the speed is 100 ÷ 24 = 4.2 cm/s. The range is 6 s. After raising LIFT from 200 to 260, the runs take 17 s, 18 s and 19 s: a mean of 18 s, or 5.6 cm/s. The mean time fell by 6 s, which is 25%. Every new run beat every old one, so the change probably helped. These numbers are examples.',
    code: { title: 'A crawl for eight servos (MicroPython)', text: CRAWL_CODE, note: 'Hold A to walk. Press B to switch the servos off after the current step. This is a starting point. It does not lean before each step, so add the lean from your gait plan. Your servo directions, order and sizes will also need changing. Test it on the stand first, with an adult at the power switch.' },
    your: 'Run three timed trials of your crawl. Choose one thing to change (order, step size, lift, delay or foot), predict the result, and run three more.',
    support: 'Get one leg right on the stand before you add the next. Use the fault finder table below.',
    stretch: 'Compare a crawl with a trot on firm ground. Work out the energy for each metre from your power budget, and say when each gait is the better choice.',
    table: {
      headers: ['What you see', 'Check first', 'Then try'],
      rows: [
        ['It walks backwards', 'The sign of SWING', 'Swap the sign for one leg on the stand'],
        ['It tips when a foot lifts', 'Your support triangle for that leg', 'Change the order, or lean first'],
        ['It turns to one side', 'One foot that slips or sits higher', 'Re-centre that leg'],
        ['The micro:bit restarts', 'Shared power, or a loose ground', 'Switch off and inspect again'],
        ['A servo buzzes or gets hot', 'It is pushing against something', 'Switch off at once and free the leg']
      ]
    },
    misconceptions: [
      '"If it fails, rewrite all the code." Most faults are one leg, one wire or one number.',
      '"Faster is better." A robot that crosses slowly every time beats one that sprints and falls.',
      '"The best run is our result." Report every run. The mean and the spread are the result.'
    ],
    checkpoint: {
      title: 'Checkpoint 4: Ready for the Gauntlet',
      requirement: 'Your coach watches one full run, checks the robot for damage, and sees the off switch used before you enter the Gauntlet.',
      items: [
        'It has walked 50 cm on flat ground three times in a row.',
        'No wire is loose, hot, or able to catch on a leg.',
        'We can switch it off in under two seconds.',
        'It switches the servos off when it tips over.',
        'Our log shows runs from before and after one change.',
        'Each of us can explain the walking loop.'
      ]
    },
    template: 'Code version and what changed · Three or more runs before · Prediction · Three or more runs after · Mean, spread and percentage change · One fault we found, and how',
    competencies: ['ctps-05', 'ctps-12', 'ct-12', 'lc-02'], stretchCompetencies: ['ctps-07', 'sdl-12'],
    sessions: [
      session(13, 7, 'Build and centre', 'Assemble the robot and set every joint to its middle.', [
        '0–15 min: Lay out the parts and check them against your list.',
        '15–35 min: Send every servo to 1500 before fitting its horn, then switch off.',
        '35–70 min: Fit the legs with the power off. Move each joint by hand, gently, to check it is free.',
        '70–85 min: Repeat the power-on inspection. Stand the robot on its four feet.',
        '85–90 min: Record any joint that is not quite in the middle.'
      ], 'media', 'Photo of the robot standing, with notes on what differs from your design.', ['ctps-12', 'ct-12'], 'What would you change so that the next person can build this faster?', 'Skipping the centring step is the most common cause of legs that hit the body. Check it before any screw goes in.'),
      session(14, 7, 'Teach it to crawl', 'Turn your gait plan into working code.', [
        '0–15 min: Match each line of the crawl code to your gait plan.',
        '15–35 min: On the stand, test one leg, then two, then four.',
        '35–50 min: Finish "Climb and park" in the Robot Lab to learn how the tilt sensor behaves.',
        '50–80 min: First steps on the floor, with someone ready at the power switch.',
        '80–90 min: Save the code with a version number and one sentence on what it does.'
      ], 'code', 'Your crawl code, version 1, with comments in your own words.', ['ctps-05', 'ctps-12'], 'Where did the real robot differ from your gait plan?', 'If a team is stuck, ask for their support triangle, not their code. The answer is often there.'),
      session(15, 8, 'Measure and find the fault', 'Collect a baseline and diagnose one problem.', [
        '0–10 min: Mark a 1 metre track and agree what counts as a failed run.',
        '10–40 min: Run at least three timed trials. Record falls as well as times.',
        '40–60 min: Choose the biggest problem. Use the fault finder and test one cause at a time.',
        '60–80 min: Fix it and run one check.',
        '80–90 min: Predict which single change will help most next time.'
      ], 'data', 'Baseline results including failures, and a short fault report.', ['ctps-12', 'ctps-05'], 'What evidence told you which part was at fault?', 'Servos get hot in long sessions. Give them two minutes off for every five minutes on.'),
      session(16, 8, 'One change, then prove it', 'Improve the robot with evidence and pass Checkpoint 4.', [
        '0–35 min: Make one change and run at least three trials under the same conditions.',
        '35–50 min: Compare the mean and spread. Keep the change or undo it.',
        '50–65 min: Critical Friends: one team presents, another gives warm and cool comments. Solo learners record a two-minute explanation and review it themselves.',
        '65–80 min: Checkpoint 4 with your coach.',
        '80–90 min: Self-assess against all four rubric rows.'
      ], 'data', 'Before and after results, your decision, and one piece of feedback you used.', ['ct-12', 'lc-02'], 'How sure are you that your change caused the improvement?', 'Watch for teams who change two things because time is short. Ask them to undo one.')
    ],
    quiz: [
      { id: 'ar-q4-1', prompt: 'Why do you send each servo to its middle before fitting the leg?', options: ['So the leg can move both ways without hitting its limit', 'To use less memory', 'To make the leg lighter'], answers: [0], explanation: 'Centring leaves equal room to move in both directions.' },
      { id: 'ar-q4-2', prompt: 'A servo starts to buzz and feels hot. What do you do first?', options: ['Finish the run', 'Switch off, then find what it is pushing against', 'Increase the step size'], answers: [1], explanation: 'A buzzing servo is probably stuck and drawing a lot of current. Switch off first.' },
      { id: 'ar-q4-3', prompt: 'Your robot tips each time the rear left foot lifts. Which evidence should you look at first?', options: ['The support triangle for that foot', 'The colour of the wires', 'The fastest run'], answers: [0], explanation: 'Tipping on one step usually means the centre of mass is outside the triangle for that step.' }
    ],
    ai: ['Ask me questions to help me find this fault. Do not rewrite my code.', 'I changed one number and it got worse. What should I check?', 'Explain my loop back to me so I can see if I understand it.'],
    coachCue: 'Ask to see the log before you look at the robot. Praise a change that was undone for a good reason.'
  },
  {
    id: 'phase-5', stageNumber: 5, weeks: [9, 10], portfolioPhaseId: 'share',
    title: 'The Grand Gauntlet & Final Deployment',
    strap: 'Weeks 9–10 · Run the course and defend your design',
    question: 'What can your robot really do, and how do you know?',
    goal: 'Run a shared terrain course, report every result honestly, and defend your engineering decisions to a real audience.',
    intro: 'Your robot meets sand, gravel, a ramp and small steps in front of an audience. Falling is allowed. Hiding a fall is not. Rescue teams trust engineers who know exactly where their machine stops working.',
    learn: [
      'How to compare designs on a course with clear rules.',
      'How to turn weeks of evidence into a short, honest story.',
      'How to answer a question you did not expect.'
    ],
    materials: [
      'The four-part course: sand, gravel, ramp and steps, each 50 cm long.',
      'Score sheets, a stopwatch and tape.',
      'Your full test log and all versions of your feet and code.',
      'Canva or paper for a one-page dossier.',
      'Robot not working on the day? Show your recorded runs and explain the fault. You can still earn every defence mark.'
    ],
    miniLesson: {
      title: 'Claim, evidence, limit',
      html: '<p>A strong defence has three parts. <strong>Claim:</strong> what your robot can do. <strong>Evidence:</strong> the runs that show it, including the bad ones. <strong>Limit:</strong> where it stops working.</p><p>Compare "our robot is great on sand" with "it crossed 50 cm of dry sand in 4 of 5 runs, and it failed once when a foot sank past the screw". The second one is believable because it admits a limit.</p>'
    },
    worked: 'Course results: sand 4 of 5 runs, gravel 2 of 5, ramp 5 of 5 at 15°, steps 0 of 5. Claim: "Reliable on sand and gentle ramps." Evidence: 9 of 10 runs. Limit: "It cannot climb 10 mm steps, because the foot lifts only 7 mm." Next version: "Raise the lift, then check the stability margin again." These numbers are examples.',
    table: {
      headers: ['Rule', 'Why'],
      rows: [
        ['Every team gets the same course and the same number of runs', 'So results can be compared'],
        ['Every run is recorded, including falls', 'Hidden failures mislead the audience'],
        ['A person may lift the robot out, and the run then counts as a fall', 'Safety comes before scores'],
        ['Speed is reported, but it is never the main score', 'Rescue robots need to be reliable first']
      ]
    },
    your: 'Prepare a five-minute defence with one claim, your best evidence, one limit and one next step. Practise answering three questions you hope nobody asks.',
    support: 'Use the sentence starters: "We found that…", "We know this because…", "It stops working when…", "Next we would…". You may present with slides, a poster, a video or a conversation.',
    stretch: 'Write a one-page letter to a rescue team saying where your robot should and should not be used, and what testing is still needed.',
    misconceptions: [
      '"We need a perfect run to do well." Your reasoning and honesty are marked, not luck on the day.',
      '"Only the presenter needs to know the robot." Any team member can be asked about any part.',
      '"A classroom robot is ready for real rescues." It is a model for learning. Real rescue machines need much more testing.'
    ],
    checkpoint: {
      title: 'Checkpoint 5: Final review with your coach',
      requirement: 'Your coach marks each rubric row from your evidence and your answers, then agrees a next step with you.',
      items: [
        'The Gauntlet score sheet shows every run.',
        'The dossier has a claim, evidence, a limit and a next step.',
        'Our Sesame, Tinkercad and other sources are credited.',
        'We say where AI helped, and what we decided ourselves.',
        'Each person has written their own reflection.'
      ]
    },
    template: 'Gauntlet score sheet · One-page dossier: claim, evidence, limit, next step · Defence video, slides or notes · Personal reflection · Self-assessment on all four rubric rows · Credits, including AI help',
    competencies: ['ec-04', 'ec-11', 'sdl-04', 'ctps-10'], stretchCompetencies: ['ec-07', 'sdl-13'],
    sessions: [
      session(17, 9, 'Dress rehearsal', 'Test the robot on every part of the course and choose your strategy.', [
        '0–15 min: Inspect the robot and repeat the power-on check.',
        '15–55 min: Try each terrain once. Do not fix anything yet. Just record.',
        '55–75 min: Choose which feet and gait to use, and write down why.',
        '75–90 min: Make one small fix, check it, then freeze the design.'
      ], 'data', 'Rehearsal results for all four terrains, and your strategy.', ['ctps-10', 'sdl-04'], 'What did you decide not to fix, and why?', 'Enforce the design freeze. Last-minute changes cause most failures on the day.'),
      session(18, 9, 'The Grand Gauntlet', 'Run the course by the rules and record every result.', [
        '0–15 min: Agree the rules, the referee and the safety roles.',
        '15–70 min: Run the course. Each team records another team\'s results.',
        '70–80 min: Check and sign the score sheet together.',
        '80–90 min: Write the first sentence of your claim while it is fresh.'
      ], 'media', 'Signed score sheet with every run, plus one video or photo.', ['ctps-10', 'ec-04'], 'Which result surprised you, and what might explain it?', 'Film robots, not faces. Follow your school\'s photo consent rules. Keep the audience behind the tape.'),
      session(19, 10, 'Build your defence', 'Turn your evidence into a clear, honest story.', [
        '0–15 min: Choose one claim you can prove.',
        '15–45 min: Make your one-page dossier with one chart and one photo or drawing.',
        '45–70 min: Practise with another team, who ask three hard questions. Solo learners practise with a coach or a recording.',
        '70–85 min: Improve the weakest answer.',
        '85–90 min: Credit your sources, and note where AI helped.'
      ], 'design', 'Your one-page dossier with claim, evidence, limit and next step.', ['ec-04', 'ctps-10'], 'Which question was hardest to answer?', 'Offer quieter ways to present: a small panel, a recorded video, or a one-to-one conversation.'),
      session(20, 10, 'Exhibition and reflection', 'Defend your design and decide what you will learn next.', [
        '0–10 min: Set up and take one slow breath together.',
        '10–60 min: Present for five minutes, then answer questions for three.',
        '60–75 min: Write your own reflection. Do this alone, even if you worked in a team.',
        '75–85 min: Self-assess on all four rubric rows and compare with your coach.',
        '85–90 min: Celebrate, then pack away: power off, parts counted, sand swept.'
      ], 'reflection', 'Your personal reflection and self-assessment, with a link or notes from your defence.', ['ec-11', 'sdl-04'], 'What can you do now that you could not do ten weeks ago?', 'Brief visitors first: ask about evidence and decisions, not about who did the most. Visitors see first names only.')
    ],
    quiz: [
      { id: 'ar-q5-1', prompt: 'Your robot crossed gravel in 2 of 5 runs. What is the honest way to report it?', options: ['"It can cross gravel."', '"It crossed gravel in 2 of 5 runs, so it is not reliable there yet."', 'Leave gravel out'], answers: [1], explanation: 'Give the count, then say what it means.' },
      { id: 'ar-q5-2', prompt: 'Which statement is a limit?', options: ['"It fails on steps higher than 7 mm."', '"It is very good."', '"We worked hard."'], answers: [0], explanation: 'A limit says exactly where the design stops working.' },
      { id: 'ar-q5-3', prompt: 'Why freeze the design before the Gauntlet?', options: ['To save battery', 'So your test data still describes the robot you are running', 'Because the rules say so'], answers: [1], explanation: 'If you change the robot, your earlier results no longer describe it.' }
    ],
    ai: ['Act as a rescue engineer and ask me three hard questions, one at a time.', 'Which part of my claim is not supported by my evidence?', 'Help me shorten this explanation without changing my meaning.'],
    coachCue: 'Ask each learner one question about a part they did not build. Mark each criterion separately.'
  }
];

const esc = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function lessonBlocks(st) {
  const id = (name) => `${st.id}-${name}`;
  const heading = (name, text) => ({ id: id(name), type: 'heading', level: 3, text });
  const list = (name, items) => ({ id: id(name), type: 'list', style: 'bullet', items });
  return [
    { id: id('intro'), type: 'richtext', html: `<p>${st.intro}</p>` },
    { id: id('question'), type: 'callout', tone: 'info', title: 'Big question', text: st.question },
    heading('learn-h', 'What you will learn'), list('learn', st.learn),
    heading('mat-h', 'What you need'), list('mat', st.materials),
    heading('mini-h', `Mini-lesson: ${st.miniLesson.title}`),
    { id: id('mini'), type: 'richtext', html: st.miniLesson.html },
    ...(st.table ? [{ id: id('table'), type: 'table', headers: st.table.headers, rows: st.table.rows }] : []),
    { id: id('worked'), type: 'callout', tone: 'info', title: 'Worked example', text: st.worked },
    ...(st.code ? [
      heading('code-h', st.code.title),
      { id: id('code'), type: 'richtext', html: `<pre><code>${esc(st.code.text)}</code></pre>` },
      { id: id('code-note'), type: 'callout', tone: 'tip', title: 'About this code', text: st.code.note }
    ] : []),
    { id: id('your'), type: 'callout', tone: 'tip', title: 'Your turn', text: st.your },
    heading('paths-h', 'Choose your level'),
    list('paths', [`Extra support: ${st.support}`, `Extra challenge: ${st.stretch}`]),
    heading('myths-h', 'Easy mistakes'), list('myths', st.misconceptions),
    { id: id('ready'), type: 'checklist', title: `Get ready for ${st.checkpoint.title}`, items: st.checkpoint.items.map((label, i) => ({ id: `c${i + 1}`, label })) },
    { id: id('gate'), type: 'callout', tone: 'warning', title: 'Then ask your coach', text: `${st.checkpoint.requirement} Ticking the list helps you prepare. It is not approval.` },
    { id: id('send'), type: 'callout', tone: 'info', title: 'What to send', text: st.template }
  ];
}

export const ARACHNE_PROGRAM = {
  id: ARACHNE_PROGRAM_ID,
  slug: ARACHNE_PROGRAM_ID,
  title: 'Project Arachne — Engineering the Sesame Quadruped',
  subtitle: 'Study how animals walk, then build, code and test a four-legged micro:bit robot for difficult ground.',
  introduction: 'Rescue robots get stuck where animals do not. Over ten weeks you will study how spiders and four-legged animals keep their balance, design the power and code for an eight-servo robot, make feet for difficult ground, and defend your results in the Grand Gauntlet.',
  category: 'Robotics & Engineering',
  theme: 'Biomimetic Robotics & Mechanical Engineering',
  tone: 'navy',
  drivingQuestion: DRIVING_QUESTION,
  source: 'library',
  status: 'draft',
  // The coach's "Publish Draft" button saves a shorter copy without the rubric, roles,
  // checkpoints or sources, so this program is published here, after the review.
  publishInRelease: true,
  visibility: 'centre',
  frameworkId: 'welearn-dt',
  frameworkVersion: 1,
  ageBand: '15-18',
  targetAgeRange: 'Ages 15–18 (Grades 9–12)',
  levelsNote: 'Every stage has extra support and an extra challenge. Choose the level that fits you today, and change it when you need to.',
  durationWeeks: 10,
  totalSessions: 20,
  tags: ['robotics', 'quadruped', 'microbit', 'biomimicry', 'cad', 'engineering', 'electronics'],
  impact: {
    people: 'Learners see how engineers help rescue teams reach people safely, and practise being honest about what a machine cannot do.',
    environment: 'Feet are printed small, tested before reprinting, and parts are taken apart and reused by the next group.'
  },
  realProblem: {
    summary: 'Search and rescue robots struggle on shifting debris, sand and broken stairs. How could a small robot with four legs do better?',
    peopleImpact: 'Better ground robots can look for people without sending a rescuer into danger.',
    environmentalImpact: 'Legged robots touch the ground in small spots, so they can inspect fragile places without tracks.'
  },
  measurableImpactCriteria: [
    { id: 'ar-margin', metric: 'Stability margin', target: 'Above 0 mm for all four lifted legs', verificationMethod: 'Gait plan at Checkpoint 1' },
    { id: 'ar-power', metric: 'Safe first power-on', target: 'Inspection signed before switching on', verificationMethod: 'Checklist at Checkpoint 2' },
    { id: 'ar-foot', metric: 'Foot improvement', target: 'Original and new foot, three or more trials each', verificationMethod: 'Comparison table in Stage 3' },
    { id: 'ar-walk', metric: 'Reliable walking', target: '50 cm on flat ground, three times in a row', verificationMethod: 'Checkpoint 4 run' }
  ],
  teamRoles: ARACHNE_ROLES,
  teamRolesHeading: 'Roles for one to four learners',
  soloLearnerPolicy: ARACHNE_TEAM_POLICY,
  referenceHeadings: { title: 'Where this comes from', sources: 'Sources', rules: 'Gauntlet and workshop rules (draft)', models: 'What our calculations leave out' },
  referenceSources: {
    checkedDate: '2026-12-28',
    disclaimer: 'Sesame is an open-source robot by Dorian Todd, shared under the Apache 2.0 licence. This program is not made or endorsed by its author, and it uses a micro:bit instead of the original controller.',
    verifiedOfficial: [
      { title: 'Sesame Robot (open source)', url: 'https://github.com/dorianborian/sesame-robot', summary: 'The original design files, parts list and build guides. It uses eight 180° MG90S servos.' },
      { title: 'micro:bit power supply', url: 'https://tech.microbit.org/hardware/powersupply/', summary: 'How much current a micro:bit can give to attached parts.' },
      { title: 'micro:bit MicroPython: I2C', url: 'https://microbit-micropython.readthedocs.io/en/v2-docs/i2c.html', summary: 'How a micro:bit talks to a driver board.' }
    ],
    classroomChallengeRules: [
      { id: 'course', label: 'Course', rule: 'Four parts, 50 cm each: dry sand, loose gravel, a 15° ramp and 10 mm steps.' },
      { id: 'runs', label: 'Runs', rule: 'Five recorded runs for each part, or three if time is short. Every team gets the same number.' },
      { id: 'power', label: 'Power', rule: 'Regulated 5 V supply chosen by the coach, with a switch. No learner-built battery packs.' },
      { id: 'safety', label: 'Safety', rule: 'Inspection before every first power-on. One person stays at the switch while the robot moves.' }
    ],
    educationalModelsAndAssumptions: [
      'The balance calculation is for slow movement. It ignores speed, bending legs and soft ground.',
      'The force calculation shares the weight equally between three feet. Real legs share it unevenly.',
      'The Robot Lab shows a rover with wheels. It teaches code and sensors, but it is not proof that a robot can walk.'
    ]
  },
  standardsAlignment: {
    statusLabel: 'Standards (proposed, to be confirmed by the school)',
    disclaimer: 'These come from the project handover. No Edmentum lessons or Mastery records are linked to them.',
    ngssAdvanced: [
      { code: 'HS-ETS1-2', summary: 'Break a complex real-world problem into smaller problems that engineering can solve.' },
      { code: 'HS-PS3-3', summary: 'Design, build and refine a device that changes one form of energy into another within limits.' }
    ]
  },
  rubric: ARACHNE_RUBRIC,
  materialsAndKit: {
    microcontrollers: ['BBC micro:bit V2 (the school\'s main microcontroller).'],
    sensorsAndActuators: [
      'Eight 180° metal-gear micro servos, MG90S size, plus two spares.',
      '16-channel servo driver for the micro:bit (PCA9685 type) with its own power input.',
      'Regulated 5 V supply, 3 A or more, with a switch.',
      'Tilt sensor: already inside the micro:bit. Optional: a 3.3 V ultrasonic distance sensor.'
    ],
    fabricationMaterials: [
      'PLA for the frame, legs and feet. Foam, cork or rubber sheet for grip or for feet made by hand.',
      'Screws from the servo packs, cable ties and coloured wire.',
      'Trays, dry sand, washed gravel and a tilting board.'
    ],
    softwareAndTools: [
      'SPARK Micro:bit & Coding Lab, to practise pulses, loops and sensors.',
      'SPARK 3D TinkerStudio, Tinkercad or Blender, to design the feet.',
      'The micro:bit Python editor, to run code on the real robot.'
    ]
  },
  teacherGuidance: {
    safetyProtocol: [
      'A trained adult inspects the wiring with the power off before every first power-on, and after any rewiring.',
      'Use a ready-made regulated 5 V supply. No learner-built battery packs, and no lithium cells outside an approved pack and charger.',
      'Keep fingers, hair and cables away from moving legs. Test on a stand first.',
      'Switch off at any smell, smoke, buzzing or heat. Let servos cool before touching them.',
      'Adults handle hot printer nozzles, blades and soldering. Use pre-made connectors if you can.',
      'Wear eye protection when cutting or drilling, and near loose sand and gravel. Sweep spills at once.'
    ],
    pedagogicalScaffolding: [
      'Every stage has a paper or simulator version, so a missing kit never stops a learner.',
      'Learners may show evidence as text, drawing, photo, video, data or conversation.',
      'Every session has five short steps or fewer, with a clear finish.'
    ],
    aiEthicsRules: [
      'Spark AI may ask questions, explain and give hints. It must not invent results or approve a checkpoint.',
      'Learners must be able to explain every line of code they keep, and say where AI helped.'
    ],
    differentiationNotes: [
      'Extra support: ready-made grids, the wiring colour card, one leg at a time, and sentence starters.',
      'Extra challenge: slopes, measured current, one foot for two terrains, and crawl against trot.',
      'Solo learners do fewer trials and use coach or recorded feedback in place of peer review.'
    ]
  },
  assumptions: [
    { id: 'ar-build', domain: 'Trial build', assumption: 'The Sesame frame was designed for a smaller controller. Nobody has yet checked that a micro:bit V2 and driver board fit inside it.', confirmation: { status: 'needs_owner_confirmation', ownerVerificationNeeded: 'Build one robot before learners start. Adapt the frame if needed.' } },
    { id: 'ar-code', domain: 'Code on real hardware', assumption: 'The servo code has been checked against the driver chip\'s settings, but not on a real board.', confirmation: { status: 'needs_owner_confirmation', ownerVerificationNeeded: 'Run both programs on the school\'s micro:bit V2 and chosen driver board. Check the board address.' } },
    { id: 'ar-power', domain: 'Power supply', assumption: 'A 5 V, 3 A supply is enough for normal walking, but not if every servo is stuck at once.', confirmation: { status: 'needs_owner_confirmation', ownerVerificationNeeded: 'Choose the supply and check it against the servo data sheet.' } },
    { id: 'ar-dates', domain: 'Dates', assumption: 'Ten weeks fits the draft Semester 3 dates, 19 April to 25 June 2027.', confirmation: { status: 'needs_owner_confirmation', ownerVerificationNeeded: 'Confirm the dates and that classes have two 90-minute sessions a week.' } },
    { id: 'ar-inspector', domain: 'Inspections', assumption: 'A trained adult is available to inspect wiring in Stages 2 and 4.', confirmation: { status: 'needs_owner_confirmation', ownerVerificationNeeded: 'Name the adult for each class.' } }
  ],
  phases: ARACHNE_STAGES.map((st) => ({
    id: st.id,
    phaseId: st.id,
    portfolioPhaseId: st.portfolioPhaseId,
    stageNumber: st.stageNumber,
    title: st.title,
    stageName: st.title,
    strap: st.strap,
    weeks: st.weeks,
    goal: st.goal,
    learningGoal: st.goal,
    tasks: st.sessions.map((s) => `${s.title}: ${s.learningGoal}`),
    evidence: st.template.split(' · '),
    deliverables: st.template.split(' · '),
    aiPromptStarters: st.ai,
    competencies: st.competencies,
    stretchCompetencies: st.stretchCompetencies,
    coachCue: st.coachCue,
    quiz: st.quiz,
    approvalGate: { id: `arachne-checkpoint-${st.stageNumber}`, title: st.checkpoint.title, requirement: st.checkpoint.requirement, aiRule: AI_RULE },
    contentBlocks: lessonBlocks(st),
    sessions: st.sessions.map((s) => ({ ...s, phaseId: st.id }))
  })),
  identity: { icon: 'Bot', tone: 'navy', short: 'Project Arachne' },
  defaultCoverUrl: robotCover,
  issues: [],
  createdAt: 1798416000000,
  updatedAt: 1798416000000
};
