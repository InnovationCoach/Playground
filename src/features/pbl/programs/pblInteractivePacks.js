/**
 * Interactive Self-Paced Mission Cockpit Packs for the remaining 10 built-in PBL programs.
 *
 * Merged into INTERACTIVE_PROGRAM_PACKS by ecocoolInteractive.js so every built-in
 * program shares the exact same 4-step EcoCool Mission Cockpit structure:
 *   1. Discover & Check (visual brief, 3-tier self-paced steps, concept check)
 *   2. Hands-On Lab (kit simulator / embedded 3D lab + truthful Edmentum connections)
 *   3. SPARK Quest Tools (TinkerStudio, Canva, Micro:bit, Plant/Hex/Solar Labs, Universe, Edmentum)
 *   4. Submit & Level Up (evidence submission, coach feedback loop, rubric, Universe link)
 *
 * Truthful Edmentum rule: never invents Edmentum course IDs; provides subject
 * concepts, search keywords, and coach-managed fallback guides only.
 */

import { BIOMECHANICS_GUIDED, BIOMECHANICS_HAND, BIOMECHANICS_MISSION_NAMES, withGuide } from './biomechanicsGuided.js';
import { ARACHNE_PHASES } from './arachneInteractive.js';

const TOOL = {
  tinker: (label, description) => ({
    toolKind: 'tinker',
    label,
    description,
    actionType: 'route',
    routeHash: '#/tinker'
  }),
  canva: (label, description) => ({
    toolKind: 'canva',
    label,
    description,
    actionType: 'route',
    routeHash: '#/canva'
  }),
  microbit: (label, description) => ({
    toolKind: 'microbit',
    label,
    description,
    actionType: 'phase',
    phaseTarget: 'coding'
  }),
  plantLab: (label, description) => ({
    toolKind: 'plantLab',
    label,
    description,
    actionType: 'phase',
    phaseTarget: 'plants'
  }),
  hexGrid: (label, description) => ({
    toolKind: 'hexGrid',
    label,
    description,
    actionType: 'phase',
    phaseTarget: 'hexgrid'
  }),
  solarCar: (label, description) => ({
    toolKind: 'solarCar',
    label,
    description,
    actionType: 'phase',
    phaseTarget: 'solar'
  }),
  universe: (label, description) => ({
    toolKind: 'universe',
    label,
    description,
    actionType: 'route',
    routeHash: '#/dashboard/universe'
  }),
  edmentum: (label, description) => ({
    toolKind: 'edmentum',
    label,
    description,
    actionType: 'route',
    routeHash: '#/edmentum'
  })
};

const LAB_CODING = {
  id: 'coding',
  label: '🤖 Micro:bit & Coding Lab',
  phaseTarget: 'coding',
  toolKind: 'microbit'
};

const LAB_HEXGRID = {
  id: 'hexgrid',
  label: '⬡ Hex-Grid Floating City Lab',
  phaseTarget: 'hexgrid',
  toolKind: 'hexGrid'
};

const LAB_PLANTS = {
  id: 'plants',
  label: '🌱 Plant Biology Lab',
  phaseTarget: 'plants',
  toolKind: 'plantLab'
};

/* ========================================================================== */
/* 1. ROBO-BUDDY COMPANION (4-servo walking desk pet)                         */
/* ========================================================================== */
const ROBO_BUDDY_PHASES = {
  explore: {
    embeddedSteamLab: LAB_CODING,
    introHook: 'Before a 4-servo robot can take a single step, you must keep its center of gravity over the standing foot — and power the servos from an external 4×AA battery pack so the microcontroller never browns out.',
    videoSpotlight: {
      title: 'Bipedal Balance, 90° Servo Centering & Safe Power',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Center every servo horn to exactly 90° BEFORE fastening screws so walking angles stay symmetrical.',
        'Always power 4 SG90/MG90S servos from an external 4×AA pack sharing GND with the controller.',
        'The BBC micro:bit V2 is the main board: test its servo code in the simulator before wiring.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Hardware & Pinout Inspector in Step 2 and check the external 4×AA battery rail rule.',
        'Open the Micro:bit & Coding Lab and pass “Wake the robot” and “Power up the servos”. The stop pulse you find there is the same one that holds a walking servo at 90°.',
        'Answer the Concept Check below and log one safety rule in Step 4.'
      ],
      standard: [
        'Check the micro:bit pinout and verify common ground between logic and servo rails.',
        'Test a startup calibration sequence inside the Micro:bit & Coding Lab.',
        'Complete the Concept Check and submit your baseline pinout verification.'
      ],
      stretch: [
        'Estimate stall current draw for 4 simultaneous servos vs. USB 5V current limits (500 mA).',
        'Sketch a power-decoupling plan adding bulk capacitance to prevent brown-out resets during fast turns.',
        'Compare the micro:bit with an Arduino Nano on paper (pins, voltage, debugging) and explain which jobs suit each board.'
      ]
    },
    academicConnections: [
      {
        subject: 'Physics',
        topic: 'Center of Gravity, Torque & Electrical Current Limits',
        edmentumKeywords: ['physics', 'science', 'electric', 'force', 'energy'],
        coachFallbackGuide: 'Compare the USB rail limit (0.5 A) with 4 servos pulling current together; explain why shared ground is mandatory for PWM signals.'
      },
      {
        subject: 'Computing',
        topic: 'PWM Control Signals & Hardware Safety Protocols',
        edmentumKeywords: ['computer', 'coding', 'technology', 'engineering'],
        coachFallbackGuide: 'PWM pulse width tells a servo where to sit between 0° and 180°, with ~1.5 ms corresponding to 90° neutral.'
      }
    ],
    creativeTools: [
      TOOL.microbit('Open Micro:bit & Coding Lab', 'Test logic loops, LED faces, and safe servo-centering timing.'),
      TOOL.tinker('Inspect Desk Pet Envelope in 3D TinkerStudio', 'Explore 3D clearances for legs, feet, and servo mounts.')
    ],
    conceptCheck: [
      {
        id: 'rb-exp-q1',
        prompt: 'Why should you power 4 servos from an external 4×AA battery pack instead of the microcontroller 3V/USB pin?',
        options: [
          'Servos only work with alternating current (AC).',
          'Four motors draw high current spikes that can brown out or damage the microcontroller.',
          'External batteries make servos spin continuously 360°.'
        ],
        correctIndex: 1,
        explanation: 'Motor startup spikes exceed safe USB/regulator limits; an external pack with a shared GND keeps the brain stable.'
      },
      {
        id: 'rb-exp-q2',
        prompt: 'When must you command servos to 90° during assembly?',
        options: [
          'Before screwing on the servo horns and legs.',
          'Only after the entire robot is glued shut.',
          'Only when the battery is completely dead.'
        ],
        correctIndex: 0,
        explanation: 'Pre-centering at 90° before locking horns gives equal left/right travel range and keeps software trim small.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Safe Power & Pinout Mastery', target: 'Explains external 4×AA power + shared GND + 90° pre-centering.' },
      { pillar: 'project', criterion: 'micro:bit Wiring Plan', target: 'Documents clear micro:bit pin assignments and says why each pin was chosen.' }
    ],
    aiCoachPrompts: [
      'Why do both battery negative and microcontroller GND need to connect together?',
      'What happens to leg symmetry if one servo horn is installed at 75° instead of 90°?'
    ],
    universeLink: {
      title: 'Connect to My Universe: Robotics Systems Mission',
      description: 'Apply sensor calibration and team engineering roles inside a live space mission.'
    }
  },
  empathise: {
    introHook: 'Great desk pets feel alive because they solve real student routines — gentle focus check-ins, playful wake-up alarms, and calm screen-free breaks.',
    videoSpotlight: {
      title: 'Empathy Mapping & 3-Sensor Pet Interactions',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Interview classmates about study distractions and annoying phone alarms before picking features.',
        'Map ultrasonic eyes (distance), capacitive touch (petting), and light sensors (flashlight feeding).',
        'Translate every user frustration into one friendly robot reaction.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Write 3 short questions about morning alarms and homework breaks.',
        'Design a 1-page Empathy Map & User Persona card in Canva.',
        'Test how ultrasonic, touch, and light sensors trigger pet moods in Step 2.'
      ],
      standard: [
        'Interview 3 classmates/family members and cluster real pain points.',
        'Map ultrasonic, touch, and light inputs to specific comforting companion responses.',
        'Create a clear User Persona visual and answer the Concept Check.'
      ],
      stretch: [
        'Compare false-trigger risks across all 3 sensors (sunlight glare, desk clutter, static touch).',
        'Design accessible multi-modal feedback combining LED expressions, buzzer pitch, and gentle motion.',
        'Synthesize user quotes into measurable UX targets (e.g., alarm dismiss in ≤3 seconds).'
      ]
    },
    academicConnections: [
      {
        subject: 'Humanities & Communication',
        topic: 'User Interviews, Active Listening & Empathy Synthesis',
        edmentumKeywords: ['english', 'language', 'communication', 'writing'],
        coachFallbackGuide: 'Ask open "tell me about the last time..." questions rather than yes/no questions about your robot idea.'
      }
    ],
    creativeTools: [
      TOOL.canva('Build User Persona & Empathy Map in Canva', 'Capture classmate quotes, pain points, and favourite pet moods.'),
      TOOL.edmentum('Review Sensor & Logic Concepts in Edmentum', 'Strengthen foundations in input-process-output reasoning.')
    ],
    conceptCheck: [
      {
        id: 'rb-emp-q1',
        prompt: 'Which sensor detects a hand waving within 15 cm to dismiss the smart alarm?',
        options: [
          'Ultrasonic distance sensor',
          'Soil moisture probe',
          'Slide potentiometer'
        ],
        correctIndex: 0,
        explanation: 'Ultrasonic sensors time echo pulses to measure hand distance cleanly without needing a button press.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Human-Centered Discovery', target: 'Persona reflects real classmate routine data.' },
      { pillar: 'independence', criterion: 'Sensor Mapping Clarity', target: 'Each sensor input links clearly to one user need.' }
    ],
    aiCoachPrompts: [
      'Help me rewrite a leading interview question into a past-experience question.',
      'How could my pet feel friendly without being distracting during quiet reading?'
    ]
  },
  define: {
    introHook: 'Give your robot a personality using a 5-mood finite state machine: Happy, Hungry, Sleepy, Bored, and Alarm Ringing — all driven by clean numeric rules.',
    videoSpotlight: {
      title: 'Designing a 5-Mood Tamagotchi State Machine',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Track 3 clear variables: Hunger (0–100), Happiness (0–100), and Energy (0–100).',
        'Priority rules prevent mood conflicts (e.g., Alarm Ringing overrides Bored).',
        'Measure real servo and battery dimensions with calipers before sketching your shell.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Virtual Pet Brain in Step 2 and experiment with Hunger, Happiness, and Energy sliders.',
        'Trigger all 5 moods and test how feeding (-20 Hunger) and petting (+15 Happiness) change states.',
        'Record your exact threshold rules in Step 4.'
      ],
      standard: [
        'Define clear numeric thresholds (e.g., Hunger ≥65, Energy ≤35) and transition triggers.',
        'Sketch a 1:1 cardboard mockup using caliper measurements for electronics.',
        'Complete the Concept Check and submit your state machine table.'
      ],
      stretch: [
        'Identify edge cases where two moods trigger simultaneously and specify strict state priority order.',
        'Add decay-rate math predicting how many minutes until the pet transitions from Happy to Hungry.',
        'Document a formal Problem Statement tied to verified alarm/study routine metrics.'
      ]
    },
    academicConnections: [
      {
        subject: 'Mathematics',
        topic: 'Inequalities, Threshold Ranges & Rate of Decay',
        edmentumKeywords: ['math', 'algebra', 'inequality', 'number', 'variable'],
        coachFallbackGuide: 'Write mood conditions using clean inequalities (Hunger ≥ 65) and verify no dead zones exist between ranges.'
      },
      {
        subject: 'Computing',
        topic: 'Finite State Machines & Conditional Logic',
        edmentumKeywords: ['computer', 'logic', 'coding', 'science'],
        coachFallbackGuide: 'Every state needs clear entry rules, an output (LED face + sound), and a reset action.'
      }
    ],
    creativeTools: [
      TOOL.canva('Draw 5-Mood State Flowchart in Canva', 'Visualize transitions between Happy, Hungry, Sleepy, Bored & Alarm.'),
      TOOL.edmentum('Practice Inequalities & Ratios in Edmentum', 'Apply numeric range logic to pet timer thresholds.')
    ],
    conceptCheck: [
      {
        id: 'rb-def-q1',
        prompt: 'If Hunger is 70 AND Energy is 25 at the same time, what solves the mood conflict in code?',
        options: [
          'Adding a strict priority order (e.g., Alarm > Hungry > Sleepy > Bored > Happy).',
          'Deleting the Energy variable forever.',
          'Turning off the microcontroller.'
        ],
        correctIndex: 0,
        explanation: 'Ordered if/else-if priority ensures the robot always picks one predictable mood instead of flickering.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'State Logic Precision', target: 'All 5 moods have unambiguous thresholds and recovery triggers.' },
      { pillar: 'project', criterion: '1:1 Fit Mockup', target: 'Cardboard/caliper spec accounts for 4 servos + 4×AA pack.' }
    ],
    aiCoachPrompts: [
      'Help me decide whether Hungry or Sleepy should win when both thresholds cross.',
      'How fast should Happiness drop so the pet feels lively without being stressful?'
    ]
  },
  ideate: {
    introHook: 'Shape a character people want on their desk! Design legs, feet, and head shells with 2.5–3.0 mm wall thickness so your 3D prints survive real walking cycles.',
    videoSpotlight: {
      title: '3D Shell Modeling, Wall Thickness & Slicing Checks',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Use 2.5–3.0 mm walls, 20% infill, and 3 wall loops for strong yet light bipedal legs.',
        'Leave ±0.3–0.5 mm tolerance around servo pockets so parts snap without cracking.',
        'Export STLs oriented flat to reduce wasted support material.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open 3D TinkerStudio and block out your Robo-Buddy head, torso, and sturdy wide feet.',
        'Run the Mesh Check and save your model straight back to this mission.',
        'Preview walking weight shifts inside the Servo Centering & Gait Lab.'
      ],
      standard: [
        'Model bipedal legs, servo mounts, and sensor cutouts with 2.5–3.0 mm walls.',
        'Run a flat-bench dry run of electronics before committing to the full print.',
        'Complete the Concept Check and attach your 3D TinkerStudio artifact.'
      ],
      stretch: [
        'Optimize center of mass lower toward the ankles to widen the single-leg stability margin.',
        'Calculate filament mass and print time trade-offs between 15% vs. 20% infill.',
        'Design cable-routing channels inside the torso to avoid pinching wires at hip rotation limits.'
      ]
    },
    academicConnections: [
      {
        subject: 'Design & Geometry',
        topic: '3D Tolerances, Surface Area & Center of Mass',
        edmentumKeywords: ['geometry', 'math', 'measurement', 'volume', 'design'],
        coachFallbackGuide: 'Compare the sole footprint area against total robot height; wider soles increase tip resistance.'
      }
    ],
    creativeTools: [
      TOOL.tinker('Model Custom Shell in 3D TinkerStudio', 'Design head, torso, sensor sockets & legs, then run Mesh Check.'),
      TOOL.canva('Create Character Turnaround Sheet in Canva', 'Sketch front/side/back views with colour palette and expression icons.')
    ],
    conceptCheck: [
      {
        id: 'rb-ide-q1',
        prompt: 'Why should 3D-printed servo pockets include a small clearance gap (around 0.3–0.5 mm)?',
        options: [
          'Printed plastic shrinks and expands slightly, so zero clearance makes parts fail to fit.',
          'Servos need to slide loosely back and forth while walking.',
          'Clearance gaps increase battery voltage.'
        ],
        correctIndex: 0,
        explanation: 'Real FDM printers have slight dimensional variance; small clearances prevent cracked walls and forced fits.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Print-Ready 3D Geometry', target: '2.5–3.0 mm walls, sensor openings, and verified mesh check.' },
      { pillar: 'knowledge', criterion: 'Stability-Aware Design', target: 'Explains how foot width and battery position affect balance.' }
    ],
    aiCoachPrompts: [
      'My Robo-Buddy tips forward when lifting a foot — what shell tweak moves mass lower?',
      'How do I avoid printing fragile overhangs around the ultrasonic eye sockets?'
    ]
  },
  prototype: {
    embeddedSteamLab: LAB_CODING,
    introHook: 'Bring your companion to life! Pre-center all 4 servos to 90°, keep software trims within ±5°, pass the 5-step walk bench test, and code your Virtual Pet Brain.',
    videoSpotlight: {
      title: '4-Phase Walking Gait & Tamagotchi Code Integration',
      duration: '5 min visual brief',
      keyTakeaways: [
        'Weight shift → lift opposite foot → swing hip → level foot completes one smooth bipedal cycle.',
        'Software trims stay within ±5°; anything larger means re-seating the physical servo horn.',
        'Test walking separately from mood timers before combining both scripts.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Servo Centering & Gait Lab in Step 2 and center all 4 servos (LH, RH, LF, RF).',
        'Keep every trim within ±5° and verify all 4 phases stay balanced in Forward walk.',
        'Open the Micro:bit & Coding Lab to draft your mood display + alarm dismiss loop.'
      ],
      standard: [
        'Verify balanced gait phases for Forward, Backward, and Turn Left in the Gait Lab.',
        'Test your Virtual Pet Brain timers and smart alarm dismiss rule (3 touches or wave <15 cm).',
        'Record Bench Test 1 pass evidence in Step 4.'
      ],
      stretch: [
        'Design a custom Moonwalk or Wave routine while keeping single-foot balance margin positive.',
        'Refactor blocking sleep delays into non-blocking timer checks so sensors stay responsive.',
        'Log full voltage/current observations during continuous 30-second walk cycles.'
      ]
    },
    academicConnections: [
      {
        subject: 'Mathematics',
        topic: 'Signed Angles, Trim Offsets & Periodic Cycles',
        edmentumKeywords: ['math', 'angle', 'integer', 'function', 'graph'],
        coachFallbackGuide: 'Model each servo angle as 90° + trim + gaitOffset and check that total angles stay strictly inside 45°–135°.'
      },
      {
        subject: 'Computing',
        topic: 'Modular Loops & Non-Blocking Sensor Polling',
        edmentumKeywords: ['computer', 'coding', 'algorithm', 'logic'],
        coachFallbackGuide: 'Separate gait helper functions from mood-timer updates so one feature can be debugged without breaking the other.'
      }
    ],
    creativeTools: [
      TOOL.microbit('Code Pet Moods & Alarm in Micro:bit Lab', 'Build LED expressions, button reactions & non-blocking timers.'),
      TOOL.tinker('Refine Servo Mounts in 3D TinkerStudio', 'Adjust any joint bracket tolerances found during assembly.')
    ],
    conceptCheck: [
      {
        id: 'rb-pro-q1',
        prompt: 'What should you do if a foot needs +14° of software trim just to stand flat?',
        options: [
          'Keep adding software trim until +40°.',
          'Detach the servo horn, re-center at 90°, and physically re-seat it closer to level.',
          'Unplug that foot servo permanently.'
        ],
        correctIndex: 1,
        explanation: 'Software trim should stay within ±5°; larger offsets steal travel range and stress the horn.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Bench Test 1 (Walk + Moods)', target: '4 servos centered, trims ±5°, 5-step balanced walk & alarm logic.' },
      { pillar: 'knowledge', criterion: 'Modular Debugging', target: 'Tests gait and sensor loops independently before integrating.' }
    ],
    safetyCheck: {
      title: 'Pre-Build Servo & Battery Safety Check',
      coachRequired: true,
      items: [
        'Pre-center every servo horn to 90° BEFORE tightening screws so limbs cannot jam or strip gears.',
        'Power all 4 servos from the external 4×AA battery rail with a shared GND — never from the microcontroller logic pin.',
        'Check polarity carefully (+/−) and verify zero bare wire shorts before inserting batteries.',
        'Keep fingers clear of moving leg joints and follow hotend/bed safety when using 3D-printed parts.'
      ]
    },
    aiCoachPrompts: [
      'My robot leans left when lifting the right foot — which foot trim should I nudge first?',
      'How do I let a student dismiss the alarm by waving without waiting for a walk loop to finish?'
    ],
    universeLink: {
      title: 'Connect to My Universe: Robotics Crew Sync',
      description: 'Practice debugging multi-sensor logic under mission constraints with your crew.'
    }
  },
  test: {
    introHook: 'Time for proof! Run the 40-Point Reliability Benchmark (20 walking + 10 alarm + 10 sensor care trials), fix weak spots for Version 2.0, and hit ≥32/40 passes.',
    videoSpotlight: {
      title: 'Running a Fair 40-Point Reliability Benchmark',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Log every pass and fail honestly — a failed trial tells you exactly what to upgrade in V2.0.',
        'Rubber foot grips and zip-tied cables typically produce the biggest reliability jump.',
        'Write a crisp 1-page Quick-Start User Manual so first-time users can operate it without help.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the 40-Point Benchmark Scorecard in Step 2 and log your walk, alarm, and sensor trials.',
        'Spot the lowest-scoring category and pick ONE upgrade (grips, cable tie, or sensor threshold).',
        'Submit your pass rate and V2.0 fix note in Step 4.'
      ],
      standard: [
        'Complete all 40 benchmark trials (20 walk, 10 alarm, 10 care) and verify the ≥32/40 (80%) target.',
        'Implement at least one physical/code V2.0 fix and document before-vs-after reliability.',
        'Create a clean 1-page Quick-Start User Manual in Canva.'
      ],
      stretch: [
        'Break down failure modes by percentage (slip vs. false trigger vs. brown-out reset).',
        'Re-test on two desk surfaces (wood vs. laminate) and document friction differences.',
        'Compute confidence margins across V1 vs. V2 trial batches.'
      ]
    },
    academicConnections: [
      {
        subject: 'Statistics & Data',
        topic: 'Pass Rates, Percentages & Failure Mode Comparison',
        edmentumKeywords: ['statistics', 'percent', 'ratio', 'data', 'math'],
        coachFallbackGuide: 'Compute pass rate as (passes ÷ 40) × 100 and compare V1 vs. V2 percentage gains.'
      }
    ],
    creativeTools: [
      TOOL.canva('Design 1-Page Quick-Start Manual in Canva', 'Make visual icons showing how to pet, feed, and dismiss the alarm.'),
      TOOL.edmentum('Review Percentages & Data in Edmentum', 'Strengthen quantitative benchmark analysis.')
    ],
    conceptCheck: [
      {
        id: 'rb-tst-q1',
        prompt: 'What is the passing target on the 40-Point Reliability Benchmark?',
        options: [
          '10 out of 40 (25%)',
          '20 out of 40 (50%)',
          '32 out of 40 (80%) or higher'
        ],
        correctIndex: 2,
        explanation: 'At least 32/40 successful trials (80%) demonstrates a dependable desk companion ready for showcase.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Honest Trial Logging', target: 'All 40 trials recorded with identified failure causes.' },
      { pillar: 'project', criterion: 'Version 2.0 Upgrade Impact', target: 'Clear physical or threshold fix verified by re-test.' }
    ],
    safetyCheck: {
      title: 'Pre-Test Reliability Run Safety Check',
      coachRequired: true,
      items: [
        'Inspect battery pack leads and servo mounts for loose screws or warm connections before running 40 trials.',
        'Keep fingers clear of hip and ankle servo pinch points while the robot is powered.',
        'Run walking tests on a flat surface away from table edges so the robot cannot drop.',
        'Ask your coach to verify external 4×AA power shutoff works cleanly before starting timed runs.'
      ]
    },
    aiCoachPrompts: [
      'My robot passed 18/20 walks but only 5/10 sensor-care checks — what should I tune first?',
      'Help me calculate the percentage gain from 27/40 to 35/40.'
    ]
  },
  share: {
    introHook: 'Welcome to the Robo-Buddy Pet Adoption Fair! Show how your walking robot responds live, defend your 40-point data, and lock your MTC growth reflection.',
    videoSpotlight: {
      title: 'Pitching a Live Hardware Companion in 5 Minutes',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Lead with a live 20-second demo (wave to dismiss alarm or pet for Happy face).',
        'Share one real failure you solved between V1 and V2 with benchmark numbers.',
        'Hand visitors your 1-page Quick-Start Manual so they can interact themselves.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Check your Benchmark Scorecard & Virtual Pet Brain summary in Step 2.',
        'Build a crisp 3–5 slide Adoption Fair pitch deck in Canva.',
        'Submit your final showcase link and reflection in Step 4.'
      ],
      standard: [
        'Prepare a 5-minute demo covering problem, 3D shell, 5-mood brain, and 40-point reliability data.',
        'Rehearse answers for judges about battery safety, servo centering, and V2 upgrades.',
        'Lock your final portfolio evidence for coach verification.'
      ],
      stretch: [
        'Include BOM cost breakdown and sustainability/repairability notes (replaceable servo mounts).',
        'Lead a peer critique explaining how your state machine could scale to a real assistive desk device.',
        'Reflect on all 7 Future Skills with concrete artifact citations.'
      ]
    },
    academicConnections: [
      {
        subject: 'Communication',
        topic: 'Technical Pitching & Evidence-Backed Q&A',
        edmentumKeywords: ['english', 'presentation', 'speech', 'writing'],
        coachFallbackGuide: 'Structure answers as Claim → Trial Data → Design Fix so every answer stays concise.'
      }
    ],
    creativeTools: [
      TOOL.canva('Build Adoption Fair Pitch Deck in Canva', 'Showcase your robot character, pinout, and 40-point score.'),
      TOOL.universe('Celebrate & Continue in My Universe', 'Bring your engineering habits to your next crew mission!')
    ],
    conceptCheck: [
      {
        id: 'rb-shr-q1',
        prompt: 'What makes a hardware showcase convincing to judges and parents?',
        options: [
          'Hiding every failed test so it looks magically easy.',
          'Showing a live demo backed by honest V1→V2 benchmark numbers.',
          'Reading a 5-page script word for word.'
        ],
        correctIndex: 1,
        explanation: 'Real engineers earn trust by demonstrating working hardware and explaining evidence-driven fixes.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Showcase Demo Readiness', target: 'Smooth live interaction plus visual pitch deck & manual.' },
      { pillar: 'independence', criterion: 'Metacognitive Reflection', target: 'Clearly articulates iteration lessons and growth skills.' }
    ],
    aiCoachPrompts: [
      'Help me write a punchy 20-second opening hook for the Pet Adoption Fair.',
      'Give me 3 tough judge questions about my battery setup and gait trim.'
    ],
    universeLink: {
      title: 'Carry Your Robotics Badges into My Universe',
      description: 'Keep leveling up engineering and coding skills on crew galaxy missions!'
    }
  }
};

/* ========================================================================== */
/* 2. STREETPAWS — THE COMMUNITY ANIMAL RESCUE APP                            */
/* ========================================================================== */
const STREETPAWS_PHASES = {
  explore: {
    introHook: 'Every day, neighborhood street dogs and cats face hunger, traffic, and untreated injuries — while kind people want to help but do not know where help is needed most.',
    videoSpotlight: {
      title: 'Mapping Street Animal Needs Safely',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Observe safely from a distance — never approach an unfamiliar injured animal.',
        'Map real problem hotspots (food shortages, busy roads, shade gaps, clinic distance).',
        'Spot who is already helping: local feeders, vets, shelters, and volunteers.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Build a "Day in the Life of a Street Dog" visual storyboard in Canva.',
        'Preview the Persona & Problem Statement Builder in Step 2.',
        'Complete the Concept Check and submit one neighborhood safety observation.'
      ],
      standard: [
        'Document 4 daily hazards street animals face and identify existing community helpers.',
        'Create a safe neighbourhood hazard map marking feeding spots and high-traffic corners.',
        'Log your exploration findings in Step 4.'
      ],
      stretch: [
        'Analyze peak heat, traffic density, and shelter gaps using simple frequency counts.',
        'Compare barriers that prevent busy neighbors from helping (trust, time, cost transparency).',
        'Draft an ethical safety checklist for student observation and app location privacy.'
      ]
    },
    academicConnections: [
      {
        subject: 'Social Studies',
        topic: 'Civic Responsibility, Urban Safety & Community Systems',
        edmentumKeywords: ['social', 'civics', 'geography', 'community', 'history'],
        coachFallbackGuide: 'Map which community roles (feeders, vets, local officials, adopters) already exist and where gaps occur.'
      }
    ],
    creativeTools: [
      TOOL.canva('Create Street Dog Storyboard in Canva', 'Illustrate a day in the life of a local street animal.'),
      TOOL.universe('Explore Community Strategy in My Universe', 'Practice systems thinking and role collaboration.')
    ],
    conceptCheck: [
      {
        id: 'sp-exp-q1',
        prompt: 'What is the #1 safety rule when observing street animals for your project?',
        options: [
          'Pick them up immediately to take a selfie.',
          'Observe calmly from a safe distance and contact trained adult rescuers if injured.',
          'Chase them across the street to check their health.'
        ],
        correctIndex: 1,
        explanation: 'Injured or scared animals can bite defensively; safe observation protects both people and animals.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Safe Field Observation', target: 'Identifies real risks while following animal-safety rules.' },
      { pillar: 'project', criterion: 'Community Asset Mapping', target: 'Maps existing helpers and unaddressed gaps clearly.' }
    ],
    aiCoachPrompts: [
      'What 3 things should go on our safe neighborhood animal hazard map?',
      'Why might sharing exact street locations publicly need safety rules?'
    ],
    universeLink: {
      title: 'Connect to My Universe: Civic Envoy Mission',
      description: 'Practice coordinating roles to protect vulnerable groups in a shared mission.'
    }
  },
  empathise: {
    introHook: 'A great rescue app is built WITH feeders, pet lovers, and volunteers — not guessed in a classroom. Discover what makes helping easy, trustworthy, and fast.',
    videoSpotlight: {
      title: 'Interviewing Helpers Without Leading Questions',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Keep surveys short (5 clear questions) so busy volunteers actually reply.',
        'Ask about real past experiences: "When did you last try to help a stray?"',
        'Sort answers into Says, Thinks, Does, and Feels on an Empathy Map.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Draft 5 simple ESL-friendly interview questions for pet lovers or feeders.',
        'Build 2 visual Empathy Maps in Canva using real quotes.',
        'Start filling helper notes in the Persona Builder (Step 2).'
      ],
      standard: [
        'Survey 10+ community members and spot the top 3 barriers to donating or volunteering.',
        'Organize quotes into two distinct Empathy Maps (e.g., feeder vs. student donor).',
        'Answer the Concept Check and submit your interview insights.'
      ],
      stretch: [
        'Quantify survey results in bar charts showing trust vs. convenience vs. cost concerns.',
        'Compare stakeholder tensions (e.g., urgent vet alerts vs. volunteer burnout).',
        'Translate raw quotes into concrete app privacy and verification requirements.'
      ]
    },
    academicConnections: [
      {
        subject: 'Language & Research',
        topic: 'Survey Design, Summarizing Quotes & Active Listening',
        edmentumKeywords: ['english', 'writing', 'reading', 'communication'],
        coachFallbackGuide: 'Group responses into themes and keep exact short quotes as evidence of user need.'
      }
    ],
    creativeTools: [
      TOOL.canva('Build Empathy Maps in Canva', 'Capture Says, Thinks, Does & Feels from real helpers.'),
      TOOL.edmentum('Strengthen Data Summary Skills in Edmentum', 'Practice turning survey counts into clear percentages.')
    ],
    conceptCheck: [
      {
        id: 'sp-emp-q1',
        prompt: 'Which interview question uncovers honest helper behavior?',
        options: [
          'Would you definitely download our amazing new app?',
          'Tell me about the last time you wanted to help a stray animal — what was hard?',
          'Do you love cute puppies?'
        ],
        correctIndex: 1,
        explanation: 'Past-experience questions reveal real obstacles instead of polite guesses.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Authentic Stakeholder Evidence', target: 'Captures real quotes and survey counts from multiple roles.' },
      { pillar: 'independence', criterion: 'Insight Synthesis', target: 'Turns raw feedback into clear user pain points.' }
    ],
    aiCoachPrompts: [
      'Turn this yes/no question into a friendly 5-word interview prompt.',
      'How can I verify a feeder request is trustworthy inside the app?'
    ]
  },
  define: {
    introHook: 'Turn interviews into action! Create 3 clear User Personas (like Auntie Mali), write crisp problem statements, and lock the 4 core StreetPaws app pillars.',
    videoSpotlight: {
      title: '3 Personas & The 4 StreetPaws App Pillars',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Personas keep the whole team designing for real humans (Donor, Feeder, Rescuer/Adopter).',
        'Every key action in the app must work in 3 taps or fewer (the 3-Click Rule).',
        'The 4 pillars: Food Donation, Volunteer Feeding Map, Medical SOS, and Safe Adoption.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Persona & Problem Statement Builder in Step 2.',
        'Fill in all 3 personas and complete a 1-sentence problem statement for each.',
        'Check off the 3-Click Rule across all 4 app pillars.'
      ],
      standard: [
        'Complete 3 grounded personas, problem statements, and safety verification rules.',
        'Assign team roles and set up a clear Kanban task plan.',
        'Complete the Concept Check and submit your Persona Builder milestone.'
      ],
      stretch: [
        'Add moderation/scam-prevention workflows for Medical SOS vet bills.',
        'Define measurable success KPIs (e.g., time to claim a feeding slot, receipt transparency).',
        'Document accessibility goals (high contrast, large tap targets, bilingual EN/TH labels).'
      ]
    },
    academicConnections: [
      {
        subject: 'Design & Logic',
        topic: 'User Journeys & Information Architecture',
        edmentumKeywords: ['technology', 'writing', 'logic', 'communication'],
        coachFallbackGuide: 'Count every screen tap from Home to completed action; remove unnecessary menus.'
      }
    ],
    creativeTools: [
      TOOL.canva('Create 3 User Persona Cards in Canva', 'Design visual profile cards for Auntie Mali, Donor & Volunteer.'),
      TOOL.edmentum('Review Clear Persuasive Writing in Edmentum', 'Sharpen concise ESL-friendly problem statements.')
    ],
    conceptCheck: [
      {
        id: 'sp-def-q1',
        prompt: 'What does the StreetPaws "3-Click Rule" guarantee?',
        options: [
          'Users must watch 3 ads before donating.',
          'Users can reach Food Donation, Feeding Map, SOS, or Adoption in 3 taps or fewer.',
          'Every screen can only have 3 words.'
        ],
        correctIndex: 1,
        explanation: 'Low tap counts keep urgent rescue workflows fast and stress-free on mobile phones.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Complete Persona & 4-Pillar Plan', target: '3 personas + clear problem statements + 3-click paths.' },
      { pillar: 'knowledge', criterion: 'Safety & Trust Rules', target: 'Includes verification for donations and safe meetups.' }
    ],
    aiCoachPrompts: [
      'Help me shorten my problem statement to one clear sentence without naming a feature.',
      'What proof should a Medical SOS post include so donors trust it?'
    ]
  },
  ideate: {
    introHook: 'Sketch fast before building pixels! Design your brand identity, paper-test 6 phone wireframes, and calculate honest Thai Baht food and vet budgets.',
    videoSpotlight: {
      title: 'Paper Phone Wireframes & THB Rescue Maths',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Low-fidelity paper wireframes catch confusing buttons in minutes instead of hours.',
        'Real Thai Baht (THB) prices turn vague "donate money" buttons into concrete meals (e.g., 25 THB = 1 day of food).',
        'Pair your digital app with a physical QR Feeding Station sign for street visibility.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Preview the 4-Pillar App Prototype tool in Step 2 to test food math and screen flow.',
        'Create your app logo, colours, and 6 wireframe cards in Canva.',
        'Sketch a simple QR Feeding Station sign in 3D TinkerStudio or Canva.'
      ],
      standard: [
        'Design brand identity (logo, palette, slogan) and 6 paper phone wireframes.',
        'Run a "Paper Phone Test" with a classmate tapping through the screens.',
        'Calculate real THB costs for daily kibble, vaccines, and sterilization.'
      ],
      stretch: [
        'Build a transparent unit-cost breakdown showing 0% hidden fee vs. clinic receipt verification.',
        'Design a weather-resistant 3D-printed QR badge holder in TinkerStudio for outdoor stations.',
        'Test alternative navigation patterns (bottom tabs vs. action cards) with 2 users.'
      ]
    },
    academicConnections: [
      {
        subject: 'Mathematics',
        topic: 'Thai Baht Unit Rates, Ratios & Monthly Budgets',
        edmentumKeywords: ['math', 'ratio', 'percent', 'algebra', 'number'],
        coachFallbackGuide: 'Divide bulk food bag cost (THB) by total daily portions to show donors exact meal impact.'
      }
    ],
    creativeTools: [
      TOOL.canva('Design Logo & 6 App Wireframes in Canva', 'Build cohesive brand colors, icons, and tappable phone layouts.'),
      TOOL.tinker('Model QR Feeding Station Sign in 3D TinkerStudio', 'Prototype a durable rainproof QR plate for feeding corners.')
    ],
    conceptCheck: [
      {
        id: 'sp-ide-q1',
        prompt: 'Why show donors "100 THB = 4 nutritious meals" instead of only "Please donate"?',
        options: [
          'Transparent unit maths builds trust and helps donors picture their exact impact.',
          'Apps are not allowed to show buttons without numbers.',
          'It makes the button harder to tap.'
        ],
        correctIndex: 0,
        explanation: 'Clear real-world Thai Baht impact maths turns empathy into confident, measurable community action.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Cohesive Wireframes & Brand', target: '6 screens covering all 4 pillars with clear navigation.' },
      { pillar: 'knowledge', criterion: 'Transparent THB Maths', target: 'Accurate food and vet cost calculations per animal/month.' }
    ],
    aiCoachPrompts: [
      'A 10 kg bag costs 650 THB and feeds 25 meals — how much is 1 meal?',
      'Which 6 screens should go first in our Paper Phone Test?'
    ]
  },
  prototype: {
    introHook: 'Build your clickable StreetPaws app across all 4 pillars — Food Donation, Volunteer Map, Medical SOS, and Safe Adoption — paired with a real QR Feeding Station mockup.',
    videoSpotlight: {
      title: 'Building the 4-Pillar Clickable App Prototype',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Use consistent buttons, badges (Vaccinated / Sterilized), and clear Urgent alerts.',
        'Link every navigation icon so users never hit a dead-end screen.',
        'Connect the physical QR plate to your digital app demo.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the 4-Pillar App Prototype in Step 2 and configure Food, Map, SOS, and Adoption.',
        'Design polished clickable screens in Canva and double-check every button link.',
        'Submit a shareable link or screenshot evidence in Step 4.'
      ],
      standard: [
        'Complete all 4 core interactive app features with realistic Thai community data.',
        'Build a physical or 3D-modeled QR Feeding Station companion sign.',
        'Verify the 3-Click Rule works from the home screen to every key action.'
      ],
      stretch: [
        'Add bilingual EN/TH microcopy and colorblind-safe status pills across SOS urgency levels.',
        'Include an interactive funding progress bar with verified vet invoice modal.',
        'Document privacy-by-design choices for volunteer GPS and animal location pins.'
      ]
    },
    academicConnections: [
      {
        subject: 'Computing & UX',
        topic: 'Interactive Prototyping, Navigation Flows & Accessibility',
        edmentumKeywords: ['computer', 'technology', 'design', 'math'],
        coachFallbackGuide: 'Check contrast, tap-target size, and zero dead links before moving to usability testing.'
      }
    ],
    creativeTools: [
      TOOL.canva('Build Clickable App Screens in Canva', 'Polish home navigation, SOS cards, map pins & adoption profiles.'),
      TOOL.tinker('Prototype QR Station Mount in 3D TinkerStudio', 'Prepare the physical community touchpoint for showcase day.')
    ],
    conceptCheck: [
      {
        id: 'sp-pro-q1',
        prompt: 'What status badges help adopters make safe, responsible choices on an adoption profile?',
        options: [
          'Only a blurry photo with no health info.',
          'Clear Vaccinated, Sterilized, temperament, and shelter contact badges.',
          'Random countdown timers.'
        ],
        correctIndex: 1,
        explanation: 'Verified medical and temperament tags protect both the rescued animal and the adopting family.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Working 4-Pillar Prototype', target: 'Food, Map, SOS & Adoption flows all navigable end-to-end.' },
      { pillar: 'independence', criterion: 'Visual Clarity & Accessibility', target: 'Readable labels, contrast, and consistent navigation.' }
    ],
    aiCoachPrompts: [
      'My Medical SOS screen feels crowded — what should stay above the fold?',
      'How do I show a clear funding progress bar for vet bills?'
    ],
    universeLink: {
      title: 'Connect to My Universe: Design Lab Crew',
      description: 'Refine communication and user-centered design skills inside a collaborative mission.'
    }
  },
  test: {
    introHook: 'Hand your phone to 5 real users and stay silent! Watch where they hesitate, log every stumble in a Test & Fix Table, and ship Version 2.0.',
    videoSpotlight: {
      title: 'Unassisted 5-User Usability Testing',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Give tasks ("Find a vaccinated dog to adopt") — NEVER point to the button.',
        'Log hesitation time and mis-taps objectively without defending your design.',
        'Show at least 3 concrete "Before & After" fixes in Version 2.0.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Ask 3–5 classmates or teachers to test your app prototype while you watch quietly.',
        'Start polishing your 8-slide deck inside the Showcase Pitch Script tool (Step 2).',
        'Log 1 real UI bug and fix it for Version 2.0.'
      ],
      standard: [
        'Run unassisted tests with 5 outside users and complete a Test & Fix Table.',
        'Ship Version 2.0 with at least 3 documented Before & After screenshots.',
        'Draft your 8-slide pitch deck and exhibition poster in Canva.'
      ],
      stretch: [
        'Track task-completion success rate (%) and average taps-to-complete per pillar.',
        'Compare V1 vs. V2 usability error rates in a clear visual chart.',
        'Re-test your top fix with 2 new users to verify the stumble is gone.'
      ]
    },
    academicConnections: [
      {
        subject: 'Data & Evaluation',
        topic: 'Usability Metrics, Before/After Analysis',
        edmentumKeywords: ['statistics', 'data', 'percent', 'writing'],
        coachFallbackGuide: 'Record task completion time or tap count before and after each UI change.'
      }
    ],
    creativeTools: [
      TOOL.canva('Create Before/After Slide & Poster in Canva', 'Highlight the 3 biggest usability upgrades you shipped.'),
      TOOL.edmentum('Practice Clear Data Charts in Edmentum', 'Turn 5-user test scores into persuasive visuals.')
    ],
    conceptCheck: [
      {
        id: 'sp-tst-q1',
        prompt: 'During an unassisted usability test, a tester taps the wrong tab. What should you do?',
        options: [
          'Take the phone away and show them immediately.',
          'Stay calm, write down what confused them, and let them try to recover.',
          'Argue that the button was obviously clear.'
        ],
        correctIndex: 1,
        explanation: 'Every mis-tap is free gold — watching quietly shows what real users will experience later.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Unbiased Test Log', target: '5 honest user observations captured without coaching.' },
      { pillar: 'project', criterion: 'Verified V2.0 Fixes', target: '3 visible Before/After improvements tied to test notes.' }
    ],
    aiCoachPrompts: [
      'Two testers missed the Volunteer Map icon — how can we make it clearer?',
      'Help me write a clean task prompt for testing the Food Donation flow.'
    ]
  },
  share: {
    introHook: 'Launch StreetPaws! Deliver your timed 10-minute team pitch, demo the live app + QR Feeding Station, and invite visitors to support real animal welfare.',
    videoSpotlight: {
      title: 'The 10-Minute StreetPaws Live Launch Pitch',
      duration: '3 min visual brief',
      keyTakeaways: [
        '4 speakers share balanced slots — rehearse with the built-in countdown timer.',
        'Walk the audience through a real story (Auntie Mali) before showing app features.',
        'Finish with a concrete community call-to-action (QR sign / pet-food drive).'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Showcase Pitch Script in Step 2 and fill in every blank line.',
        'Practice speaking with the rehearsal timer so each speaker stays within ±15 seconds.',
        'Submit your final Canva deck link and reflection in Step 4.'
      ],
      standard: [
        'Finalize your 8-slide deck, live demo flow, and QR station display.',
        'Complete a full timed 10-minute team rehearsal.',
        'Submit final MTC portfolio evidence and impact summary.'
      ],
      stretch: [
        'Prepare crisp data-backed answers for Q&A on donation transparency, stray safety, and scaling.',
        'Document a partner outreach plan for a real local rescue shelter or school club.',
        'Capture visitor feedback cards at your booth as post-launch validation.'
      ]
    },
    academicConnections: [
      {
        subject: 'Communication',
        topic: 'Persuasive Storytelling & Timed Team Delivery',
        edmentumKeywords: ['english', 'speech', 'presentation', 'communication'],
        coachFallbackGuide: 'Hook with one human/animal story, prove with THB math + 5-user data, close with an easy next step.'
      }
    ],
    creativeTools: [
      TOOL.canva('Finalize 8-Slide Launch Deck in Canva', 'Polish visuals, Thai Baht charts, and live demo transitions.'),
      TOOL.universe('Continue Your Civic Impact in My Universe', 'Bring teamwork & empathy to new challenges!')
    ],
    conceptCheck: [
      {
        id: 'sp-shr-q1',
        prompt: 'Why rehearse with a timer before the StreetPaws Showcase?',
        options: [
          'So every speaker gets fair time and the live demo never gets cut off.',
          'So you can speak as fast as possible.',
          'So you never need slides.'
        ],
        correctIndex: 0,
        explanation: 'Staying within ±15 seconds per slot keeps the audience engaged and saves time for live Q&A.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Complete Launch Package', target: 'Polished 8-slide deck, working app demo & QR station.' },
      { pillar: 'independence', criterion: 'Timed Delivery & Q&A', target: 'Confident, balanced team pitch with evidence-backed answers.' }
    ],
    aiCoachPrompts: [
      'Help tighten my 2-minute speaker slot so it hits our story, demo, and THB impact.',
      'What tough Q&A questions might parents or shelter guests ask us?'
    ],
    universeLink: {
      title: 'StreetPaws Complete — Keep Building in My Universe',
      description: 'Apply your UX, budgeting, and leadership skills on your next crew mission!'
    }
  }
};

/* ========================================================================== */
/* 3. PROJECT VOYAGER (3D-Printed RC Truck & Solar Charging Bay)              */
/* ========================================================================== */
const VOYAGER_PHASES = {
  explore: {
    introHook: 'Measure twice, print once! Every custom RC truck shell and solar charging bay starts with exact frame dimensions, team roles, and real Bangkok sunlight readings.',
    videoSpotlight: {
      title: 'Measuring the Voyager Frame & Sunlight Power',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Measure Total Length, Width, Wheelbase, Height, and Mounting Posts accurately in mm.',
        'Measure outdoor sunlight angle and voltage before sizing your solar charging roof.',
        'Assign clear team roles so CAD, wiring, chassis, and testing all move together.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Role Portfolio & Friday Log in Step 2 and pick your team role.',
        'Check the Solar Bay Angle & Clearance tool to see how tilt affects charge gain.',
        'Answer the Concept Check and submit your baseline frame dimensions.'
      ],
      standard: [
        'Record all key Voyager chassis measurements and benchmark baseline RC motor power.',
        'Test outdoor sunlight conditions and record tilt-angle observations.',
        'Complete your Week 1 Friday Show, Tell, Reflect log.'
      ],
      stretch: [
        'Compare solar irradiance changes across morning, midday, and late-afternoon Bangkok sun angles.',
        'Estimate charging time from panel watts vs. battery Wh capacity (accounting for loss).',
        'Document measurement uncertainty (±mm) from calipers vs. rulers.'
      ]
    },
    academicConnections: [
      {
        subject: 'Physics & Maths',
        topic: 'Solar Tilt Angles, Power (W = V × I) & Precision Measurement',
        edmentumKeywords: ['physics', 'math', 'geometry', 'energy', 'measurement'],
        coachFallbackGuide: 'Calculate panel power P = V × I and compare measured vs. rated values in sun vs. partial shade.'
      }
    ],
    creativeTools: [
      TOOL.solarCar('Explore Solar Car Physics Lab', 'Investigate panel tilt, weight, and drive ratios interactively.'),
      TOOL.tinker('Inspect Truck Envelope in 3D TinkerStudio', 'Start thinking in 3D mm coordinates and mounting clearances.')
    ],
    conceptCheck: [
      {
        id: 'voy-exp-q1',
        prompt: 'Why must you measure wheelbase and mounting posts accurately BEFORE modeling a 3D shell?',
        options: [
          'So the shell clears the wheels and bolts cleanly to the frame without wasting filament.',
          'Because PLA plastic cannot bend at all.',
          'Because solar panels only fit flat roofs.'
        ],
        correctIndex: 0,
        explanation: 'Accurate mm measurements prevent wheel rub, misaligned bolt holes, and failed multi-hour reprints.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Measurement Precision', target: 'Length, width, wheelbase, height & mount posts logged in mm.' },
      { pillar: 'project', criterion: 'Role Clarity', target: 'Team roles and Friday reflection rhythm active.' }
    ],
    aiCoachPrompts: [
      'My panel outputs 6V and 0.4A — how many Watts is that and how fast does it charge a 7.4V battery?',
      'Which frame measurement changes most if wheels turn at full lock?'
    ],
    universeLink: {
      title: 'Connect to My Universe: Solar & Rover Engineering',
      description: 'Test energy trade-offs and teamwork across space rover missions.'
    }
  },
  empathise: {
    introHook: 'Define your "No-Go Zones" so tires never scrape, choose safer battery chemistry (LiPo vs. Li-ion), and sketch 3 bold truck shell + solar bay concepts.',
    videoSpotlight: {
      title: 'No-Go Zones, Battery Safety & Concept Sketching',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Keep clear wheel-well and steering-turn zones so suspension compression never hits the shell.',
        'Respect LiPo/Li-ion charging safety rules, fuses, and an accessible ON/OFF switch.',
        'Sketch 3 distinct options before committing to CAD.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Check the 3D Shell & Slicing Checker in Step 2 to see safe print limits.',
        'Sketch 3 truck body silhouettes and 1 solar roof bay concept in Canva.',
        'Complete the Concept Check and note your #1 battery safety rule.'
      ],
      standard: [
        'Map all tire, shock, and steering No-Go Zones plus a THB parts budget.',
        'Compare LiPo vs. Li-ion energy density, swelling risk, and charge safety.',
        'Create a team style guide showing shell colors, logo, and solar bay look.'
      ],
      stretch: [
        'Quantify steering scrub radius and full-compression bump clearance in mm.',
        'Plan thermal venting cutouts so the ESC and motor do not overheat under the shell.',
        'Draft a formal Go/No-Go Battery Safety inspection checklist.'
      ]
    },
    academicConnections: [
      {
        subject: 'Chemistry & Safety',
        topic: 'Battery Energy Storage & Safe Charging Limits',
        edmentumKeywords: ['chemistry', 'science', 'energy', 'electric'],
        coachFallbackGuide: 'Compare LiPo vs. Li-ion safety characteristics and why proper cut-off voltage prevents thermal runaway.'
      }
    ],
    creativeTools: [
      TOOL.canva('Sketch 3 Shell & Solar Bay Ideas in Canva', 'Capture side/top profiles, No-Go zones & team style guide.'),
      TOOL.solarCar('Test Weight vs. Speed in Solar Car Lab', 'See how a lighter shell improves acceleration and range.')
    ],
    conceptCheck: [
      {
        id: 'voy-emp-q1',
        prompt: 'What happens if you ignore suspension travel and steering angle when designing wheel wells?',
        options: [
          'The truck becomes waterproof.',
          'Tires rub or jam against the 3D shell on bumps and sharp turns.',
          'The solar panel generates double power.'
        ],
        correctIndex: 1,
        explanation: 'Mapping No-Go Zones keeps full suspension and steering motion unobstructed.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Battery & Clearance Safety', target: 'Documents LiPo/Li-ion rules and all wheel No-Go zones.' },
      { pillar: 'project', criterion: 'Diverse Concept Sketches', target: '3 shell + bay sketches with clear team selection criteria.' }
    ],
    aiCoachPrompts: [
      'How much extra gap should I leave around turning front tires?',
      'What makes Li-ion safer for student handling than soft-pouch LiPo?'
    ]
  },
  define: {
    introHook: 'Turn sketches into a fast 1:1 cardboard fit-test and size your Solar Charging Bay with +5 cm clearance on every side so the truck parks cleanly.',
    videoSpotlight: {
      title: 'Cardboard Fit-Tests & Solar Bay Sizing (+5 cm)',
      duration: '3 min visual brief',
      keyTakeaways: [
        'A 20-minute cardboard shell reveals fit errors before a 10-hour 3D print.',
        'Add at least +5 cm clearance around truck length and width for easy roll-in parking.',
        'Use a CAD "Ghost Box" to lock outer bounds before detailing curves.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Solar Bay Angle & Clearance tool in Step 2 and check the +5 cm rule.',
        'Verify your truck dimensions match your bay footprint.',
        'Log your cardboard fit-test lesson in Step 4.'
      ],
      standard: [
        'Build and test a quick cardboard shell mounted on the Voyager chassis.',
        'Lock Solar Bay footprint (+5 cm margin) and ideal Bangkok tilt angle (15°–30°).',
        'Create a 3D Ghost Box block-out in TinkerStudio.'
      ],
      stretch: [
        'Calculate total shadow cast by roof eaves to avoid shading lower cell strings.',
        'Estimate aerodynamic frontal area trade-offs between blocky vs. sloped cab profiles.',
        'Produce a verified dimensional tolerance table for chassis mounting posts.'
      ]
    },
    academicConnections: [
      {
        subject: 'Geometry',
        topic: 'Perimeter Margins, Scale Models & Surface Area',
        edmentumKeywords: ['geometry', 'math', 'area', 'angle', 'scale'],
        coachFallbackGuide: 'Bay length = truck length + 10 cm (+5 cm front & back); Bay width = truck width + 10 cm.'
      }
    ],
    creativeTools: [
      TOOL.tinker('Build CAD Ghost Box in 3D TinkerStudio', 'Block out exact outer bounds, wheel wells, and mounting tabs.'),
      TOOL.solarCar('Model Roof Tilt & Mass in Solar Car Lab', 'Compare flat vs. tilted panel area efficiency.')
    ],
    conceptCheck: [
      {
        id: 'voy-def-q1',
        prompt: 'If your truck is 32 cm long, what is the MINIMUM Solar Bay length with +5 cm clearance on front and back?',
        options: [
          '32 cm',
          '37 cm',
          '42 cm'
        ],
        correctIndex: 2,
        explanation: 'Adding +5 cm on both the front AND back adds 10 cm total: 32 + 5 + 5 = 42 cm.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Verified Bay Clearance', target: 'Length and width include ≥5 cm margin on all sides.' },
      { pillar: 'knowledge', criterion: 'Fit-Test Iteration', target: 'Identifies at least one cardboard adjustment before CAD.' }
    ],
    aiCoachPrompts: [
      'Why do we add 10 cm total instead of 5 cm when specifying +5 cm on every side?',
      'Which Bangkok tilt angle balances morning and afternoon solar charging best?'
    ]
  },
  ideate: {
    introHook: 'Model your high-detail 3D Voyager shell (2.5–3.0 mm walls, airflow grill, split to fit the 220×220 mm print bed) and pass your Gate Design Review.',
    videoSpotlight: {
      title: 'Splitting Large Shells & Slicing Specs',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Use 2.5–3.0 mm wall thickness, 15–20% infill, and 3 wall loops for tough RC shells.',
        'Split shells cleanly into 2–3 interlocking pieces to fit a 220×220 mm bed.',
        'Add front grill airflow vents so the ESC and motor stay cool.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the 3D Shell & Slicing Checker in Step 2 and check bed fit, wall mm, infill & loops.',
        'Refine your custom truck body and logo inside 3D TinkerStudio.',
        'Save your Mesh Check score and submit your Gate Review.'
      ],
      standard: [
        'Complete high-detail CAD shell with wheel wells, airflow grill, and split seam tabs.',
        'Confirm 15°–30° Solar Bay CAD geometry and Thai Baht BOM.',
        'Verify slicer profile and final wiring diagram before printing.'
      ],
      stretch: [
        'Design keyed alignment pins or lap-joint flanges across split shell seams.',
        'Minimize mass above the chassis centerline to reduce rollover risk on turns.',
        'Compare print orientation strength across layer lines for bumper impacts.'
      ]
    },
    academicConnections: [
      {
        subject: 'Engineering & Maths',
        topic: '3D Volume, Print Bed Constraints & BOM Costing',
        edmentumKeywords: ['geometry', 'math', 'volume', 'engineering'],
        coachFallbackGuide: 'Calculate total THB BOM cost including filament grams, fasteners, switch, and panel.'
      }
    ],
    creativeTools: [
      TOOL.tinker('Detail Voyager Shell in 3D TinkerStudio', 'Add vents, wheel arches, team logo & split seams, then check mesh.'),
      TOOL.canva('Create Wiring & Gate Review Sheet in Canva', 'Document clean power wiring, fuse & switch layout.')
    ],
    conceptCheck: [
      {
        id: 'voy-ide-q1',
        prompt: 'What should you do when your RC truck shell is longer than a 220×220 mm 3D printer bed?',
        options: [
          'Shrink the entire shell until it no longer fits the chassis.',
          'Split the shell into 2–3 keyed sections with mounting flanges and join them after printing.',
          'Cancel the shell and use tape only.'
        ],
        correctIndex: 1,
        explanation: 'Splitting with keyed flanges lets large, accurate shells print cleanly on standard beds.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Print-Ready CAD & Slicing', target: 'Fits 220 mm bed, 2.5–3 mm walls, 15–20% infill, 3 loops.' },
      { pillar: 'knowledge', criterion: 'Safety Wiring Plan', target: 'Shows accessible ON/OFF switch and airflow cooling.' }
    ],
    aiCoachPrompts: [
      'Where is the strongest seam line to split an RC truck body in half?',
      'How do 3 wall loops improve bumper durability more than cranking infill to 50%?'
    ]
  },
  prototype: {
    introHook: 'Assemble the chassis, join your 3D-printed body panels, wire the drivetrain + ON/OFF switch safely, and build your Solar Charging Bay frame.',
    videoSpotlight: {
      title: 'Chassis Assembly, Panel Joining & Bench Test',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Test steering, throttle, and brakes on a stand (wheels off the ground!) first.',
        'Tighten shock and axle fasteners evenly so suspension travels smoothly.',
        'Label every wire and verify the emergency ON/OFF switch cuts power instantly.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Update your Role Portfolio & Friday Log in Step 2 with build progress.',
        'Verify your 3D Shell & Slicing Checker matches printed panel tolerances.',
        'Record a short photo/video note of your workbench RC spin test in Step 4.'
      ],
      standard: [
        'Assemble chassis axles, shocks, wheels, motor, ESC, servo & safety switch.',
        'Join 3D shell panels cleanly and test-fit onto chassis mounting posts.',
        'Build the physical Solar Charging Bay frame ready for outdoor testing.'
      ],
      stretch: [
        'Balance left/right wheel corner weight by repositioning battery or ballast.',
        'Verify voltage drop across connectors during stall-free full-throttle burst.',
        'Document cable-strain relief so suspension travel never tugs ESC leads.'
      ]
    },
    academicConnections: [
      {
        subject: 'Physics & Electronics',
        topic: 'Gear Ratios, Torque vs. Speed & Safety Circuits',
        edmentumKeywords: ['physics', 'science', 'electric', 'force'],
        coachFallbackGuide: 'Higher gear ratios trade top speed for stronger hill-climbing torque and cooler motor runs.'
      }
    ],
    creativeTools: [
      TOOL.solarCar('Verify Drive Ratio in Solar Car Lab', 'Compare torque vs. speed before track runs.'),
      TOOL.tinker('Print Replacement Brackets in 3D TinkerStudio', 'Fix any misaligned post or panel tab fast.')
    ],
    conceptCheck: [
      {
        id: 'voy-pro-q1',
        prompt: 'Why test RC throttle and steering with the wheels raised off the workbench first?',
        options: [
          'Wheels spin faster upside down.',
          'You catch reversed steering or stuck throttle safely before the truck launches across the room.',
          'Batteries last longer in mid-air.'
        ],
        correctIndex: 1,
        explanation: 'A wheels-up bench test prevents surprise crashes and lets you check switch cutoff safely.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Safe Rolling Assembly', target: 'Drivetrain works smoothly, switch kills power, panels mounted.' },
      { pillar: 'independence', criterion: 'Team Build Log', target: 'All role evidence and wiring checks logged honestly.' }
    ],
    safetyCheck: {
      title: 'Pre-Build RC Battery & Solar Wiring Safety Check',
      coachRequired: true,
      items: [
        'Inspect the LiPo/RC battery pack visually before use — stop immediately if puffed, cracked, or damaged.',
        'Charge RC batteries only in a fire-safe bag under direct coach supervision.',
        'Verify full steering-lock and suspension travel clearances so tires never rub wires or battery leads.',
        'Confirm solar charge-controller polarity (+/−) and kill-switch cutoff with your coach before power-on.'
      ]
    },
    aiCoachPrompts: [
      'My front wheels turn right when I steer left — how do I fix it cleanly?',
      'What makes a good adhesive or fastener seam for PLA shell panels?'
    ],
    universeLink: {
      title: 'Connect to My Universe: Rover Assembly Sprint',
      description: 'Coordinate build checkpoints across your crew inside My Universe.'
    }
  },
  test: {
    introHook: 'Hit the track and step into the sun! Log lap times, bump survival, and outdoor solar charging rates — then upgrade one weak link before Showcase Day.',
    videoSpotlight: {
      title: 'Track Testing & Outdoor Solar Charge Logs',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Run repeatable laps over bumps to spot rubbing shells, loose bolts, or steering drift.',
        'Measure real outdoor charging power in full sun vs. tilted roof vs. flat roof.',
        'Change ONE variable at a time so your upgrade data proves real gain.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Log your outdoor roof angle and charge observations in the Solar Bay tool (Step 2).',
        'Run 3 timed laps and record 1 upgrade idea in your Role Log.',
        'Submit before-vs-after numbers in Step 4.'
      ],
      standard: [
        'Collect bump-track lap times, steering stability notes, and outdoor solar charging readings.',
        'Fix one mechanical or tilt-angle bottleneck and re-test.',
        'Compare measured performance against your original THB and energy goals.'
      ],
      stretch: [
        'Compute charge efficiency % compared to theoretical panel rating.',
        'Plot lap-time consistency across 5 runs to detect battery voltage sag.',
        'Document structural wear inspection around shell seams and shock towers.'
      ]
    },
    academicConnections: [
      {
        subject: 'Mathematics & Physics',
        topic: 'Average Speed, Charge Rates & Percent Improvement',
        edmentumKeywords: ['math', 'physics', 'rate', 'percent', 'data'],
        coachFallbackGuide: 'Compare average lap speed (distance ÷ time) and watts gained after optimizing roof tilt.'
      }
    ],
    creativeTools: [
      TOOL.solarCar('Analyze Track Runs in Solar Car Lab', 'Compare predicted vs. stopwatch performance.'),
      TOOL.canva('Chart Track & Solar Results in Canva', 'Build crisp V1→V2 visuals for Showcase Day.')
    ],
    conceptCheck: [
      {
        id: 'voy-tst-q1',
        prompt: 'Why should you test flat vs. 20° tilted roof angle on the same sunny day?',
        options: [
          'Changing only the angle makes it a fair test so you know the angle caused any power gain.',
          'Cloudy days make solar panels stronger.',
          'Tilting only matters indoors.'
        ],
        correctIndex: 0,
        explanation: 'Controlling weather/time isolates tilt angle as the single independent variable.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Controlled Test Data', target: 'Repeatable lap times and real outdoor solar readings.' },
      { pillar: 'project', criterion: 'Verified V2 Upgrade', target: 'Shell, alignment, or roof tilt improved with re-test proof.' }
    ],
    safetyCheck: {
      title: 'Pre-Drive Field Test Safety Check',
      coachRequired: true,
      items: [
        'Clear the test lane of pedestrians, cables, and wet puddles before any powered RC drive run.',
        'Confirm body shell clips and solar panel mounts are locked tight so nothing shifts at speed.',
        'Check battery temperature and master kill-switch operation between every lap batch.',
        'Get coach sign-off on steering polarity and safe braking distance before outdoor runs.'
      ]
    },
    aiCoachPrompts: [
      'My truck veers slightly right at speed — what 3 checks should I run first?',
      'How do I show a fair before-and-after chart from our solar tilt test?'
    ]
  },
  share: {
    introHook: 'Public Showcase Day! Drive your custom 3D-printed Voyager RC truck live, park it inside the Solar Charging Bay, and defend your 12-question MTC engineering story.',
    videoSpotlight: {
      title: 'Running a Live RC Truck & Solar Expo Booth',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Keep a charged spare pack and clear safety tape around the demo driving zone.',
        'Display your cardboard V1, 3D-printed V2, and real outdoor solar chart side by side.',
        'Every team member presents their role evidence and MTC reflection.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Review every role item in the Role Portfolio & Friday Log (Step 2).',
        'Build a bold Showcase Poster & Pitch Deck in Canva.',
        'Submit your final showcase link and reflection in Step 4.'
      ],
      standard: [
        'Rehearse a live drive + solar parking demo plus your 12-question MTC reflection.',
        'Show CAD screenshots, BOM budget, and outdoor charge proof cleanly.',
        'Submit final evidence for coach mastery verification.'
      ],
      stretch: [
        'Present full energy-payback math comparing solar charging vs. wall-outlet charging.',
        'Explain print sustainability and modular shell repairability to industry guests.',
        'Document a roadmap for autonomous obstacle-avoidance upgrades.'
      ]
    },
    academicConnections: [
      {
        subject: 'Communication',
        topic: 'Engineering Exposition & Evidence Defense',
        edmentumKeywords: ['english', 'presentation', 'speech', 'writing'],
        coachFallbackGuide: 'Lead with your physical evolution (sketch → cardboard → 3D print) and one headline metric.'
      }
    ],
    creativeTools: [
      TOOL.canva('Create Showcase Expo Poster in Canva', 'Feature CAD views, solar math, and track test wins.'),
      TOOL.universe('Launch Next Engineering Mission in My Universe', 'Keep sharpening your systems & energy instincts!')
    ],
    conceptCheck: [
      {
        id: 'voy-shr-q1',
        prompt: 'What helps visitors understand your engineering journey in 30 seconds?',
        options: [
          'Showing only the finished truck with zero notes.',
          'Displaying your cardboard prototype next to your 3D shell and real solar/track data.',
          'Hiding the Solar Bay under the table.'
        ],
        correctIndex: 1,
        explanation: 'Seeing V1 → V2 alongside real numbers instantly communicates authentic engineering growth.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Complete Expo Booth', target: 'Working RC truck, Solar Bay & visual data board.' },
      { pillar: 'independence', criterion: 'MTC Reflection Depth', target: 'Specific role evidence tied to real growth skills.' }
    ],
    aiCoachPrompts: [
      'Help me condense our cardboard-to-3D journey into a 30-second pitch.',
      'What smart questions might engineers ask about our solar bay angle?'
    ],
    universeLink: {
      title: 'Voyager Complete — Keep Exploring in My Universe',
      description: 'Take your CAD, solar, and testing skills to the next crew galaxy!'
    }
  }
};

/* ========================================================================== */
/* 4. PROJECT VITAL FLOW (Biomedical Engineering & Closed-Loop Fluid Dynamics)*/
/* ========================================================================== */
const VITAL_FLOW_PHASES = {
  explore: {
    introHook: 'Every heartbeat pushes oxygen-rich fluid through miles of narrowing vessels down to your fingers and toes — then loops back to drop off CO₂. Discover why pressure drops hurt distal tissue.',
    videoSpotlight: {
      title: 'Oxygen Transport & Pressure Drops in Closed Loops',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Trace the full closed loop: Heart pump → Arteries → Capillary beds → Veins → Lung station.',
        'Thin tubes create much higher resistance than wide tubes (pressure drops fastest in capillaries).',
        'Pediatric external support systems must protect delicate tissues from leaks and backflow.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Vascular Zones & Pressure Inspector in Step 2 and trace all 5 zones.',
        'Spot where pressure drops the steepest across the loop.',
        'Answer the Concept Check and submit one clinical takeaway.'
      ],
      standard: [
        'Trace O₂/CO₂ exchange through the 5 vascular zones and log pressure drop data.',
        'Connect restricted circulation to pediatric heart defect survival challenges.',
        'Submit your annotated vascular map note in Step 4.'
      ],
      stretch: [
        'Compare laminar flow resistance scaling qualitatively as tube diameter halves.',
        'Contrast parallel capillary beds vs. a single long narrow tube for pressure preservation.',
        'Summarize clinical survival metrics motivating gentle pulsatile support.'
      ]
    },
    academicConnections: [
      {
        subject: 'Biology',
        topic: 'Circulatory System, Gas Exchange & Perfusion',
        edmentumKeywords: ['biology', 'science', 'human', 'body', 'cell', 'health'],
        coachFallbackGuide: 'Trace "Good Stuff" (O₂ + nutrients) out to fingers/toes and "Bad Stuff" (CO₂) back through the lung station.'
      }
    ],
    creativeTools: [
      TOOL.canva('Draw Annotated Vascular Map in Canva', 'Color-code oxygenated vs. deoxygenated pathways clearly.'),
      TOOL.edmentum('Review Circulatory Biology in Edmentum', 'Deepen gas-exchange and pressure-zone understanding.')
    ],
    conceptCheck: [
      {
        id: 'vf-exp-q1',
        prompt: 'Where in the circulatory loop does blood pressure drop the most sharply?',
        options: [
          'Inside the wide main aorta immediately exiting the heart.',
          'Across the tiny high-resistance capillary beds feeding tissues.',
          'Outside the body in the air.'
        ],
        correctIndex: 1,
        explanation: 'Narrow capillary networks create huge resistance, lowering pressure for safe gentle gas exchange.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Closed-Loop Accuracy', target: 'Traces all 5 vascular zones and lung oxygenation accurately.' },
      { pillar: 'project', criterion: 'Annotated Visual Map', target: 'Clearly labels high-pressure vs. low-pressure regions.' }
    ],
    aiCoachPrompts: [
      'Why does narrowing a tube make it much harder to push water to the fingertips?',
      'What happens if oxygenated and deoxygenated loops accidentally mix?'
    ],
    universeLink: {
      title: 'Connect to My Universe: Life-Support Systems',
      description: 'Explore how pressure and fluid loops keep living crews healthy in space!'
    }
  },
  empathise: {
    introHook: 'Feel the physics in your own hands! Compare resistance in wide vs. narrow tubing, audit biocompatible materials, and map what a young patient and clinical team actually need.',
    videoSpotlight: {
      title: 'Hydraulic Resistance & Patient-Centered Empathy',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Test how tube length and diameter change the thumb force required on a syringe.',
        'Non-toxic, leak-free, easy-to-inspect materials matter in medical engineering.',
        'Design for real patients: quiet operation, reliability, and clear warning visibility.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Use the Vascular Zones & Pressure Inspector in Step 2 to compare resistance zones.',
        'Create a Pediatric Patient Empathy Map in Canva.',
        'Answer the Concept Check and submit your material audit note.'
      ],
      standard: [
        'Run a syringe-and-tubing resistance test comparing lengths and diameters.',
        'Audit classroom tubing/connectors for leak tightness and visibility.',
        'Present your Empathy Map + Phase 1 pin-up takeaways.'
      ],
      stretch: [
        'Graph syringe push-time vs. tubing inner diameter to visualize nonlinear flow resistance.',
        'Evaluate biocompatibility considerations (smooth inner walls preventing clot traps).',
        'Translate patient comfort concerns into measurable engineering constraints.'
      ]
    },
    academicConnections: [
      {
        subject: 'Physics & Biology',
        topic: 'Fluid Resistance, Capillary Diffusion & Material Safety',
        edmentumKeywords: ['physics', 'biology', 'science', 'health'],
        coachFallbackGuide: 'Compare ease of squeezing water through wide tubing vs. thin coffee stirrers.'
      }
    ],
    creativeTools: [
      TOOL.canva('Build Patient Empathy Map in Canva', 'Capture comfort, safety, and reliability priorities.'),
      TOOL.tinker('Inspect Tubing Connector Concepts in 3D TinkerStudio', 'Plan smooth tapered barb adapters for leak-free joints.')
    ],
    conceptCheck: [
      {
        id: 'vf-emp-q1',
        prompt: 'Why are smooth inner tube walls important in a biomedical circulatory device?',
        options: [
          'They make the outside look shinier.',
          'Rough ridges create turbulence and trap stagnant fluid or clots.',
          'Rough walls increase oxygen automatically.'
        ],
        correctIndex: 1,
        explanation: 'Smooth transitions keep flow steady, reduce energy loss, and protect delicate blood cells.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Hydraulic Experiment Proof', target: 'Records real resistance differences across tube sizes.' },
      { pillar: 'independence', criterion: 'Patient Empathy Lens', target: 'Connects technical choices to patient safety & comfort.' }
    ],
    aiCoachPrompts: [
      'Why do joints leak first when fluid pulses rapidly?',
      'How do we explain capillary diffusion to a 10-year-old patient?'
    ]
  },
  define: {
    introHook: 'Lock the 3 non-negotiable Vital Flow requirements: a 100% closed loop, a working lung-oxygenation station, and distal perfusion reaching the furthest fingers and toes.',
    videoSpotlight: {
      title: 'Stroke Volume Math & Risk Matrix Framing',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Total flow rate = Stroke Volume (mL/beat) × Heart Rate (beats/min).',
        'Separate high-risk failure modes: joint leaks ("aneurysms"), backflow, and air bubbles.',
        'Measure classroom tubing inventory before finalizing your architecture.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Preview both Pressure Inspector and Pulsatile Pump Bench in Step 2.',
        'Write your 1-sentence How Might We challenge statement.',
        'Submit your 3 mandatory loop constraints in Step 4.'
      ],
      standard: [
        'Calculate required stroke volume & beats/min to hit target flow rate.',
        'Draft an Engineering Risk Matrix covering leaks, backflow, and pressure loss.',
        'Define clear quantitative pass/fail benchmarks for Showcase Day.'
      ],
      stretch: [
        'Compare continuous vs. pulsatile flow trade-offs for downstream capillary perfusion.',
        'Estimate bifurcation losses across major torso → limb splits.',
        'Specify exact leak-prevention QC checks before full closed-loop priming.'
      ]
    },
    academicConnections: [
      {
        subject: 'Mathematics',
        topic: 'Rates (mL/min), Stroke Volume & Ratios',
        edmentumKeywords: ['math', 'rate', 'ratio', 'algebra', 'multiplication'],
        coachFallbackGuide: 'Flow Rate = Stroke Volume × BPM. Example: 12 mL × 60 BPM = 720 mL/min.'
      }
    ],
    creativeTools: [
      TOOL.canva('Create Engineering Risk Matrix in Canva', 'Map likelihood × impact for leaks, kinks & backflow.'),
      TOOL.edmentum('Review Rates & Proportions in Edmentum', 'Apply cardiac output formulas accurately.')
    ],
    conceptCheck: [
      {
        id: 'vf-def-q1',
        prompt: 'If a pump moves 15 mL per beat at 60 beats per minute, what is the flow rate?',
        options: [
          '75 mL/min',
          '900 mL/min',
          '4 mL/min'
        ],
        correctIndex: 1,
        explanation: '15 mL/beat × 60 beats/min = 900 mL/min (0.9 L/min).'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Stroke Volume Math', target: 'Accurate mL/min cardiac output calculation.' },
      { pillar: 'project', criterion: 'Mandatory Constraint Spec', target: 'Closed loop, lung station, distal reach & leak target locked.' }
    ],
    aiCoachPrompts: [
      'If my pump only moves 10 mL per squeeze, how fast must I pump to reach 800 mL/min?',
      'What are the top 2 causes of backflow in a DIY check valve?'
    ]
  },
  ideate: {
    introHook: 'Compare glove, balloon, and syringe pumps — and invent a one-way check valve so every squeeze drives fluid forward instead of sloshing backward.',
    videoSpotlight: {
      title: 'One-Way Valves & Life-Size Vascular Blueprints',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Without one-way valves, half of every pump squeeze leaks backward toward the veins.',
        'Use a Pugh Matrix to score pump options on leak resistance, stroke consistency & ease of build.',
        'Map the full arterial/venous tree directly onto a life-size body template.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Pulsatile Pump & Valve Bench in Step 2 and swap valve types.',
        'Watch how backflow drops dramatically when a reliable check valve is added.',
        'Sketch your chosen heart-lung loop blueprint in Canva.'
      ],
      standard: [
        'Compare syringe vs. balloon vs. glove stroke volumes and valve efficiency.',
        'Score candidates with a Pugh Matrix and lock your final vascular blueprint.',
        'Design custom T-splitters or clamp brackets in 3D TinkerStudio if helpful.'
      ],
      stretch: [
        'Calculate net forward stroke volume = Gross Stroke × (1 − Backflow Fraction).',
        'Design redundant manifold splits that keep flow balanced between left and right limbs.',
        'Model pressure attenuation across macro-to-micro capillary transitions.'
      ]
    },
    academicConnections: [
      {
        subject: 'Physics & Engineering',
        topic: 'Check-Valve Mechanics, Net Flow & Pugh Matrices',
        edmentumKeywords: ['physics', 'science', 'math', 'ratio'],
        coachFallbackGuide: 'Every percent of backflow wastes pumping energy and starves the fingers and toes.'
      }
    ],
    creativeTools: [
      TOOL.tinker('Model Tapered Tube Splitter in 3D TinkerStudio', 'Prototype clean Y-split manifolds or valve housings.'),
      TOOL.canva('Draw Life-Size Fluid Blueprint in Canva', 'Color-code valves, lung chamber & capillary zones.')
    ],
    conceptCheck: [
      {
        id: 'vf-ide-q1',
        prompt: 'What happens if you build a pulsing pump with NO one-way check valves?',
        options: [
          'Fluid flows faster straight to the toes.',
          'Each refill pulls fluid backward, causing poor forward flow and mixing.',
          'The tubing automatically seals itself.'
        ],
        correctIndex: 1,
        explanation: 'Check valves act like heart valves, forcing fluid forward on compression and blocking reverse flow on refill.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Valve & Pump Selection', target: 'Pugh Matrix justifies pump + one-way valve mechanism.' },
      { pillar: 'knowledge', criterion: 'Backflow Reasoning', target: 'Demonstrates how valve choice changes net distal output.' }
    ],
    aiCoachPrompts: [
      'Why does a rubber flap check valve sometimes stick open when pumping fast?',
      'How do I prevent my straw capillary bed from kinking at tight corners?'
    ]
  },
  prototype: {
    introHook: 'Build your life-size Vital Flow rig! Seal every joint tight, wire in the lung-oxygenation station, prime out air bubbles, and watch coloured fluid pulse toward the extremities.',
    videoSpotlight: {
      title: 'Joint-Sealing Bootcamp & Closed-Loop Priming',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Test every joint individually under gentle squeeze before gluing the whole body board.',
        'Purge trapped air bubbles — compressible air kills pump stroke pressure.',
        'Keep dyed water contained over a spill tray during every priming test.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Check your target flow settings in the Pulsatile Pump Bench (Step 2).',
        'Preview the 60-Second Perfusion Stress Test scorecard so you know what to measure.',
        'Submit a photo/note of your sealed lung chamber & main arterial lines.'
      ],
      standard: [
        'Transfer blueprint to the body cut-out and assemble main arterial + capillary straw beds.',
        'Complete Joint-Sealing QC and integrate heart pump + lung-oxygenation chamber.',
        'Prime the closed loop cleanly with minimal air pockets.'
      ],
      stretch: [
        'Build an adjustable clamp regulator to tune left vs. right limb balance.',
        'Add clear visual flow indicators (glitter beads or gentle dye contrast) for showcase inspection.',
        'Document torque/seal repair accessibility for rapid mid-test swaps.'
      ]
    },
    academicConnections: [
      {
        subject: 'Physics',
        topic: 'Incompressible Liquids vs. Trapped Air Compressibility',
        edmentumKeywords: ['physics', 'science', 'matter', 'pressure'],
        coachFallbackGuide: 'Water transmits force immediately; trapped air squishes like a spring and steals pump pressure.'
      }
    ],
    creativeTools: [
      TOOL.tinker('Design Tube Clips & Manifolds in 3D TinkerStudio', 'Keep tubing kink-free and neatly mounted on the board.'),
      TOOL.canva('Create Build Inspection Checklist in Canva', 'Track every joint seal and valve direction arrow.')
    ],
    conceptCheck: [
      {
        id: 'vf-pro-q1',
        prompt: 'Why must you bleed air bubbles out of a hydraulic closed loop before testing?',
        options: [
          'Air looks invisible on camera.',
          'Air compresses easily under pressure, absorbing pump force instead of pushing fluid to the toes.',
          'Air makes water freeze.'
        ],
        correctIndex: 1,
        explanation: 'Liquids are nearly incompressible, so removing air transfers every pump squeeze cleanly downstream.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Sealed Primed Loop', target: 'Complete closed loop with lung chamber & zero major leaks.' },
      { pillar: 'knowledge', criterion: 'QC Discipline', target: 'Sub-assemblies tested before final integration.' }
    ],
    safetyCheck: {
      title: 'Pre-Build Fluid & Pressure Safety Check',
      coachRequired: true,
      items: [
        'Use clean water only — never seal downstream outlets while squeezing a syringe under high pressure.',
        'Place splash trays beneath tubing junctions and keep any electrical devices dry and separated.',
        'Wear eye protection during pressurized valve, clamp, and pump assembly tests.',
        'Ask your coach to inspect tubing restraints before filling the closed loop.'
      ]
    },
    aiCoachPrompts: [
      'My pump feels spongy when squeezed — could an air pocket be hiding in the lung chamber?',
      'Which seal tape or collar stops drips best on flexible silicone tubing?'
    ],
    universeLink: {
      title: 'Connect to My Universe: Bio-Systems Crew',
      description: 'Apply closed-loop fluid thinking inside a collaborative survival mission.'
    }
  },
  test: {
    introHook: 'Put Vital Flow under pressure! Run the formal 60-Second Perfusion Stress Test, hunt for "aneurysm" leaks and backflow mixing, and prove V2.0 reaches the toes!',
    videoSpotlight: {
      title: '60-Second Reach Test, Leak Audit & V2 Upgrade',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Check three pass gates: distal reach (fingers & toes), leak count, and zero reverse mixing.',
        'Measure V1 honestly first — then upgrade seals, valve flaps, or tube bends for V2.',
        'Quantify distal volume change side-by-side.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the 60-Second Perfusion Stress Test in Step 2.',
        'Log your V1 run, spot the #1 weak joint or kink, and plan one upgrade.',
        'Log your V2 run and submit your comparison in Step 4.'
      ],
      standard: [
        'Execute Reach, Leak ("Aneurysm"), and Backflow Mixing audits across 60 seconds.',
        'Fabricate a V2.0 fix (tighter seal, smoother bend, stiffer valve) and re-test.',
        'Submit V1 vs. V2 proof data and reflection.'
      ],
      stretch: [
        'Calculate percentage gain in distal output volume and leak elimination from V1 to V2.',
        'Run 3 consecutive 60-second cycles to check joint fatigue over repeated pulses.',
        'Include a concise Failure Mode & Effects table linking root cause to fix.'
      ]
    },
    academicConnections: [
      {
        subject: 'Data & Biology',
        topic: 'Controlled Stress Testing & V1→V2 Quantitative Comparison',
        edmentumKeywords: ['statistics', 'data', 'percent', 'biology'],
        coachFallbackGuide: 'Keep BPM constant between V1 and V2 so you know the seal/valve upgrade drove the improvement.'
      }
    ],
    creativeTools: [
      TOOL.canva('Build V1 vs. V2 Test Poster in Canva', 'Display leak count, reach time & distal flow side by side.'),
      TOOL.edmentum('Review Percent Change in Edmentum', 'Verify accurate V1→V2 improvement math.')
    ],
    conceptCheck: [
      {
        id: 'vf-tst-q1',
        prompt: 'In the Stress Test, what does a bulging, dripping joint represent medically?',
        options: [
          'A healthy capillary bed.',
          'An aneurysm / vessel weakness risking rupture under blood pressure.',
          'Normal lung oxygenation.'
        ],
        correctIndex: 1,
        explanation: 'Weak walls balloon and fail under high pressure — just like arterial aneurysms in real patients.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Complete 60s Audit', target: 'Reach, leak, and backflow measured objectively.' },
      { pillar: 'project', criterion: 'Verified V2 Improvement', target: 'Clear measurable gain between V1 and V2 runs.' }
    ],
    safetyCheck: {
      title: 'Pre-Test Perfusion Trial Safety Check',
      coachRequired: true,
      items: [
        'Confirm zero pinched/blocked return lines before starting peak-BPM pumping trials.',
        'Wear eye protection and keep absorbent towels around all one-way valve connectors.',
        'Keep floors dry around the test bench to prevent slip hazards during 60-second audits.',
        'Get a quick coach check on pressure relief before running V2 stress comparisons.'
      ]
    },
    aiCoachPrompts: [
      'Fluid reaches the fingers in 8 seconds but barely reaches the toes — why?',
      'How do I show a fair V1 vs. V2 test to the Medical Board?'
    ]
  },
  share: {
    introHook: 'Step in front of the Medical Board! Defend your working circulatory model with clinical precision, honest V1→V2 stress-test numbers, and a clear cost-benefit brief.',
    videoSpotlight: {
      title: 'Clinical Defense & Medical Board Q&A',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Trace one live pulse cycle from heart → lungs → fingertips → toes.',
        'Explain one real failure mode you diagnosed and fixed in V2.',
        'Connect classroom materials honestly to real hospital device challenges.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Review your V2 Stress Test scorecard in Step 2.',
        'Build your Clinical Blueprint Display Board in Canva.',
        'Submit your final showcase link and reflection in Step 4.'
      ],
      standard: [
        'Prepare Deliverable #3: Clinical Evaluation & Cost-Benefit summary + blueprint board.',
        'Rehearse mock Medical Board Q&A covering pressure drop, valves & leaks.',
        'Lock your final portfolio evidence.'
      ],
      stretch: [
        'Discuss real-world ECMO / cardiopulmonary bypass scale-up gaps honestly (sterility, clotting, sensors).',
        'Calculate total prototype cost and identify highest-ROI reliability upgrade.',
        'Reflect on biomedical ethics and patient safety.'
      ]
    },
    academicConnections: [
      {
        subject: 'Scientific Communication',
        topic: 'Clinical Evidence Reports & Peer Defense',
        edmentumKeywords: ['english', 'biology', 'writing', 'presentation'],
        coachFallbackGuide: 'Answer board questions with Claim → Measurement → Biological Mechanism.'
      }
    ],
    creativeTools: [
      TOOL.canva('Design Clinical Defense Board in Canva', 'Showcase blueprint, V1→V2 perfusion data & cost summary.'),
      TOOL.universe('Continue Biomedical Missions in My Universe', 'Apply systems thinking to health & life-support challenges!')
    ],
    conceptCheck: [
      {
        id: 'vf-shr-q1',
        prompt: 'What makes a clinical defense honest and trustworthy?',
        options: [
          'Claiming a school tubing rig is ready for real surgery.',
          'Proving what worked in 60s tests AND clearly naming gaps before real patient use.',
          'Skipping the V1 failure story.'
        ],
        correctIndex: 1,
        explanation: 'Real biomedical engineers celebrate working proof while transparently listing remaining safety hurdles.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Working Clinical Demo', target: 'Smooth closed-loop demonstration + display board.' },
      { pillar: 'independence', criterion: 'Medical Board Defense', target: 'Answers pressure, valve & ethics questions clearly.' }
    ],
    aiCoachPrompts: [
      'Help me write a 60-second clinical summary of our V1-to-V2 improvement.',
      'What 3 tough questions might a doctor ask about our lung-oxygenation chamber?'
    ],
    universeLink: {
      title: 'Vital Flow Complete — Explore My Universe',
      description: 'Bring closed-loop engineering & health science to your next crew mission!'
    }
  }
};

/* ========================================================================== */
/* 5. KINETIC & SMART ENERGY HARVESTING (Smart Cities)                        */
/* ========================================================================== */
const KINETIC_PHASES = {
  explore: {
    movingFloor: true,
    introVideo: {
      id: 'kinetic-intro-street',
      title: 'This Street Turns Footsteps Into Electricity!',
      description: 'A 7-minute video by Sam Bentley. While you watch, ask: which numbers were measured, and who measured them? Then you will test the idea yourself.',
      url: 'https://youtu.be/vnAwsEUOUxw',
      embedUrl: 'https://www.youtube-nocookie.com/embed/vnAwsEUOUxw'
    },
    challenge: {
      title: 'Can our floor power a small light?',
      goal: 'Find the best way to turn footsteps into electricity, and prove it with your own tests.',
      time: 'About 30 minutes, then the build',
      makes: ['A results table from your own tests', 'A claim, evidence and reason', 'A small moving floor, real or simulated']
    },
    introHook: 'The canteen doorway gets thousands of steps. Can our floor power a small light? Test before you promise.',
    videoSpotlight: {
      title: 'Magnet and coil, crystal disc, or hot and cold sides?',
      duration: 'about 30 minutes, then the build',
      keyTakeaways: [
        'A magnet and coil make electricity only while one of them moves. A small DC motor does this inside.',
        'Bending a crystal disc makes a quick voltage spike with very little current.',
        'Heat needs a hot side and a cold side. Footsteps do not power it.'
      ]
    },
    selfPacedSteps: {
      guided: ['Predict which method works best.', 'Try all three methods on screen.', 'Run one test for each method.'],
      standard: ['Predict, then see how each method works.', 'Run a fair test and fill the table.', 'Explain your choice, then practise the build.'],
      stretch: ['Change the body mass. Predict the new energy before you test.', 'Find out why most of the energy is lost.', 'Build the small floor with your coach and compare it with the simulator.']
    },
    academicConnections: [
      {
        subject: 'Physics',
        topic: 'Mechanical Work (m·g·h), AC/DC Conversion & Efficiency',
        edmentumKeywords: ['physics', 'energy', 'electric', 'science'],
        coachFallbackGuide: 'E = m × 9.81 × h. A 60 kg person dipping 0.005 m releases ~2.9 J per step before losses.'
      }
    ],
    creativeTools: [
      TOOL.solarCar('Compare Ambient Energy in Solar Car Lab', 'Benchmark harvested power vs. sunlight panel output.'),
      TOOL.canva('Build Harvester Comparison Card in Canva', 'Compare piezo, induction, and Peltier side by side.')
    ],
    conceptCheck: [
      {
        id: 'ke-exp-q1',
        prompt: 'The magnet is inside the coil, but it is not moving. What does the meter show?',
        options: ['A high voltage, because the magnet is strong', 'A small steady voltage', 'Zero'],
        correctIndex: 2,
        explanation: 'No movement means no electricity. The magnet or the coil must move.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Realistic Power Literacy', target: 'Distinguishes voltage spikes from real usable energy (J/Wh).' },
      { pillar: 'project', criterion: 'Tech Teardown Quality', target: 'Compares piezo, induction & thermal trade-offs clearly.' }
    ],
    aiCoachPrompts: [
      'How much energy can a 55 kg student give if the panel moves 4 mm?',
      'Why does a motor make electricity when we spin it?'
    ],
    universeLink: {
      title: 'Connect to My Universe: Energy Systems Crew',
      description: 'Balance power generation, storage, and demand across a live habitat!'
    }
  },
  empathise: {
    embeddedSteamLab: LAB_HEXGRID,
    introHook: 'Footfall only counts if the floor stays safe and comfortable for EVERYONE — wheelchairs, canes, strollers, and rushing students. Map real traffic bottlenecks first.',
    videoSpotlight: {
      title: 'Universal Design & Traffic Heatmap Safaris',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Smart tiles must stay trip-free (<5 mm dip) and stable for wheelchairs and canes.',
        'Highest footfall zones: stair landings, canteen doorways, turnstiles, and bus gates.',
        'Ask users what they notice — bouncy floors feel unsafe!'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Explore urban energy zoning inside the Hex-Grid Floating City Lab (Step 2).',
        'Sketch a simple hallway/park traffic heatmap in Canva.',
        'Complete the Concept Check and submit one universal-design requirement.'
      ],
      standard: [
        'Count footsteps per minute across 3 candidate school sites and interview users.',
        'Audit ADA / universal design accessibility for wheelchairs, canes & strollers.',
        'Create a Kinetic & Thermal Heatmap pin-up.'
      ],
      stretch: [
        'Compute daily and annual step totals per site including weekend/holiday weighting.',
        'Compare ambient noise, dampness, and shoe-mud risks across indoor vs. outdoor gates.',
        'Quantify accessibility tolerance criteria for slip resistance and deflection.'
      ]
    },
    academicConnections: [
      {
        subject: 'Social Studies & Maths',
        topic: 'Universal Urban Design & Footfall Sampling',
        edmentumKeywords: ['math', 'statistics', 'social', 'geography'],
        coachFallbackGuide: 'Sample 5-minute windows at arrival, lunch, and dismissal — never extrapolate only peak rush hour!'
      }
    ],
    creativeTools: [
      TOOL.hexGrid('Open Hex-Grid Smart City Lab', 'Test urban energy siting and flow bottlenecks interactively.'),
      TOOL.canva('Map School Traffic Heatmap in Canva', 'Highlight top footfall zones and accessibility paths.')
    ],
    conceptCheck: [
      {
        id: 'ke-emp-q1',
        prompt: 'Why is estimating daily energy from ONLY the 8:00 AM rush-hour count misleading?',
        options: [
          'It dramatically overestimates daily footsteps because hallways are quiet during class periods.',
          'Students walk backward in the afternoon.',
          'Footsteps generate negative energy at lunch.'
        ],
        correctIndex: 0,
        explanation: 'Honest site sizing samples both busy and quiet periods to calculate realistic averages.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Representative Traffic Data', target: 'Samples multiple times of day without cherry-picking peaks.' },
      { pillar: 'independence', criterion: 'Universal Design Audit', target: 'Explicitly protects wheelchairs, canes & strollers.' }
    ],
    aiCoachPrompts: [
      'How should we keep a kinetic tile firm enough so wheelchair users feel zero wobble?',
      'Which 3 times of day give the fairest footfall sample at school?'
    ]
  },
  define: {
    introHook: 'Turn footsteps into DC power without wasting half your harvest inside diode voltage drops! Compare 1N4007 silicon vs. 1N5819 Schottky bridge rectifiers.',
    videoSpotlight: {
      title: 'Why Schottky Diodes Save Precious Harvested Volts',
      duration: '4 min visual brief',
      keyTakeaways: [
        'A full-bridge rectifier passes current through TWO diodes on every pulse.',
        'Silicon diodes drop ~0.7 V each (~1.4 V lost!); Schottky diodes drop only ~0.2–0.3 V (~0.5 V lost).',
        'A 1000 µF capacitor smooths messy pulses into usable DC energy.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Bridge Rectifier Bench in Step 2 and step-test silicon vs. Schottky.',
        'Notice how much higher the capacitor voltage climbs with Schottky diodes.',
        'Answer the Concept Check and submit your formal site + rectifier spec.'
      ],
      standard: [
        'Analyze 48-hour footfall/site data and draft your Engineering Design Brief.',
        'Quantify capacitor charging gain (V and J = ½CV²) comparing 1N4007 vs. 1N5819.',
        'Define maximum deflection (<5 mm) and waterproofing criteria.'
      ],
      stretch: [
        'Calculate stored capacitor energy E = ½ C V² at multiple step counts.',
        'Design protective Zener clamping so violent stomps never over-voltage the MCU ADC.',
        'Specify exact CSV logging format for micro:bit/Arduino deployment.'
      ]
    },
    academicConnections: [
      {
        subject: 'Physics & Electronics',
        topic: 'Full-Bridge Rectification, Diode Drop & Capacitor Energy',
        edmentumKeywords: ['physics', 'electric', 'science', 'math'],
        coachFallbackGuide: 'Stored energy E = 0.5 × C × V² — doubling capacitor voltage stores FOUR times the energy!'
      }
    ],
    creativeTools: [
      TOOL.canva('Draw Bridge Rectifier Schematic in Canva', 'Label AC piezo input, 4 diodes, capacitor & load.'),
      TOOL.edmentum('Review Voltage, Energy & Algebra in Edmentum', 'Apply E = ½CV² accurately to bench tests.')
    ],
    conceptCheck: [
      {
        id: 'ke-def-q1',
        prompt: 'Why do energy-harvesting engineers prefer Schottky (1N5819) diodes over standard silicon (1N4007) diodes?',
        options: [
          'Schottky diodes have a much lower forward voltage drop, wasting far less harvested energy as heat.',
          'Schottky diodes turn DC back into AC.',
          'Silicon diodes cannot work with capacitors.'
        ],
        correctIndex: 0,
        explanation: 'Every millivolt lost across two diodes is energy stolen from your storage capacitor.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Rectifier Loss Comparison', target: 'Quantifies silicon vs. Schottky capacitor voltage difference.' },
      { pillar: 'project', criterion: 'Engineering Design Brief', target: 'Locks chosen site, safety deflection limit & storage spec.' }
    ],
    aiCoachPrompts: [
      'Why does current pass through 2 diodes per half-cycle in a bridge rectifier?',
      'If my capacitor voltage doubles from 1.5 V to 3.0 V, how much more energy is stored?'
    ]
  },
  ideate: {
    introHook: 'Design a low-profile mechanical tile that harvests reliably with under 5 mm of dip so nobody trips — test linkages fast with cardboard before touching CAD.',
    videoSpotlight: {
      title: 'Trip-Free Tile Kinematics & Pugh Selection',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Keep vertical tile travel strictly under 5 mm to prevent stumbling hazards.',
        'Use corner stops and silicone shock mounts so piezo discs flex cleanly without cracking.',
        'Compare series (higher voltage) vs. parallel (higher current) array wiring.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Tile Deflection Checker in Step 2 and test dip distances.',
        'Sketch 2 tile concepts and pick your winner in Canva.',
        'Block out the sub-surface frame in 3D TinkerStudio.'
      ],
      standard: [
        'Build 3 quick cardboard kinematics concepts and score them in a Pugh Matrix.',
        'Test series vs. parallel piezo disc wiring outputs on the bench.',
        'Model your winning load-bearing frame in 3D TinkerStudio.'
      ],
      stretch: [
        'Calculate lever mechanical advantage and bending stress across central support plates.',
        'Design replaceable modular transducer cartridges for easy school maintenance.',
        'Verify enclosure sealing against mop water and dust (IP54+).'
      ]
    },
    academicConnections: [
      {
        subject: 'Mechanics & Design',
        topic: 'Deflection Limits, Series vs. Parallel Arrays',
        edmentumKeywords: ['physics', 'geometry', 'engineering', 'math'],
        coachFallbackGuide: 'Parallel arrays protect output if one ceramic piezo disc cracks; series adds voltage but shares failure.'
      }
    ],
    creativeTools: [
      TOOL.tinker('Model Kinetic Tile Frame in 3D TinkerStudio', 'Include <5 mm hard travel stops and disc mounting pockets.'),
      TOOL.canva('Create Pugh Matrix & Concept Board in Canva', 'Compare stability, cost, output & repairability.')
    ],
    conceptCheck: [
      {
        id: 'ke-ide-q1',
        prompt: 'What is the maximum safe downward dip for a walkway kinetic energy tile?',
        options: [
          'Under 5 mm so feet and wheels stay level and trip-free.',
          'At least 40 mm so people bounce like a trampoline.',
          'No limit is needed.'
        ],
        correctIndex: 0,
        explanation: 'Keeping deflection under 5 mm maintains ADA/universal walkway safety.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Trip-Free CAD Architecture', target: 'Hard stops keep deflection strictly <5 mm.' },
      { pillar: 'knowledge', criterion: 'Array Wiring Rationale', target: 'Explains series vs. parallel trade-offs clearly.' }
    ],
    aiCoachPrompts: [
      'Why do ceramic piezo discs crack if a student stomps straight onto them without stops?',
      'Should we wire 4 piezo discs in parallel with separate bridges to boost reliability?'
    ]
  },
  prototype: {
    embeddedSteamLab: LAB_CODING,
    introHook: 'Fabricate the sub-surface chassis, mount your shock-protected transducer matrix, weatherproof the joints, and code live step telemetry!',
    videoSpotlight: {
      title: 'Matrix Assembly & Live Telemetry Build',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Glue piezo discs on flexible foam/silicone rings — never rigid corners that shatter ceramic.',
        'Add hard corner stops so heavy loads bottom out on the frame, not the sensors.',
        'Prove real work by counting footsteps and lighting a low-power LED or telemetry counter.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Verify your dip limit in the Tile Deflection Checker (Step 2).',
        'Open the Micro:bit & Coding Lab to script a step-counter & voltage bar graph.',
        'Upload your wiring check & build photo note in Step 4.'
      ],
      standard: [
        'Assemble chassis, mount piezo/hybrid array safely, and seal edges against dust/water.',
        'Wire Schottky bridge rectifier + capacitor + proof-of-work LED/load.',
        'Build live footstep telemetry display in the Micro:bit & Coding Lab.'
      ],
      stretch: [
        'Add debouncing in code so one heavy footstep counts as 1 step instead of 3 bounces.',
        'Plot real-time capacitor charge voltage vs. cumulative step count.',
        'Document waterproofing and maintenance access for school custodians.'
      ]
    },
    academicConnections: [
      {
        subject: 'Computing & Electronics',
        topic: 'Signal Debouncing, ADC Measurement & Telemetry',
        edmentumKeywords: ['computer', 'coding', 'electric', 'science'],
        coachFallbackGuide: 'Piezo hits oscillate for ~50 ms; ignore repeat triggers inside a short debounce window.'
      }
    ],
    creativeTools: [
      TOOL.microbit('Code Step Telemetry in Micro:bit Lab', 'Build debounced counters, LED charge bars & logs.'),
      TOOL.tinker('Iterate Corner Stops in 3D TinkerStudio', 'Tune snap-in spacers for exact <5 mm travel.')
    ],
    conceptCheck: [
      {
        id: 'ke-pro-q1',
        prompt: 'Why does a smart-tile step counter need "debounce" logic in code?',
        options: [
          'A single footstep creates quick vibrations that would otherwise be double- or triple-counted.',
          'Debounce increases battery voltage.',
          'Without debounce, diodes reverse direction.'
        ],
        correctIndex: 0,
        explanation: 'A short cooldown window guarantees every real footstep increments the counter exactly once.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Working Tile + Telemetry', target: 'Captures steps safely with real rectified output & count.' },
      { pillar: 'knowledge', criterion: 'Mechanical Protection', target: 'Sensors protected by hard stops & shock mounts.' }
    ],
    safetyCheck: {
      title: 'Pre-Build Low-Voltage & Tile Safety Check',
      coachRequired: true,
      items: [
        'Double-check rectifier diode and storage capacitor polarity (+/−) so rails cannot short or overheat.',
        'Keep all test circuits strictly low-voltage DC (<12V) — never connect AC mains power.',
        'Build hard mechanical stops limiting tile deflection to ≤5 mm with no finger pinch points.',
        'Use coach supervision for soldering or hot glue, and verify wiring before power-on.'
      ]
    },
    aiCoachPrompts: [
      'My step counter adds +4 every time I tap the tile — how many ms should my debounce be?',
      'How do I show proof-of-work without draining the capacitor immediately?'
    ],
    universeLink: {
      title: 'Connect to My Universe: Smart Grid Challenge',
      description: 'Test energy storage and load shedding under fluctuating demand.'
    }
  },
  test: {
    introHook: 'Time for the brutal truth: run the 1,000-Footstep Stress Test and calculate the "Honest ROI" — what is the energy actually worth in Thai Baht, and what co-benefits make it shine?',
    videoSpotlight: {
      title: '1,000-Footstep Durability & Honest ROI Maths',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Track cracked discs, loosened fasteners, and drift in deflection over 1,000 steps.',
        'Electricity in Thailand is ~4–5 THB per kWh — calculate exact payback honestly!',
        'Highlight real co-benefits: footfall analytics, safety lighting, and public awareness.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open Stress Test & Honest ROI in Step 2 and enter your trial numbers.',
        'Check payback years based on real electricity savings vs. tile cost.',
        'Submit one honest takeaway about energy vs. co-benefits in Step 4.'
      ],
      standard: [
        'Complete the 1,000-footstep durability run and record V2 fatigue fixes.',
        'Scale BOM cost for 1, 100, and 10,000 units and run the Honest ROI simulator.',
        'Build an honest financial + impact visual summary in Canva.'
      ],
      stretch: [
        'Compare payback periods across electricity-only vs. sensor-data / maintenance-saving co-benefits.',
        'Calculate conversion efficiency (%) from mechanical m·g·h input to stored ½CV² output.',
        'Analyze embodied carbon of the tile materials vs. lifetime harvested kWh.'
      ]
    },
    academicConnections: [
      {
        subject: 'Mathematics & Economics',
        topic: 'Unit Scaling, kWh Pricing & Honest Payback ROI',
        edmentumKeywords: ['math', 'ratio', 'percent', 'economics', 'algebra'],
        coachFallbackGuide: '1 kWh = 3,600,000 Joules. Even thousands of footsteps store tiny fractions of a kWh — honesty builds engineer credibility!'
      }
    ],
    creativeTools: [
      TOOL.canva('Build Honest ROI Graphic in Canva', 'Show BOM scaling, real kWh value & high-value co-benefits.'),
      TOOL.edmentum('Review Unit Conversions & Ratios in Edmentum', 'Verify Joules → Wh → kWh → THB calculations.')
    ],
    conceptCheck: [
      {
        id: 'ke-tst-q1',
        prompt: 'Why is an "Honest ROI" report more impressive to city judges than exaggerated power claims?',
        options: [
          'City engineers immediately spot hype; honest math highlights real winning uses like self-powered sensors and footfall data.',
          'Judges prefer projects that hide costs.',
          'Kinetic tiles are only for science fiction.'
        ],
        correctIndex: 0,
        explanation: 'Real engineers never fake payback — pairing honest kWh math with smart-city co-benefits wins real funding.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Honest ROI Math', target: 'Accurate J → kWh → THB conversion with realistic payback.' },
      { pillar: 'project', criterion: '1,000-Step Durability Fix', target: 'Diagnoses fatigue and logs V2 reinforcement.' }
    ],
    safetyCheck: {
      title: 'Pre-Test Footstep Load Safety Check',
      coachRequired: true,
      items: [
        'Secure tile edges flat to the floor with non-slip backing so testers cannot trip or roll an ankle.',
        'Check capacitor discharge state and loose solder joints before starting repeated step trials.',
        'Test gently with hand/weight loads first before stepping full body weight on the prototype.',
        'Ask your coach to verify enclosure stability before the 1,000-step durability run.'
      ]
    },
    aiCoachPrompts: [
      'If a tile harvests 0.01 J per step for 5,000 steps/day, how many years to reach 1 kWh?',
      'Which smart-city co-benefit adds the most value at a busy school doorway?'
    ]
  },
  share: {
    introHook: 'Welcome to the Smart City Expo! Invite visitors to step onto your kinetic tile, watch live telemetry climb, and pitch a realistic civic deployment plan.',
    videoSpotlight: {
      title: 'The Interactive Civic Pitch & Q&A Defense',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Let judges physically step on your safe <5 mm tile and see instant response.',
        'Pair honest kWh numbers with strong civic co-benefits (smart lighting & crowd safety).',
        'Answer maintenance, rainproofing, and cost questions directly.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Double-check your Honest ROI report in Step 2.',
        'Design your Smart City Expo pitch deck in Canva.',
        'Submit your final showcase link and reflection in Step 4.'
      ],
      standard: [
        'Prepare an interactive booth with step-pad, live counter, and Honest ROI poster.',
        'Rehearse Municipal Review Board Q&A on durability, ADA safety & ROI.',
        'Lock your 7 Future Skills portfolio defense.'
      ],
      stretch: [
        'Present a phased pilot proposal (1 hallway → 1 transit gate) with clear go/no-go KPIs.',
        'Compare kinetic tiles fairly against rooftop solar for budget allocation.',
        'Document recyclability and end-of-life disassembly of electronics.'
      ]
    },
    academicConnections: [
      {
        subject: 'Civic Communication',
        topic: 'Policy Pitching & Evidence-Based Trade-Offs',
        edmentumKeywords: ['english', 'speech', 'presentation', 'civics'],
        coachFallbackGuide: 'Show where kinetic wins (indoor self-powered analytics) and where solar wins (bulk power).'
      }
    ],
    creativeTools: [
      TOOL.canva('Finalize Civic Pitch Deck in Canva', 'Unite tile photos, stress test logs & Honest ROI chart.'),
      TOOL.universe('Continue Energy Quests in My Universe', 'Apply grid-balancing and smart-city engineering!')
    ],
    conceptCheck: [
      {
        id: 'ke-shr-q1',
        prompt: 'What is the strongest civic pitch for a school footstep-harvesting tile?',
        options: [
          'Claiming 10 tiles will power the whole city grid.',
          'Recommending targeted self-powered sensors, footfall counts, and LED safety lighting backed by honest ROI math.',
          'Ignoring maintenance costs completely.'
        ],
        correctIndex: 1,
        explanation: 'Right-sizing the solution to the physics proves genuine systems-engineering maturity.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Interactive Expo Demo', target: 'Working safe step-pad, live output & Honest ROI board.' },
      { pillar: 'independence', criterion: 'Civic Q&A Maturity', target: 'Defends limits, co-benefits & solar comparison honestly.' }
    ],
    aiCoachPrompts: [
      'A judge asks "Why not just buy a 100-baht solar panel instead?" — help me craft a sharp honest answer.',
      'Summarize our pilot proposal in 3 crisp bullet points.'
    ],
    universeLink: {
      title: 'Kinetic Energy Complete — Keep Building in My Universe',
      description: 'Apply real-world power budgets on your next galaxy mission!'
    }
  }
};

/* ========================================================================== */
/* 6. PROJECT EXODUS (Interstellar Ark — Space Habitat & Rulebook)            */
/* ========================================================================== */
const EXODUS_PHASES = {
  explore: {
    introHook: 'On a multi-year voyage with no fresh air, no sunrises, and no deliveries from Earth, survival depends on keeping both human bodies AND minds healthy inside tight walls.',
    videoSpotlight: {
      title: 'Living in Microgravity, Tight Spaces & No Sunlight',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Low gravity weakens bones and muscles; missing sunrise breaks sleep clocks.',
        'Loneliness and cramped quarters strain crew harmony over long journeys.',
        'Design for wellness first: exercise, light cycles, privacy nooks, and green spaces.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Recycling Loop Engine in Step 2 to see what 500 travelers need every day.',
        'Create a colorful Human Needs Chart in Canva.',
        'Answer the Concept Check and submit one wellbeing idea.'
      ],
      standard: [
        'Research microgravity, circadian lighting, and isolation effects on crews.',
        'Build a balanced Human Needs Chart covering physical, mental & social care.',
        'Log your exploration findings in Step 4.'
      ],
      stretch: [
        'Quantify daily water, O₂, and kcal needs for 500 people across 1 full year.',
        'Design architectural privacy vs. community ratios that minimize cabin fever.',
        'Propose exercise resistance solutions suited to microgravity.'
      ]
    },
    academicConnections: [
      {
        subject: 'Biology & Health',
        topic: 'Human Physiology, Sleep Cycles & Mental Wellbeing',
        edmentumKeywords: ['biology', 'health', 'science', 'human'],
        coachFallbackGuide: 'Match every physical/mental space risk (bone loss, sleep drift, stress) with a concrete habitat feature.'
      }
    ],
    creativeTools: [
      TOOL.universe('Explore Space Habitats in My Universe', 'Experience live crew roles and space survival decisions!'),
      TOOL.canva('Create Human Needs Chart in Canva', 'Map body, sleep, food & friendship needs visually.')
    ],
    conceptCheck: [
      {
        id: 'ex-exp-q1',
        prompt: 'Why do long-duration spaceships need programmed blue-to-warm lighting cycles?',
        options: [
          'Without natural sunrises and sunsets, human sleep clocks and moods quickly drift.',
          'Plants only grow in darkness.',
          'Warm lights create artificial gravity.'
        ],
        correctIndex: 0,
        explanation: 'Circadian lighting mimics Earth day/night cues to protect sleep, focus, and mental health.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Space Health Understanding', target: 'Addresses gravity, sleep clocks & social wellbeing.' },
      { pillar: 'project', criterion: 'Human Needs Chart', target: 'Clear visual pairing needs with ship features.' }
    ],
    aiCoachPrompts: [
      'What 3 rooms would stop teenagers from feeling lonely on a 2-year voyage?',
      'How do astronauts stay strong when dumbbells weigh nothing in space?'
    ],
    universeLink: {
      title: 'Step Inside My Universe: Crew Habitat Mission',
      description: 'Test real exoplanets, roles, and habitat survival choices live!'
    }
  },
  empathise: {
    introHook: 'Time to pick a new home! Investigate real exoplanets in the Goldilocks Zone — checking gravity, air, temperature, and deadly storms before anyone packs a suitcase.',
    videoSpotlight: {
      title: 'Hunting for a Real Goldilocks Planet',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Goldilocks Zone = right star distance for liquid water, not too boiling or frozen.',
        'Check planet dangers honestly: high gravity, radiation flares, toxic air, or tidal lock.',
        'Every real exoplanet demands smart trade-offs — none is a copy of Earth.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Explore real exoplanets inside My Universe or compare options in Canva.',
        'Create a 1-page Planet Fact File showing land, air, weather, gravity & top danger.',
        'Complete the Concept Check and submit your destination pick.'
      ],
      standard: [
        'Compare at least 3 Goldilocks exoplanet candidates across 5 habitability factors.',
        'Build an evidence-backed Planet Fact File with clear pros, cons & landing risks.',
        'Align crew needs with your chosen planet environment.'
      ],
      stretch: [
        'Evaluate orbital period, star type (red dwarf flare risk), and atmospheric escape.',
        'Distinguish measured vs. estimated planet properties (like mass upper limits).',
        'Design first-arrival shelter adaptations tailored to your target world.'
      ]
    },
    academicConnections: [
      {
        subject: 'Space Science',
        topic: 'Habitable Zones, Exoplanets & Environmental Dangers',
        edmentumKeywords: ['earth', 'space', 'astronomy', 'science', 'physics'],
        coachFallbackGuide: 'Compare distance from star, surface temperature estimates, gravity, and atmosphere honestly.'
      }
    ],
    creativeTools: [
      TOOL.universe('Scout Exoplanets in My Universe', 'Inspect real NASA exoplanet worlds across the galaxies!'),
      TOOL.canva('Design Planet Fact File Poster in Canva', 'Highlight strengths, hazards & survival gear needed.')
    ],
    conceptCheck: [
      {
        id: 'ex-emp-q1',
        prompt: 'What does being inside a star’s "Goldilocks Zone" mean?',
        options: [
          'The planet definitely has trees and breathing air.',
          'The planet sits at a distance where liquid water could exist on its surface.',
          'The planet is made of solid gold.'
        ],
        correctIndex: 1,
        explanation: 'Right distance allows liquid water — you still need to check atmosphere, flares, and gravity!'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Fact-Based Planet Choice', target: 'Uses real habitability traits and names honest risks.' },
      { pillar: 'project', criterion: 'Planet Fact File', target: 'Clear visual comparing land, air, weather & gravity.' }
    ],
    aiCoachPrompts: [
      'Why might a planet around a small red dwarf star face dangerous solar flares?',
      'Which factor matters more for human survival: gravity or breathable air?'
    ]
  },
  define: {
    embeddedSteamLab: LAB_PLANTS,
    introHook: 'Nothing goes in the trash on a spaceship! Size hydroponic farms and algae tanks to feed 500 travelers, close your water & O₂ loops, and draft fair colony rules.',
    videoSpotlight: {
      title: 'Closed-Loop Farming (ECLSS) & Fair Community Rules',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Plants & algae turn exhaled CO₂ back into breathable O₂ and fresh food.',
        'Closed water recycling recovers drinking water from greywater and humidity.',
        'Fair rules prevent conflict when food, jobs, or power get tight.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Recycling Loop Engine in Step 2 and size farms for 500 people.',
        'Test how water and light affect living crops in the Plant Biology Lab.',
        'Draft your first 2 fair rules in the New Planet Rulebook Workshop.'
      ],
      standard: [
        'Balance O₂, CO₂, water & food loops for 500 people inside the ECLSS Engine.',
        'Draw a clear Recycling Loop Map and plan your THB craft-supply budget.',
        'Compare fair rules in history to start your 7-section Rulebook.'
      ],
      stretch: [
        'Add safety reserve margins (+15–20% backup crop area) in case blight hits one bay.',
        'Compute exact greywater recycling %, daily kcal/person, and peak power load.',
        'Write checks-and-balances rules preventing abuse of emergency leadership powers.'
      ]
    },
    academicConnections: [
      {
        subject: 'Biology & Mathematics',
        topic: 'Photosynthesis Loops, Ratios & Resource Budgeting',
        edmentumKeywords: ['biology', 'math', 'ratio', 'percent', 'ecology'],
        coachFallbackGuide: 'Multiply daily per-person demand × 500 travelers, then check farm + algae supply covers 100%.'
      },
      {
        subject: 'Civics',
        topic: 'Governance, Fairness & Shared Resources',
        edmentumKeywords: ['social', 'civics', 'history', 'government'],
        coachFallbackGuide: 'Fair systems define both rights (food, rest, voice) and duties (shift work, conservation).'
      }
    ],
    creativeTools: [
      TOOL.plantLab('Open Plant Biology Lab', 'Test light, water & stress on food-producing seedlings.'),
      TOOL.canva('Draw Recycling Loop Map in Canva', 'Trace water, air, food & waste arrows in one closed circle.')
    ],
    conceptCheck: [
      {
        id: 'ex-def-q1',
        prompt: 'Why do spaceship farms and algae tanks solve TWO survival problems at once?',
        options: [
          'They create artificial gravity and rocket thrust.',
          'They produce food while turning crew CO₂ back into breathable oxygen.',
          'They block radio waves.'
        ],
        correctIndex: 1,
        explanation: 'Biological loops regenerate both nutrition and fresh air simultaneously.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Closed-Loop Balance', target: 'Water, O₂ & food sized for 500 travelers with zero open leaks.' },
      { pillar: 'project', criterion: 'Rulebook Foundations', target: 'Fair, practical rules covering shared needs and jobs.' }
    ],
    aiCoachPrompts: [
      'What happens to our ship if 100% of crops are one single plant species and it gets sick?',
      'How should a crew fairly share undesirable maintenance chores?'
    ]
  },
  ideate: {
    introHook: 'Spin for fake gravity and plan welcoming ship neighborhoods! Sketch top & side layouts separating noisy engines from quiet bedrooms, clinics, and green parks.',
    videoSpotlight: {
      title: 'Artificial Gravity, Zoning & Smart Mid-Flight Repairs',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Rotating rings push feet gently outward to mimic gravity and protect bones.',
        'Keep noisy thrusters and reactors shielded away from homes and hospitals.',
        'Plan modular repair hatches so crews can fix leaks during deep-space travel.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Check your farm area and room space inside the Recycling Loop Engine (Step 2).',
        'Sketch a top view and side view of your spaceship neighborhoods in Canva.',
        'Start blocking out a 3D hull shape in 3D TinkerStudio.'
      ],
      standard: [
        'Map propulsion, rotating gravity ring, farms, housing, clinic, school & commons.',
        'Identify 3 deep-space dangers (radiation, micrometeoroids, leaks) and repair plans.',
        'Add emergency decision protocols to your Rulebook Workshop.'
      ],
      stretch: [
        'Place dense water tanks around habitats as dual-purpose drinking supply + radiation shielding.',
        'Design airlock bulkhead isolation doors so one hull breach never vents the whole ship.',
        'Verify emergency evacuation routing time between farthest cabin and safe core.'
      ]
    },
    academicConnections: [
      {
        subject: 'Physics & Geometry',
        topic: 'Circular Motion, Spatial Zoning & Radiation Shielding',
        edmentumKeywords: ['physics', 'geometry', 'space', 'engineering'],
        coachFallbackGuide: 'Spinning creates outward apparent gravity; larger radius rings spin more gently with less dizziness.'
      }
    ],
    creativeTools: [
      TOOL.tinker('Block Out Ark Hull in 3D TinkerStudio', 'Model rotating ring, living pods, docking bays & shield core.'),
      TOOL.canva('Draw Top & Side Ship Blueprints in Canva', 'Label every neighborhood, airlock & repair route.')
    ],
    conceptCheck: [
      {
        id: 'ex-ide-q1',
        prompt: 'Why should water storage tanks wrap around crew living quarters?',
        options: [
          'Water is heavy and rich in hydrogen, making it great shielding against space radiation.',
          'Water makes bedrooms float faster.',
          'To keep the engines wet.'
        ],
        correctIndex: 0,
        explanation: 'Dual-use water walls save launch mass while protecting crews from solar radiation storms.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Zoning & Top/Side Maps', target: 'Smart separation of loud, hazard, living & green zones.' },
      { pillar: 'knowledge', criterion: 'Hazard Defense Plan', target: 'Addresses gravity, radiation & mid-flight repair access.' }
    ],
    aiCoachPrompts: [
      'Where should the noisy gym and quiet library sit relative to each other?',
      'How do bulkhead doors save the whole crew if a micrometeoroid hits Farm Bay 2?'
    ]
  },
  prototype: {
    introHook: 'Build your ark! Create neat, clearly labeled blueprints or 3D models and construct a sturdy physical showcase model that proves how every room connects.',
    videoSpotlight: {
      title: 'Blueprints, 3D Models & Physical Ark Assembly',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Label every key zone clearly so visitors can read your ship from across the room.',
        'Combine recyclable craft materials neatly with 3D-printed centerpiece parts.',
        'Keep the Recycling Loop Engine open to verify room sizes match 500-person math.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Model your flagship habitat section or connector module in 3D TinkerStudio.',
        'Add crisp printable zone labels in Canva.',
        'Run a practice card inside the Space Emergency Game (Step 2).'
      ],
      standard: [
        'Complete final labeled paper blueprints or 3D CAD models + physical model build.',
        'Verify farms, water tanks, crew quarters, clinic & power core are all visible.',
        'Upload photo/link proof of your prototype in Step 4.'
      ],
      stretch: [
        'Keep physical model to consistent scale (e.g., 1 cm = 2 m) with an accurate scale bar.',
        'Integrate LED lighting showing day/night zones or emergency bulkhead status.',
        'Include removable cutaway roofs so judges can inspect interior farm decks.'
      ]
    },
    academicConnections: [
      {
        subject: 'Geometry & Scale',
        topic: 'Scale Ratios, Cutaway Modeling & Technical Labeling',
        edmentumKeywords: ['geometry', 'scale', 'ratio', 'math'],
        coachFallbackGuide: 'Keep one clear scale factor for length, width, and deck height so proportions stay believable.'
      }
    ],
    creativeTools: [
      TOOL.tinker('Build 3D Ark Centerpiece in TinkerStudio', 'Export STL or screenshots for your showcase board.'),
      TOOL.canva('Create Ship Labels & Deck Key in Canva', 'Make crisp color-coded tags for your physical model.')
    ],
    conceptCheck: [
      {
        id: 'ex-pro-q1',
        prompt: 'Why use a cutaway window or removable roof on a physical spaceship model?',
        options: [
          'So judges can see inside the living, farming, and recycling decks — not just an empty tube.',
          'Because spaceships have no roofs in real life.',
          'To make it heavier.'
        ],
        correctIndex: 0,
        explanation: 'Cutaways turn a model into a teaching tool that proves your systems engineering.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Clear Labeled Model', target: 'Blueprints/3D/physical ark clearly shows all core systems.' },
      { pillar: 'independence', criterion: 'Craftsmanship & Scale', target: 'Tidy assembly and consistent visual labeling.' }
    ],
    aiCoachPrompts: [
      'How can we make our farm bay visibly stand out inside our cardboard ark?',
      'Which 6 labels are most important for a visitor seeing our ship for the first time?'
    ],
    universeLink: {
      title: 'Test Crew Decisions in My Universe',
      description: 'Compare your ark subsystems against live spacecraft builds!'
    }
  },
  test: {
    introHook: 'Emergency alert! Swap models for friendly critique, play all 6 cards of the Space Emergency Game, act out tough new-planet rule disputes, and upgrade your ark!',
    videoSpotlight: {
      title: 'The 6-Card Space Emergency Game & Rule Stress-Test',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Each crisis card exposes real weak links (plant sickness, power loss, airlock leak).',
        'Fix your physical model and rulebook immediately — show what changed!',
        'Fair laws must still work when everyone is stressed, hungry, or disagreeing.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Space Emergency Game in Step 2 and resolve all 6 emergency cards.',
        'Check your 7-section Rulebook Workshop for fairness during a shortage.',
        'Submit one physical/rulebook upgrade inspired by a crisis card.'
      ],
      standard: [
        'Play all 6 emergency cards with peer critique swaps and upgrade your ark.',
        'Role-play a new-planet resource dispute and refine weak rules in the Rulebook.',
        'Document before-vs-after resilience upgrades in Step 4.'
      ],
      stretch: [
        'Trace cascading failures across TWO linked subsystems (e.g., power dip → LEDs dim → O₂ drops).',
        'Add transparent conflict-resolution voting/appeal steps to the Rulebook.',
        'Quantify backup reserve days added by your V2 upgrades.'
      ]
    },
    academicConnections: [
      {
        subject: 'Systems Thinking & Civics',
        topic: 'Failure Cascades, Resilience & Conflict Resolution',
        edmentumKeywords: ['social', 'civics', 'science', 'ecology'],
        coachFallbackGuide: 'Every crisis test should produce one concrete physical upgrade AND one fair-rule update.'
      }
    ],
    creativeTools: [
      TOOL.universe('Play Crew Crisis Missions in My Universe', 'Practice staying calm under real-time crew trade-offs.'),
      TOOL.canva('Build Crisis Upgrade Sheet in Canva', 'Show each card played and how your ark recovered.')
    ],
    conceptCheck: [
      {
        id: 'ex-tst-q1',
        prompt: 'Why test your Rulebook during a pretend food shortage instead of only when everything is fine?',
        options: [
          'Stressful emergencies test whether laws stay fair and protect everyone — not just the loudest voices.',
          'Rules only matter on Earth.',
          'Shortages always fix themselves.'
        ],
        correctIndex: 0,
        explanation: 'Governance is proven under pressure; stress-testing reveals unfair loopholes early.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Crisis Recovery Logic', target: 'Solves all 6 cards using linked systems reasoning.' },
      { pillar: 'project', criterion: 'Upgraded Model + Rulebook', target: 'Visible V2 changes responding to emergencies & disputes.' }
    ],
    aiCoachPrompts: [
      'A blight hits 40% of our hydroponics — what backup food + rule protects kids and elders first?',
      'How do we settle a tie vote fairly on our new planet?'
    ]
  },
  share: {
    introHook: 'Launch day! Present your giant ark model, closed-loop farm math, crisis upgrades, and 7-section New Planet Rulebook to judges and guests at the Space Launch Showcase.',
    videoSpotlight: {
      title: 'The 4-Part Space Launch Showcase Pitch',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Part 1: Our Planet Choice & Risks. Part 2: Ship Layout & Loops.',
        'Part 3: Emergency Card Upgrade. Part 4: Fair New-Planet Rulebook.',
        'Point directly to cutaway sections during your live pitch.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Check your 7-section Rulebook Workshop & Crisis log in Step 2.',
        'Build your 4-part Big Pitch deck or poster in Canva.',
        'Submit your final showcase link and reflection in Step 4.'
      ],
      standard: [
        'Assemble physical ark, labeled blueprints, and 4-part presentation.',
        'Rehearse speaking clearly out loud as a crew and answering judge Q&A.',
        'Lock your final portfolio evidence.'
      ],
      stretch: [
        'Compare your ark honestly against real NASA closed-loop ECLSS breakthroughs and limits.',
        'Present a citizen bill of rights summary card visitors can take home.',
        'Lead peer feedback citing one innovation worth borrowing from another crew.'
      ]
    },
    academicConnections: [
      {
        subject: 'Communication',
        topic: '4-Part Persuasive Showcase & Civic Pitch',
        edmentumKeywords: ['english', 'speech', 'presentation', 'writing'],
        coachFallbackGuide: 'Every teammate shares one clear part of the ark story and cites one concrete number.'
      }
    ],
    creativeTools: [
      TOOL.canva('Design 4-Part Space Pitch Deck in Canva', 'Unite planet facts, loop map, upgrades & rulebook.'),
      TOOL.universe('Continue Beyond Earth in My Universe', 'Take your finished crew mindset straight into galaxy quests!')
    ],
    conceptCheck: [
      {
        id: 'ex-shr-q1',
        prompt: 'What 4 elements complete a strong Project Exodus showcase pitch?',
        options: [
          'Only a shiny rocket drawing.',
          'Target Planet, Closed-Loop Ship Design, Crisis Upgrade, and Fair New-Planet Rulebook.',
          'A list of sci-fi movie titles.'
        ],
        correctIndex: 1,
        explanation: 'Science, engineering, resilience, and human fairness together make a convincing colony plan.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Complete Space Expo', target: 'Model, blueprints, 4-part pitch & complete 7-part rulebook.' },
      { pillar: 'independence', criterion: 'Confident Crew Defense', target: 'Explains real planet, loop & fairness trade-offs clearly.' }
    ],
    aiCoachPrompts: [
      'Help us script a crisp 4-part pitch where every teammate speaks for 1 minute.',
      'What question might a judge ask about fairness in our rulebook?'
    ],
    universeLink: {
      title: 'Launch Complete — Continue Your Voyage in My Universe',
      description: 'Keep building planets, crews, and science mastery across the galaxies!'
    }
  }
};

/* ========================================================================== */
/* 7. ENTREPRENEURSHIP: CREATING A PRODUCT                                    */
/* ========================================================================== */
const ENTREPRENEURSHIP_PHASES = {
  explore: {
    introHook: 'Real businesses do not start with a random invention — they start by catching an annoying everyday problem in the wild! Carry a Friction Log for 48 hours.',
    videoSpotlight: {
      title: 'Spotting Real Friction in Everyday Life',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Log real moments that waste time, cost money, or frustrate someone.',
        'Ignore "cool gadget" daydreams until you prove the annoyance happens repeatedly.',
        'Rate each friction by Frequency × Pain to reveal your Top 2 problems.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Friction Logger in Step 2 and log at least 5 real everyday annoyances.',
        'Let the matrix highlight your Top 2 strongest problems.',
        'Answer the Concept Check and submit your top pick in Step 4.'
      ],
      standard: [
        'Carry your Friction Log across school, home, and commute for 2 days.',
        'Score frequency vs. frustration honestly and narrow to your Top 2.',
        'Log why real people would actually care about solving #1.'
      ],
      stretch: [
        'Estimate weekly minutes wasted across a class or family to quantify problem size.',
        'Check existing workarounds people already pay for or improvise.',
        'Note who experiences the pain most intensely (primary customer segment).'
      ]
    },
    academicConnections: [
      {
        subject: 'Business & Observation',
        topic: 'Opportunity Discovery & Frequency-Pain Scoring',
        edmentumKeywords: ['business', 'economics', 'math', 'social'],
        coachFallbackGuide: 'Strong problems happen often AND cause noticeable irritation, wasted time, or lost money.'
      }
    ],
    creativeTools: [
      TOOL.canva('Create Problem Snapshot Board in Canva', 'Capture real photos or sketches of your top 2 frictions.'),
      TOOL.edmentum('Review Data & Economics Basics in Edmentum', 'Connect everyday pain points to demand.')
    ],
    conceptCheck: [
      {
        id: 'ent-exp-q1',
        prompt: 'What kind of problem usually makes the strongest student product?',
        options: [
          'A problem that happens once every 10 years.',
          'A specific everyday annoyance that happens often and wastes real time or energy.',
          'A sci-fi gadget nobody asked for.'
        ],
        correctIndex: 1,
        explanation: 'High-frequency, real pain creates genuine motivation for customers to switch and pay.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Honest Friction Log', target: 'Captures real observed annoyances rather than guesses.' },
      { pillar: 'project', criterion: 'Top 2 Problem Selection', target: 'Uses matrix scoring to pick high-pain, frequent problems.' }
    ],
    aiCoachPrompts: [
      'Help me spot whether this idea is actually a "nice-to-have" or a painful recurring problem.',
      'How can I phrase a problem WITHOUT mentioning a product yet?'
    ],
    universeLink: {
      title: 'Connect to My Universe: Resource Strategy',
      description: 'Practice spotting bottlenecks and making smart trade-offs with your crew!'
    }
  },
  empathise: {
    introHook: 'Time to test reality with The Unbiased Listener! Interview 5 real users about their PAST experiences (never pitch your idea) and apply the 3-out-of-5 Rule.',
    videoSpotlight: {
      title: 'Mom Test Interviews & The 3-out-of-5 Rule',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Friends lie politely when you ask "Would you buy my idea?" — ask about PAST behavior instead.',
        'Record exact quotes and current workarounds.',
        'If fewer than 3 out of 5 users have the problem, pivot early!'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open The Unbiased Listener in Step 2 and prep past-experience questions.',
        'Interview 5 real people (10 min each) and tally how many truly feel the pain.',
        'Complete the Concept Check and submit your 3-out-of-5 verdict.'
      ],
      standard: [
        'Run 5 unbiased 10-minute interviews with zero pitching or leading questions.',
        'Write down exact user quotes and current workarounds.',
        'Apply the 3-out-of-5 Rule to confirm or pivot your problem.'
      ],
      stretch: [
        'Note whether interviewees already spend money or time trying to hack around the problem.',
        'Segment answers by user type (e.g., busy parents vs. students) to spot strongest fit.',
        'Document one surprising quote that changed your original assumption.'
      ]
    },
    academicConnections: [
      {
        subject: 'Communication & Research',
        topic: 'Unbiased Interviews & Qualitative Validation',
        edmentumKeywords: ['english', 'communication', 'business', 'writing'],
        coachFallbackGuide: 'Good: "When was the last time that happened?" Bad: "Don’t you hate how annoying that is?"'
      }
    ],
    creativeTools: [
      TOOL.canva('Build Interview Quote Wall in Canva', 'Cluster exact user quotes into top 3 patterns.'),
      TOOL.edmentum('Review Persuasive vs. Objective Questions', 'Keep research questions completely bias-free.')
    ],
    conceptCheck: [
      {
        id: 'ent-emp-q1',
        prompt: 'Why is "Tell me about the last time you lost your keys" better than "Would you buy a smart keychain?"',
        options: [
          'People give real facts about past actions, not polite future guesses.',
          'It is shorter to spell.',
          'Smart keychains are illegal.'
        ],
        correctIndex: 0,
        explanation: 'Past behavior reveals genuine urgency and spending habits; future promises are often wishful thinking.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Zero-Bias Interviewing', target: 'Uses past-experience questions without pitching.' },
      { pillar: 'project', criterion: '3-out-of-5 Validation', target: '5 interviews logged with clear keep/pivot verdict.' }
    ],
    aiCoachPrompts: [
      'Check my 3 interview questions and flag any leading words.',
      'Only 2 out of 5 people cared about my problem — what should I ask next?'
    ]
  },
  define: {
    introHook: 'Sharpen your target! Fill in Who, What, and Why to craft ONE crystal-clear problem statement — and pass the strict "No Product Name" Check.',
    videoSpotlight: {
      title: 'Who, What, Why & The "No Product Name" Check',
      duration: '2 min visual brief',
      keyTakeaways: [
        'Who = specific real person. What = exact friction. Why = consequence or cost.',
        'If your sentence mentions an app, box, or gadget, rewrite it — stay focused on the problem!',
        'A sharp problem unlocks ten times better solutions in Crazy 8s.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Review your interview quotes inside The Unbiased Listener (Step 2).',
        'Write your Who / What / Why sentence with zero product words.',
        'Answer the Concept Check and submit your locked statement.'
      ],
      standard: [
        'Combine Who, What, and Why into one memorable problem sentence.',
        'Pass the "No Product Name" Check with a peer reviewer.',
        'Attach your validated customer quote underneath.'
      ],
      stretch: [
        'Quantify the Why (minutes lost, baht wasted, or stress score per week).',
        'Define clear anti-goals: who you are NOT building for in Version 1.0.',
        'Write 2 success metrics that would prove your future prototype solved the problem.'
      ]
    },
    academicConnections: [
      {
        subject: 'Writing & Logic',
        topic: 'Concise Problem Framing & Audience Clarity',
        edmentumKeywords: ['english', 'writing', 'business'],
        coachFallbackGuide: 'Template: "[Specific user] struggles to [exact task] because [root friction], causing [real cost]."'
      }
    ],
    creativeTools: [
      TOOL.canva('Design 1-Slide Problem Card in Canva', 'Put your Who/What/Why statement front and center.'),
      TOOL.edmentum('Sharpen Clear Business Writing in Edmentum', 'Trim filler words for founder-grade clarity.')
    ],
    conceptCheck: [
      {
        id: 'ent-def-q1',
        prompt: 'Why ban product names inside your Problem Statement?',
        options: [
          'So your team stays open to simpler, cheaper, smarter solutions during brainstorming.',
          'Because naming products costs money.',
          'So customers get confused.'
        ],
        correctIndex: 0,
        explanation: 'Jumping to a solution too early blinds teams to better ways of solving the real pain.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Who/What/Why Precision', target: 'Specific audience, concrete friction, real impact.' },
      { pillar: 'independence', criterion: 'No Product Name Pass', target: 'Focuses strictly on the problem, not a solution.' }
    ],
    aiCoachPrompts: [
      'Check if I accidentally snuck a solution into this problem sentence.',
      'Help make my "Who" more specific than "everyone".'
    ]
  },
  ideate: {
    introHook: 'Shut down boring first ideas! Fire up the 8-minute Crazy 8s Sprint (8 fast sketches in 8 minutes), then score physical vs. digital options fairly.',
    videoSpotlight: {
      title: 'Crazy 8s Sprint & Choosing Physical vs. Digital',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Ideas 1–3 are usually obvious; weird ideas 6–8 often spark the breakthrough!',
        'Score ideas 1–5 on Feasibility, Impact, Cost, and Speed-to-Test.',
        'Pick the fastest testable form: 1:1 physical object OR 4-screen digital flow.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Crazy 8s Sprint tool in Step 2 and race the timer for 8 ideas.',
        'Pick your single boldest realistic winner.',
        'Mock up your visual concept in Canva or 3D TinkerStudio.'
      ],
      standard: [
        'Complete all 8 Crazy 8s boxes in 8 minutes without self-editing.',
        'Score your top 3 ideas (1–5) across impact, cost & build speed.',
        'Choose Physical vs. Digital MVP format and log why.'
      ],
      stretch: [
        'Estimate rough build time and material cost (THB) for each top 3 option.',
        'Sketch a "10× simpler" version you could test before buying any parts.',
        'Identify the single riskiest assumption your prototype must test first.'
      ]
    },
    academicConnections: [
      {
        subject: 'Design & Decision Maths',
        topic: 'Weighted Decision Matrices & Divergent Ideation',
        edmentumKeywords: ['math', 'business', 'logic'],
        coachFallbackGuide: 'Score honestly from 1–5; never give your favorite idea 5s everywhere without proof!'
      }
    ],
    creativeTools: [
      TOOL.canva('Sketch Crazy 8s & Brand Idea in Canva', 'Capture bold visual concepts and scoring matrix.'),
      TOOL.tinker('Block Out Physical MVP in 3D TinkerStudio', 'Test quick 3D form factors if building hardware.')
    ],
    conceptCheck: [
      {
        id: 'ent-ide-q1',
        prompt: 'Why does Crazy 8s force you to draw 8 ideas in only 8 minutes?',
        options: [
          'The timer turns off your inner critic so you push past the first boring idea.',
          'Neat shading matters more than ideas.',
          'One minute is enough to write a full business plan.'
        ],
        correctIndex: 0,
        explanation: 'Speed unlocks creative range — rough, wild sketches often hold clever breakthroughs.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: '8 Distinct Concepts', target: 'Completes full Crazy 8s set spanning real variety.' },
      { pillar: 'knowledge', criterion: 'Objective Selection', target: 'Uses 1–5 matrix to choose Physical vs. Digital MVP.' }
    ],
    aiCoachPrompts: [
      'Give me a wild Box 7 constraint twist for my idea (e.g., half the cost or zero electricity).',
      'Should my MVP be a cardboard object or a 4-screen clickable mockup?'
    ]
  },
  prototype: {
    introHook: 'Build cheap, test fast, stay SILENT! Create a rough 1:1 physical model or 4-screen paper app, flag weak spots in red marker, and test 3 users under The Silent Rule.',
    videoSpotlight: {
      title: 'Fast MVP Builds & The Silent Rule',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Spend 90–120 min on a cheap, testable V1.0 — not weeks perfecting version 0.',
        'Digital rule: 3 taps max. Physical rule: red-marker every fragile weak spot.',
        'Under The Silent Rule, hand it to a tester and say nothing — watch where they get stuck!'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Build a rough cardboard prototype, 3D TinkerStudio draft, or 4-screen Canva mockup.',
        'Let 3 classmates try it silently — write down 1 surprise you saw.',
        'Start checking rough costs in the Unit Economics Lab (Step 2).'
      ],
      standard: [
        'Build a 1:1 cheap physical model (red-marker weak spots) OR 4-screen 3-tap digital flow.',
        'Run 3 Silent Rule playtests and log exact friction points.',
        'Up-rev your design into Version 1.1 addressing the biggest stumble.'
      ],
      stretch: [
        'Calculate time-to-value for testers (seconds from handoff to task completed).',
        'Test pricing sensitivity briefly AFTER observing real usability.',
        'Document a crisp V1.0 → V1.1 change log with photo evidence.'
      ]
    },
    academicConnections: [
      {
        subject: 'Design & Entrepreneurship',
        topic: 'Minimum Viable Product (MVP) & Observational Testing',
        edmentumKeywords: ['business', 'design', 'technology'],
        coachFallbackGuide: 'Every minute you talk during a user test hides a flaw your real customer would hit alone.'
      }
    ],
    creativeTools: [
      TOOL.tinker('Prototype Physical V1.1 in 3D TinkerStudio', 'Iterate quick parts and check print/assembly readiness.'),
      TOOL.canva('Build 4-Screen MVP Flow in Canva', 'Keep every user goal reachable inside 3 taps.')
    ],
    conceptCheck: [
      {
        id: 'ent-pro-q1',
        prompt: 'What is "The Silent Rule" during an MVP product test?',
        options: [
          'The user is not allowed to look at the product.',
          'You stay quiet while the tester tries to use it so you catch real confusion naturally.',
          'You pitch for 10 minutes before handing it over.'
        ],
        correctIndex: 1,
        explanation: 'Silence reveals honest usability flaws that helpful hints would otherwise disguise.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Testable V1.1 Prototype', target: 'Physical 1:1 or 4-screen MVP upgraded after tests.' },
      { pillar: 'independence', criterion: 'Silent Rule Insights', target: 'Logs 3 real user stumbles objectively.' }
    ],
    aiCoachPrompts: [
      'Two classmates tried to pull my slide-out tab instead of pushing — how do I fix that signifier?',
      'What should I leave OUT of Version 1.0 so I finish testing this week?'
    ]
  },
  test: {
    introHook: 'Time to make the math real! Calculate exact Unit Cost (COGS) in Thai Baht, pick a healthy profit margin (50%+), and discover your Break-Even unit count.',
    videoSpotlight: {
      title: 'Thai Baht Unit Economics, Margin & Break-Even',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Unit Floor Cost (COGS) = raw materials + packaging + labor/shipping per 1 item.',
        'Margin % = (Price − Cost) ÷ Price × 100. Markup ≠ Margin!',
        'Break-Even Units = Startup Fixed Costs ÷ Profit per Unit.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Unit Economics Lab in Step 2 and enter real Thai Baht costs.',
        'Slide Selling Price until your margin meets your goal.',
        'Record your Final 4 Numbers (Cost, Price, Margin, Break-Even) in Step 4.'
      ],
      standard: [
        'Itemize exact Unit Cost (COGS), packaging, and one-time startup costs in THB.',
        'Test multiple prices inside the Unit Economics Lab to hit healthy margin.',
        'Calculate Break-Even Units rounded UP to the next whole item.'
      ],
      stretch: [
        'Model bulk-discount COGS (1 unit vs. 25 units vs. 100 units) and new break-even.',
        'Test worst-case sensitivity: what if material cost jumps 15%?',
        'Compare your price fairly against 2 real Thai market competitors.'
      ]
    },
    academicConnections: [
      {
        subject: 'Mathematics & Finance',
        topic: 'COGS, Gross Margin %, Startup Costs & Break-Even',
        edmentumKeywords: ['math', 'percent', 'algebra', 'economics', 'business'],
        coachFallbackGuide: 'Break-Even = Fixed Costs ÷ (Price − Unit Cost). Always round UP — you cannot sell half a product!'
      }
    ],
    creativeTools: [
      TOOL.canva('Create Final 4 Numbers Infographic in Canva', 'Visualize Cost, Price, Margin & Break-Even cleanly.'),
      TOOL.edmentum('Review Percentages & Linear Break-Even in Edmentum', 'Verify unit economics formulas with confidence.')
    ],
    conceptCheck: [
      {
        id: 'ent-tst-q1',
        prompt: 'If COGS is 60 THB, Price is 120 THB, and Startup Cost is 600 THB, how many units must you sell to break even?',
        options: [
          '5 units',
          '10 units',
          '20 units'
        ],
        correctIndex: 1,
        explanation: 'Profit per unit = 120 − 60 = 60 THB. 600 ÷ 60 = 10 units to break even!'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Accurate THB Unit Economics', target: 'Itemized COGS, realistic price, margin % & break-even.' },
      { pillar: 'project', criterion: 'Market Sanity Check', target: 'Price makes sense for target customer segment.' }
    ],
    aiCoachPrompts: [
      'Help me double-check the difference between 50% markup and 50% gross margin.',
      'What happens to my break-even units if I cut packaging cost by 15 THB?'
    ]
  },
  share: {
    introHook: 'Showtime! Lock your 1-sentence Catchphrase, plan how you will win your first 25 real customers, and nail the 3-minute sales pitch + under-20-second Q&A drill.',
    videoSpotlight: {
      title: 'The 3-Minute Sales Pitch & 20-Second Q&A Drill',
      duration: '3 min visual brief',
      keyTakeaways: [
        '4 crisp blocks: Problem Hook → Live Product Demo → Unit Economics → First 25 Customers.',
        'Keep every Q&A answer under 20 seconds — crisp numbers win rooms.',
        'Name exact places you will find customers #1–25 (not "social media").'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Pitch Arena in Step 2 and run the 3-minute countdown timer.',
        'Practice answering 2 rapid Q&A prompts in under 20 seconds each.',
        'Submit your final pitch deck link & reflection in Step 4.'
      ],
      standard: [
        'Write a punchy 1-sentence Catchphrase and concrete First-25-Customers channel plan.',
        'Build a sharp 4-block pitch deck in Canva and time your rehearsal in Pitch Arena.',
        'Submit final portfolio evidence for coach review.'
      ],
      stretch: [
        'Include an authentic Customer Acquisition Cost (CAC) estimate for reaching 25 buyers.',
        'Prepare a crisp objection-handling answer for "Why wouldn’t I just buy the cheap alternative?"',
        'Reflect on your top entrepreneur habit across all 5 phases.'
      ]
    },
    academicConnections: [
      {
        subject: 'Business Communication',
        topic: 'Value Propositions, Channel Plans & Concise Pitching',
        edmentumKeywords: ['business', 'english', 'speech', 'presentation'],
        coachFallbackGuide: 'Lead with pain → show product → prove THB margin → ask clearly for your first 25 customers.'
      }
    ],
    creativeTools: [
      TOOL.canva('Build 4-Block Sales Pitch Deck in Canva', 'Keep slides visual with bold numbers and prototype photos.'),
      TOOL.universe('Carry Strategy Skills into My Universe', 'Level up resource & team decisions on galaxy quests!')
    ],
    conceptCheck: [
      {
        id: 'ent-shr-q1',
        prompt: 'Which "First 25 Customers" plan sounds concrete and believable?',
        options: [
          'Post once online and hope it goes viral.',
          'Demo directly at the Friday school market, parent WhatsApp groups, and 2 local neighborhood shops.',
          'Wait for famous investors to call.'
        ],
        correctIndex: 1,
        explanation: 'Specific reachable channels show real hustle and a realistic path to first revenue.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Complete 3-Minute Pitch', target: 'Hits problem, MVP, Final 4 Numbers & 25-customer plan.' },
      { pillar: 'independence', criterion: '20-Second Q&A Precision', target: 'Direct, number-backed answers without rambling.' }
    ],
    aiCoachPrompts: [
      'Help sharpen my 1-sentence Catchphrase so a stranger gets it in 5 seconds.',
      'Fire 3 tough investor questions at me so I can practice 20-second answers.'
    ],
    universeLink: {
      title: 'Founder Mode Complete — Explore My Universe',
      description: 'Bring sharp decision-making and resource planning to new missions!'
    }
  }
};

/* ========================================================================== */
/* 8. STORYTELLING: PROJECT "GENESIS ENGINE" (Movie Universe)                 */
/* ========================================================================== */
const GENESIS_PHASES = {
  explore: {
    introHook: 'Every unforgettable movie universe starts with broken characters and clear rules — NOT flashy explosions. Build Want vs. Need, Flaw, Ghost, Rival, and your World Rules!',
    videoSpotlight: {
      title: 'Want vs. Need, Character Flaws & World Rules',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Want = external goal (win the race); Need = inner lesson (learn to trust others).',
        'A Ghost (past wound) powers your hero’s flaw and makes choices emotional.',
        'Magic/tech rules need LIMITS — costs create real drama and tension.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open Canva to build visual Character Cards (Want, Need, Flaw, Ghost, Rival).',
        'Write 3 clear World Rules explaining what your tech or magic CANNOT do.',
        'Answer the Concept Check and submit your core universe hook.'
      ],
      standard: [
        'Develop deep Hero + Rival profiles and write your 500-word subtextual argument.',
        'Lock World Rules, tech/magic limits, and grounded local cultural texture.',
        'Log your Phase 1A universe foundation in Step 4.'
      ],
      stretch: [
        'Build a power-cost matrix ensuring every awesome ability demands a painful sacrifice.',
        'Map how the Rival acts as a dark mirror of your Hero’s exact flaw.',
        'Draft sensory world details (architecture, street slang, sounds, food) inspired by real culture.'
      ]
    },
    academicConnections: [
      {
        subject: 'English & Creative Writing',
        topic: 'Character Arcs, Internal Conflict & Worldbuilding',
        edmentumKeywords: ['english', 'literature', 'writing', 'reading', 'story'],
        coachFallbackGuide: 'Conflict sparkles when getting what the character WANTS threatens what they actually NEED.'
      }
    ],
    creativeTools: [
      TOOL.canva('Design Character & World Rule Cards in Canva', 'Build visual mood boards, silhouettes & rule sheets.'),
      TOOL.universe('Explore Story Worlds in My Universe', 'Study narrative pacing and galaxy worldbuilding!')
    ],
    conceptCheck: [
      {
        id: 'ge-exp-q1',
        prompt: 'Why do interesting sci-fi or fantasy worlds put strict LIMITS on magic or technology?',
        options: [
          'Unlimited power makes danger boring; limits force clever choices and real stakes.',
          'Readers dislike cool abilities.',
          'Short scripts forbid magic.'
        ],
        correctIndex: 0,
        explanation: 'As Brandon Sanderson reminds writers: limitations are far more interesting than powers.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Psychological Character Depth', target: 'Clear Want vs. Need, Flaw, Ghost & Rival mirror.' },
      { pillar: 'project', criterion: 'Consistent World Rules', target: 'Rules define limits, costs & cultural grounding.' }
    ],
    aiCoachPrompts: [
      'Help me sharpen the clash between my hero’s Want and internal Need.',
      'What painful cost could stop my world’s main tech from solving every problem instantly?'
    ],
    universeLink: {
      title: 'Connect to My Universe: Story & Crew Missions',
      description: 'See how visual storytelling and clear stakes drive interactive comics!'
    }
  },
  empathise: {
    introHook: 'Pace your story like a rollercoaster! Replace flat "and then" lists with "THEREFORE" and "BUT" causal links, then lock your Digital Story Bible.',
    videoSpotlight: {
      title: 'Therefore / But Pacing & Locking Your Story Bible',
      duration: '3 min visual brief',
      keyTakeaways: [
        'If scenes connect with "and then", stakes flatten. Use "THEREFORE" (consequence) or "BUT" (twist)!',
        'A 15-step Story Map turns a vague daydream into a tight movie arc.',
        'Lock your Story Bible now so every later drawing and line stays consistent.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Build a simple visual beat map in Canva connecting events with "BUT" or "THEREFORE".',
        'Assemble your hero card, rival card, and 3 world rules into a Digital Story Bible.',
        'Complete the Concept Check and submit your Story Bible link.'
      ],
      standard: [
        'Map all 15 story beats using causal "Therefore / But" transitions.',
        'Compile characters, world rules, tone references & colour palette in one Story Bible.',
        'Pass the Phase 1 Checkpoint review.'
      ],
      stretch: [
        'Audit emotional highs and lows to guarantee escalating tension before the midpoint twist.',
        'Add a 1-sentence Logline (Inciting Incident + Goal + Stakes + Obstacle).',
        'Identify recurring visual motifs that foreshadow your ending.'
      ]
    },
    academicConnections: [
      {
        subject: 'Narrative Structure',
        topic: 'Cause-and-Effect Plotting & Audience Engagement',
        edmentumKeywords: ['english', 'writing', 'reading', 'literature'],
        coachFallbackGuide: 'Test your summary aloud: circle every "and then" and replace it with "but" or "therefore".'
      }
    ],
    creativeTools: [
      TOOL.canva('Assemble Digital Story Bible in Canva', 'Unite logline, 15-beat map, cast & visual mood board.'),
      TOOL.edmentum('Review Narrative Craft in Edmentum', 'Strengthen plot pacing and character motivation.')
    ],
    conceptCheck: [
      {
        id: 'ge-emp-q1',
        prompt: 'Which connector phrase creates stronger movie momentum between two scenes?',
        options: [
          '"And then they went to the store..."',
          '"THEREFORE they stole the key — BUT the alarm silently locked the vault!"',
          '"After that, nothing changed."'
        ],
        correctIndex: 1,
        explanation: 'Causal consequences ("therefore") and complications ("but") lock viewers to the edge of their seats.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Causal Beat Momentum', target: '15-beat map driven by Therefore/But stakes.' },
      { pillar: 'project', criterion: 'Locked Story Bible', target: 'Unified cast, rules, map & visual direction.' }
    ],
    aiCoachPrompts: [
      'Spot the weakest "and then" jump in my plot and suggest a sharp "BUT" complication.',
      'Help tighten my movie universe into one punchy logline.'
    ]
  },
  define: {
    introHook: 'Write like a Hollywood screenwriter! Only describe what cameras can SEE and microphones can HEAR — and let hidden meaning (subtext) power every line of dialogue.',
    videoSpotlight: {
      title: 'Pro Screenplay Format & Killer Subtext',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Scene Heading (`INT. MARKET - NIGHT`) sets location and light instantly.',
        'Action lines show ONLY sights and sounds — never invisible thoughts.',
        'Subtext: characters rarely blurt out exactly how they feel.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Practice formatting 1 short scene with Scene Heading, Action Line & Dialogue.',
        'Rewrite 2 "too obvious" lines so characters show feeling indirectly.',
        'Complete the Concept Check and submit your formatted sample.'
      ],
      standard: [
        'Master Scene Headings, visual Action Lines, and distinct character voices.',
        'Run a "Cover the Names" check: can readers tell who speaks without labels?',
        'Submit your Phase 2A dialogue polish milestone.'
      ],
      stretch: [
        'Rewrite a 10-line emotional argument cutting half the words while raising tension.',
        'Use silent props/micro-actions instead of dialogue to show a secret lie.',
        'Annotate sentence rhythm differences across Hero, Rival, and Mentor voices.'
      ]
    },
    academicConnections: [
      {
        subject: 'English & Media Literacy',
        topic: 'Subtext, Show-Don’t-Tell & Dramatic Format',
        edmentumKeywords: ['english', 'writing', 'dialogue', 'literature'],
        coachFallbackGuide: 'Instead of "Maya is terrified", write "Maya’s fingers freeze over the cracked doorknob."'
      }
    ],
    creativeTools: [
      TOOL.canva('Create Script Cheat-Sheet & Beat Cards in Canva', 'Visualize scenes and subtext layers cleanly.'),
      TOOL.edmentum('Deepen Dialogue & Tone Analysis in Edmentum', 'Strengthen implied meaning and voice contrast.')
    ],
    conceptCheck: [
      {
        id: 'ge-def-q1',
        prompt: 'Which action line belongs in a real movie script?',
        options: [
          'Kai remembers his childhood and feels super sad about last Tuesday.',
          'Kai stares at the faded photograph, exhales sharply, and slides it under the floorboards.',
          'Kai thinks secretly that his brother is lying.'
        ],
        correctIndex: 1,
        explanation: 'Cameras can only film visible actions and audible sounds — show feeling through physical clues.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Filmable Action Formatting', target: 'Proper headings and zero unfilmable thought dumps.' },
      { pillar: 'project', criterion: 'Subtext & Distinct Voices', target: 'Dialogue reads naturally with clear unspoken tension.' }
    ],
    aiCoachPrompts: [
      'Turn this "on-the-nose" angry sentence into a cooler line with subtext.',
      'Give me a quick test to prove my Hero and Rival sound different.'
    ]
  },
  ideate: {
    introHook: 'Write, table-read, polish, and LOCK your 3-Scene Movie Script (8–10 pages)! Swap passive verbs for vivid cinematic verbs and cut dead fat.',
    videoSpotlight: {
      title: 'Locking the 3-Scene Script & Strong Action Verbs',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Scene 1 sets mood & hero flaw. Scene 2 raises stakes. Scene 3 triggers a sharp choice.',
        'Replace weak "walks/looks/is" verbs with vivid camera verbs (bolts, lunges, flickers).',
        'Reading dialogue aloud reveals clunky sentences instantly.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Draft Scene 1 mood, Scene 2 escalation, and Scene 3 climax beat by beat.',
        'Read one key page out loud to catch awkward lines.',
        'Answer the Concept Check and submit your locked script link.'
      ],
      standard: [
        'Write full 8–10 page First Draft across Scenes 1, 2 & 3.',
        'Run a strong-verb polish pass and peer table-read critique.',
        'Lock your final shooting script ready for storyboarding.'
      ],
      stretch: [
        'Track page-to-screen timing (≈1 page = 1 minute) to tighten trailer/scene pace.',
        'Add crisp transition hooks (match cuts, sound bridges) between scenes.',
        'Document at least 3 cuts made purely to serve pace and tension.'
      ]
    },
    academicConnections: [
      {
        subject: 'Writing & Rhetoric',
        topic: 'Active Verbs, Revision Cycles & Pacing Control',
        edmentumKeywords: ['english', 'writing', 'reading', 'editing'],
        coachFallbackGuide: 'Cut every line that starts smoothly with small talk — enter scenes late, leave early.'
      }
    ],
    creativeTools: [
      TOOL.canva('Create Script Cover & Scene Mood Cards in Canva', 'Set tone, color script & visual beats before drawing.'),
      TOOL.edmentum('Practice Revision & Concise Style in Edmentum', 'Sharpen editing judgment for tight scripts.')
    ],
    conceptCheck: [
      {
        id: 'ge-ide-q1',
        prompt: 'What does the screenwriting rule "enter late, leave early" help you do?',
        options: [
          'Start every scene with someone waking up and brushing their teeth.',
          'Skip boring arrivals and cut right after the emotional punch so momentum never stalls.',
          'Show up late to class.'
        ],
        correctIndex: 1,
        explanation: 'Starting at the tension and cutting on the turn keeps audience energy electric.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Locked 3-Scene Script', target: 'Complete arc with rising stakes & crisp payoff.' },
      { pillar: 'knowledge', criterion: 'Strong Visual Verbs', target: 'Punchy, active camera-ready action lines.' }
    ],
    aiCoachPrompts: [
      'Highlight weak verbs in this 5-line action beat and suggest punchier options.',
      'Where could Scene 2 raise the stakes one notch higher?'
    ]
  },
  prototype: {
    introHook: 'Think like a film director! Draw 30+ storyboard frames using pro camera shots (wide, close-up, over-the-shoulder, Dutch angle) and build your Production Art Pack!',
    videoSpotlight: {
      title: 'Camera Angles, 30-Frame Storyboards & Asset Packs',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Wide shots establish world & danger; close-ups reveal secret emotion; low angles grant power.',
        'Keep characters on transparent layers separate from painted backgrounds for smooth motion.',
        'Build a clean Asset Manifest so zero props go missing in editing.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Build storyboard grids in Canva mixing Wide, Medium, and Close-Up frames.',
        'Optionally block out a key hero prop or set piece in 3D TinkerStudio for angle reference!',
        'Submit your Storyboard + Asset Manifest progress in Step 4.'
      ],
      standard: [
        'Complete 30+ storyboard frames covering all 3 scenes with clear camera notes.',
        'Create transparent character layers + painted background art pack.',
        'Organize filenames cleanly inside your Asset Manifest.'
      ],
      stretch: [
        'Design a 3D set block-out in TinkerStudio to test dramatic low-angle lighting & perspective.',
        'Map a Color Script showing palette shifts from Scene 1 safety to Scene 3 crisis.',
        'Annotate sound cues (room tone, Foley hits, silence drops) beside key storyboard frames.'
      ]
    },
    academicConnections: [
      {
        subject: 'Visual Arts & Geometry',
        topic: 'Perspective Framing, Rule of Thirds & Depth Layering',
        edmentumKeywords: ['art', 'geometry', 'design', 'media'],
        coachFallbackGuide: 'Foreground, midground, and background layers unlock rich parallax camera moves later.'
      }
    ],
    creativeTools: [
      TOOL.canva('Build 30-Frame Storyboards & Art Pack in Canva', 'Assemble frames, transparent characters & asset sheets.'),
      TOOL.tinker('Block Out 3D Set or Hero Prop in TinkerStudio', 'Test tricky camera angles and dramatic lighting refs.')
    ],
    conceptCheck: [
      {
        id: 'ge-pro-q1',
        prompt: 'Which camera angle makes a towering villain look intimidating and powerful?',
        options: [
          'Extreme high angle looking way down on them.',
          'Low angle shooting upward from near the ground.',
          'Completely black screen.'
        ],
        correctIndex: 1,
        explanation: 'Low angles exaggerate scale and dominance, immediately signaling power to viewers.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: '30-Frame Visual Storyboard', target: 'Varied shots & moves driving visual clarity.' },
      { pillar: 'independence', criterion: 'Organized Art Manifest', target: 'Layered characters, backgrounds & props catalogued.' }
    ],
    aiCoachPrompts: [
      'Suggest a 3-shot sequence that makes a quiet doorway feel super suspenseful.',
      'How should I name layers inside my Production Art Pack so editing stays fast?'
    ],
    universeLink: {
      title: 'Connect to My Universe: Visual Comic Craft',
      description: 'Compare panel framing and lighting across WeLearn’s illustrated story scenes!'
    }
  },
  test: {
    introHook: 'Picture & Sound Lock! Swap rough boards for final art, add smooth digital camera moves, layer atmosphere + Foley + ducked music, color grade, and caption cleanly.',
    videoSpotlight: {
      title: 'Multi-Layer Sound Mixing, Foley & Audio Ducking',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Layer 3 audio tracks: Room Tone/Atmosphere, crisp Foley effects, and Music.',
        'Use audio ducking so music dips gently whenever a character speaks!',
        'Watch once on mute (visual clarity test) and once with eyes closed (sound test).'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Swap rough storyboard panels for polished art inside Canva/video editor.',
        'Check dialogue clarity with background music lowered.',
        'Answer the Concept Check and submit your Picture & Sound Lock note.'
      ],
      standard: [
        'Assemble final art + digital camera pans/zooms across your pitch trailer.',
        'Mix Atmosphere, Foley, and Music with audio ducking and add readable subtitles.',
        'Run a peer screening test and polish 1 pacing or volume flaw.'
      ],
      stretch: [
        'Apply intentional color grading matching your Color Script emotional curve.',
        'Balance dialogue peaks consistently (avoid clipping or buried whispers).',
        'Add crisp opening title + end credits adhering to safe screen margins.'
      ]
    },
    academicConnections: [
      {
        subject: 'Media Physics & Design',
        topic: 'Sound Layering, Decibel Balance & Visual Continuity',
        edmentumKeywords: ['art', 'music', 'media', 'physics', 'communication'],
        coachFallbackGuide: 'Run the Mute Test: if strangers follow the story silently, your visual framing works!'
      }
    ],
    creativeTools: [
      TOOL.canva('Polish Trailer Titles & Subtitles in Canva', 'Design cohesive title cards, credits & color-graded frames.'),
      TOOL.edmentum('Review Media Literacy & Critique in Edmentum', 'Apply constructive peer-screening feedback.')
    ],
    conceptCheck: [
      {
        id: 'ge-tst-q1',
        prompt: 'What is "audio ducking" in a movie or trailer mix?',
        options: [
          'Adding duck quacks to every serious scene.',
          'Automatically lowering background music volume during dialogue so voices stay crisp.',
          'Deleting all sound effects.'
        ],
        correctIndex: 1,
        explanation: 'Ducking preserves emotional music while keeping every spoken line effortless to hear.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Picture & Sound Lock', target: 'Clean camera motion, layered Foley/ducked audio & captions.' },
      { pillar: 'knowledge', criterion: 'Peer Screening Polish', target: 'Fixes pacing, readability or audio clarity from feedback.' }
    ],
    aiCoachPrompts: [
      'My music overwhelms my voiceover — how do I fix the audio ducking curve?',
      'What two tests catch editing mistakes before Grand Showcase Day?'
    ]
  },
  share: {
    introHook: 'Roll cameras — THE GRAND SHOWCASE! Deliver a punchy 5-minute pitch revealing your core idea, cast, world rules, and premiere your original Movie Universe trailer!',
    videoSpotlight: {
      title: 'The 5-Minute Universe Pitch & Trailer Premiere',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Pitch the logline & world hook BEFORE pressing play — prime the audience!',
        'Let your trailer speak cleanly (check projector aspect ratio & audio volume beforehand).',
        'Close with a compelling "What happens next in Movie 2" teaser.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Build a sleek 5-minute Universe Pitch Deck in Canva.',
        'Test trailer audio & captions on full screen once before presenting.',
        'Submit your final showcase link and reflection in Step 4.'
      ],
      standard: [
        'Deliver a timed 5-minute pitch covering logline, hero flaw, world rules & premiere trailer.',
        'Present your complete Story Bible, 3-Scene Script & Production Art portfolio.',
        'Reflect on your biggest creative breakthrough.'
      ],
      stretch: [
        'Include franchise/series expansion concepts (interactive comic, game, or sequel arc).',
        'Defend creative choices citing concrete peer-screening changes you made.',
        'Curate an exhibition card with QR link to your full Genesis Engine portfolio.'
      ]
    },
    academicConnections: [
      {
        subject: 'Communication & Media',
        topic: 'Creative Pitching, Audience Hook & Portfolio Curation',
        edmentumKeywords: ['english', 'presentation', 'speech', 'media'],
        coachFallbackGuide: 'Hook with feeling, show one crisp visual, premiere your trailer, invite questions!'
      }
    ],
    creativeTools: [
      TOOL.canva('Finalize 5-Minute Pitch Deck in Canva', 'Frame your trailer premiere like a real studio pitch.'),
      TOOL.universe('Explore Story Careers in My Universe', 'Keep flexing creativity & teamwork across galaxy missions!')
    ],
    conceptCheck: [
      {
        id: 'ge-shr-q1',
        prompt: 'Why introduce your hero’s flaw and world stakes right before playing your trailer?',
        options: [
          'Viewers instantly care about the characters from frame one of the trailer.',
          'To spoil every single ending twist.',
          'To make the room louder.'
        ],
        correctIndex: 0,
        explanation: 'Smart priming hooks the audience emotionally so every visual cut lands harder.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Complete Movie Universe Pack', target: 'Bible, 3-scene script, storyboard, final trailer & pitch.' },
      { pillar: 'independence', criterion: 'Studio-Ready Delivery', target: 'Confident 5-min presentation with clear audio/visual checks.' }
    ],
    aiCoachPrompts: [
      'Write a teaser opening question I can ask the audience before hitting play.',
      'Help me condense our entire universe into a 25-word elevator pitch.'
    ],
    universeLink: {
      title: 'Genesis Engine Complete — Discover My Universe',
      description: 'Bring your visual storytelling skills into live WeLearn story worlds!'
    }
  }
};

/* ========================================================================== */
/* 9. THE PASSION PROJECT BLUEPRINT (2e Self-Directed Innovation)             */
/* ========================================================================== */
const PASSION_PHASES = {
  explore: {
    introHook: 'Your deepest obsessions and rabbit holes are not distractions — they are clues to your strongest creative fuel! Follow what genuinely lights up your brain.',
    videoSpotlight: {
      title: 'Mining Rabbit Holes for Real-World Sparks',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Track what makes you lose track of time in a healthy, energizing way.',
        'Blend TWO seemingly unrelated interests for fresh originality.',
        'Spot one tiny real-world friction hidden inside your favorite culture or hobby.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'List 3 rabbit holes you love watching, building, or researching.',
        'Make a visual "What Lights Up My Brain" collage in Canva.',
        'Answer the Concept Check and submit your #1 spark.'
      ],
      standard: [
        'Audit your deepest interests, cultural favorites, and everyday hobby frustrations.',
        'Combine 2 unexpected domains to spark an original passion concept.',
        'Document your top spark + why it matters to you.'
      ],
      stretch: [
        'Research 3 real creators or innovators who turned a niche obsession into impact.',
        'Identify the core human emotion or craft skill underneath your favorite rabbit holes.',
        'Draft 3 bold "What if..." curiosity questions to investigate.'
      ]
    },
    academicConnections: [
      {
        subject: 'Self-Directed Learning',
        topic: 'Intrinsic Motivation, Curiosity Mapping & Reflection',
        edmentumKeywords: ['writing', 'english', 'study', 'communication'],
        coachFallbackGuide: 'Pick a spark you would still happily tinker with on a rainy Saturday morning.'
      }
    ],
    creativeTools: [
      TOOL.canva('Create Interest Collage in Canva', 'Capture obsessions, inspirations & sparks visually.'),
      TOOL.universe('Explore Curiosity Quests in My Universe', 'Notice which STEAM crew roles energize you most!')
    ],
    conceptCheck: [
      {
        id: 'pp-exp-q1',
        prompt: 'What often happens when you combine TWO different interests you love (like baking + coding, or music + 3D design)?',
        options: [
          'They cancel each other out.',
          'You create an original mashup nobody else in the room is making.',
          'It breaks project rules.'
        ],
        correctIndex: 1,
        explanation: 'Cross-pollinating passions fuels hyperfocus and naturally stands out.'
      }
    ],
    rubricCriteria: [
      { pillar: 'independence', criterion: 'Authentic Spark Discovery', target: 'Connects project directly to genuine personal curiosity.' },
      { pillar: 'project', criterion: 'Visual Inspiration Map', target: 'Shows clear themes and real-world friction clues.' }
    ],
    aiCoachPrompts: [
      'Help me mash up my two favorite hobbies into 3 cool project ideas.',
      'What tiny annoyance exists inside my favorite game, sport, or craft?'
    ],
    universeLink: {
      title: 'Discover Your Role Strengths in My Universe',
      description: 'Try different crew roles and spot which skills make your brain click!'
    }
  },
  empathise: {
    introHook: 'Who is your DREAM audience? Find real people who geek out over the same world you love — listen to what inspires them or drives them crazy.',
    videoSpotlight: {
      title: 'Finding Your Dream Audience',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Specific beat vague: "young skateboarders" beats "everybody".',
        'Ask real dream-audience members what they wish existed.',
        'Build a simple Persona card so your choices stay grounded.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Name your specific dream audience in 1 sentence.',
        'Make a visual Audience Persona card in Canva.',
        'Ask 2 real people one quick curiosity question and note what surprised you.'
      ],
      standard: [
        'Identify your dream audience and interview 3+ people who fit it.',
        'Map their top joys, frustrations, and feedback standards.',
        'Submit your Persona & empathy takeaways.'
      ],
      stretch: [
        'Compare online niche communities vs. local real-world peers you can playtest with.',
        'Define clear criteria your dream audience uses to judge quality.',
        'Record 3 direct quotes guiding your project scope.'
      ]
    },
    academicConnections: [
      {
        subject: 'Communication',
        topic: 'Audience Awareness & Empathy Mapping',
        edmentumKeywords: ['english', 'communication', 'writing'],
        coachFallbackGuide: 'Designing for 5 real fans beats guessing for 5 million strangers.'
      }
    ],
    creativeTools: [
      TOOL.canva('Build Dream Audience Card in Canva', 'Capture who you are creating for and what excites them.'),
      TOOL.edmentum('Explore Related Core Skills in Edmentum', 'Strengthen math/science/writing skills tied to your topic.')
    ],
    conceptCheck: [
      {
        id: 'pp-emp-q1',
        prompt: 'Why is picking a specific dream audience ("beginner guitarists aged 12–15") so useful?',
        options: [
          'It makes design, tone, and feedback crystal clear instead of trying to please everyone.',
          'Nobody else is allowed to look at it.',
          'It forces you to build an app.'
        ],
        correctIndex: 0,
        explanation: 'A clear audience sharpens every creative decision and gives honest playtesters.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Specific Audience Insight', target: 'Persona backed by real feedback from target peers.' },
      { pillar: 'independence', criterion: 'Active Listening', target: 'Notes at least one surprise that reshaped direction.' }
    ],
    aiCoachPrompts: [
      'Help me narrow "everyone who likes art" into a sharp dream audience.',
      'What 3 friendly questions should I ask my dream audience?'
    ]
  },
  define: {
    introHook: 'Match your project to YOUR brain’s favorite toolkit using the 80/20 rule: 80% comfort zone strengths + 20% exciting stretch — then lock your HMW statement!',
    videoSpotlight: {
      title: 'The 80/20 Toolkit Rule & Picking Your Vibe',
      duration: '3 min visual brief',
      keyTakeaways: [
        '80% skills you enjoy/trust builds momentum; 20% stretch keeps curiosity alive.',
        'Too easy = bored; too hard = stuck. Aim right in the sweet spot!',
        'Write a bold How Might We statement that excites you to wake up and build.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Pick your favorite SPARK creation tool (Canva, 3D TinkerStudio, or Micro:bit Lab).',
        'Write your 1-sentence How Might We goal.',
        'Submit your 80/20 toolkit split in Step 4.'
      ],
      standard: [
        'Complete a Creative Toolkit Audit balancing 80% comfort strengths and 20% stretch.',
        'Pick your project vibe & cadence (e.g., cozy visual zine, bold hardware gadget, playable demo).',
        'Lock your formal HMW statement.'
      ],
      stretch: [
        'Define clear Definition-of-Done milestones fitting your term schedule.',
        'Identify 1 external skill tutorial or mentor check-in needed for your 20% stretch.',
        'Write an explicit "Not Building Yet" list to protect against scope creep.'
      ]
    },
    academicConnections: [
      {
        subject: 'Self-Regulation & Maths',
        topic: '80/20 Allocation, Time Estimation & Goal Framing',
        edmentumKeywords: ['math', 'ratio', 'percent', 'writing'],
        coachFallbackGuide: 'Protect joy and completion: keep scope tiny enough to finish AND shiny enough to care about.'
      }
    ],
    creativeTools: [
      TOOL.canva('Create 80/20 Project Blueprint in Canva', 'Map your vibe, tools, comfort zone & 20% stretch.'),
      TOOL.tinker('Test 3D Creative Possibility in TinkerStudio', 'Check whether physical prototyping fits your spark.')
    ],
    conceptCheck: [
      {
        id: 'pp-def-q1',
        prompt: 'Why use the 80/20 Comfort-vs-Stretch rule on a passion project?',
        options: [
          'It keeps you energized with strengths while still learning something genuinely new.',
          'You should never learn anything new.',
          'It guarantees 80% free time.'
        ],
        correctIndex: 0,
        explanation: 'All-stretch causes burnout; all-comfort causes boredom. 80/20 sustains joyful flow.'
      }
    ],
    rubricCriteria: [
      { pillar: 'independence', criterion: 'Realistic 80/20 Scope', target: 'Matches strengths while naming one clear stretch goal.' },
      { pillar: 'project', criterion: 'Energizing HMW Goal', target: 'Specific, motivating, and connected to dream audience.' }
    ],
    aiCoachPrompts: [
      'My idea feels way too huge to finish this term — help me shrink it into a killer V1.',
      'Suggest one fun 20% stretch skill for a Canva + writing lover.'
    ]
  },
  ideate: {
    introHook: 'Hack your own brain friction! Spot what usually makes you stall (blank page, perfectionism, time-blindness) and build custom neuro-scaffolds + Kanban micro-sprints.',
    videoSpotlight: {
      title: 'Custom Neuro-Scaffolds & Crazy Eights',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Use the 5-Min Sprint timer above to break through starting friction.',
        'Name your top stall trigger and pair it with ONE automatic rescue move.',
        'Turn giant scary tasks into tiny 15-minute Kanban cards.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Name 1 thing that usually slows you down — and pick 1 helper (timer, audio, visual checklist).',
        'Sketch 4–8 quick mini-ideas in Canva.',
        'Break Week 1 into 3 tiny 15-minute micro-tasks.'
      ],
      standard: [
        'Run a Brain Speed & Friction Audit and engineer 3 custom focus scaffolds.',
        'Complete a Crazy Eights brainstorm exploring bold angles on your HMW.',
        'Lay out bite-sized Kanban micro-sprints.'
      ],
      stretch: [
        'Build an accountability check-in routine (body doubling, peer demo Friday, visual tracker).',
        'Anticipate mid-project boredom ("the messy middle") and script a novelty twist ready to trigger.',
        'Estimate sprint hours realistically including buffer for debugging.'
      ]
    },
    academicConnections: [
      {
        subject: 'Executive Function',
        topic: 'Task Decomposition, Energy Management & Scaffolding',
        edmentumKeywords: ['study', 'planning', 'writing'],
        coachFallbackGuide: 'Every Kanban card should be small enough to start inside 5 minutes without groaning.'
      }
    ],
    creativeTools: [
      TOOL.canva('Build Kanban & Scaffold Board in Canva', 'Keep To Do / Doing / Done ultra visual and calm.'),
      TOOL.microbit('Try Coding a Quick Focus Cue in Micro:bit Lab', 'Optional 20% stretch: program a desk sprint timer!')
    ],
    conceptCheck: [
      {
        id: 'pp-ide-q1',
        prompt: 'What is the best fix when a project task feels too huge and scary to start?',
        options: [
          'Wait until the night before Showcase Day.',
          'Break it down into one tiny 5- or 15-minute starter move.',
          'Delete the whole project.'
        ],
        correctIndex: 1,
        explanation: 'Tiny concrete first steps lower activation energy and trigger momentum fast.'
      }
    ],
    rubricCriteria: [
      { pillar: 'independence', criterion: 'Custom Brain Scaffolds', target: 'Matches real friction triggers with practical defenses.' },
      { pillar: 'project', criterion: 'Bite-Sized Sprint Plan', target: 'Actionable Kanban micro-sprints ready for execution.' }
    ],
    aiCoachPrompts: [
      'I always get stuck on blank pages — give me 3 zero-pressure starter rituals.',
      'Shrink "build my whole website" into three 15-minute sprint cards.'
    ]
  },
  prototype: {
    introHook: 'Give yourself permission to make an UGLY FIRST DRAFT in 15 minutes! Momentum beats perfection — build, tinker, mash up, and keep novelty alive.',
    videoSpotlight: {
      title: 'The 15-Minute Ugly First Draft & Micro-Sprints',
      duration: '3 min visual brief',
      keyTakeaways: [
        'You cannot polish a blank canvas — ugly done beats imaginary perfect.',
        'Use 5-to-15-minute sprints with tiny rewards after each milestone.',
        'If energy dips in Week 2, add a playful "mashup twist" to reignite flow!'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Hit the 5-Min Sprint timer above and create a messy first sketch/draft right now.',
        'Open your favorite SPARK tool (TinkerStudio, Canva, or Micro:bit Lab) to build the core piece.',
        'Save your work-in-progress link or screenshot in Step 4.'
      ],
      standard: [
        'Ship a 15-minute Ugly First Draft, then run iterative micro-sprints on the core mechanism.',
        'Test one fun Mashup Twist if momentum dips.',
        'Document real progress screenshots inside your portfolio.'
      ],
      stretch: [
        'Log what scaffold actually saved you when you hit a snag.',
        'Build two contrasting micro-versions and pick the stronger direction quickly.',
        'Record a 30-second voice/video progress devlog.'
      ]
    },
    academicConnections: [
      {
        subject: 'Creative Process',
        topic: 'Rapid Prototyping & Iteration Over Perfectionism',
        edmentumKeywords: ['design', 'art', 'technology', 'writing'],
        coachFallbackGuide: 'Done at 60% lets real feedback guide the remaining 40% straight to awesome.'
      }
    ],
    creativeTools: [
      TOOL.tinker('Build Core 3D Piece in TinkerStudio', 'Draft, print-check & attach straight to your mission.'),
      TOOL.canva('Draft Visual Artifact in Canva', 'Ship your messy-to-awesome V1 without stalling.'),
      TOOL.microbit('Prototype Interactive Logic in Micro:bit Lab', 'Add live lights, sensors, or sound cues.')
    ],
    conceptCheck: [
      {
        id: 'pp-pro-q1',
        prompt: 'Why celebrate a messy "Ugly First Draft"?',
        options: [
          'It breaks perfectionism and gives you something real to test and improve immediately.',
          'Because you never have to improve it.',
          'Quality does not matter at showcase.'
        ],
        correctIndex: 0,
        explanation: 'Real progress begins the moment an idea leaves your head and sits in front of you.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Working Core Prototype', target: 'Real tangible draft built via iterative micro-sprints.' },
      { pillar: 'independence', criterion: 'Scaffold Follow-Through', target: 'Uses timers/checklists actively to maintain flow.' }
    ],
    aiCoachPrompts: [
      'I am halfway done and suddenly bored — suggest a fun mashup twist!',
      'Give me permission and a 5-minute plan to finish my ugly first draft.'
    ],
    universeLink: {
      title: 'Take a Brain Break with Active Quests in My Universe',
      description: 'Swap passive scrolling for a quick energizing 5-minute crew challenge!'
    }
  },
  test: {
    introHook: 'Share your draft with your dream audience! Watch where they light up, spot where friction sneaks in, triage feedback calmly, and run one final polish sprint.',
    videoSpotlight: {
      title: 'Feedback Triage & Final Polish Sprint',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Sort feedback into 3 buckets: MUST FIX (blocks use), COOL IDEA (later), and NOT MY VIBE.',
        'You are the director — listen deeply, then choose wisely!',
        'One focused polish sprint elevates the whole project.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Show your prototype to 2 people in your dream audience.',
        'Pick ONE Must-Fix improvement and finish it cleanly.',
        'Submit your Before/After upgrade note in Step 4.'
      ],
      standard: [
        'Run structured playtests collecting likes, confusions, and ideas.',
        'Triage notes into Must-Fix / Later / Skip and execute your Final Polish Sprint.',
        'Document real improvements made.'
      ],
      stretch: [
        'Compare tester delight/clarity rating before and after your polish sprint.',
        'Verify accessibility (readable fonts, contrast, intuitive controls).',
        'Write a crisp "Release Notes" card celebrating V2.'
      ]
    },
    academicConnections: [
      {
        subject: 'Critical Thinking',
        topic: 'Feedback Triage & Objective Evaluation',
        edmentumKeywords: ['english', 'writing', 'communication'],
        coachFallbackGuide: 'Feedback is about the artifact — never a grade on your worth as a creator.'
      }
    ],
    creativeTools: [
      TOOL.canva('Make Before/After Release Card in Canva', 'Highlight the polish moves that leveled up your build.'),
      TOOL.edmentum('Review Self-Editing Checklist in Edmentum', 'Tighten clarity across text or visuals.')
    ],
    conceptCheck: [
      {
        id: 'pp-tst-q1',
        prompt: 'What should you do when 3 testers suggest completely different extra features?',
        options: [
          'Panic and try to cram in all 3 overnight.',
          'Triage calmly: keep only fixes that help your core dream audience and park extras for later.',
          'Quit and hide the project.'
        ],
        correctIndex: 1,
        explanation: 'Smart triage protects focus and ships a cleaner, stronger finished piece.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Thoughtful Feedback Triage', target: 'Sorts tester ideas strategically with clear reasoning.' },
      { pillar: 'project', criterion: 'Visible Polish Sprint', target: 'Demonstrates clear V1→V2 quality upgrade.' }
    ],
    aiCoachPrompts: [
      'Help me sort these 4 tester comments into Must-Fix vs. Park-for-Later.',
      'What single polish touch would make my project pop instantly?'
    ]
  },
  share: {
    introHook: 'Celebrate your unique brain and your finished passion project! Deliver a crisp 3-minute showcase pitch to your dream audience and map where this spark goes next.',
    videoSpotlight: {
      title: 'The 3-Minute Passion Pitch & Brain Celebration',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Share: 1) Your spark, 2) What you made, 3) One brain scaffold that helped you win!',
        'Let visitors try, hold, read, or watch your creation directly.',
        'End with one honest "What I’d build next" goal.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Create a crisp 3-slide Passion Pitch in Canva.',
        'Include one tip about how your unique brain works best.',
        'Submit your final showcase link and celebration reflection in Step 4.'
      ],
      standard: [
        'Build your exhibition setup and rehearse your 3-minute Passion Pitch.',
        'Share both the finished artifact AND the custom focus scaffolds that got you there.',
        'Map next steps for continuing your spark.'
      ],
      stretch: [
        'Record a crisp 60-second showcase reel sharing process + outcome.',
        'Mentor a younger student on how to tame perfectionism with 5-minute sprints.',
        'Reflect on how your 80/20 toolkit reshaped your confidence.'
      ]
    },
    academicConnections: [
      {
        subject: 'Self-Advocacy & Communication',
        topic: 'Authentic Storytelling & Metacognition',
        edmentumKeywords: ['english', 'speech', 'presentation', 'communication'],
        coachFallbackGuide: 'Lead with excitement, show the real thing, name the scaffold that unlocked your finish!'
      }
    ],
    creativeTools: [
      TOOL.canva('Build 3-Slide Passion Pitch in Canva', 'Celebrate your spark, build & superpower scaffolds.'),
      TOOL.universe('Carry Flow Habits into My Universe', 'Use your winning sprint rhythm on your next galaxy quest!')
    ],
    conceptCheck: [
      {
        id: 'pp-shr-q1',
        prompt: 'Why share your brain scaffolds (not just your finished project) at Showcase Day?',
        options: [
          'Knowing HOW you work best is a lifelong superpower you can carry into every future goal.',
          'Scaffolds replace the finished project.',
          'Nobody cares about process.'
        ],
        correctIndex: 0,
        explanation: 'Self-knowledge lasts way longer than any single assignment — celebrate the system you discovered!'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Showcase-Ready Creation', target: 'Finished artifact ready for dream audience interaction.' },
      { pillar: 'independence', criterion: 'Metacognitive Confidence', target: 'Articulates personal strengths, scaffolds & next steps.' }
    ],
    aiCoachPrompts: [
      'Help me write a bold 3-bullet script for my 3-minute Passion Pitch.',
      'What should I tell parents/coaches about what helped me focus best?'
    ],
    universeLink: {
      title: 'Passion Project Complete — Level Up in My Universe',
      description: 'Take your momentum straight into your next exciting crew challenge!'
    }
  }
};

/* ========================================================================== */
/* 10. QUANTITATIVE BIOMECHANICS & BIO-INSPIRED ROBOTICS                      */
/* ========================================================================== */
const BIOMECHANICS_PHASES = {
  explore: {
    embeddedSteamLab: LAB_PLANTS,
    introHook: 'Evolution spent 500 million years optimizing grip, spines, jumps, and wing beats! Study real animals, insects, and fast-moving plants before sketching a single robot beam.',
    videoSpotlight: {
      title: 'Biomimicry, Square-Cube Law & Motion Tracking',
      duration: '4 min visual brief',
      keyTakeaways: [
        'As size doubles, strength grows ×4 (area) while weight grows ×8 (volume) — the Square-Cube Law!',
        'Flexible spines store elastic energy; wide foot pads multiply grip on rock & sand.',
        'Slow-motion video reveals exact joint timing in nature.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Explore natural structures & biological mechanics inside the Plant Biology Lab (the Try step).',
        'Pick 1 animal/insect/plant motion and sketch its key joint levers in Canva.',
        'Answer the Concept Check and submit your biomimicry clue.'
      ],
      standard: [
        'Investigate terrestrial, insect, plant & aquatic locomotion + square-cube scaling.',
        'Track joint angles across a short slow-motion video clip.',
        'Record 3 biological principles worth translating into robot hardware.'
      ],
      stretch: [
        'Compare mass-to-force scaling quantitatively at 1× vs. 2× robot scale.',
        'Analyze elastic energy storage vs. active muscle actuation in jumping legs.',
        'Compare amphibious fin vs. leg efficiency across sand and water.'
      ]
    },
    academicConnections: [
      {
        subject: 'Biology & Physics',
        topic: 'Biomimicry, Square-Cube Scaling & Kinematics',
        edmentumKeywords: ['biology', 'physics', 'geometry', 'science'],
        coachFallbackGuide: 'Surface area scales as L², volume/mass scales as L³ — big robots get heavy much faster than strong!'
      }
    ],
    creativeTools: [
      TOOL.plantLab('Open Plant Biology Lab', 'Examine living cellular structures and biological responses.'),
      TOOL.canva('Create Biomimicry Anatomy Sheet in Canva', 'Annotate joints, grip pads & energy storage in your chosen species.')
    ],
    conceptCheck: [
      {
        id: 'bio-exp-q1',
        prompt: 'If you double the length, width, and height of a robot made of the same material, what happens to its weight?',
        options: [
          'It doubles (×2).',
          'It quadruples (×4).',
          'It becomes 8 times heavier (×8) due to the Square-Cube Law.'
        ],
        correctIndex: 2,
        explanation: '2³ = 8! Volume (weight) grows much faster than cross-sectional strength (2² = 4).'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Scaling & Locomotion Literacy', target: 'Explains Square-Cube Law & natural joint mechanics.' },
      { pillar: 'project', criterion: 'Slow-Mo Anatomy Log', target: 'Captures clear biological mechanism clues.' }
    ],
    aiCoachPrompts: [
      'Why can tiny ants carry 20× their body weight while elephants cannot?',
      'Which creature moves best over loose slippery sand and rocks?'
    ],
    universeLink: {
      title: 'Connect to My Universe: Exo-Biology & Robotics',
      description: 'Apply real biomechanics reasoning to extreme-terrain exploration!'
    }
  },
  empathise: {
    introHook: 'Turn speed into unstoppable climbing torque! Master multi-step gear ratios, τ·ω = P_mech, planetary gearboxes, worm gears, and Grashof four-bar linkages.',
    videoSpotlight: {
      title: 'Gear Ratios, Torque × Speed & Mechanical Power',
      duration: '4 min visual brief',
      keyTakeaways: [
        'For a fixed motor power (P = τ·ω), slowing down speed multiplies torque (twisting force)!',
        'Compound gear ratio = Product of every individual stage ratio.',
        'Worm gears self-lock so heavy arms do not sag when power cuts off.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Compute a simple 2-stage gear ratio (e.g., 8T → 24T × 12T → 36T).',
        'Draw your drivetrain sketch inside Canva.',
        'Complete the Concept Check and submit your torque calculation.'
      ],
      standard: [
        'Calculate multi-step gear ratios, output RPM, and theoretical torque (τ·ω = P_mech).',
        'Compare planetary, bevel hip steering, worm cranes & four-bar linkages.',
        'Verify linkage Grashof condition for smooth continuous crank rotation.'
      ],
      stretch: [
        'Factor realistic per-stage gear efficiency (e.g., 85–90% per mesh) into compound output torque.',
        'Measure motor stall vs. no-load curve qualitatively to find peak power operating point.',
        'Analyze backlash impact on leg stepping precision.'
      ]
    },
    academicConnections: [
      {
        subject: 'Physics & Mathematics',
        topic: 'Gear Ratios, Angular Velocity & Mechanical Power (τ·ω)',
        edmentumKeywords: ['physics', 'math', 'ratio', 'algebra', 'mechanics'],
        coachFallbackGuide: 'Ratio = Driven teeth ÷ Driver teeth. Two 3:1 stages in series give 9:1 total torque multiplication!'
      }
    ],
    creativeTools: [
      TOOL.tinker('Prototype Custom Gear/Link in 3D TinkerStudio', 'Test arm lengths and hinge clearances in 3D.'),
      TOOL.edmentum('Practice Ratios & Proportions in Edmentum', 'Lock down compound drivetrain calculations.')
    ],
    conceptCheck: [
      {
        id: 'bio-emp-q1',
        prompt: 'An 8-tooth gear drives a 24-tooth gear, which is on the same axle as a 12-tooth gear driving a 36-tooth gear. What is the total gear ratio?',
        options: [
          '6:1',
          '9:1 (3 × 3)',
          '1:9'
        ],
        correctIndex: 1,
        explanation: 'Stage 1 = 24/8 = 3. Stage 2 = 36/12 = 3. Multiply stages: 3 × 3 = 9:1!'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Compound Gear Accuracy', target: 'Computes exact ratios, RPM drop & torque gain.' },
      { pillar: 'project', criterion: 'Transmission Match', target: 'Selects right gear/linkage type for robot mission.' }
    ],
    aiCoachPrompts: [
      'Explain why compound ratios multiply instead of adding.',
      'When is a self-locking worm gear smarter than a normal spur gear?'
    ]
  },
  define: {
    embeddedSteamLab: LAB_CODING,
    introHook: 'Wire the nervous system! Build breadboard circuits around the BBC micro:bit V2, H-bridge motor drivers with dual power, 3.3 V-safe distance sensors, and non-blocking `running_time()` code.',
    videoSpotlight: {
      title: 'H-Bridges, Dual Batteries & Non-Blocking running_time()',
      duration: '4 min visual brief',
      keyTakeaways: [
        'H-bridges let low-power logic pins safely reverse high-current motors forward & backward.',
        'Always split logic power and motor battery rails with a shared GND.',
        'Replace long `sleep()` calls with `running_time()` so sensors keep watching even while legs cycle!'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Micro:bit & Coding Lab in the Try step and pass “Remote control”. That opens two sensor missions: “Stop before the wall” and “Climb and park”.',
        'Check H-bridge direction & dual-battery wiring on your schematic.',
        'Answer the Concept Check and submit your pin map.'
      ],
      standard: [
        'Wire micro:bit + H-bridge + 3.3 V-safe ultrasonic/IR sensors safely, and read tilt from the built-in accelerometer.',
        'Test non-blocking `running_time()` timing in the simulator, then on the robot, so sensor reads never freeze motors.',
        'Log sensor noise spikes and simple median/moving-average smoothing.'
      ],
      stretch: [
        'Smooth accelerometer tilt angles with a moving average and measure the delay each extra sample adds.',
        'Compute H-bridge thermal dissipation at expected stall vs. cruise current.',
        'Verify clean star-grounding to prevent motor EMI from resetting the micro:bit.'
      ]
    },
    academicConnections: [
      {
        subject: 'Computing & Electronics',
        topic: 'H-Bridge Control, Sensor Filtering & Non-Blocking Code',
        edmentumKeywords: ['computer', 'coding', 'electric', 'physics'],
        coachFallbackGuide: 'Every `sleep(1000)` blinds your robot for a full second — `running_time()` keeps eyes wide open!'
      }
    ],
    creativeTools: [
      TOOL.microbit('Practice Sensors in Micro:bit Lab', 'Stop before a wall with a distance sensor, and climb a ramp with the tilt sensor.'),
      TOOL.canva('Draw Breadboard & Pinout Map in Canva', 'Color-code micro:bit 3 V, motor battery, GND & signal wires.')
    ],
    conceptCheck: [
      {
        id: 'bio-def-q1',
        prompt: 'Why use `running_time()` instead of `sleep(2000)` on a rescue robot?',
        options: [
          'A long `sleep()` pauses your micro:bit program so it cannot read cliff/obstacle sensors while waiting.',
          '`running_time()` makes batteries hold twice the energy.',
          '`sleep()` reverses motor polarity automatically.'
        ],
        correctIndex: 0,
        explanation: 'Non-blocking scheduling lets motors, tilt checks, and obstacle avoidance run continuously together.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Safe H-Bridge & Dual Power', target: 'Shared GND, clean pin map & protected logic rail.' },
      { pillar: 'project', criterion: 'Responsive Sensor Code', target: 'Reads distance/tilt with filtering and zero blocking delays.' }
    ],
    aiCoachPrompts: [
      'Why does an H-bridge need 4 switches to spin one DC motor both ways?',
      'Show me the mental model for converting a 500 ms `sleep()` to `running_time()`.'
    ]
  },
  ideate: {
    introHook: 'Lock your mission & engineer like a pro! Pick Rescue, Ocean-Cleaning, or Farming — write your Engineering Requirements Document (ERD), score concepts, and design CAD + wiring.',
    videoSpotlight: {
      title: 'ERD Requirements, Pugh Matrix & System CAD',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Write measurable targets FIRST (e.g., climbs 25° rock ramp carrying 150 g).',
        'Map biological traits directly to engineered subsystems (gecko pads → silicone treads).',
        'Complete CAD + wiring map before cutting or gluing hardware.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Pick your mission track (Rescue / Ocean / Farming) and 3-student specialist roles.',
        'Block out your hero bio-inspired gripper, fin, or leg in 3D TinkerStudio.',
        'Create your visual ERD + wiring checklist in Canva.'
      ],
      standard: [
        'Write formal Engineering Requirements (ERD) + nature-to-robot mapping table.',
        'Score 3 competing architectures using a weighted Pugh Matrix.',
        'Finalize 3D CAD assembly + clean wiring schematic before fabrication.'
      ],
      stretch: [
        'Include worst-case torque, mass budget, and battery runtime estimates inside your ERD.',
        'Plan modular quick-swap axles/grippers for rapid obstacle-course iteration.',
        'Review center-of-gravity envelope under full payload.'
      ]
    },
    academicConnections: [
      {
        subject: 'Engineering Design',
        topic: 'Requirements Engineering, Trade-Off Scoring & CAD',
        edmentumKeywords: ['engineering', 'math', 'geometry', 'design'],
        coachFallbackGuide: 'Every ERD requirement needs a NUMBER and a TEST METHOD — never "strong" or "fast".'
      }
    ],
    creativeTools: [
      TOOL.tinker('Model Bio-Inspired Mechanism in 3D TinkerStudio', 'Design custom grippers, feet, or protective shells.'),
      TOOL.canva('Create ERD & Pugh Matrix Board in Canva', 'Tie animal traits directly to robot targets.')
    ],
    conceptCheck: [
      {
        id: 'bio-ide-q1',
        prompt: 'Which line is a REAL measurable engineering requirement (ERD)?',
        options: [
          'The robot should look super cool and climb stuff well.',
          'The robot climbs a 20° loose-gravel ramp in ≤10 seconds carrying a 150 g sensor pod.',
          'The robot uses good gears.'
        ],
        correctIndex: 1,
        explanation: 'Numbers turn opinions into testable pass/fail criteria.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Complete ERD + CAD + Wiring', target: 'Measurable specs, Pugh winner & build-ready diagrams.' },
      { pillar: 'knowledge', criterion: 'Biomimetic Justification', target: 'Connects chosen animal mechanism to mission physics.' }
    ],
    aiCoachPrompts: [
      'Help convert "good water grip" into a measurable ERD target.',
      'What weightings make sense in our Pugh Matrix for a rough-terrain rescue robot?'
    ]
  },
  prototype: {
    embeddedSteamLab: LAB_CODING,
    introHook: 'Build tough, wire clean, tune smart! Construct a cross-braced frame, isolate motor EMI noise, and code structured MicroPython feedback control loops (P/PD) for the micro:bit.',
    videoSpotlight: {
      title: 'Cross-Bracing, EMI-Safe Wiring & P/PD Feedback',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Triangles/cross-braces stop frames twisting under heavy gearbox torque.',
        'Twist motor leads and route them away from sensor cables to suppress electrical noise.',
        'Proportional (P) control steers proportionally to error; Derivative (D) damps overshoot!'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Inspect frame balance & bracing points before mounting electronics.',
        'Test your motor functions on the simulated robot in the Micro:bit & Coding Lab (the Try step).',
        'Upload your prototype wiring + first-run check in the Send step.'
      ],
      standard: [
        'Assemble cross-braced frame, aligned gearboxes, biomimetic actuators & EMI-safe wiring.',
        'Write structured motor control with spike filtering + P or PD feedback.',
        'Pass initial axle-strength and balance bench checks.'
      ],
      stretch: [
        'Tune Kp and Kd step response logging overshoot and settling time.',
        'Add hardware strain relief and twisted-pair routing across high-current H-bridge traces.',
        'Version-control clean modular firmware with documented constants.'
      ]
    },
    academicConnections: [
      {
        subject: 'Physics & Control Theory',
        topic: 'Structural Triangulation, EMI Noise & P/PD Loops',
        edmentumKeywords: ['physics', 'math', 'algebra', 'coding'],
        coachFallbackGuide: 'Error = Target − Measured. Output = Kp × Error + Kd × (ΔError/Δt).'
      }
    ],
    creativeTools: [
      TOOL.microbit('Test Motor Functions in Micro:bit Lab', 'Get speed, turning and stopping right on the simulated robot first.'),
      TOOL.tinker('Strengthen Brackets in 3D TinkerStudio', 'Design custom gussets, strain reliefs or protective cages.')
    ],
    conceptCheck: [
      {
        id: 'bio-pro-q1',
        prompt: 'What does adding a Derivative (D) term to a Proportional (P) controller usually reduce?',
        options: [
          'It removes the need for batteries.',
          'It reduces wobble and overshoot as the robot nears its target.',
          'It disables all sensors.'
        ],
        correctIndex: 1,
        explanation: 'D resists rapid error change — acting like shock-absorber damping on steering or tilt!'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Rigid Braced Hardware', target: 'Zero flex/slip under torque; neat EMI-safe wiring.' },
      { pillar: 'knowledge', criterion: 'Structured Feedback Code', target: 'Spike-filtered sensors + tuned P/PD loop.' }
    ],
    safetyCheck: {
      title: 'Pre-Build Motor & Gearbox Safety Check',
      coachRequired: true,
      items: [
        'Verify motor battery pack voltage and polarity (+/−) before connecting the H-bridge driver.',
        'Unplug the micro:bit USB cable before rewiring motors, sensors, or power rails.',
        'Keep fingers, hair, and loose clothing away from spinning gears, wheels, and biomimetic linkages.',
        'Get your coach to inspect frame bracing and wiring before first motor power-on.'
      ]
    },
    aiCoachPrompts: [
      'My robot shakes violently around the target angle — is Kp too high or Kd too low?',
      'Why do diagonal braces resist twisting better than square frames?'
    ],
    universeLink: {
      title: 'Connect to My Universe: Extreme-Terrain Crew',
      description: 'Test teamwork and problem-solving on rocky exoplanet missions!'
    }
  },
  test: {
    embeddedSteamLab: LAB_CODING,
    introHook: 'Punish your prototype honestly! Build realistic rock/sand/ramp obstacles, run Trials 1–5, perform an FMEA breakdown, reinforce steel/stops + watchdog code, and re-run Trials 6–10!',
    videoSpotlight: {
      title: 'Obstacle Runs, FMEA & Watchdog Resilience',
      duration: '4 min visual brief',
      keyTakeaways: [
        'FMEA ranks failures by Severity × Likelihood × Detectability so you fix the worst risk first.',
        'Watchdog/unstick routines save robots wedged on rocks without human rescue.',
        'Compare Trials 1–5 vs. Trials 6–10 with identical obstacle rules.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Run 3–5 obstacle trials and write down the #1 break or stall.',
        'Add one physical reinforcement OR an unstick routine (reverse, turn, go), tested first in the Micro:bit & Coding Lab.',
        'Re-test and submit your before-vs-after improvement in the Send step.'
      ],
      standard: [
        'Build obstacle course, log Test Runs 1–5, and fill an FMEA table.',
        'Reinforce weak joints + add crash-proof watchdog/unstick firmware.',
        'Verify gains across Test Runs 6–10 and clean up code repository.'
      ],
      stretch: [
        'Compute MTBF / success-rate jump between Run batch 1–5 and batch 6–10.',
        'Plot slip/climb success vs. slope angle in 5° increments.',
        'Add protective debris shell shielding gears without hurting airflow.'
      ]
    },
    academicConnections: [
      {
        subject: 'Reliability Engineering',
        topic: 'FMEA Scoring & Experimental Control',
        edmentumKeywords: ['statistics', 'data', 'percent', 'engineering'],
        coachFallbackGuide: 'Fix the highest Risk Priority Number (S × L × D) first — not just the easiest cosmetic tweak.'
      }
    ],
    creativeTools: [
      TOOL.microbit('Test an Unstick Move in Micro:bit Lab', 'Use the distance sensor to back away from a wall, turn and go.'),
      TOOL.canva('Create FMEA & Trial 1–10 Chart in Canva', 'Compare failure rates and climb times before vs. after.'),
      TOOL.edmentum('Review Statistics & Percent Gain in Edmentum', 'Verify accurate reliability gains across runs.')
    ],
    conceptCheck: [
      {
        id: 'bio-tst-q1',
        prompt: 'What is the job of a software "watchdog / unstick" routine on a rough-terrain robot?',
        options: [
          'Play bark sounds forever.',
          'Detect a stalled motor or wedged sensor loop and safely back out or reset instead of burning out.',
          'Turn off the safety battery.'
        ],
        correctIndex: 1,
        explanation: 'Autonomous recovery prevents stalled gears and deadlocks on unpredictable real obstacles.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Rigorous FMEA Analysis', target: 'Diagnoses root causes across Runs 1–5 objectively.' },
      { pillar: 'project', criterion: 'Verified Runs 6–10 Gain', target: 'Hardware + code upgrades prove measurable jump.' }
    ],
    safetyCheck: {
      title: 'Pre-Test Obstacle Course Safety Check',
      coachRequired: true,
      items: [
        'Keep hands clear of moving gearboxes and jammed wheels — power OFF before freeing a stalled robot.',
        'Confirm battery connections are strapped tight and away from sharp rock or ramp edges.',
        'Set a clear perimeter around ramps and drops so nobody trips chasing the robot.',
        'Ask your coach to verify emergency stop/power-off access before running Trials 1–10.'
      ]
    },
    aiCoachPrompts: [
      'Our front axle stripped on Trial 3 — how do we prioritize it inside FMEA?',
      'Design a simple 3-step unstick routine when wheels stall for >1.5 seconds.'
    ]
  },
  share: {
    introHook: 'Final Robot Exhibition! Present your 6-part engineering poster, run your live robot over obstacles, defend 3 minutes of tough engineering Q&A, and reflect cleanly.',
    videoSpotlight: {
      title: '6-Part Engineering Poster & Tough Q&A Defense',
      duration: '3 min visual brief',
      keyTakeaways: [
        '6 parts: Nature Inspiration → Gear/Power Math → Circuit/Code → CAD → FMEA/V2 → Next Steps.',
        'Back every design claim with real Test Run 1–10 numbers.',
        'Care for shared hardware: disassemble cleanly, sort fasteners, and document lessons.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Assemble your 6-part visual engineering poster in Canva.',
        'Run a live obstacle-course dress rehearsal with backup battery charged.',
        'Submit your final showcase link and reflection in the Send step.'
      ],
      standard: [
        'Present poster + live demo in 5 minutes + defend 3 minutes of technical Q&A.',
        'Archive clean code + wiring + CAD links inside your Mastery Portfolio.',
        'Complete hardware teardown/sorting and final reflection.'
      ],
      stretch: [
        'Quantify real-world deployment barriers (IP67 sealing, battery swap time, unit cost).',
        'Cite peer critique insights that shaped your final defense.',
        'Mentor incoming builders with a 5-bullet "Tips We Wish We Knew" note.'
      ]
    },
    academicConnections: [
      {
        subject: 'Technical Communication',
        topic: 'Scientific Poster Layout & Quantitative Defense',
        edmentumKeywords: ['english', 'presentation', 'science', 'writing'],
        coachFallbackGuide: 'Answer tough questions cleanly: "Our data showed X, so we changed Y, which improved Z by N%."'
      }
    ],
    creativeTools: [
      TOOL.canva('Build 6-Part Engineering Poster in Canva', 'Unite anatomy, torque math, wiring & Runs 1–10 proof.'),
      TOOL.universe('Carry Robotics Mastery into My Universe', 'Keep solving real-world engineering challenges!')
    ],
    conceptCheck: [
      {
        id: 'bio-shr-q1',
        prompt: 'What is the strongest way to answer a tough engineering Q&A question?',
        options: [
          'Guess confidently and hope nobody checks.',
          'Cite your measured trial data, state any honest limitation, and explain the engineering trade-off.',
          'Blame the obstacle course.'
        ],
        correctIndex: 1,
        explanation: 'Evidence, humility, and clear trade-off thinking mark real professional engineers.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: '6-Part Poster & Live Run', target: 'Clear poster + working demo across real obstacles.' },
      { pillar: 'independence', criterion: 'Technical Q&A & Care', target: 'Defends math/code cleanly + responsible kit teardown.' }
    ],
    aiCoachPrompts: [
      'Fire 3 tough university-level judge questions about our gear ratio and P/PD tuning.',
      'Help summarize our nature-to-robot breakthrough in 2 crisp sentences.'
    ],
    universeLink: {
      title: 'Biomechanics Complete — Keep Building in My Universe',
      description: 'Apply real mechanics and control theory to your next galaxy mission!'
    }
  }
};

/* ========================================================================== */
/* 11. NEO-BANGKOK 2040: FUTURE CITY ARCHITECTS (14-Week Gamified Flagship)   */
/* ========================================================================== */
const NEO_BANGKOK_PHASES = {
  explore: {
    embeddedSteamLab: {
      id: 'phase1',
      label: '🌴 3D Urban Heat Island Designer',
      phaseTarget: 'phase1',
      toolKind: 'urbanHeat'
    },
    introHook: 'Bangkok 2040 just hit 44°C. Scout your block in 3D, slash heat fast, and unlock your first badge!',
    videoSpotlight: {
      title: 'Challenge 1–2: Beat the Urban Heat Map',
      duration: '2 min visual brief',
      keyTakeaways: [
        'Dark roofs & asphalt trap extreme heat — shade + cool roofs fight back.',
        'Every upgrade spends block budget. Balance wins!',
        'Hit >=80 Livability, <=30°C & <=100% budget to earn Grid Balancer.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Spot the hottest zone inside the 3D Urban Heat Lab.',
        'Open City Pulse Sandbox and slide trees + cool roofs.',
        'Hit the quick quiz below & save your score!'
      ],
      standard: [
        'Cut block heat by >=4°C inside the 3D Urban Heat Lab.',
        'Balance City Pulse to unlock the Grid Balancer badge.',
        'Save your trial and post 1 winning stat.'
      ],
      stretch: [
        'Beat <=29°C with >=10% budget left to spare.',
        'Compare shade trees vs. reflective cool roofs per budget point.',
        'Predict which Bangkok street gains the biggest drop.'
      ]
    },
    academicConnections: [
      {
        subject: 'Science & Geography',
        topic: 'Urban Heat Islands & Albedo',
        edmentumKeywords: ['science', 'earth', 'climate', 'energy'],
        coachFallbackGuide: 'Bright roofs bounce sunlight; shade trees block heat before it hits concrete.'
      },
      {
        subject: 'Mathematics',
        topic: 'Percentages & Budget Trade-Offs',
        edmentumKeywords: ['math', 'percent', 'ratio', 'algebra'],
        coachFallbackGuide: 'Compare cooling °C dropped per 10% of budget spent.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'urbanHeat',
        label: 'Open 3D Urban Heat Lab',
        description: 'Full-screen Bangkok block cooling simulator.',
        actionType: 'phase',
        phaseTarget: 'phase1'
      },
      TOOL.universe('Play Energy Crew Quest in My Universe', 'Earn extra XP and test team roles live!')
    ],
    conceptCheck: [
      {
        id: 'nb-exp-q1',
        prompt: 'Which combo cools a hot Bangkok soi fastest?',
        options: [
          'Wider black asphalt lanes',
          'Shade trees + reflective cool roofs + sponge park',
          'Turning off all streetlights'
        ],
        correctIndex: 1,
        explanation: 'Shade blocks sun while bright roofs bounce heat away instead of storing it.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Heat-Drop Proof', target: 'Records real before/after °C drop.' },
      { pillar: 'project', criterion: 'City Pulse Balance', target: 'Stays <=100% budget while hitting cooling target.' }
    ],
    aiCoachPrompts: [
      'Which single slider drops heat most cheaply in City Pulse?',
      'Give me a 1-line tip to explain albedo to a 12-year-old.'
    ],
    universeLink: {
      title: 'Bonus XP: My Universe Habitat Mission',
      description: 'Test thermal shielding and crew teamwork across the galaxies!'
    }
  },
  empathise: {
    introHook: 'Every upgrade affects real people! Play 4 fast Citizen Dilemma cards — keep Trust >=70% without blowing your budget.',
    videoSpotlight: {
      title: 'Challenge 3–4: Win the Block’s Trust',
      duration: '2 min visual brief',
      keyTakeaways: [
        'Smart fixes solve TWO problems (shade + food vendor bay).',
        'Ignoring residents tank Trust — even if the tech is cool.',
        'Clear all 4 cards with >=70% Trust to unlock Voice of the Block.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open Citizen Dilemma Cards in Step 2.',
        'Pick the fairest option for all 4 Bangkok neighbors.',
        'Make a 1-page visual Block Card in Canva.'
      ],
      standard: [
        'Unlock Voice of the Block (>=70% Trust, <=100% budget).',
        'Design an icon-only Block Needs Card in Canva.',
        'Log your toughest trade-off in 1 sentence.'
      ],
      stretch: [
        'Hit >=85% Trust AND high green bonus in one run.',
        'Spot who still pays a hidden cost in your plan.',
        'Propose one extra win-win tweak.'
      ]
    },
    academicConnections: [
      {
        subject: 'Social Studies',
        topic: 'Civic Trade-Offs & Stakeholder Empathy',
        edmentumKeywords: ['social', 'civics', 'community', 'writing'],
        coachFallbackGuide: 'Strong city plans listen to vendors, teens, elders, and makers together.'
      }
    ],
    creativeTools: [
      TOOL.canva('Build Block Needs Card in Canva', 'Use icons & bold colors — no walls of text!'),
      TOOL.universe('Run Envoy Mission in My Universe', 'Practice negotiation & team decisions!')
    ],
    conceptCheck: [
      {
        id: 'nb-emp-q1',
        prompt: 'A new park blocks a food vendor’s evening cart spot. Best Neo-Bangkok move?',
        options: [
          'Cancel all shade forever',
          'Add a shaded, lit cart bay right beside the park',
          'Ignore the vendor completely'
        ],
        correctIndex: 1,
        explanation: 'Win-win design cools the street AND protects local livelihoods.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Resident Empathy', target: 'Resolves all 4 cards balancing trust & green goals.' },
      { pillar: 'project', criterion: 'Visual Needs Card', target: 'Clean icon-first Canva card.' }
    ],
    aiCoachPrompts: [
      'How can one street upgrade help BOTH cyclists and elders?',
      'Why did my trust score drop below 70%?'
    ]
  },
  define: {
    embeddedSteamLab: LAB_HEXGRID,
    introHook: 'Monsoon rain hits fast! Test flood-safe modular zones in the Hex-Grid Lab and lock your 2040 Block Mission Goal.',
    videoSpotlight: {
      title: 'Challenge 5–6: Sponge Zones & Budget Mana',
      duration: '2 min visual brief',
      keyTakeaways: [
        'Sponge parks soak surge water before sois turn into rivers.',
        'Modular hex tiles let power, food & homes plug together.',
        'Lock 1 crisp mission goal before building 3D.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open the Hex-Grid Floating City Lab in Step 2.',
        'Place power, food & flood-safe zones and save your run.',
        'Write your 1-sentence Block Mission Goal in Step 4.'
      ],
      standard: [
        'Test a flood surge in Hex-Grid Lab and improve resilience.',
        'Verify ratios inside City Pulse (total budget <=100%).',
        'Lock your 2040 Mission Goal & link to Edmentum Math.'
      ],
      stretch: [
        'Compare dense vs. spread-out hex layouts under peak flood.',
        'Calculate % green permeable area across your district.',
        'Define 2 measurable targets your Boss Battle must pass.'
      ]
    },
    academicConnections: [
      {
        subject: 'Mathematics',
        topic: 'Ratios, Percentages & Area Splits',
        edmentumKeywords: ['math', 'ratio', 'percent', 'geometry'],
        coachFallbackGuide: 'Permeable park % + built area % must stay balanced inside 100%.'
      }
    ],
    creativeTools: [
      TOOL.hexGrid('Open Full Hex-Grid Lab', 'Design modular flood-safe city sectors.'),
      TOOL.edmentum('Boost Ratios & Percentages in Edmentum', 'Sharpen city-budget math fast.')
    ],
    conceptCheck: [
      {
        id: 'nb-def-q1',
        prompt: 'Why do "sponge parks" beat flat concrete plazas during monsoons?',
        options: [
          'They soak up storm runoff instead of shooting water into streets.',
          'Concrete absorbs more rain than soil.',
          'Sponge parks block sunlight.'
        ],
        correctIndex: 0,
        explanation: 'Soil, trees, and bioswales slow and store flash-flood water naturally.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Hex-Grid District Plan', target: 'Balances power, housing, food & flood safety.' },
      { pillar: 'knowledge', criterion: 'Clear Mission Target', target: 'One measurable 2040 block goal.' }
    ],
    aiCoachPrompts: [
      'Where should solar batteries sit so flood water cannot reach them?',
      'Help shrink my mission goal to 12 punchy words.'
    ]
  },
  ideate: {
    introHook: 'Time to build in 3D! Unlock 7/7 Smart Pod specs — stilts, cool roof, rain tank, solar canopy, ramp — then launch 3D TinkerStudio.',
    videoSpotlight: {
      title: 'Challenge 7–8: Design Your 3D Smart Pod',
      duration: '2 min visual brief',
      keyTakeaways: [
        '25 mm+ stilts lift dry zones above flash floods.',
        '2.2–3.5 mm walls print strong and crisp.',
        'A step-free ramp makes your pod open to everyone.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open Smart Pod 3D Spec Builder in Step 2.',
        'Toggle & slide until you hit 7/7 READY!',
        'Hit "Build Pod in 3D TinkerStudio" to sculpt it.'
      ],
      standard: [
        'Pass 7/7 Pod checks to earn the 3D Pod Maker badge.',
        'Model your pod in 3D TinkerStudio and run Mesh Check.',
        'Compare roof angles in Solar Car Lab.'
      ],
      stretch: [
        'Design snap-on rainwater gutters + solar shade overhang.',
        'Minimize filament volume while keeping wall strength >=2.2 mm.',
        'Attach a clean screenshot link of your 3D pod.'
      ]
    },
    academicConnections: [
      {
        subject: 'Geometry & Design',
        topic: '3D Print Tolerances, Clearance & Accessibility',
        edmentumKeywords: ['geometry', 'math', 'measurement', 'design'],
        coachFallbackGuide: 'Every ramp, stilt, and overhang needs exact mm dimensions.'
      }
    ],
    creativeTools: [
      TOOL.tinker('Build Smart Pod in 3D TinkerStudio', 'Model, check mesh & send straight to your portfolio!'),
      TOOL.solarCar('Test Canopy Tilt in Solar Car Lab', 'See how roof angle boosts clean power.')
    ],
    conceptCheck: [
      {
        id: 'nb-ide-q1',
        prompt: 'What wall thickness hits the sweet spot for a tough, fast 3D-printed pod?',
        options: [
          '0.4 mm (paper thin)',
          '2.2–3.5 mm',
          '25 mm solid brick'
        ],
        correctIndex: 1,
        explanation: '2.2–3.5 mm resists cracking without wasting filament or print hours.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: '7/7 Ready Pod Spec', target: 'Stilts, cool roof, rain, solar, ramp & strong walls.' },
      { pillar: 'knowledge', criterion: '3D TinkerStudio Model', target: 'Saved modular prototype with mesh check.' }
    ],
    aiCoachPrompts: [
      'How do I add a cool solar canopy without blocking my step-free ramp?',
      'Why does a 180 mm max footprint help connect pods into a city?'
    ]
  },
  prototype: {
    embeddedSteamLab: LAB_CODING,
    introHook: 'Give your city a brain! Code a heat + flood alert bot in Micro:bit Lab, then pick tough urban crops inside Plant Biology Lab.',
    videoSpotlight: {
      title: 'Challenge 9–10: Alert Bot + Bio-Wall',
      duration: '2 min visual brief',
      keyTakeaways: [
        'Fast sensor alerts give residents precious warning time.',
        'Living green walls cool surfaces AND grow food.',
        'Save both lab trials straight to Step 3.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open Micro:bit & Coding Lab in Step 2.',
        'Run a simple alert loop and save your trial.',
        'Explore rooftop crops inside Plant Biology Lab!'
      ],
      standard: [
        'Code a heat/flood LED alert loop in Micro:bit Lab.',
        'Test shade + water stress in Plant Biology Lab.',
        'Check your Pod specs match your bot mount.'
      ],
      stretch: [
        'Add TWO alert levels: yellow warning vs. red action.',
        'Compare transpiration cooling across shaded vs. unshaded beds.',
        'Design a tiny clip-on bot pocket in 3D TinkerStudio.'
      ]
    },
    academicConnections: [
      {
        subject: 'Computing & Biology',
        topic: 'Automated Alerts & Plant Stress Response',
        edmentumKeywords: ['computer', 'coding', 'biology', 'science'],
        coachFallbackGuide: 'Use clear IF-ELSE thresholds so alerts fire early without constant false alarms.'
      }
    ],
    creativeTools: [
      TOOL.microbit('Open Micro:bit & Coding Lab', 'Code heat/flood alert LEDs & logic loops.'),
      TOOL.plantLab('Open Plant Biology Lab', 'Test green-wall crops under heat & moisture stress.'),
      TOOL.tinker('Add Bot Mount in 3D TinkerStudio', 'Snap your sensor bot cleanly onto your pod.')
    ],
    conceptCheck: [
      {
        id: 'nb-pro-q1',
        prompt: 'What makes a city alert bot genuinely helpful during a storm?',
        options: [
          'Flashing nonstop even on sunny days',
          'Triggering clear early warnings only when heat or water crosses safe thresholds',
          'Turning off its battery whenever it rains'
        ],
        correctIndex: 1,
        explanation: 'Smart thresholds avoid alarm fatigue so people act fast when danger is real.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Working Alert Logic', target: 'Code responds accurately to sensor threshold changes.' },
      { pillar: 'knowledge', criterion: 'Bio-Wall Choice', target: 'Explains why selected plants survive hot roofs.' }
    ],
    aiCoachPrompts: [
      'Help me write a 2-level warning rule (amber vs. red) for heat!',
      'Why do green walls cool buildings better than painted green walls?'
    ],
    universeLink: {
      title: 'Bonus Crew Sync: Coding & Biology in My Universe',
      description: 'Team up to debug systems under mission deadlines!'
    }
  },
  test: {
    introHook: 'BOSS BATTLE! Survive a 44°C Heat Dome, Monsoon Surge & 6-Hour Blackout back-to-back. Beat all 3 rounds >=75%!',
    videoSpotlight: {
      title: 'Challenge 11–12: Triple-Crisis Boss Gauntlet',
      duration: '2 min visual brief',
      keyTakeaways: [
        'Boss 1 tests cooling. Boss 2 tests sponge capacity. Boss 3 tests backup power.',
        'One weak link sinks the whole block — patch your lowest gauge!',
        'Beat 3/3 bosses to claim the 2040 Boss Survivor badge.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open 2040 Triple-Crisis Boss Battle in Step 2.',
        'Upgrade defenses until all 3 boss gauges turn green (>=75%).',
        'Make a 1-image Before/After Boss Card in Canva.'
      ],
      standard: [
        'Defeat Heat Dome, Monsoon Surge & Blackout (>=75% overall).',
        'Upgrade your weakest score and document ONE V2 fix.',
        'Submit your Boss Victory note in Step 4.'
      ],
      stretch: [
        'Push overall resilience >=90% without relying solely on max battery.',
        'Explain which boss would hurt a real Bangkok soi worst today.',
        'Add a backup human-action plan if electronics fail.'
      ]
    },
    academicConnections: [
      {
        subject: 'Systems & Data',
        topic: 'Multi-Hazard Resilience & Stress Testing',
        edmentumKeywords: ['science', 'data', 'statistics', 'math'],
        coachFallbackGuide: 'Score averages hide weak spots — check every individual boss >=75%!'
      }
    ],
    creativeTools: [
      TOOL.canva('Make Before/After Boss Card in Canva', 'Show how your V2 upgrades crushed all 3 crises!'),
      TOOL.edmentum('Review Percent Gain in Edmentum', 'Calculate exact resilience jump V1 -> V2.')
    ],
    conceptCheck: [
      {
        id: 'nb-tst-q1',
        prompt: 'Your block scores 98% Heat, 95% Flood, and 45% Blackout. Are you Boss-Ready?',
        options: [
          'Yes — the average is high!',
          'No — a blackout still knocks out pumps, Wi-Fi & cooling when storms hit.',
          'Blackouts never happen in monsoons.'
        ],
        correctIndex: 1,
        explanation: 'Real resilience requires passing ALL critical failure rounds — no single weak link.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: '3/3 Boss Clear', target: 'Every crisis round >=75% resilience.' },
      { pillar: 'project', criterion: 'V2 Upgrade Proof', target: 'Shows clear fix between first attempt and victory.' }
    ],
    aiCoachPrompts: [
      'My Blackout boss keeps beating me — battery or smart grid first?',
      'Help calculate my % jump from 58% to 88% resilience.'
    ]
  },
  showcase: {
    introHook: 'Expo Day! Drop your 3D Pod, heat drop, Dilemma trust & 3/3 Boss Victory into 3 bold visual slides — pitch like a future mayor!',
    videoSpotlight: {
      title: 'Challenge 13–14: The 90-Second Mayor Pitch',
      duration: '2 min visual brief',
      keyTakeaways: [
        'Slide 1: The Problem & Big Number (°C cut).',
        'Slide 2: What We Built (3D Pod + Bot + Bio-Wall).',
        'Slide 3: Proof (Trust score + 3/3 Boss Clear).'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open Canva and build 3 clean visual slides (big image + 1 stat each).',
        'Check your Boss score & Pod badge in Step 2.',
        'Submit your Expo link in Step 4!'
      ],
      standard: [
        'Time a punchy 90-second Mayor Pitch covering all 3 slides.',
        'Demo your 3D Pod + Micro:bit alert bot live.',
        'Submit final evidence for coach validation & parent view.'
      ],
      stretch: [
        'Prepare 1 crisp answer for "Why should Bangkok fund this block first?"',
        'Include a realistic Phase 1 street pilot action.',
        'Cite which badge challenged you most and why.'
      ]
    },
    academicConnections: [
      {
        subject: 'Communication',
        topic: 'Visual Pitching & Data Storytelling',
        edmentumKeywords: ['english', 'presentation', 'speech', 'communication'],
        coachFallbackGuide: '1 bold number + 1 visual artifact per slide keeps every listener hooked.'
      }
    ],
    creativeTools: [
      TOOL.canva('Build 3-Slide Mayor Pitch in Canva', 'Big visuals, crisp stats, zero dense paragraphs!'),
      TOOL.universe('Celebrate & Level Up in My Universe', 'Take your Architect mindset to higher galaxies!')
    ],
    conceptCheck: [
      {
        id: 'nb-shr-q1',
        prompt: 'Best recipe for a 90-second Mayor Pitch slide?',
        options: [
          '15 tiny bullet sentences copied from notes',
          '1 bold visual + 1 real number from your sims',
          'No numbers at all'
        ],
        correctIndex: 1,
        explanation: 'Short visual slides let judges hear YOU and remember your proof instantly.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Complete 3-Slide Expo', target: 'Unites 3D Pod, Bot, Dilemma Trust & Boss Victory.' },
      { pillar: 'independence', criterion: 'Pitch Clarity', target: 'Snappy 90-second delivery backed by real sim stats.' }
    ],
    aiCoachPrompts: [
      'Write a punchy 1-sentence hook for our 90-second Mayor Pitch!',
      'Give me 2 fun questions judges might ask about Neo-Bangkok 2040.'
    ],
    universeLink: {
      title: 'Neo-Bangkok 2040 Complete — Keep Exploring!',
      description: 'Bring your future-city superpowers straight into My Universe!'
    }
  }
};

export const EXTRA_INTERACTIVE_PROGRAM_PACKS = {
  'neo-bangkok-2040-2026': {
    programId: 'neo-bangkok-2040-2026',
    featured: true,
    bangkokContext: 'WeLearn Academy Bangkok — 14-Week Gamified Future City Quest (Ages 12–16)',
    phases: NEO_BANGKOK_PHASES
  },
  'robo-buddy-companion-2026': {
    programId: 'robo-buddy-companion-2026',
    featured: false,
    bangkokContext: 'WeLearn Academy Bangkok — Interactive Robotics & Companion Engineering',
    phases: ROBO_BUDDY_PHASES
  },
  'streetpaws-animal-rescue-2026': {
    programId: 'streetpaws-animal-rescue-2026',
    featured: false,
    bangkokContext: 'WeLearn Academy Bangkok — Social Impact UX & Community Rescue',
    phases: STREETPAWS_PHASES
  },
  'project-voyager-rc-solar-2026': {
    programId: 'project-voyager-rc-solar-2026',
    featured: false,
    bangkokContext: 'WeLearn Academy Bangkok — 3D CAD, RC Mechatronics & Solar Bay',
    phases: VOYAGER_PHASES
  },
  'project-vital-flow-2026': {
    programId: 'project-vital-flow-2026',
    featured: false,
    bangkokContext: 'WeLearn Academy Bangkok — Biomedical Fluid Systems Studio',
    phases: VITAL_FLOW_PHASES
  },
  'kinetic-smart-energy-2026': {
    programId: 'kinetic-smart-energy-2026',
    featured: false,
    bangkokContext: 'WeLearn Academy Bangkok — Smart Cities & Kinetic Harvesting',
    phases: KINETIC_PHASES
  },
  'interstellar-ark-horizon-2026': {
    programId: 'interstellar-ark-horizon-2026',
    featured: false,
    bangkokContext: 'WeLearn Academy Bangkok — Space Habitat & Governance Studio',
    phases: EXODUS_PHASES
  },
  'entrepreneurship-product-creation-2026': {
    programId: 'entrepreneurship-product-creation-2026',
    featured: false,
    bangkokContext: 'WeLearn Academy Bangkok — Founder Lab & Thai Baht Unit Economics',
    phases: ENTREPRENEURSHIP_PHASES
  },
  'storytelling-genesis-2026': {
    programId: 'storytelling-genesis-2026',
    featured: false,
    bangkokContext: 'WeLearn Academy Bangkok — Storytelling IP & Animation Lab',
    phases: GENESIS_PHASES
  },
  'passion-project-blueprint-2026': {
    programId: 'passion-project-blueprint-2026',
    featured: false,
    bangkokContext: 'WeLearn Academy Bangkok — Self-Directed Innovation Studio',
    phases: PASSION_PHASES
  },
  'biomechanics-robotics-2026': {
    programId: 'biomechanics-robotics-2026',
    featured: false,
    bangkokContext: 'WeLearn Academy Bangkok — Biomimicry & Embedded Control Lab',
    phases: withGuide(BIOMECHANICS_PHASES, BIOMECHANICS_GUIDED, BIOMECHANICS_MISSION_NAMES, BIOMECHANICS_HAND)
  },
  'project-arachne': {
    programId: 'project-arachne',
    featured: false,
    bangkokContext: 'WeLearn Academy Bangkok — Legged Robotics Lab',
    phases: ARACHNE_PHASES
  }
};
