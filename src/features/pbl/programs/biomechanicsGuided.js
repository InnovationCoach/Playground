/** The one-step-at-a-time layout for Biomechanics: plain openings, pictures and short mission names. */
const BALANCE_LAB = { id: 'balance', label: 'Balance Lab', toolKind: 'balanceLab' };
const MISSIONS = 'Each mission covers a few class days. Tick the days off as you go, and stop whenever you need to.';

export const BIOMECHANICS_GUIDED = {
  explore: {
    title: 'Why giant ants cannot exist',
    lead: 'Animals have solved problems robots still struggle with: gripping wet leaves, jumping, crossing sand. Study how they do it before you design anything.',
    picture: 'scaling',
    idea: 'Make something twice as long, wide and tall. It gets four times stronger but eight times heavier. So big machines need thicker legs than small ones.',
    video: {
      id: 'harvard-bioinspired-robotics',
      title: 'Bioinspired Robotics: Smarter, Softer, Safer',
      description: 'Harvard University, 6 minutes. As you watch, write down one idea from nature and the robot that uses it.',
      url: 'https://youtu.be/RuLAn3XpYAU',
      embedUrl: 'https://www.youtube-nocookie.com/embed/RuLAn3XpYAU'
    },
    tryTitle: 'Look for ideas in plants',
    tryNote: 'Robots can copy plants too. As you explore, look for one thing that helps a plant stand, bend or snap shut. Write down how a robot could use it.',
    makeNote: MISSIONS
  },
  empathise: {
    title: 'Slower but stronger',
    lead: 'Small motors spin fast but push weakly. Walking and climbing need the opposite. Gears make the trade for you.',
    picture: 'gears',
    idea: 'A small gear turning a big one slows it down and makes it push harder. Two steps multiply: 3 × 3 makes it 9 times slower and, before friction, 9 times stronger.',
    tryTitle: 'Plan a gear or a link',
    tryNote: 'Model one part in 3D, or warm up on ratios first. Write down the ratio you want before you build it.',
    makeNote: MISSIONS
  },
  define: {
    title: 'A robot that keeps watching',
    lead: 'Now your machine gets a brain. You will wire a micro:bit, motors and sensors, and write code that never stops paying attention.',
    picture: 'watching',
    idea: 'During a long sleep() the robot cannot check its sensors. Use running_time() and it can keep checking while it moves.',
    tryTitle: 'Drive a simulated robot',
    tryNote: 'Pass “Remote control” first. It opens “Stop before the wall” and “Climb and park”, where the robot has to use its sensors.',
    makeNote: MISSIONS
  },
  ideate: {
    title: 'Say exactly what it must do',
    lead: 'Choose your mission: rescue, ocean cleaning or fruit picking. Then decide what success looks like, in numbers, before you draw a single part.',
    picture: 'requirement',
    idea: 'A good goal can be tested. If two people could disagree about whether you met it, add a number.',
    lab: BALANCE_LAB,
    tryTitle: 'Test where the weight should go',
    tryNote: 'Whatever you design has to stay upright. Use this four-legged robot to see how the centre of mass decides whether it stands or tips.',
    makeNote: MISSIONS
  },
  prototype: {
    title: 'Triangles do not fold',
    lead: 'Time to build. Start with a frame that cannot twist, then add gears, wiring and code one at a time, testing after each.',
    picture: 'bracing',
    idea: 'Push the corner of a square frame and it leans over. Add one diagonal and it holds, because a triangle cannot change shape without bending or breaking a side.',
    tryTitle: 'Test your motor code safely',
    tryNote: 'Write your motor functions here first. A crash in the simulator costs nothing.',
    makeNote: MISSIONS
  },
  test: {
    title: 'Break it, then fix the right thing',
    lead: 'Your robot will get stuck, and that is the useful part. Find out what fails most, fix that, and prove the fix worked.',
    picture: 'loop',
    idea: 'Run, find the worst failure, change one thing, then run the same course again. Change two things at once and you will not know which one helped.',
    tryTitle: 'Teach it to get unstuck',
    tryNote: 'Try a short “reverse, turn, go” routine on the simulated robot before you put it on the real one.',
    makeNote: MISSIONS
  },
  share: {
    title: 'Show it, prove it, be honest',
    lead: 'Engineers, parents and teachers will watch your robot run and ask hard questions. Your test results are your best answer.',
    picture: 'claim',
    idea: 'Say what your robot can do, show the runs that prove it, and say where it stops working.',
    tryTitle: 'Start your poster',
    tryNote: 'Open Canva and place your six parts first, with no decoration. Then add one graph from your test runs.',
    makeNote: MISSIONS
  }
};

/**
 * The shared library holds a shorter version of this program under the same id: seven
 * missions that build a robotic hand. Its stages are recognised by title. The picture and
 * the quick check stay the same; only the words about the project change.
 */
export const BIOMECHANICS_HAND = {
  'Explore: Natural Anatomy & Mechanical Linkages': {
    lead: 'Your hand is a machine made of levers and cables. Study how hands and animals move before you design one of your own.',
    makeNote: null
  },
  'Empathise: Ergonomics & Assistive Technology Needs': {
    lead: 'Somebody could wear this hand all day. It has to be light and comfortable, and still grip firmly. Gears help a small motor do that.',
    makeNote: null
  },
  'Define: Actuation & Payload Target Specifications': {
    title: 'A hand that keeps sensing',
    lead: 'Decide how much your hand must lift, how fast it should close and how much power it needs. Then plan how a micro:bit will control it.',
    makeNote: null
  },
  'Ideate: Compliant Mechanisms & Tendon Routing': {
    lead: 'Design joints that bend without pins, and choose the path for the cords that pull them. Decide what success looks like, in numbers, before you print anything.',
    lab: null,
    tryTitle: 'Model one finger joint',
    tryNote: 'Start with a single joint in 3D. Write down how far it should bend before you make the rest of the finger.',
    makeNote: null
  },
  'Prototype: 3D Printing & Microcontroller Firmware': {
    lead: 'Print the parts, fit the servos and write the code that opens and closes the hand. Test each part before you add the next.',
    makeNote: null
  },
  'Test & Improve: Grasping Benchmarks & Stress Cycles': {
    lead: 'Your hand will drop things and wear out, and that is the useful part. Find out what fails most, fix that, and prove the fix worked.',
    tryTitle: 'Test a change in code first',
    tryNote: 'The simulator uses a rover, not a hand. Use it to try a timing or sensor change before you put the code on the real one.',
    makeNote: null
  },
  'Showcase: Live Robotics Demonstration & Expo': {
    lead: 'People will watch your hand pick things up and ask hard questions. Your test results are your best answer.',
    idea: 'Say what your hand can do, show the tests that prove it, and say where it stops working.',
    makeNote: null
  }
};

/** Short names for the mission buttons, by full title. An edited mission keeps the title its coach gave it. */
export const BIOMECHANICS_MISSION_NAMES = {
  'Days 1–3: Biomimicry & Grip, Flexible Spines, Jumping Legs & Basic Walking Legs': 'Grip, spines and legs',
  'Days 4–5: Insect Shells & Jaws, Dragonfly Wings & Folding Beetle Parts': 'Insect shells and wings',
  'Days 6–8: Slow-Motion Video Tracking, Fast-Moving Plants & Moving Through Water': 'Slow motion and water',
  'Days 9–10: Soft Robots & Octopus Arms + Phase 1 Presentation': 'Soft robot arms',
  'Days 11–13: How Gears Work, Torque/Power (τω = P_mech) & High-Force Planetary Gearboxes': 'Gears and power',
  'Days 14–15: Angled Crown/Bevel Hip Steering & Self-Locking Worm Gear Cranes': 'Hips and cranes',
  'Days 16–18: Belts & Pulleys, Universal Shaft Connectors & Grashof Four-Bar Linkages': 'Belts and linkages',
  'Days 19–20: Off-Center, Snail & Pause Cams + Single-Motor Walking Leg Challenge': 'One-motor walking leg',
  'Days 21–22: BBC micro:bit V2 Breadboard Circuits, H-Bridges & Dual-Battery Power': 'Circuits and motors',
  'Days 23–25: Ultrasonic/IR Distance Sensors, Tilt Filter & running_time() Smart Robot Control': 'Sensors and code',
  'Days 26–28: Choose Your Engineering Project, Team Roles & Matching Nature to Robot Parts': 'Choose your project',
  'Days 29–30: Project Rules & Goals (ERD) + Brainstorming & Pugh Matrix Scoring': 'Goals and scoring',
  'Days 31–33: Finalizing the Best Design, 3D CAD (Fusion 360 / FreeCAD) & Wiring Maps (Fritzing / KiCad)': '3D design and wiring map',
  'Days 34–35: Parts List, Battery Math (mAh) & Design Review Presentation (PDR)': 'Parts and design review',
  'Days 36–38: Strong Cross-Braced Frame, Gearboxes & Motors, and Legs, Grippers & Helper Parts': 'Build the frame',
  'Days 39–40: Strength Testing & Balance + Mounting Electronics & Neat EMI-Safe Wiring': 'Strength and wiring',
  'Days 41–43: Organized MicroPython Motor Code, Sensor Spike Filtering & P/PD Feedback Loops': 'Motor code and control',
  'Days 44–45: Fast Bump Checks, Data Logging & Teacher Alpha Sign-Off': 'Bump checks and sign-off',
  'Days 46–48: Building the Test Course, Test Runs 1–5 & Finding Why Things Break (FMEA)': 'Test runs 1 to 5',
  'Days 49–50: Making the Robot Stronger (Steel Rods & Stops) + Crash-Proof Coding (Watchdog & Unstick)': 'Make it stronger',
  'Days 51–53: Test Runs 6–10, Protective Shells & Looks + Cleaning Up Code & Saving to GitHub': 'Test runs 6 to 10',
  'Days 54–55: Building a Field Repair Kit & Final Lock-Down (Beta Release)': 'Repair kit and final checks',
  'Days 56–58: Making a 6-Part Science Poster, Practicing Your Speech & Practice Run under Pressure': 'Poster and practice',
  'Days 59–60: Final Robot Exhibition + Taking Apart, Sorting Parts & Looking Back': 'Robot exhibition'
};

/** Adds the guided layout to a program's stages. Everything else in each stage stays as it was. */
export const withGuide = (phases, guide, missionNames, byTitle) => Object.fromEntries(Object.entries(phases).map(([id, stage]) => {
  const { lab, ...guided } = guide[id] || {};
  return [id, guide[id] ? { ...stage, ...(lab ? { embeddedSteamLab: lab } : {}), guided: { ...guided, missionNames, byTitle } } : stage];
}));
