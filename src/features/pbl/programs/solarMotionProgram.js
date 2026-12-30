/**
 * SOLAR MOTION: Design, Build and Race a Solar Car
 * Complete 8-week (16 × 90-minute sessions) reviewable draft PBL program for WeLearn SPARK.
 *
 * Published catalog status approved by Mani (owner/coach) on 2026-12-28.
 * Learner Stage 4 Design Approval and Stage 6 Human Safety Inspection gates remain mandatory.
 *
 * Note on accessibility: offers optional read-aloud audio instructions (text-to-speech)
 * and flexible evidence formats. Does not offer audio recording/transcription for under-13s.
 */

import { SOLAR_MOTION_PROGRAM_ID, getSolarMotionModeForStage } from '../../../../shared/solarMotionAiModes.js';
import solarMotionHeroWebp from './art/solar-motion-solar-car-2026.webp';

export { SOLAR_MOTION_PROGRAM_ID };

export const SOLAR_MOTION_DRIVING_QUESTION =
  'How can our team engineer, inspect, and build a real full-size, single-passenger solar car that runs safely on sunlight, and prove that our design decisions improve its performance?';

export const SOLAR_MOTION_REFERENCE_SOURCES = {
  disclaimer:
    'WeLearn SPARK is NOT affiliated with, endorsed by, or an official qualifier for the Solar Car Challenge Foundation. Links point to original public resources for inspiration, engineering practice, teamwork, and technical inspection.',
  checkedDate: '2026-12-27',
  fullSizeVehicleNote:
    'This program targets a real full-size, single-passenger solar car operated strictly on a closed, supervised test course under qualified engineering and adult supervision. Mandatory Stage 4 Design Approval and Stage 6 Full Scrutineering (roll-cage structure, steering, hydraulic/mechanical braking, seat/harness, battery/electrical isolation, and emergency kill switches) are required before any powered or driver testing.',
  verifiedOfficial: [
    {
      title: 'Solar Car Challenge — Home',
      url: 'https://www.solarcarchallenge.org/challenge/',
      summary:
        'Established in 1993 to motivate high school students in science, engineering, and alternative energy by building roadworthy solar cars. Alternates closed-track races at Texas Motor Speedway and cross-country events; the 2027 event is listed as a closed-track event at Texas Motor Speedway.'
    },
    {
      title: 'Solar Car Challenge — Event Rules (2027 Edition)',
      url: 'https://www.solarcarchallenge.org/challenge/rules.shtml',
      summary:
        'Publishes the current 2027 Rules (with PDF, Word, and tracked-changes-from-2026 versions) plus links to Event Updates and Clarifications (teams are responsible for checking updates, e.g. rule clarifications on battery capacity and roll-bar geometry).'
    },
    {
      title: 'Solar Car Challenge — Resources',
      url: 'https://www.solarcarchallenge.org/challenge/resource.shtml',
      summary:
        'Curates team support materials including Siemens Solid Edge academic software grant info, suspension geometry tools, construction videos, advisor reflections, and workshop source lists. Third-party software licensing and install requirements must be verified separately before classroom use.'
    },
    {
      title: 'Solar Car Challenge — Navigating Scrutineering',
      url: 'https://www.solarcarchallenge.org/challenge/scrutineering.shtml',
      summary:
        'Documents the multi-station pre-race technical and safety inspection process every car must pass before entering the track, including a Sample Scrutineering Packet and advisor tips. Used here solely as inspiration for our classroom safety mini-scrutineering gate.'
    }
  ],
  classroomChallengeRules: [
    { id: 'envelope', label: 'Vehicle Scope & Dimensions', rule: 'Target vehicle: real full-size, single-passenger solar car with enclosed driver cockpit, roll protection, seat/harness, and stable 3- or 4-wheel chassis (final track/envelope set by engineering supervisor).' },
    { id: 'power', label: 'Power Source & Battery Isolation', rule: 'Rooftop solar array charging a supervised, fused, properly rated battery pack with dual external/internal emergency kill switches. All high-current wiring must be insulated, fused, and inspected by a qualified adult.' },
    { id: 'components', label: 'Approved Mechanical & Electrical Parts', rule: 'Only coach- and engineer-approved motors, controllers, solar modules, steering/suspension linkages, hydraulic or mechanical brakes, and rated fasteners operated within datasheet limits.' },
    { id: 'course', label: 'Closed Test Track & Repeat Trials', rule: 'Closed, flat, debris-free supervised test lane/track with barriers and spotters. Run benchtop & unpowered rolling tests first, then minimum 3 timed trials per approved configuration.' },
    { id: 'sunlight', label: 'Fair Comparisons Under Changing Sunlight', rule: 'Measure reference irradiance (W/m²) and panel Voc/Isc before each heat so baseline vs improved configurations are compared fairly under recorded sunlight conditions.' },
    { id: 'reliability', label: 'Mechanical & Braking Reliability', rule: 'Vehicle must pass emergency-stop braking distance checks and complete 3 consecutive supervised runs with zero loose fasteners, scraping wheels, or electrical faults.' },
    { id: 'safety_gate', label: 'Full Multi-Station Scrutineering Gate', rule: 'Mandatory qualified-adult sign-off BEFORE any powered or occupied driver run: roll-cage welds/joints, steering, brakes, harness, electrical isolation, dual kill switches, rotating-part guards, and heat/fire plan.' },
    { id: 'explanation', label: 'Design Explanation & Scoring Balance', rule: 'Every student must explain how their car works and defend one design decision. Assessment rewards safety, justified evidence-backed improvement, and reliable engineering—NOT top speed alone.' }
  ],
  educationalModelsAndAssumptions: [
    'Electrical power P = V × I assumes steady DC voltage and current; a real motor load varies rapidly at start-up.',
    'Open-circuit voltage (Voc) times short-circuit current (Isc) overestimates real panel output; our lab uses a fill-factor estimate FF ≈ 0.70 (typical classroom silicon cells: 0.65–0.75) unless you measure a real loaded V–I curve.',
    'Ideal geometric speed v = (motor RPM under load / gear ratio) × wheel circumference / 60 assumes zero wheel slip, constant battery-free voltage, and steady RPM.',
    'Rolling resistance (typically Crr ≈ 0.03–0.06 on smooth classroom floors) dominates aerodynamic drag at small-model speeds (1–3 m/s) because drag scales with v² and frontal area is tiny.',
    'Simulated or calculated data is ALWAYS labelled "Simulated (Model)" and MUST NEVER be counted as proof of physical construction or physical safety.'
  ]
};

export const SOLAR_MOTION_PATHWAYS = {
  foundation: {
    id: 'foundation',
    label: 'Foundation (Ages 11–14)',
    grades: 'Grades 6–8 / Lower Secondary',
    focus: 'Guided calculations with explicit unit triangles, visual step-by-step checklists, simple spur-gear or direct-drive builds, and structured sentence starters.'
  },
  advanced: {
    id: 'advanced',
    label: 'Advanced (Ages 15–18)',
    grades: 'Grades 9–12 / Upper Secondary',
    focus: 'Independent mathematical modelling (force balance, wheel torque, electrical-to-mechanical efficiency, uncertainty propagation), multi-variable trade-off justification, and formal revision control.'
  }
};

export const SOLAR_MOTION_TEAM_ROLES = [
  {
    id: 'project-coordinator',
    title: 'Project coordinator',
    rotateWeeks: 'Rotates every 2 weeks',
    summary: 'Tracks milestones, holds the constraints checklist, coordinates team check-ins, and ensures approval gates are requested on time.'
  },
  {
    id: 'solar-electrical',
    title: 'Solar/electrical investigator',
    rotateWeeks: 'Rotates every 2 weeks',
    summary: 'Leads multimeter measurements, circuit sketches, panel angle/shading tests, and electrical safety checks (within approved low-voltage limits).'
  },
  {
    id: 'mechanical-engineer',
    title: 'Mechanical engineer',
    rotateWeeks: 'Rotates every 2 weeks',
    summary: 'Leads chassis stiffness, axle alignment, wheel traction, gear mesh selection, fasteners, and mechanical reliability checks.'
  },
  {
    id: 'cad-drawing',
    title: 'CAD and engineering drawing designer',
    rotateWeeks: 'Rotates every 2 weeks',
    summary: 'Produces concept sketches, Top/Front/Side orthographic drawings, dimensions/tolerances, 3D Tinker Studio assemblies, BOM, and revision logs.'
  },
  {
    id: 'test-data',
    title: 'Test and data engineer',
    rotateWeeks: 'Rotates every 2 weeks',
    summary: 'Runs repeatable timing trials, logs ambient sunlight/conditions, separates measured vs simulated rows, computes means/spread, and charts comparisons.'
  }
];

export const SOLAR_MOTION_SOLO_LEARNER_POLICY =
  'Solo learners may work independently using the 8 Spark AI role-assistant modes to rehearse team perspectives (e.g. asking Drawing Reviewer for critique or Data Analyst to check spread). However, solo learners MUST personally produce and demonstrate every required learning outcome, physical or labelled simulation artefact, and oral defence.';

export const SOLAR_MOTION_APPROVAL_GATES = [
  {
    id: 'stage4_design_approval',
    stageNumber: 4,
    phaseId: 'stage-4-design-communicate',
    title: 'Stage 4: Engineer & Coach Design Approval (Before Full-Size Fabrication)',
    owner: 'Qualified human coach/engineer only',
    requirement: 'Required before welding, cutting, printing, or ordering full-size vehicle parts. Reviewer checks single-passenger ergonomics, roll-cage structure, braking layout, electrical isolation schematic, tolerances, clearances, 3D CAD, and THB Bill of Materials.',
    aiRule: 'Spark AI cannot approve this gate.'
  },
  {
    id: 'stage6_safety_approval',
    stageNumber: 6,
    phaseId: 'stage-6-inspect-test',
    title: 'Stage 6: Human Safety & Full Scrutineering Approval (Before Powered or Driver Testing)',
    owner: 'Qualified human adult/engineer only',
    requirement: 'Required before energizing the drivetrain or placing a passenger/driver on the closed test course. Adult verifies roll protection, steering, brakes, seat/harness, fused battery & solar isolation, dual emergency kill switches, guards, and emergency response plan.',
    aiRule: 'Spark AI cannot certify physical safety or pass inspection.'
  }
];

export const SOLAR_MOTION_STANDARDS_PROPOSED = {
  statusLabel: 'Proposed alignments — verify against school curriculum before publishing',
  disclaimer: 'No Edmentum lesson IDs and no Mastery competency IDs have been invented or attached. Map to school SIS IDs only after official verification.',
  ngssFoundation: [
    { code: 'MS-PS2-2', summary: 'Plan an investigation showing change in motion depends on net force and mass.' },
    { code: 'MS-PS3-1', summary: 'Construct/interpret graphical displays relating kinetic energy to mass and speed.' },
    { code: 'MS-PS3-3', summary: 'Apply scientific principles to design, construct, and test a device managing energy transfer.' },
    { code: 'MS-PS3-5', summary: 'Support arguments that changing kinetic energy transfers energy to or from the object.' },
    { code: 'MS-ETS1-1', summary: 'Define criteria and constraints of a design problem with precision.' },
    { code: 'MS-ETS1-2', summary: 'Evaluate competing design solutions using a systematic process.' },
    { code: 'MS-ETS1-3', summary: 'Analyze test data to identify characteristics of stronger design solutions.' },
    { code: 'MS-ETS1-4', summary: 'Develop a model to generate data for iterative testing and modification.' }
  ],
  ngssAdvanced: [
    { code: 'HS-PS2-1', summary: 'Analyze data supporting Newton’s second law (F = ma) mathematically.' },
    { code: 'HS-PS3-1', summary: 'Create computational/mathematical models calculating energy change in a system.' },
    { code: 'HS-PS3-2', summary: 'Develop models illustrating energy conversion across macroscopic motion and losses.' },
    { code: 'HS-PS3-3', summary: 'Design, build, and refine a device converting energy within constraints.' },
    { code: 'HS-ETS1-1', summary: 'Analyze a global energy/transport challenge with qualitative and quantitative criteria.' },
    { code: 'HS-ETS1-2', summary: 'Break a complex real-world engineering problem into manageable sub-problems.' },
    { code: 'HS-ETS1-3', summary: 'Evaluate solutions across cost, safety, reliability, and environmental impacts.' },
    { code: 'HS-ETS1-4', summary: 'Use simulations to model and optimize design iterations.' }
  ],
  mathFoundation: [
    { code: '6.RP.A.3', summary: 'Use ratio and rate reasoning (speed = distance / time, unit conversions).' },
    { code: '7.RP.A.2', summary: 'Recognize and represent proportional relationships (gear ratios, scaling).' },
    { code: '7.G.B.4', summary: 'Apply circumference C = π × d to wheel travel per rotation.' },
    { code: '8.EE.B.5', summary: 'Graph proportional relationships and interpret unit rate as slope.' },
    { code: '8.F.B.4', summary: 'Construct and interpret linear functions (distance vs time).' }
  ],
  mathAdvanced: [
    { code: 'HSN-Q.A.1', summary: 'Use units consistently to guide multi-step engineering formulas.' },
    { code: 'HSN-Q.A.2', summary: 'Define appropriate quantities for descriptive modelling.' },
    { code: 'HSN-Q.A.3', summary: 'Choose appropriate precision and report measurement limitations.' },
    { code: 'HSA-CED.A.2', summary: 'Create equations describing relationships among speed, torque, power, and mass.' },
    { code: 'HSA-CED.A.4', summary: 'Rearrange formulas to highlight a quantity of interest (e.g., gear ratio or mass).' },
    { code: 'HSS-ID.A.2', summary: 'Compare distributions using center (mean/median) and spread.' },
    { code: 'HSS-ID.B.6', summary: 'Represent bivariate data (angle vs power, distance vs time) and assess fit.' }
  ]
};

export const SOLAR_MOTION_RUBRIC = {
  scale: [
    { score: 1, label: 'Emerging' },
    { score: 2, label: 'Developing' },
    { score: 3, label: 'Proficient' },
    { score: 4, label: 'Extending' }
  ],
  scoringNote: 'Assessment rewards justified improvements, honest uncertainty, and reliable evidence. Raw vehicle speed MUST NOT dominate the score.',
  criteria: [
    {
      id: 'scientific-understanding',
      name: 'Scientific understanding',
      levels: [
        'Names solar energy or motion without tracing conversions or losses.',
        'Traces light → electricity → motion but misses key variables or confuses power/energy.',
        'Explains PV conversion, circuits, friction, and energy losses using controlled investigation evidence.',
        'Quantifies losses, critiques model limits, and transfers energy principles to new lighting or surface conditions.'
      ]
    },
    {
      id: 'mathematical-reasoning',
      name: 'Mathematical reasoning',
      levels: [
        'Applies formulas with missing or incorrect units; confuses ideal and measured speed.',
        'Computes basic speed/power/circumference correctly with guidance; minor unit or ratio slips.',
        'Computes speed, power, energy (W vs Wh), wheel RPM, gear ratio, and % improvement accurately with explicit units and assumptions.',
        'Integrates force balance, torque, efficiency, and measurement uncertainty to compare competing designs.'
      ]
    },
    {
      id: 'engineering-drawing',
      name: 'Engineering drawing quality',
      levels: [
        'Rough unlabelled sketch; missing dimensions or units.',
        'Concept sketch plus partial Top/Front/Side views with incomplete dimensions or BOM.',
        'Clear orthographic Top/Front/Side views with mm dimensions, scale, clearances, tolerances, part labels, BOM, and revision history.',
        'Fully cross-checked drawing package matching a 3D Tinker Studio assembly with exploded callouts and documented build deviations.'
      ]
    },
    {
      id: 'mechanical-design',
      name: 'Mechanical design and construction',
      levels: [
        'Assembly unstable, misaligned, or incomplete; unsafe wiring or loose parts.',
        'Car moves but exhibits rubbing, wobble, or weak joints; limited justification of part choices.',
        'Stiff, lightweight, maintainable build with aligned axles, appropriate gearing, traction, and completed safety inspection items.',
        'Optimised torque–speed, mass–stiffness, and centre-of-mass trade-offs supported by deliberate material and fastener choices.'
      ]
    },
    {
      id: 'testing-iteration',
      name: 'Testing and evidence-based iteration',
      levels: [
        'Single unrecorded run or mixes simulated and measured values without labels.',
        'Records repeat trials with some control of variables; changes multiple things at once.',
        'Runs ≥ 3 repeatable trials, logs sunlight/surface, separates measured vs simulated data, changes ONE variable, and proves change against baseline.',
        'Accounts for sunlight drift and scatter, evaluates whether improvement exceeds trial variation, and justifies trade-offs transparently.'
      ]
    },
    {
      id: 'collaboration-individual',
      name: 'Collaboration and individual understanding',
      levels: [
        'Relies on teammates or AI without explaining own contribution or concepts.',
        'Completes assigned role tasks with prompting; partial understanding of other subsystems.',
        'Rotates or documents team responsibilities responsibly and explains all core vehicle subsystems independently.',
        'Elevates teammates through constructive feedback, documents AI assistance transparently, and mentors peers through fault diagnosis.'
      ]
    },
    {
      id: 'communication-reflection',
      name: 'Communication and reflection',
      levels: [
        'Presents claims without linking to measurements, drawings, or honest limits.',
        'Summarises what was built with partial evidence and brief reflection.',
        'Delivers a clear evidence-backed portfolio and oral defence distinguishing official rules, classroom rules, models, and measured data.',
        'Defends engineering trade-offs persuasively under questioning, citing failure iterations and next-cycle improvements.'
      ]
    }
  ]
};

export const SOLAR_MOTION_OBJECTIVE_MAP = [
  { id: 'lo-s1', domain: 'Engineering Design', objective: 'Distinguish official competition facts, classroom rules, and model assumptions; write measurable criteria and constraints.', stage: 1, task: 'Stage 1: Challenge Brief & Team Charter', evidence: 'Project brief, initial questions, team agreement & baseline quiz', rubric: 'communication-reflection' },
  { id: 'lo-s2', domain: 'Science', objective: 'Explain PV energy conversion, conservation of energy, circuits, V/I/P, and run controlled angle/shading tests.', stage: 2, task: 'Stage 2: Solar & Circuit Lab Investigations', evidence: 'Circuit sketch, V/I/P table, angle/shading graphs & explanation', rubric: 'scientific-understanding' },
  { id: 'lo-s3', domain: 'Mathematics', objective: 'Calculate speed, power, energy (W vs Wh), circumference, wheel RPM, and gear ratios with explicit units and assumptions.', stage: 3, task: 'Stage 3: Drivetrain Calculator & Workbook', evidence: 'Calculation workbook & justified speed/gear targets', rubric: 'mathematical-reasoning' },
  { id: 'lo-s4', domain: 'Engineering Drawing', objective: 'Create concept sketches, Top/Front/Side orthographic views with dimensions/tolerances, 3D assembly, BOM (THB), and revision log.', stage: 4, task: 'Stage 4: Design Package & Coach Gate', evidence: 'Decision matrix, dimensioned drawings, 3D assembly, THB BOM & coach approval', rubric: 'engineering-drawing' },
  { id: 'lo-s5', domain: 'Mechanical Engineering', objective: 'Build a stiff, lightweight chassis with aligned axles, suitable drivetrain/traction, and log deviations from drawings.', stage: 5, task: 'Stage 5: Fabrication & Integration Log', evidence: 'Build log, dated photos, assembly checklist & deviation notes', rubric: 'mechanical-design' },
  { id: 'lo-s6', domain: 'Safety & Testing', objective: 'Complete human mini-scrutineering inspection, run repeatable trials, and diagnose faults from observations.', stage: 6, task: 'Stage 6: Mini-Scrutineering & Baseline Trials', evidence: 'Safety record (coach-signed), test plan, 3+ baseline trials & fault log', rubric: 'testing-iteration' },
  { id: 'lo-s7', domain: 'Data & Iteration', objective: 'Change one variable at a time, calculate mean/spread/% improvement, update drawings, and justify trade-offs.', stage: 7, task: 'Stage 7: Single-Variable Improvement Sprint', evidence: 'Before/after comparison chart, updated revision drawing & trade-off memo', rubric: 'testing-iteration' },
  { id: 'lo-s8', domain: 'Communication & Defence', objective: 'Run the classroom challenge, present portfolio evidence (separating sim vs measured), and defend decisions orally.', stage: 8, task: 'Stage 8: Classroom Challenge & Oral Defence', evidence: 'Final run record, portfolio dossier, oral defence & individual reflection', rubric: 'collaboration-individual' }
];

// Helper to build rich structured blocks for each stage so ProgramDetail renders clean, accessible lessons.
function buildStageContentBlocks(stage) {
  const ai = getSolarMotionModeForStage(stage.stageNumber);
  return [
    { id: `${stage.id}-intro-h`, type: 'heading', level: 2, text: `Mission Brief · Stage ${stage.stageNumber}` },
    { id: `${stage.id}-intro`, type: 'richtext', html: `<p>${stage.missionIntro}</p>` },
    { id: `${stage.id}-learn-h`, type: 'heading', level: 3, text: 'What you will learn' },
    { id: `${stage.id}-learn`, type: 'list', style: 'bullet', items: stage.whatYouWillLearn },
    { id: `${stage.id}-mat-h`, type: 'heading', level: 3, text: 'Materials & preparation (Physical + Simulation-first)' },
    { id: `${stage.id}-mat`, type: 'list', style: 'bullet', items: stage.materials },
    { id: `${stage.id}-mini-h`, type: 'heading', level: 3, text: `Mini-lesson: ${stage.miniLesson.title}` },
    { id: `${stage.id}-mini`, type: 'richtext', html: `<p>${stage.miniLesson.body}</p>` },
    {
      id: `${stage.id}-worked`,
      type: 'callout',
      variant: 'info',
      title: 'Worked example',
      text: stage.workedExample
    },
    {
      id: `${stage.id}-indep`,
      type: 'callout',
      variant: 'tip',
      title: 'Independent application',
      text: stage.independentApplication
    },
    { id: `${stage.id}-diff-h`, type: 'heading', level: 3, text: 'Pathways: Foundation vs Advanced' },
    {
      id: `${stage.id}-diff`,
      type: 'list',
      style: 'bullet',
      items: [
        `Foundation (ages 11–14): ${stage.foundationScaffold}`,
        `Advanced (ages 15–18): ${stage.advancedExtension}`
      ]
    },
    {
      id: `${stage.id}-ai`,
      type: 'callout',
      variant: 'coach',
      title: `AI Assistant Mode: ${ai.label}`,
      text: `${ai.focus} Checkpoint — Explain your decision: "${ai.decisionCheckpointPrompt}" (AI cannot invent measurements, certify safety, or grant coach approval.)`
    },
    { id: `${stage.id}-misc-h`, type: 'heading', level: 3, text: 'Common misconceptions to watch for' },
    { id: `${stage.id}-misc`, type: 'list', style: 'bullet', items: stage.misconceptions },
    { id: `${stage.id}-succ-h`, type: 'heading', level: 3, text: 'Success criteria & completion conditions' },
    { id: `${stage.id}-succ`, type: 'list', style: 'bullet', items: stage.successCriteria },
    {
      id: `${stage.id}-tpl`,
      type: 'callout',
      variant: 'info',
      title: 'Submission template',
      text: stage.submissionTemplate
    },
    ...(stage.approvalGate ? [{
      id: `${stage.id}-gate`,
      type: 'callout',
      variant: 'warning',
      title: `Mandatory Human Approval Gate: ${stage.approvalGate.title}`,
      text: stage.approvalGate.requirement
    }] : [])
  ];
}

const RAW_STAGES = [
  {
    id: 'stage-1-discover-define',
    stageNumber: 1,
    week: 1,
    portfolioPhaseId: 'define',
    title: 'Stage 1: Discover and define',
    strap: 'Week 1 · Constraints & Success Criteria',
    learningGoal: 'Investigate solar transport, separate official competition facts from classroom rules, assign team roles, and write measurable success criteria.',
    missionIntro: 'Welcome to Solar Motion! Your team’s goal is to engineer, inspect, and build a real full-size, single-passenger solar car. You will start with safe sub-scale benchtop solar and drivetrain labs (Stages 2–3) to prove the physics before full-size chassis design, scrutineering, and supervised closed-track testing.',
    whatYouWillLearn: [
      'How real solar car competitions (inspired by the Solar Car Challenge) use rules, teamwork, and technical inspection.',
      'The difference between verified official competition rules, our SPARK classroom rules, and simplified educational models.',
      'How to write measurable engineering criteria (target + unit + test condition) and hard constraints.'
    ],
    materials: [
      'Project notebook or SPARK Design Review & Portfolio tool (optional read-aloud audio instructions enabled in tools).',
      'Access to linked public Solar Car Challenge pages (home, 2027 rules, resources, scrutineering).',
      'Physical option: kit inventory tray on the bench for measuring part sizes and reading voltage/current labels.',
      'Simulation-first option: kit datasheet card + Solar & Circuit Lab set to clearly labelled "Simulated (Model)" mode.'
    ],
    miniLesson: {
      title: 'Criteria vs Constraints & Three Kinds of Rules',
      body: 'A <strong>constraint</strong> is a hard limit you cannot break (example: "direct solar only, ≤ 6 V panel, no student-built battery packs"). A <strong>criterion</strong> is a measurable goal you try to optimise (example: "complete 3 consecutive 5 m runs with mean speed ≥ 0.8 m/s"). Always keep three buckets separate: (1) Verified official Solar Car Challenge facts (full-size high school roadworthy cars under the 2027 Rules), (2) SPARK classroom rules for our benchtop kit, and (3) Simplified educational models (equations that ignore slip or changing clouds).'
    },
    workedExample: 'Weak criterion: "Make a fast, cool solar car." Strong measurable criterion: "Car completes 3 straight 5.0 m runs on smooth hall floor in ≥ 600 W/m² light with mean time ≤ 5.0 s (mean speed ≥ 1.0 m/s) and zero detached parts." Constraint: "Fits inside 300 × 200 × 150 mm envelope; cost ≤ 600 THB estimated."',
    independentApplication: 'Write 3 measurable success criteria and 4 hard constraints for your team’s car. Mark each item as either [Classroom Rule] or [Team Target], and include a unit on every number.',
    foundationScaffold: 'Use the fill-in criterion sentence frame: "Our car must travel [distance in m] in under [time in s] on [surface] without [failure mode]." Pick your first team role from the 5 role cards.',
    advancedExtension: 'Include a weighted priority trade-off statement comparing reliability, mass, solar power margin, and maintainability, and explain why full-size Solar Car Challenge rules (roll bars, high-voltage packs) do not scale linearly down to a 250 g classroom model.',
    misconceptions: [
      '"Our classroom car is eligible for the official Solar Car Challenge." → False. That competition is for full-size roadworthy high school vehicles; our class builds safe, low-voltage non-passenger scale models.',
      '"Fastest car wins automatically." → False. SPARK grades justified engineering decisions, inspection readiness, reliability, and honest data.',
      '"Simulated speed counts the same as a stopwatch run." → False. Simulation explores ideas before building; it never proves physical construction.'
    ],
    successCriteria: [
      'Project brief distinguishes official inspiration, classroom rules, and model assumptions.',
      'At least 3 measurable success criteria with units and test conditions are saved.',
      'Team role charter (or solo role-assistant plan) and baseline knowledge check are completed.'
    ],
    submissionTemplate: 'Brief: [Problem & Driving Question] | Official vs Classroom note: [2 bullets] | Constraints: [4 limits w/ units] | Success Criteria: [3 measurable goals] | Role Allocation: [5 roles or Solo AI plan] | Baseline check score: [X/3]',
    competencies: ['sdl-01', 'sdl-05', 'ctps-01', 'lc-04'],
    stretchCompetencies: ['ctps-09', 'lc-05'],
    sessions: [
      {
        sessionNumber: 1,
        week: 1,
        title: 'Session 1A: Explore Solar Transport & Rules',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Explore solar car engineering practices and separate official competition facts from classroom challenge rules.',
        activities: [
          '0–15 min: Hook — inspect 2 short photos/summaries of solar cars and brainstorm "What makes a solar car fail?"',
          '15–35 min: Guided reading of the 4 official Solar Car Challenge reference links (2027 Rules, Scrutineering, Resources).',
          '35–60 min: Sort 8 statements into Official Competition Fact, SPARK Classroom Rule, or Simplified Model Assumption.',
          '60–80 min: Form teams of 4–5 (or solo studio), assign starting rotating roles, and read safety boundaries.',
          '80–90 min: Record 3 testable curiosity questions and take the short baseline understanding check.'
        ],
        evidenceToCollect: { kind: 'note', prompt: 'Initial questions, rule-sorting summary, and team role charter.', targetCompetencies: ['ctps-01', 'lc-04'] },
        reflectionPrompt: 'Which rule surprised you most when comparing a full-size solar car to our classroom model?',
        teacherTips: 'Emphasize non-affiliation explicitly. If running simulation-first, confirm which learners lack kits/sunlight and show the labelled Simulated (Model) mode.'
      },
      {
        sessionNumber: 2,
        week: 1,
        title: 'Session 1B: Project Brief & Measurable Criteria',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Draft the project brief, measurable success criteria, and initial baseline plan inside Portfolio & Review.',
        activities: [
          '0–15 min: Mini-lesson on measurable criteria vs hard constraints (worked example walkthrough).',
          '15–45 min: Draft 4 constraints and 3 measurable success criteria with units and test conditions.',
          '45–65 min: Ask Inquiry Coach AI to critique criteria clarity (predict weaknesses first; record decision checkpoint).',
          '65–85 min: Save Project Brief, team agreement, and baseline self-check into Design Review & Portfolio.',
          '85–90 min: Quick peer swap — check another team’s criterion for missing units.'
        ],
        evidenceToCollect: { kind: 'note', prompt: 'Saved Project Brief with measurable success criteria and team agreement.', targetCompetencies: ['sdl-01', 'sdl-05'] },
        reflectionPrompt: 'Which constraint do you predict will be hardest for your team to satisfy, and why?',
        teacherTips: 'Coach timing: keep brainstorming brisk so every team exits Week 1 with written numbers, not blank pages.'
      }
    ],
    quiz: [
      { id: 'sm-q1-1', prompt: 'Which edition of the Solar Car Challenge rules was published on rules.shtml when checked for this program?', options: ['2020 Rules', '2027 Rules', '2018 Draft', 'No rules exist online'], answers: [1], explanation: 'rules.shtml lists the 2027 Rules alongside a tracked-changes PDF from 2026 and links to the Event Updates page.' },
      { id: 'sm-q1-2', prompt: 'Which statement is a measurable engineering criterion?', options: ['Make the car super cool', 'Use the fastest motor anywhere', 'Mean speed ≥ 0.8 m/s across three 5.0 m runs on smooth floor', 'Use sunlight'], answers: [2], explanation: 'A measurable criterion specifies a number, unit, and repeatable test condition.' },
      { id: 'sm-q1-3', prompt: 'Can a simulated run prove that your physical car is safe and built correctly?', options: ['Yes, if the simulation looks realistic', 'No—simulated data is a model and never proves physical construction or safety', 'Yes, for Foundation teams only'], answers: [1], explanation: 'Simulated evidence must always be labelled separately from physical measurements and adult inspection.' }
    ],
    coachCue: 'Total Stage 1 time: 180 min (2 × 90 min). Completion: Project Brief, rule separation, role agreement, and baseline check submitted. No approval gate yet.'
  },
  {
    id: 'stage-2-investigate-solar',
    stageNumber: 2,
    // Opens on the experiment, with everything else folded below it.
    labFirst: { lead: 'Start with this experiment. It takes about 5 to 10 minutes. The full stage is two 90-minute sessions, and you can stop and come back.' },
    week: 2,
    portfolioPhaseId: 'explore',
    title: 'Stage 2: Investigate solar energy',
    strap: 'Week 2 · Photovoltaics, Circuits & Controlled Tests',
    learningGoal: 'Explore photovoltaic conversion, series vs parallel circuits, V/I/P measurements, shading, and panel angle using controlled variables.',
    missionIntro: 'Sunlight is your fuel tank—but how much usable electrical power does your panel actually deliver? Today you become an electrical investigator: sketch your circuit, hold variables constant, and test how tilt angle and shading change power.',
    whatYouWillLearn: [
      'Energy conversion chain: radiant light energy → electrical energy → kinetic energy (+ thermal & friction losses).',
      'How voltage (V), current (A or mA), power (W = V × I), and energy (J = W × s; Wh = W × h) relate.',
      'Why partial shading collapses series-cell current and why panel angle follows the cosine rule.',
      'How to run a controlled (fair) investigation by changing one variable and holding others constant.'
    ],
    materials: [
      'Approved low-voltage solar panel (e.g., 5–6 V, 0.5–2 W kit panel), test leads with insulated clips, digital multimeter.',
      'Protractor/angle card, opaque shading cards (25%, 50%), ruler to fix lamp distance (if indoor halogen lamp used with adult supervision).',
      'Solar & Circuit Lab tool in SPARK.',
      'Simulation-first alternative: Solar & Circuit Lab "Simulated (Model)" mode with cosine-angle irradiance model (assumptions shown explicitly).'
    ],
    miniLesson: {
      title: 'Power (W) vs Energy (Wh) and Voc × Isc Limits',
      body: '<strong>Power</strong> is the rate of transferring energy: <code>P (W) = V (V) × I (A)</code> (remember 1 A = 1,000 mA!). <strong>Energy</strong> is power multiplied by time: <code>E (J) = P (W) × t (s)</code> or <code>E (Wh) = P (W) × t (h)</code>. A 1.5 W panel running for 10 seconds delivers 15 Joules (~0.0042 Wh)—not "15 Watts". Also, open-circuit voltage (Voc) and short-circuit current (Isc) never occur simultaneously; approximate max power uses fill factor: <code>P_max ≈ Voc × Isc × 0.70</code>.'
    },
    workedExample: 'Panel measured at 0° tilt under direct sun: Voc = 5.8 V, Isc = 320 mA = 0.320 A. Estimated P_max ≈ 5.8 × 0.320 × 0.70 = 1.30 W. Over a 6.0 s sprint, total electrical energy ≈ 1.30 W × 6.0 s = 7.8 J = 1.30 × (6 / 3600) = 0.00217 Wh. With 50% card shading across one strip of series cells, Isc drops to 110 mA → P_max ≈ 0.45 W (a ~65.6% drop!).',
    independentApplication: 'Run a controlled tilt test at 0°, 15°, 30°, and 45° (plus one shading test) holding light source, distance, and meter range constant. Enter every row into the Solar & Circuit Lab, mark Measured vs Simulated honestly, and compute the % power drop from shading.',
    foundationScaffold: 'Use the pre-built angle table (0°, 15°, 30°). Convert mA → A by dividing by 1,000 (use the calculator button in Solar & Circuit Lab). Write one sentence naming two things you kept the same.',
    advancedExtension: 'Plot a measured V–I curve using a variable resistor or different loads to find the real Maximum Power Point (MPP), compare it to the Voc × Isc × 0.70 estimate, and calculate the panel’s actual fill factor FF = (Vmp × Imp) / (Voc × Isc).',
    misconceptions: [
      '"Covering 50% of a panel always removes exactly 50% of power." → False. Because cells inside a panel are usually wired in series, shading even one cell chokes current through the entire string—often dropping power by 60–90%!',
      '"Watts and Watt-hours mean the same thing." → False. Watts measure flow rate right now; Watt-hours measure total energy accumulated over time.',
      '"Voc × Isc equals what the motor gets." → False. Voc has zero current and Isc has zero voltage; real power under load is roughly 65–75% of that product (and lower under clouds).'
    ],
    successCriteria: [
      'Clean circuit sketch labelling panel polarity (+/−), switch, multimeter mode, and motor load.',
      '≥ 3 controlled measurements (or explicitly labelled simulated rows) across ≥ 2 angles or shading levels.',
      'Graphs interpreted and control variables named clearly.'
    ],
    submissionTemplate: 'Data Mode: [Measured / Simulated (Model)] | Light Source: [Full sun / Halogen @ X cm / Model] | Constants Held: [3 items] | Angle Table (deg, V, mA, W) | Shading % loss | Energy for 6 s run (J & Wh) | Decision checkpoint',
    competencies: ['ctps-01', 'ctps-03', 'ctps-02', 'sdl-05'],
    stretchCompetencies: ['ctps-05', 'ctps-10'],
    sessions: [
      {
        sessionNumber: 3,
        week: 2,
        title: 'Session 2A: Circuits, Multimeters & Controlled Setup',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Sketch a safe low-voltage PV test circuit and practise measuring V and mA reliably without shorting equipment.',
        activities: [
          '0–15 min: Mini-lesson on energy conversion chain, W vs Wh, and safe multimeter dial settings (V vs mA ports).',
          '15–35 min: Sketch circuit diagram showing panel (+/−), switch, and test meter; verify polarity with a teammate.',
          '35–65 min: Set up controlled light station (fixed distance, protractor, angle mark). Confirm heat/lamp safety with coach.',
          '65–85 min: Take baseline Voc/Isc readings at 0° tilt and log them in Solar & Circuit Lab (label Measured or Simulated).',
          '85–90 min: Compare predicted vs recorded power with Science Tutor AI.'
        ],
        evidenceToCollect: { kind: 'data', prompt: 'Annotated circuit sketch and baseline V/I/P reading in Solar & Circuit Lab.', targetCompetencies: ['ctps-01', 'ctps-03'] },
        reflectionPrompt: 'Why did we keep the lamp distance or sun time constant during our baseline reading?',
        teacherTips: 'Inspect multimeter leads before connecting—student-blown mA fuses are the #1 delay. Keep halogen lamps clamped away from plastic panels.'
      },
      {
        sessionNumber: 4,
        week: 2,
        title: 'Session 2B: Panel Angle & Shading Experiments',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Measure how tilt angle and partial shading affect power output, graph results, and explain the science.',
        activities: [
          '0–10 min: Predict which tilt angle gives peak power today and what 25% shading will do.',
          '10–45 min: Run controlled trials at 0°, 15°, 30°, 45° and shaded (25% / 50%); enter all rows in Solar & Circuit Lab.',
          '45–65 min: Inspect auto-generated power graph & cosine model overlay; identify biggest mismatch.',
          '65–80 min: Write scientific explanation linking observations to energy conversion, series cells, and controlled variables.',
          '80–90 min: Complete "Explain your decision" checkpoint and attach Solar & Circuit Lab snapshot to portfolio.'
        ],
        evidenceToCollect: { kind: 'data', prompt: 'Angle/shading dataset, graph screenshot/snapshot, and scientific explanation.', targetCompetencies: ['ctps-02', 'ctps-03'] },
        reflectionPrompt: 'How did your real (or simulated) shading drop compare to your prediction before testing?',
        teacherTips: 'Watch for students averaging readings across passing clouds—have them re-take paired readings quickly.'
      }
    ],
    quiz: [
      { id: 'sm-q2-1', prompt: 'A solar panel delivers 5.0 V and 250 mA to a motor. What is its steady electrical power?', options: ['1,250 W', '1.25 W', '50 W', '0.05 W'], answers: [1], explanation: 'Convert 250 mA to 0.250 A first: P = 5.0 V × 0.250 A = 1.25 W.' },
      { id: 'sm-q2-2', prompt: 'What is the difference between 2 W and 2 Wh?', options: ['They are identical units', '2 W is power (rate); 2 Wh is total energy (2 W delivered for 1 hour)', '2 Wh is current', '2 W is only for batteries'], answers: [1], explanation: 'Watts measure the rate of energy transfer; Watt-hours measure total energy transferred over time.' },
      { id: 'sm-q2-3', prompt: 'Why can shading just 20% of a series-wired solar panel cut power by more than 50%?', options: ['Solar panels only work in pitch dark', 'One shaded cell limits current through the entire series chain', 'Shading reverses gravity'], answers: [1], explanation: 'Cells in series share one current path, so the weakest (shaded) cell bottlenecks the string.' }
    ],
    coachCue: 'Total Stage 2 time: 180 min. Supervise lamp heat & outdoor hydration. Completion: circuit sketch, ≥ 3 controlled trials, graph, explanation, quiz.'
  },
  {
    id: 'stage-3-calculate-predict',
    stageNumber: 3,
    week: 3,
    portfolioPhaseId: 'explore',
    title: 'Stage 3: Calculate and predict',
    strap: 'Week 3 · Wheel Math, Gear Ratios & Power Limits',
    learningGoal: 'Estimate wheel circumference, wheel RPM, gear ratios, ideal travel speed, and power needs using explicit units and assumptions.',
    missionIntro: 'Guessing gear ratios wastes build time. Before cutting a chassis, use mathematics to predict how fast different wheels and gears can carry your car—and learn why real stopwatches almost always run slower than "ideal" maths!',
    whatYouWillLearn: [
      'Speed = distance / time, wheel circumference C = π × d, and ideal travel speed from wheel RPM.',
      'Gear ratio defined unambiguously: Gear Ratio = driven gear teeth ÷ driver (motor pinion) teeth.',
      'Torque–speed trade-offs and why rolling resistance dominates aerodynamic drag at slow model speeds.',
      'Advanced: wheel torque τ, force balance, electrical-to-mechanical efficiency η, and uncertainty propagation.'
    ],
    materials: [
      'Ruler/callipers to measure wheel diameter (mm), actual gear tooth counts, and motor datasheet RPM.',
      'Kitchen scale (0.1 g or 1 g resolution) to weigh kit parts.',
      'Drivetrain Calculator tool in SPARK.',
      'Simulation-first alternative: use starter kit preset dimensions/masses clearly labelled as estimated values.'
    ],
    miniLesson: {
      title: 'Driver vs Driven Gears & Ideal vs Real Speed',
      body: 'Always label BOTH gears: the <strong>driver gear (pinion)</strong> sits on the motor shaft; the <strong>driven gear</strong> sits on the wheel axle. <code>Gear Ratio G = N_driven / N_driver</code>. When G > 1 (e.g., 36T ÷ 12T = 3:1), the wheels spin 3× slower than the motor, multiplying torque by ~3× (helpful for starting from rest!). Ideal geometric speed is <code>v = (RPM_motor_loaded / G) × (π × d) / 60</code>. This assumes steady voltage, zero slip, and enough power—real cars on a 5 m course accelerate from 0 and lose energy to motor heat, gear mesh, and axle friction.'
    },
    workedExample: 'Motor loaded RPM = 3,600 RPM, driver pinion = 12T, driven wheel gear = 36T, wheel diameter d = 40 mm = 0.040 m. Gear ratio G = 36 / 12 = 3.0:1. Wheel RPM = 3,600 / 3.0 = 1,200 RPM. Wheel circumference C = π × 0.040 m = 0.1257 m. Ideal steady speed v = (1,200 × 0.1257) / 60 = 2.51 m/s (9.0 km/h). Time at steady speed for 5.0 m = 5.0 / 2.51 = 1.99 s — BUT from a standing start with power limits, expect slower!',
    independentApplication: 'Compare at least TWO gear-and-wheel options in the Drivetrain Calculator (e.g., 12T:24T vs 12T:48T, or 32 mm vs 45 mm wheels). Record your predicted speed, rolling resistance vs aero drag, and justify which option you will build.',
    foundationScaffold: 'Follow the 4-step strip: (1) Convert mm → m (÷ 1,000), (2) Multiply by π (3.14), (3) Divide motor RPM by gear ratio, (4) Divide by 60 for m/s. Use the Drivetrain Calculator to verify your hand calculation.',
    advancedExtension: 'Calculate total resisting force F_r = C_rr·m·g + ½·ρ·C_d·A·v², solve mechanical power required P = F_r·v, estimate overall efficiency η = P_mech / P_elec, and propagate ±5% RPM and ±1 mm wheel-diameter uncertainty into your predicted speed.',
    misconceptions: [
      '"Bigger wheels always make a solar car faster." → False. Bigger wheels increase speed per rotation, but also reduce thrust force at the ground—the car may stall or crawl if solar power is low.',
      '"Aerodynamic nose cones are the #1 speed boost at 1.5 m/s." → False. On a 250 g car at 1.5 m/s, rolling/axle friction is typically 20–50× larger than air drag!',
      '"Gear ratio 3:1 means the wheel spins 3× faster." → False. When driven teeth > driver teeth (36T ÷ 12T = 3:1), speed divides by 3 and torque multiplies by 3.'
    ],
    successCriteria: [
      'Hand-worked calculation workbook with explicit units and driver/driven gear labels.',
      'Two competing drivetrain options compared in Drivetrain Calculator.',
      'Written design target explaining at least one reason measured speed will be lower than ideal speed.'
    ],
    submissionTemplate: 'Option A [driverT/drivenT, wheel mm, C m, G, ideal v m/s] | Option B [...] | Chosen Target & Reason | Rolling vs Aero N | Steady-state assumptions (2+)',
    competencies: ['ctps-02', 'ctps-05', 'ctps-03', 'ct-03'],
    stretchCompetencies: ['ctps-10', 'sdl-10'],
    sessions: [
      {
        sessionNumber: 5,
        week: 3,
        title: 'Session 3A: Circumference, RPM & Gear Ratio Workbook',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Calculate wheel circumference, gear ratios, and ideal speed by hand with explicit units.',
        activities: [
          '0–15 min: Mini-lesson: driver vs driven gears, C = π × d, unit conversions (mm→m, mA→A, RPM→rev/s).',
          '15–35 min: Solve the worked example together, then compute Option A on paper before touching the calculator.',
          '35–65 min: Verify Option A and test Option B in the Drivetrain Calculator; log rolling resistance vs aero drag.',
          '65–85 min: Check assumptions with Mathematics Coach AI (no final-answer shortcuts!).',
          '85–90 min: Record one prediction: "Will our real car be faster or slower than ideal speed, and why?"'
        ],
        evidenceToCollect: { kind: 'data', prompt: 'Completed calculation workbook comparing two gear/wheel combinations.', targetCompetencies: ['ctps-05', 'ctps-03'] },
        reflectionPrompt: 'Where did you catch a unit conversion mistake or surprising torque–speed trade-off today?',
        teacherTips: 'Keep physical gears on desks so students can literally count teeth and spin the driver gear once to watch the driven gear turn.'
      },
      {
        sessionNumber: 6,
        week: 3,
        title: 'Session 3B: Justified Design Targets & Power Balance',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Link Stage 2 solar power measurements to Stage 3 drivetrain targets and lock design goals.',
        activities: [
          '0–15 min: Review Stage 2 effective power (W) and compare to motor/drivetrain losses (~50% motor × ~88% spur gears).',
          '15–45 min: Test mass changes (+50 g, −50 g) and surface Crr (smooth floor vs tarmac/carpet) in Drivetrain Calculator.',
          '45–70 min: Advanced track computes torque, force balance & uncertainty; Foundation sets clear gear ratio + target time.',
          '70–85 min: Attach Drivetrain Calculator snapshot to portfolio with "Explain your decision" checkpoint.',
          '85–90 min: Quiz check and preview Stage 4 sketching.'
        ],
        evidenceToCollect: { kind: 'data', prompt: 'Drivetrain Calculator snapshot with justified design targets and assumption list.', targetCompetencies: ['ctps-02', 'ct-03'] },
        reflectionPrompt: 'Why is reducing axle friction likely a bigger win than reshaping the front bumper on our model?',
        teacherTips: 'Watch for confusion between gear ratio G and its reciprocal 1/G—enforce "driven ÷ driver" consistently.'
      }
    ],
    quiz: [
      { id: 'sm-q3-1', prompt: 'A motor pinion (driver) has 10 teeth and the axle gear (driven) has 40 teeth. What is the gear ratio and effect?', options: ['0.25:1 — wheels spin 4× faster', '4.0:1 — wheels spin 4× slower with ~4× torque before losses', '30:1 — wheels stop', '1:1 — no change'], answers: [1], explanation: 'Gear ratio = driven ÷ driver = 40 ÷ 10 = 4:1, trading speed for torque.' },
      { id: 'sm-q3-2', prompt: 'A wheel has diameter 50 mm. What is its circumference in metres?', options: ['0.157 m', '157 m', '0.0785 m', '0.50 m'], answers: [0], explanation: 'd = 0.050 m; C = π × 0.050 ≈ 0.157 m.' },
      { id: 'sm-q3-3', prompt: 'Why is rolling/axle resistance usually far larger than aerodynamic drag on a classroom solar car?', options: ['Air has zero density indoors', 'Slow speeds (1–3 m/s) and small frontal area make v² drag tiny compared with axle/bearing friction', 'Rolling resistance ignores mass'], answers: [1], explanation: 'Aero drag scales with v² and area, whereas axle/wheel friction acts immediately from 0 m/s.' }
    ],
    coachCue: 'Total Stage 3 time: 180 min. Completion: workbook with ≥ 2 options, unit check, assumptions, decision checkpoint, quiz.'
  },
  {
    id: 'stage-4-design-communicate',
    stageNumber: 4,
    week: 4,
    portfolioPhaseId: 'ideate',
    title: 'Stage 4: Design and communicate',
    strap: 'Week 4 · Drawings, 3D Assembly & Coach Gate',
    learningGoal: 'Generate alternatives, select one using a decision matrix, produce orthographic drawings with tolerances/BOM, build a simple 3D assembly, and earn coach design approval before fabrication.',
    missionIntro: 'A drawing is a promise between engineers. Before anyone cuts foam board, drills an axle hole, or prints plastic, your design must be crystal clear on paper and in 3D—and signed off by your coach at our mandatory Stage 4 Gate!',
    whatYouWillLearn: [
      'How to sketch rapid concepts and score them fairly in a weighted decision matrix.',
      'How to draw aligned Top, Front, and Side orthographic views plus a simple isometric view with scale, mm dimensions, and tolerances.',
      'How to specify clearances, exploded part labels, a THB Bill of Materials (labelling unverified prices as estimates), and revision history.',
      'How to assemble a starter 3D car in SPARK’s existing 3D Tinker Studio and inspect its orthographic blueprint.'
    ],
    materials: [
      'Graph paper/pencils/rulers for freehand concept & isometric sketches.',
      'SPARK Engineering Drawing Workspace (educational 2D grid + tolerance/revision log — NOT production CAD).',
      'SPARK 3D Tinker Studio (#/tinker) with built-in Solar Car Kits & 3-view Engineering Blueprint modal (benchtop kit uses Ø3 mm steel axles + brass bushings, Ø38 mm wheels, 110 × 65 mm panel, ~168 g est. BOM; 3D-printed Tinker Studio chassis uses Ø6 mm outer sleeve bore).',
      'SPARK Parts & Budget Planner (THB default; unverified prices marked as estimates).'
    ],
    miniLesson: {
      title: 'Orthographic Views, Clearances & Tolerances',
      body: 'An <strong>orthographic drawing</strong> shows 3 flat views (Top/Plan, Front, Side) lined up in millimetres so builders never guess a size. Every moving part needs a <strong>clearance</strong> (empty gap so wheels never rub the chassis, e.g. ≥ 3 mm) and a <strong>tolerance</strong> (acceptable build variation, e.g. axle hole = 3.2 mm ± 0.2 mm for a 3.0 mm steel rod). Always track revisions (Rev A → Rev B) and price every item in THB—marking supplier quotes vs rough estimates.'
    },
    workedExample: 'Chassis 160 mm (L) × 70 mm (W) × 6 mm (H). Wheel diameter = 38 mm, wheel width = 12 mm, positioned at z = ±44 mm → gap to chassis edge = 44 − 35 − 6 = 3.0 mm clearance on each side! Axle rod = Ø3.0 mm inside Ø3.4 mm brass bush/straw bearing (0.4 mm diametral clearance). Revision Rev B: shifted solar deck forward 10 mm to keep centre of mass between axles.',
    independentApplication: 'Compare 3 concept sketches in a decision matrix (criteria: stiffness/mass, axle alignment ease, solar panel angle, cost THB, maintainability). Complete Top/Front/Side dimensions + BOM + 3D Tinker Studio layout, then submit for Coach Design Approval.',
    foundationScaffold: 'Start from the "Sprint Racer" or "Endurance Cruiser" kit inside 3D Tinker Studio (#/tinker), inspect the auto-generated Top/Side/Front blueprint, and copy the L × W × H dimensions into the Engineering Drawing Workspace.',
    advancedExtension: 'Include explicit tolerances (±mm) on axle parallelism and gear centre-to-centre distance, an exploded assembly callout table with fastener specs, and a verified supplier-linked BOM comparing two lightweight chassis material options (e.g., corrugated polypropylene vs 3 mm birch ply vs PLA).',
    misconceptions: [
      '"A 2D sketch tool is the same as production CAD." → False. Our Engineering Drawing Workspace is an educational drafting aid; 3D Tinker Studio handles basic 3D block assemblies; full CAD (e.g. Solid Edge from official resources) is separate.',
      '"Exact 0 mm gaps give the best fit." → False. With zero clearance, glue, warping, or 3D-print swell jams rotating axles and wheels immediately.',
      '"AI can approve our Stage 4 drawing so we can start cutting." → False. Stage 4 approval is a mandatory human coach gate.'
    ],
    successCriteria: [
      'Weighted decision matrix comparing ≥ 3 distinct concepts.',
      'Orthographic Top/Front/Side dimensions in mm consistent across views with wheel clearance ≥ 2 mm and axle tolerances noted.',
      '3D Tinker Studio assembly link/screenshot and THB Bill of Materials (estimates labelled).',
      'HUMAN Coach Design Approval recorded before Stage 5 fabrication begins.'
    ],
    submissionTemplate: 'Selected Concept & Matrix Score | Scale & Envelope (L×W×H mm) | Wheel/Axle Clearances & Tolerances | 3D Tinker Studio Note | Revision History (Rev A/B) | THB BOM Total (Estimated vs Verified) | Gate Status: [Pending Coach / Approved by Coach Name]',
    approvalGate: SOLAR_MOTION_APPROVAL_GATES[0],
    competencies: ['ct-02', 'ct-03', 'ec-03', 'sdl-10'],
    stretchCompetencies: ['ct-07', 'ent-03'],
    sessions: [
      {
        sessionNumber: 7,
        week: 4,
        title: 'Session 4A: Concept Sketches, Decision Matrix & BOM',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Sketch three vehicle concepts, score them objectively, and draft the THB Bill of Materials.',
        activities: [
          '0–20 min: Rapid freehand sketching (3 distinct chassis/drivetrain/panel layouts + simple isometric view).',
          '20–45 min: Build decision matrix scoring concepts on criteria from Stage 1 (stiffness, weight, alignment, cost, repairability).',
          '45–70 min: Draft Parts & Budget Planner in THB; label every unverified price explicitly as "Estimate".',
          '70–85 min: Check mass total against Stage 3 calculation assumptions.',
          '85–90 min: Log Rev A concept choice and decision checkpoint.'
        ],
        evidenceToCollect: { kind: 'prototype', prompt: '3 concept sketches, decision matrix, and initial THB Bill of Materials.', targetCompetencies: ['ct-02', 'ct-03'] },
        reflectionPrompt: 'Which tempting idea did your decision matrix reject, and why?',
        teacherTips: 'Make sure teams include an estimate for fasteners, glue, wires, and tape—small items affect mass and cost.'
      },
      {
        sessionNumber: 8,
        week: 4,
        title: 'Session 4B: Orthographic Drawings, 3D Assembly & Coach Gate',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Complete dimensioned orthographic views, a 3D Tinker Studio assembly, and pass Coach Design Approval.',
        activities: [
          '0–30 min: Enter dimensioned Top/Front/Side specs, clearances, tolerances, and part labels into Engineering Drawing Workspace (or upload annotated photo fallback).',
          '30–55 min: Open 3D Tinker Studio (#/tinker), load/modify a Solar Car Kit, and check orthographic blueprint print fit.',
          '55–70 min: Run Drawing Reviewer AI self-check on stated dimensions (remember: AI cannot see unuploaded sketches).',
          '70–90 min: Human Coach Design Gate review (Rev A/B). No cutting or printing until coach signs off in Design Review & Portfolio!'
        ],
        evidenceToCollect: { kind: 'prototype', prompt: 'Orthographic drawing, 3D assembly snapshot, revision log, and Stage 4 coach approval request.', targetCompetencies: ['ec-03', 'sdl-10'] },
        reflectionPrompt: 'What clearance or alignment detail did you revise before submitting to your coach?',
        teacherTips: 'MANDATORY GATE: Do not unlock cutting tools or 3D printers until you physically verify envelope, wheel clearance, low-voltage kit ratings, and BOM.'
      }
    ],
    quiz: [
      { id: 'sm-q4-1', prompt: 'Why must Top, Front, and Side orthographic views agree on shared dimensions (e.g., overall length L)?', options: ['So the drawing looks colourful', 'So builders cut parts accurately without guessing conflicting measurements', 'Orthographic views do not use units'], answers: [1], explanation: 'Consistent shared dimensions (length in Top & Side, width in Top & Front, height in Side & Front) prevent assembly mismatches.' },
      { id: 'sm-q4-2', prompt: 'Who can grant Stage 4 Design Approval before fabrication?', options: ['Spark AI Drawing Reviewer', 'The team captain alone', 'A human coach after reviewing drawings, clearances, and BOM'], answers: [2], explanation: 'Stage 4 approval is strictly a human coach gate; AI only helps you prepare.' },
      { id: 'sm-q4-3', prompt: 'If a part price came from a rough guess instead of a current supplier quote, how must it be labelled?', options: ['Verified price', 'Estimate (unverified)', 'Free'], answers: [1], explanation: 'Unverified prices in the THB Parts & Budget Planner must always be labelled as estimates.' }
    ],
    coachCue: 'Total Stage 4 time: 180 min. HARD GATE: Require coach design approval in Portfolio & Review before starting Stage 5 fabrication.'
  },
  {
    id: 'stage-5-build-integrate',
    stageNumber: 5,
    week: 5,
    portfolioPhaseId: 'prototype',
    title: 'Stage 5: Build and integrate',
    strap: 'Week 5 · Fabrication, Alignment & Deviations',
    learningGoal: 'Construct the approved chassis, align axles squarely, install wheels/drivetrain/panel/wiring safely, and log every deviation from Stage 4 drawings.',
    missionIntro: 'Time to turn drawings into hardware! A well-aligned, light, sturdy build beats a flashy crooked one every time. Measure twice, cut safely under supervision, and keep an honest record whenever reality differs from your drawing.',
    whatYouWillLearn: [
      'Chassis stiffness vs mass (using ribs, bends, or triangulation instead of heavy thick slabs).',
      'Axle parallelism, wheel squareness, bearing friction, and gear mesh backlash (paper-strip gap).',
      'Centre of mass placement, wheel traction, maintainable fasteners, and strain-relieved low-voltage wiring.',
      'Why recording build deviations (and updating drawings) matters in engineering.'
    ],
    materials: [
      'Coach-approved Stage 4 chassis stock, Ø3 mm steel axles + brass bushings (~168 g est. benchtop BOM; or Ø6 mm printed axle sleeve bore if 3D-printing via Tinker Studio), Ø38 mm wheels, 110 × 65 mm ≤ 6 V panel, gears/pulleys, motor, switch, wires, fasteners.',
      'Safety PPE (safety glasses for cutting/drilling/soldering), cutting mats, rulers, set square, masking tape.',
      'Simulation-first alternative: build a detailed digital assembly in 3D Tinker Studio + write step-by-step virtual assembly procedure & tolerance audit (explicitly labelled SIMULATED — not physical build proof).'
    ],
    miniLesson: {
      title: 'The Square Axle & Paper-Strip Gear Mesh Rule',
      body: 'If front and rear axles are not parallel, the car scrubs sideways and wastes up to half its energy fighting friction. Check with a set square AND diagonal X-measurements (front-left to rear-right must equal front-right to rear-left within ±1 mm). For spur gears, slide a thin strip of notebook paper between teeth when tightening the motor mount—pull it out so the teeth have tiny backlash instead of binding tightly. Keep heavy parts low and between axles for stability.'
    },
    workedExample: 'During assembly, Team B’s motor pinion bound tightly against the 36T axle gear, causing the motor to stall on 1.0 W. Instead of adding glue or larger panels, they added 1.0 mm cardboard shims under the motor mount to widen centre distance by ~0.5 mm (logged as Deviation D-01, updating Drawing Rev C). Free-spin test jumped from 0.5 s to 4.2 s!',
    independentApplication: 'Assemble chassis, bearings, axles, wheels, drivetrain, panel mount, and switch. Run an unpowered push-coast check across 1 m to inspect straight tracking, then document at least 2 dated photos and every deviation from your Stage 4 drawing.',
    foundationScaffold: 'Use tape to dry-fit every part BEFORE gluing or cutting permanently. Check straight rolling with a gentle unpowered push along a hallway tile line.',
    advancedExtension: 'Measure total unpowered coast-down distance on a smooth floor from a consistent ramp release height to estimate effective rolling resistance C_rr empirically, and record build mass vs BOM predicted mass (% variance).',
    misconceptions: [
      '"Hot-gluing everything permanently is fastest." → False. Permanent glue makes gear changes, repairs, and Stage 7 single-variable tests nearly impossible. Prefer removable screws, clips, zip-ties, or slotted mounts.',
      '"Tighter gear mesh transfers more power." → False. Zero-gap mesh creates huge friction and can stall a 1 W solar motor.',
      '"Deviations from the drawing are cheating." → False. Hiding deviations is poor engineering; documenting them in your revision log is professional practice.'
    ],
    successCriteria: [
      'Physical build matches coach-approved Stage 4 design (or documented deviations logged).',
      'Axles square and free-spinning; gear mesh has smooth backlash; panel & switch mounted securely with no loose wires.',
      'Dated build log photos, assembly checklist, and Rev C deviation notes attached.'
    ],
    submissionTemplate: 'Build Mode: [Physical Build / Virtual Sim Procedure] | Measured Mass (g) vs Predicted Mass (g) | Diagonal X-Check (mm / mm) | Free-spin notes | Deviations Log (D-01, D-02…) | Photo/link references',
    competencies: ['ct-03', 'ct-12', 'lc-01', 'sdl-03'],
    stretchCompetencies: ['ct-10', 'lc-02'],
    sessions: [
      {
        sessionNumber: 9,
        week: 5,
        title: 'Session 5A: Chassis, Axles & Alignment',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Fabricate chassis safely, mount bearings squarely, and verify axle alignment and free wheel spin.',
        activities: [
          '0–10 min: Safety briefing — cutting tools, safety glasses, hot glue/soldering rules, rotating-part guards.',
          '10–40 min: Mark out approved Stage 4 dimensions on chassis stock; cut/drill/finish edges smoothly.',
          '40–70 min: Mount axle bearings/bushings, check diagonal X-symmetry (±1 mm), fit axles & wheels with clearance.',
          '70–85 min: Perform unpowered push test (straight line? rubbing? wobble?); log measurements and photo.',
          '85–90 min: Tidy bench, secure parts tray, and note deviations.'
        ],
        evidenceToCollect: { kind: 'media', prompt: 'Chassis/axle build photos, diagonal alignment check, and deviation entry.', targetCompetencies: ['ct-03', 'sdl-03'] },
        reflectionPrompt: 'How did you keep your chassis stiff without making it unnecessarily heavy?',
        teacherTips: 'Keep cutting and any soldering at ONE supervised adult station. Do NOT energize motors with solar panels yet—powered testing follows Stage 6 inspection.'
      },
      {
        sessionNumber: 10,
        week: 5,
        title: 'Session 5B: Drivetrain, Panel Mount & Electrical Integration',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Install motor, gears/pulleys, solar panel mount, and switched low-voltage wiring cleanly.',
        activities: [
          '0–35 min: Mount motor and set gear mesh with paper-strip backlash check (or pulley tension check).',
          '35–60 min: Mount solar panel at Stage 2 target angle using maintainable fixings; protect panel underside from sharp pins.',
          '60–80 min: Wire panel → switch → motor (insulated connections, strain relief, clear +/− polarity labels). Do NOT switch ON for track run until Stage 6.',
          '80–90 min: Complete assembly checklist, weigh finished car (g), log deviations in Drawing Workspace, and attach build log.'
        ],
        evidenceToCollect: { kind: 'media', prompt: 'Integrated build photos, assembly checklist, total mass, and updated Rev notes.', targetCompetencies: ['ct-12', 'lc-01'] },
        reflectionPrompt: 'Which part took the most adjustment to match your drawing, and what would you change in the drawing?',
        teacherTips: 'Verify that every team has a working off/kill switch and zero bare twisted copper wires that could short.'
      }
    ],
    quiz: [
      { id: 'sm-q5-1', prompt: 'Why do engineers leave a tiny paper-strip gap between spur gear teeth?', options: ['So the gears look bigger', 'To prevent binding friction and allow smooth rotation', 'To increase weight'], answers: [1], explanation: 'Slight backlash prevents tight tooth jamming and reduces drivetrain losses.' },
      { id: 'sm-q5-2', prompt: 'If you must modify an axle slot during construction, what is the right engineering step?', options: ['Hide the change', 'Log the deviation and update your drawing revision history', 'Erase your earlier plan'], answers: [1], explanation: 'Recording build deviations preserves accurate documentation for testing and Stage 7 iteration.' }
    ],
    coachCue: 'Total Stage 5 time: 180 min. Supervise cutting/soldering strictly. Remember: NO powered track testing before Stage 6 human safety approval.'
  },
  {
    id: 'stage-6-inspect-test',
    stageNumber: 6,
    week: 6,
    portfolioPhaseId: 'test',
    title: 'Stage 6: Inspect and test',
    strap: 'Week 6 · Mini-Scrutineering & Baseline Trials',
    learningGoal: 'Pass a human-approved classroom technical inspection, write a repeatable test plan, run ≥ 3 baseline trials, and diagnose faults from observations.',
    missionIntro: 'In the real Solar Car Challenge, NO car touches the track until it passes scrutineering. Today you run our classroom Mini-Scrutineering inspection—and once your coach signs off safety approval, you capture your honest baseline speed!',
    whatYouWillLearn: [
      'How structured technical inspection catches electrical, mechanical, and safety faults before testing.',
      'How to design a repeatable test plan controlling start line, timing method, surface, and sunlight.',
      'How to diagnose drivetrain and electrical faults systematically from observations instead of guessing.'
    ],
    materials: [
      'Completed vehicle (or clearly labelled simulation plan if equipment unavailable).',
      'Marked 5–10 m flat straight lane, stopwatch (or phone timer), tape measure, reference panel/multimeter, kitchen scale.',
      'Design Review & Portfolio tool (Mini-Scrutineering checklist + Human Safety Gate) and Test & Data Notebook.'
    ],
    miniLesson: {
      title: 'Systematic Fault Diagnosis & Controlling Test Sunlight',
      body: 'If a car fails to launch, trace energy in order: <strong>(1) Light</strong> (is irradiance steady?), <strong>(2) Panel</strong> (Voc/Isc normal?), <strong>(3) Wiring & switch</strong> (continuity, polarity, tight clips?), <strong>(4) Motor</strong> (spins free uncoupled?), <strong>(5) Gears</strong> (binding or skipping?), <strong>(6) Axles & wheels</strong> (rubbing chassis or slipping?), <strong>(7) Track</strong> (bumps, debris, wind). Log reference sunlight readings before every trial so Tuesday vs Thursday runs stay honest!'
    },
    workedExample: 'Baseline Test Plan: Course = 5.0 m smooth hall floor. Light = outdoor direct sun (ref Voc = 5.9 V, Isc = 310 mA) between 10:30–10:45. Start = nose behind tape line, hand-held behind bumper until switch ON at "Go". Trials: Run 1 = 4.82 s (1.04 m/s), Run 2 = 5.10 s (0.98 m/s), Run 3 = 4.91 s (1.02 m/s). Mean = 4.94 s, Mean speed = 1.01 m/s, Range = 0.28 s.',
    independentApplication: 'Complete the Mini-Scrutineering self-check, request HUMAN Coach Safety Approval (Stage 6 gate), and ONLY after approval conduct ≥ 3 standing-start baseline trials in Test & Data Notebook. Log one fault or variability note.',
    foundationScaffold: 'Use one teammate to release the car and the same teammate to operate the stopwatch for all 3 baseline runs to reduce human timing error.',
    advancedExtension: 'Calculate reaction-time uncertainty (±0.2 s) and distance uncertainty (±0.02 m), propagate them to baseline speed uncertainty, and compare measured baseline speed with your Stage 3 predicted speed (% difference + physical causes).',
    misconceptions: [
      '"Testing just once gives our true speed." → False. A single trial hides gusts, uneven push starts, and stopwatch error. Always take ≥ 3 trials.',
      '"Spark AI can pass our safety check if we tell it our wires are tidy." → False. Physical safety certification MUST be done in person by a qualified adult.',
      '"A slight push at launch helps show the car’s potential." → False. Pushing invalidates fair solar-only testing—always use a repeatable standing start.'
    ],
    successCriteria: [
      'Mini-Scrutineering checklist complete AND signed off by a human coach BEFORE powered testing.',
      'Repeatable test plan with fixed distance, surface, start rule, and light condition logged.',
      '≥ 3 baseline trials recorded in Test & Data Notebook (Measured or clearly labelled Simulated) + fault diagnosis log.'
    ],
    submissionTemplate: 'Inspection Gate: [Approved by Coach Name / Date] | Course (m & surface) | Light Reference (V / mA or condition) | 3+ Trial Times (s) | Mean Speed (m/s) & Range | Fault Diagnosis / Variability Note',
    approvalGate: SOLAR_MOTION_APPROVAL_GATES[1],
    competencies: ['ctps-03', 'ctps-12', 'sdl-03', 'sea-12'],
    stretchCompetencies: ['ctps-02', 'sea-03'],
    sessions: [
      {
        sessionNumber: 11,
        week: 6,
        title: 'Session 6A: Classroom Mini-Scrutineering & Test Plan',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Inspect vehicle against classroom safety stations and secure human coach safety approval before powered runs.',
        activities: [
          '0–20 min: Review classroom Mini-Scrutineering packet (envelope, low-voltage rating, insulation, polarity, switch, sharp edges, rotating guards, heat safety).',
          '20–50 min: Peer pre-inspection swap: check another team’s car (unpowered) and log any items needing repair.',
          '50–70 min: Fix inspection findings and write formal repeatable test plan (course, start, timing, light check).',
          '70–90 min: HUMAN Coach Stage 6 Safety Gate sign-off per team. Cars failing inspection remain in repair bay until re-checked.'
        ],
        evidenceToCollect: { kind: 'note', prompt: 'Completed Mini-Scrutineering checklist with human coach sign-off and test plan.', targetCompetencies: ['sea-12', 'sdl-03'] },
        reflectionPrompt: 'Which inspection check caught something you would not have noticed on your own?',
        teacherTips: 'MANDATORY HUMAN GATE: Physically check panel/motor ratings, wiring, kill switch, sharp edges, and heat precautions before permitting powered runs.'
      },
      {
        sessionNumber: 12,
        week: 6,
        title: 'Session 6B: Repeatable Baseline Runs & Fault Diagnosis',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Run ≥ 3 repeatable baseline trials (coach-approved cars only) and diagnose faults systematically.',
        activities: [
          '0–10 min: Verify outdoor heat/hydration safety or indoor lamp clamp stability; measure reference panel reading.',
          '10–55 min: Run ≥ 3 standing-start trials on the 5–10 m lane; enter distance, time, mass, V, I, and conditions into Test & Data Notebook.',
          '55–75 min: Compare measured baseline speed against Stage 3 prediction; run systematic fault diagnosis for stalls, drift, or scatter.',
          '75–90 min: Log baseline mean/range/stdDev, attach notebook snapshot, and identify the #1 performance limitation for Stage 7.'
        ],
        evidenceToCollect: { kind: 'data', prompt: 'Baseline dataset (≥ 3 trials), summary stats, and fault diagnosis entry.', targetCompetencies: ['ctps-03', 'ctps-12'] },
        reflectionPrompt: 'What was the single biggest gap between your Stage 3 prediction and your measured baseline speed?',
        teacherTips: 'If weather blocks sunlight, switch to the supervised halogen lamp OR clearly flag notebook entries as Simulated (Model) until sun returns.'
      }
    ],
    quiz: [
      { id: 'sm-q6-1', prompt: 'When MUST Stage 6 human safety inspection approval happen?', options: ['After the final race', 'Before ANY powered testing on the track', 'Only if the car crashes'], answers: [1], explanation: 'Safety inspection (mini-scrutineering) always precedes powered testing.' },
      { id: 'sm-q6-2', prompt: 'Your car stalls on launch after your baseline run. What is the best first diagnostic step?', options: ['Rebuild the entire car from scratch', 'Check systematically along the energy chain (light → panel → switch/wires → motor → gears → wheels)', 'Push the car harder'], answers: [1], explanation: 'Systematic observation isolates the actual fault without wasting effort or masking causes.' }
    ],
    coachCue: 'Total Stage 6 time: 180 min. HARD GATE: No powered testing without adult safety sign-off. Require outdoor heat breaks & hydration when outside.'
  },
  {
    id: 'stage-7-improve-evidence',
    stageNumber: 7,
    week: 7,
    portfolioPhaseId: 'test',
    title: 'Stage 7: Improve using evidence',
    strap: 'Week 7 · Single-Variable Iteration & Trade-Offs',
    learningGoal: 'Identify the main performance limitation, change ONE variable at a time, re-test under matched conditions, update drawings, and evaluate trade-offs.',
    missionIntro: 'Real engineering happens in Version 2! If you change wheels, gears, mass, AND panel angle all at once, nobody knows what helped. Pick your #1 bottleneck from Stage 6, change just ONE variable, and prove whether the data really improved.',
    whatYouWillLearn: [
      'Why changing one independent variable at a time isolates cause and effect.',
      'How to compute mean, range, standard deviation, and percentage improvement vs baseline.',
      'How to check whether an apparent improvement is larger than trial-to-trial scatter or sunlight drift.',
      'How to update drawing revisions and articulate engineering trade-offs honestly.'
    ],
    materials: [
      'Stage 6 baseline car & logged baseline dataset (same course, matched light condition).',
      'Optional swappable parts: alternate gear ratio, bearings/bushings, lighter deck cutout, panel tilt wedge.',
      'Test & Data Notebook, Engineering Drawing Workspace (Rev D), and Data Analyst AI mode.'
    ],
    miniLesson: {
      title: 'Percentage Improvement & Signal vs Noise',
      body: '<code>% Improvement (speed) = ((v_new − v_baseline) / v_baseline) × 100%</code>. Be careful: faster time means SMALLER seconds, so for time: <code>((t_baseline − t_new) / t_baseline) × 100%</code>. Always check trial spread! If your baseline speeds were 0.90, 1.00, 1.10 m/s (range 0.20 m/s) and your new mean is 1.04 m/s, that +4% "gain" sits inside your measurement noise—you cannot claim proof yet.'
    },
    workedExample: 'Stage 6 showed tight axle rubbing (limit #1). Single variable changed: replaced plastic straw axles with brass bushings (mass +4 g). Paired heat under identical halogen light: Baseline mean speed = 0.80 m/s (range 0.05 m/s). Improved mean speed = 0.98 m/s (range 0.04 m/s). Improvement = (0.98 − 0.80) / 0.80 × 100% = +22.5% — over 3× larger than trial spread! Trade-off: +4 g mass and +35 THB cost.',
    independentApplication: 'Select ONE variable to modify, state your hypothesis + predicted % change, execute the modification, update Drawing Revision History (Rev D), re-run ≥ 3 matched trials, and compute % improvement plus trade-off explanation.',
    foundationScaffold: 'Pick from one clear variable card: (A) Panel angle, (B) Gear ratio swap, (C) Remove extra mass, or (D) Reduce axle rubbing. Keep every other part taped in the same spot.',
    advancedExtension: 'Calculate combined uncertainty (e.g., standard error or half-range) for both baseline and improved means, plot overlapping/non-overlapping error intervals, and evaluate whether sunlight drift could explain the difference.',
    misconceptions: [
      '"Changing three upgrades at once shows faster engineering." → False. Multi-variable changes destroy causal evidence—one change might have helped while another hurt!',
      '"A 2% faster mean always proves our design improved." → False. If trial scatter is ±6%, a 2% difference is indistinguishable from random variation.',
      '"A failed experiment hurts our grade." → False. Honest evidence showing a change made speed worse—and why—earns full credit for scientific reasoning.'
    ],
    successCriteria: [
      'Single independent variable clearly named and documented before re-testing.',
      '≥ 3 improved trials recorded under matched surface/sunlight conditions (measured separate from simulated).',
      'Updated drawing revision log + percentage improvement calculation + trade-off statement.'
    ],
    submissionTemplate: 'Variable Changed (ONE only): [...] | Hypothesis: [...] | Baseline Mean & Spread (m/s) | Improved Mean & Spread (m/s) | % Improvement | Light Match Check | Drawing Rev Updated: [Rev D] | Trade-off Accepted',
    competencies: ['ctps-02', 'ctps-03', 'ct-12', 'sdl-09'],
    stretchCompetencies: ['ctps-06', 'ctps-10'],
    sessions: [
      {
        sessionNumber: 13,
        week: 7,
        title: 'Session 7A: Hypothesis, Single Modification & Drawing Update',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Choose the #1 bottleneck, implement one controlled design modification, and update drawing revisions.',
        activities: [
          '0–15 min: Review Stage 6 baseline data and pick the single highest-impact limitation.',
          '15–30 min: Write testable hypothesis predicting direction and size of change; check with Data Analyst AI.',
          '30–70 min: Implement ONLY that single modification safely (keep coach informed if wiring or structure changes—re-check safety!).',
          '70–85 min: Update Engineering Drawing Workspace revision history (e.g. Rev C → Rev D) and BOM if parts changed.',
          '85–90 min: Confirm vehicle passes quick pre-run safety re-check.'
        ],
        evidenceToCollect: { kind: 'prototype', prompt: 'Hypothesis statement, single-variable change photo, and updated Rev D drawing log.', targetCompetencies: ['ct-12', 'sdl-09'] },
        reflectionPrompt: 'Why was it hard NOT to change two things at once today?',
        teacherTips: 'Any structural or electrical modification requires a quick human safety re-check before Stage 7B runs.'
      },
      {
        sessionNumber: 14,
        week: 7,
        title: 'Session 7B: Matched Re-Testing & Trade-Off Analysis',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Collect ≥ 3 matched improved trials, compare against baseline quantitatively, and justify trade-offs.',
        activities: [
          '0–10 min: Record reference panel light reading; confirm identical lane and start procedure.',
          '10–45 min: Execute ≥ 3 improved trials (and optional back-to-back baseline check if sun shifted); enter rows in Test & Data Notebook.',
          '45–65 min: Inspect baseline-vs-improved chart, mean, range, standard deviation, and % improvement.',
          '65–80 min: Write honest trade-off conclusion (did improvement beat scatter? what cost/mass/reliability changed?).',
          '80–90 min: Attach notebook comparison snapshot & complete "Explain your decision" checkpoint.'
        ],
        evidenceToCollect: { kind: 'data', prompt: 'Before-and-after dataset (≥ 3 + ≥ 3 trials), comparison graph, and trade-off analysis.', targetCompetencies: ['ctps-02', 'ctps-03'] },
        reflectionPrompt: 'Does your evidence prove a real improvement beyond trial scatter—why or why not?',
        teacherTips: 'Celebrate teams that discover their hypothesis failed and explain the physics clearly!'
      }
    ],
    quiz: [
      { id: 'sm-q7-1', prompt: 'Mean speed increased from 0.80 m/s to 1.00 m/s. What is the percentage improvement?', options: ['+20%', '+25%', '+0.20%', '+125%'], answers: [1], explanation: '(1.00 − 0.80) / 0.80 × 100% = 0.20 / 0.80 × 100% = +25%.' },
      { id: 'sm-q7-2', prompt: 'Which change makes it impossible to know what actually helped performance?', options: ['Keeping the course length identical', 'Swapping gears, wheels, AND panel angle all before one test batch', 'Measuring reference light before each heat'], answers: [1], explanation: 'Changing multiple variables simultaneously confounds cause and effect.' }
    ],
    coachCue: 'Total Stage 7 time: 180 min. Re-verify safety after any electrical/structural change. Completion: 1-variable change, ≥ 3 matched trials, Rev D, % improvement, trade-offs.'
  },
  {
    id: 'stage-8-demonstrate-defend',
    stageNumber: 8,
    week: 8,
    portfolioPhaseId: 'share',
    title: 'Stage 8: Demonstrate and defend',
    strap: 'Week 8 · Classroom Challenge, Portfolio & Oral Defence',
    learningGoal: 'Run the final classroom solar challenge, present the engineering portfolio, and individually defend how the car works and why design decisions improved performance.',
    missionIntro: 'Showtime! Today you race cleanly under classroom rules, share your full engineering story (failures included!), and defend your decisions so anyone in the room sees you truly understand every bolt, circuit, and calculation.',
    whatYouWillLearn: [
      'How to communicate engineering evidence clearly: question → model → build → inspection → iteration → limits.',
      'How to present measured vs simulated data transparently without over-claiming.',
      'How to answer technical oral-defence questions individually and reflect honestly on teamwork and growth.'
    ],
    materials: [
      'Safety-approved final car (with spare tape/fasteners/driver in pit kit) OR labelled simulation showcase deck if sim-first.',
      'Complete Design Review & Portfolio dossier (drawings, calculations, BOM, inspection record, test notebook, AI assistance summaries, coach feedback).',
      'Presentation Coach AI mode for rehearsal.'
    ],
    miniLesson: {
      title: 'The 3-Minute Evidence-First Defence',
      body: 'Great engineers don’t just say "our car was fast." Structure your pitch in 4 beats: <strong>(1) Problem & Rules (20 s)</strong> — driving question & key constraint. <strong>(2) Prediction vs Build (50 s)</strong> — Stage 2/3 science & maths choice + drawing revision. <strong>(3) Proof of Improvement (60 s)</strong> — Stage 6 inspection & Stage 7 baseline vs improved graph (honest units & light note). <strong>(4) Trade-off & Limit (50 s)</strong> — what still limits performance and one next test you would run.'
    },
    workedExample: 'Strong oral defence answer: "We kept the 3:1 gear ratio because at 1.2 W effective solar power, a 2:1 ratio stalled on rough tarmac during Stage 6 trials. Changing to brass bushings reduced friction and lifted mean speed by +22.5%—well outside our ±3% trial scatter—even though mass rose 4 g."',
    independentApplication: 'Deliver your team presentation AND complete your individual 2-minute oral defence explaining one science concept, one math calculation, and one mechanical decision without reading from AI notes.',
    foundationScaffold: 'Use the 4-card cue sheet (1. Our Goal, 2. Our Prediction, 3. Our Change & Graph, 4. One Thing We Learned) during oral defence.',
    advancedExtension: 'Include a critical appendix evaluating system efficiency end-to-end (irradiance → electrical → mechanical → kinetic), measurement uncertainty impact on final rankings, and how the team would adapt the approach to a separate future full-size safety-engineered program.',
    misconceptions: [
      '"If our car wins the race, we automatically get 4/4 on the rubric." → False. The rubric evaluates science, maths, drawing, mechanics, iteration, collaboration, and communication—not speed alone.',
      '"One person can answer all oral-defence questions for the team." → False. Every individual learner must demonstrate understanding personally.'
    ],
    successCriteria: [
      'Final classroom challenge completed reliably (or clearly labelled simulation showcase).',
      'Exported/saved portfolio dossier includes drawings, calculations, THB BOM, inspection record, measured vs simulated tables, and AI assistance summaries.',
      'Individual oral defence and honest reflection completed.'
    ],
    submissionTemplate: 'Final Run Record (3 trials, light ref, reliability pass/fail) | Portfolio Dossier Export | 3-min Team Pitch Outline | Individual Defence Notes (1 science, 1 math, 1 mechanical) | Final Reflection',
    competencies: ['ec-01', 'ec-04', 'ec-11', 'sdl-04'],
    stretchCompetencies: ['ec-02', 'ec-12'],
    sessions: [
      {
        sessionNumber: 15,
        week: 8,
        title: 'Session 8A: Final Classroom Challenge & Reliability Heats',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Run safe, fair final challenge heats under paired sunlight/lamp conditions and log official classroom results.',
        activities: [
          '0–15 min: Final safety spot-check and reference panel reading; review classroom track etiquette and heat protection.',
          '15–65 min: Run paired reliability and speed heats (3 consecutive runs per car; record raw times, mean, light ref, and reliability).',
          '65–85 min: Rehearse 3-minute team presentation + individual oral defence questions with Presentation Coach AI.',
          '85–90 min: Export final Portfolio Dossier checklist.'
        ],
        evidenceToCollect: { kind: 'data', prompt: 'Final classroom challenge run record and reliability result.', targetCompetencies: ['ec-04', 'sdl-04'] },
        reflectionPrompt: 'How reliably did your car perform under challenge conditions compared with practice?',
        teacherTips: 'Pair heats closely in time so cloud shifts don’t penalise one team unfairly. Remind audience that full-size racing is a separate future program.'
      },
      {
        sessionNumber: 16,
        week: 8,
        title: 'Session 8B: Engineering Portfolio Showcase & Oral Defence',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Present the engineering portfolio, complete individual oral defence, and write final reflection.',
        activities: [
          '0–50 min: Team presentations (3 min pitch + 2 min Q&A) and individual oral defence spot-questions across every learner.',
          '50–70 min: Gallery walk — peer feedback notes focusing on evidence quality and honest trade-offs.',
          '70–85 min: Complete final individual reflection & self-assessment against the 7-criterion rubric.',
          '85–90 min: Celebrate learning milestones and review coach-awarded evidence badges.'
        ],
        evidenceToCollect: { kind: 'reflection', prompt: 'Team presentation, individual oral defence record, exported portfolio dossier, and final reflection.', targetCompetencies: ['ec-01', 'ec-11', 'sdl-04'] },
        reflectionPrompt: 'What is the single strongest piece of evidence proving your team’s design decision improved performance, and what would you test next?',
        teacherTips: 'Award coach-verified badges (Technical Designer, Mechanical Builder, Safety Inspector, Race Defender) only on demonstrated rubric evidence.'
      }
    ],
    quiz: [
      { id: 'sm-q8-1', prompt: 'What earns the highest score on the Solar Motion rubric?', options: ['Fastest car even without measurements or drawings', 'Clear, justified improvements backed by reliable data, safety, and honest understanding', 'Copying a design without testing it'], answers: [1], explanation: 'Speed never dominates assessment; justified engineering evidence, reliability, and individual understanding do.' },
      { id: 'sm-q8-2', prompt: 'What should a strong oral defence say about simulation data?', options: ['Pretend it came from a real stopwatch', 'Label it clearly as a model and explain its assumptions and limits', 'Delete it before presenting'], answers: [1], explanation: 'Transparency between model predictions and physical measurements is core scientific integrity.' }
    ],
    coachCue: 'Total Stage 8 time: 180 min. Ensure every individual (including solo learners) answers oral defence prompts independently.'
  }
];

export const SOLAR_MOTION_PROGRAM = {
  id: SOLAR_MOTION_PROGRAM_ID,
  slug: SOLAR_MOTION_PROGRAM_ID,
  title: 'SOLAR MOTION: Design, Build and Race a Solar Car',
  subtitle: 'Full-size single-passenger solar car engineering · Foundation (11–14) & Advanced (15–18)',
  introduction:
    'In teams of 4–5 (with rotating roles), learners work toward building a real full-size, single-passenger solar car—starting with safe sub-scale solar and drivetrain labs to validate physics, then advancing through CAD/electrical blueprints, mandatory engineering design review, multi-station scrutineering, and supervised closed-track testing. Inspired by public Solar Car Challenge practices (not affiliated).',
  drivingQuestion: SOLAR_MOTION_DRIVING_QUESTION,
  theme: 'Solar Engineering & Sustainable Mobility',
  category: 'Engineering & Energy',
  tone: 'amber',
  status: 'published',
  visibility: 'centre',
  source: 'library',
  authorId: 'system-library-draft',
  frameworkId: 'welearn-dt',
  frameworkVersion: 1,
  ageBand: '11-18',
  targetAgeRange: 'Ages 11–18 (Foundation 11–14 & Advanced 15–18)',
  durationWeeks: 8,
  totalSessions: 16,
  tags: ['solar', 'solar-car', 'energy', 'physics', 'mathematics', 'engineering-drawing', 'mechanical', 'pbl', 'draft'],
  impact: {
    people: 'Builds confident, evidence-driven young engineers who inspect safety carefully, collaborate fairly, and explain design trade-offs clearly.',
    environment: 'Explores clean photovoltaic energy conversion, material mass/efficiency trade-offs, and durable maintainable design over single-use waste.'
  },
  realProblem: {
    summary: SOLAR_MOTION_DRIVING_QUESTION,
    peopleImpact: 'Prepares learners to safely engineer, inspect, and build a real single-passenger solar vehicle with transparent engineering evidence.',
    environmentalImpact: 'Connects renewable solar power limits, rolling losses, and material lifecycle choices to everyday mobility.'
  },
  measurableImpactCriteria: [
    { id: 'mic-power', metric: 'Controlled PV Output', target: '≥ 3 angle/shading readings w/ constants named', verificationMethod: 'Solar & Circuit Lab snapshot' },
    { id: 'mic-reliability', metric: 'Mechanical Reliability', target: '3 consecutive 5–10 m runs, 0 detached parts', verificationMethod: 'Stage 8 heat log' },
    { id: 'mic-iteration', metric: 'Evidence-Based Improvement', target: '1-variable change compared vs baseline (≥ 3 + ≥ 3 trials)', verificationMethod: 'Test & Data Notebook % improvement' },
    { id: 'mic-safety', metric: 'Safety & Design Gates', target: '100% pass of Stage 4 & Stage 6 human coach gates', verificationMethod: 'Signed Design Review & Portfolio' }
  ],
  referenceSources: SOLAR_MOTION_REFERENCE_SOURCES,
  classroomRules: SOLAR_MOTION_REFERENCE_SOURCES.classroomChallengeRules,
  pathways: SOLAR_MOTION_PATHWAYS,
  teamRoles: SOLAR_MOTION_TEAM_ROLES,
  soloLearnerPolicy: SOLAR_MOTION_SOLO_LEARNER_POLICY,
  approvalGates: SOLAR_MOTION_APPROVAL_GATES,
  standardsAlignment: SOLAR_MOTION_STANDARDS_PROPOSED,
  rubric: SOLAR_MOTION_RUBRIC,
  objectiveMap: SOLAR_MOTION_OBJECTIVE_MAP,
  materialsAndKit: {
    microcontrollers: ['None required by default (pure solar-to-DC-motor model keeps focus on physics, maths, drawing, and mechanics).'],
    sensorsAndActuators: [
      'Coach-approved low-voltage solar panel (default ≤ 6 V, ≤ 5 W nominal, direct-solar only — NO student-built battery packs).',
      'Matching low-voltage brushed DC motor with datasheet RPM.',
      'SPST toggle/slide kill switch, insulated test leads, digital multimeter (V and mA ranges).'
    ],
    fabricationMaterials: [
      'Lightweight chassis stock (corrugated polypropylene / birch ply / balsa / approved PLA).',
      'Steel axles (e.g., Ø3 mm), brass bushings or low-friction bearings, wheels with rubber traction rings.',
      'Spur gear set (e.g., 10–12T driver pinion + 24T/36T/48T driven gears) OR belt/pulley set, fasteners, zip ties, tape, shims.',
      'Optional supervised halogen test lamp (fixed clamp distance) + protractor + opaque shading cards.'
    ],
    softwareAndTools: [
      'SPARK Solar & Circuit Lab, Drivetrain Calculator, Engineering Drawing Workspace, Test & Data Notebook, Parts & Budget Planner (THB), Design Review & Portfolio.',
      'Existing SPARK 3D Tinker Studio (#/tinker) with Solar Car Kits & orthographic blueprint viewer.',
      'Optional external reference: Siemens Solid Edge academic grant (verify school licensing separately; free fallback works with zero paid services).'
    ]
  },
  teacherGuidance: {
    safetyProtocol: [
      'Sub-scale benchtop calibration labs (Stages 2–3) stay low-voltage (≤ 6 V / ≤ 5 W) before advancing to the supervised full-size single-passenger solar car build.',
      'Mandatory human Stage 4 Design Approval before full-size fabrication and human Stage 6 Full Scrutineering Safety Approval (roll cage, brakes, steering, harness, battery isolation, dual kill switches) before any powered or driver testing.',
      'Cutting tools & drilling: safety glasses, cutting mats, clamped workpieces, one supervised adult station.',
      'Soldering (optional; crimped/screw terminals preferred): adult supervision, fume extraction, brass tip cleaner, heat-proof mat.',
      'Rotating parts: tie back hair/loose clothing/lanyards; keep fingers clear of spinning gears/wheels during bench checks.',
      'Short-circuit & hot surfaces: insulate exposed leads, verify switch OFF during wiring, let hot halogen lamps cool completely before moving.',
      'Outdoor heat: shade breaks, drinking water, sun protection, and max 20 min direct sun exposure blocks.',
      'Any full-size single-passenger solar vehicle test requires qualified engineering oversight, closed-course spotters, roll protection, working brakes, and fire/first-aid readiness.'
    ],
    pedagogicalScaffolding: [
      'Accessibility: one clear next action per mission step, short readable blocks, visual SVG diagrams with paired tables, predictable 8-week progress bar.',
      'Optional read-aloud audio instructions (text-to-speech) built into toolkit headers, plus flexible evidence formats (photo, link, table, concise note, oral defence).',
      'Core Pathway first; stretch math/engineering tasks tucked behind Advanced (15–18) toggle so Foundation learners are never overwhelmed.'
    ],
    aiEthicsRules: [
      'Use SPARK’s 8 context-aware assistant modes (Inquiry Coach through Presentation Coach) to predict first and get progressive hints.',
      'AI must NEVER invent measurements, claim to inspect unseen physical work, certify safety, or grant coach approval.',
      'Only concise, student-visible assistance summaries and cited sources are saved—no hidden model reasoning.',
      'Every stage includes an "Explain your decision" checkpoint owned by the learner.'
    ],
    differentiationNotes: [
      'Foundation (ages 11–14): guided unit conversions, fill-in criterion frames, visual starter kits, simple spur/direct drive, sentence starters.',
      'Advanced (ages 15–18): V–I MPP curve, force balance, wheel torque, overall efficiency η, uncertainty propagation, and formal revision/BOM comparison.'
    ]
  },
  assumptions: [
    {
      id: 'sm-kit-spec',
      domain: 'Approved Solar Kit & Budget',
      assumption: 'Assumes school confirms exact low-voltage panel rating (≤ 6 V / ≤ 5 W), motor RPM datasheet, gear tooth options, and THB budget cap before Stage 1.',
      confirmation: { status: 'needs_owner_confirmation', ownerVerificationNeeded: 'Confirm kit model, voltage/current rating, and THB cap with school STEM lead.' }
    },
    {
      id: 'sm-course-space',
      domain: 'Test Course & Lighting',
      assumption: 'Assumes access to a flat 5–10 m straight indoor/outdoor lane and either reliable midday sun or a supervised halogen test lamp.',
      confirmation: { status: 'needs_owner_confirmation', ownerVerificationNeeded: 'Confirm test lane location, timing gear, and heat/shade plan.' }
    },
    {
      id: 'sm-curriculum-codes',
      domain: 'Standards Alignment',
      assumption: 'NGSS and CCSS Mathematics codes are proposed alignments only. Zero Edmentum or Mastery IDs are attached.',
      confirmation: { status: 'needs_owner_confirmation', ownerVerificationNeeded: 'Curriculum lead to confirm final school standard mappings before publishing.' }
    },
    {
      id: 'sm-safety-officer',
      domain: 'Stage 4 & Stage 6 Human Gate Owners',
      assumption: 'Requires named qualified adult(s) assigned to sign off Stage 4 Design Approval and Stage 6 Mini-Scrutineering Safety Approval.',
      confirmation: { status: 'needs_owner_confirmation', ownerVerificationNeeded: 'Assign named coach/lab safety reviewer before student cohort begins.' }
    }
  ],
  phases: RAW_STAGES.map((st) => ({
    id: st.id,
    phaseId: st.id,
    portfolioPhaseId: st.portfolioPhaseId,
    stageNumber: st.stageNumber,
    stageName: st.title,
    title: st.title,
    strap: st.strap,
    weeks: [st.week, st.week],
    goal: st.learningGoal,
    learningGoal: st.learningGoal,
    tasks: st.sessions.flatMap((s) => s.activities.map((a) => `S${s.sessionNumber}: ${a}`)),
    evidence: [st.submissionTemplate],
    deliverables: [st.submissionTemplate],
    aiPromptStarters: getSolarMotionModeForStage(st.stageNumber).starterPrompts,
    competencies: st.competencies,
    stretchCompetencies: st.stretchCompetencies,
    coachCue: st.coachCue,
    quiz: st.quiz,
    approvalGate: st.approvalGate || null,
    ...(st.labFirst ? { labFirst: st.labFirst } : {}),
    contentBlocks: buildStageContentBlocks(st),
    sessions: st.sessions.map((s) => ({ ...s, phaseId: st.id }))
  })),
  identity: {
    icon: 'Sun',
    tone: 'amber',
    short: 'Solar Motion'
  },
  defaultCoverUrl: solarMotionHeroWebp,
  defaultCoverPosition: '77% 50%', // keeps the whole car in the tall poster
  issues: [],
  createdAt: 1798362000000,
  updatedAt: 1798362000000,
  publishedAt: 1798448400000
};

/**
 * PblUnitSchema-compatible draft object for Coach PBL Studio import/editing.
 */
export const SOLAR_MOTION_UNIT = {
  id: SOLAR_MOTION_PROGRAM_ID,
  unitTitle: SOLAR_MOTION_PROGRAM.title,
  subtitle: SOLAR_MOTION_PROGRAM.subtitle,
  introduction: SOLAR_MOTION_PROGRAM.introduction,
  category: SOLAR_MOTION_PROGRAM.category,
  tags: SOLAR_MOTION_PROGRAM.tags,
  tone: SOLAR_MOTION_PROGRAM.tone,
  theme: SOLAR_MOTION_PROGRAM.theme,
  drivingQuestion: SOLAR_MOTION_PROGRAM.drivingQuestion,
  unitType: 'pbl_unit',
  programme: 'WLS',
  duration: '8 weeks (16 × 90 min)',
  language: 'en-GB',
  realProblem: SOLAR_MOTION_PROGRAM.realProblem,
  targetLearner: {
    id: 'universal-all',
    name: 'All Learners (Foundation 11–14 & Advanced 15–18)',
    learningNeeds: 'Flexible pacing, optional read-aloud audio instructions, visual diagrams, core + stretch differentiation.',
    consumingPassions: 'Vehicles, renewable energy, racing, building, data science.',
    appliedAccommodations: ['One clear next action', 'Optional read-aloud instructions', 'Simulation-first fallback', 'Flexible evidence formats']
  },
  makerSpaceSpecs: [
    { toolType: 'Low-Voltage Solar Bench', specs: '≤ 6 V / ≤ 5 W direct-solar panel, DC motor, switch, multimeter', safetyGuidelines: 'No student-built battery packs. Verify ratings and polarity before powered test.' },
    { toolType: 'Hand Tools & Assembly', specs: 'Rulers, set square, cutting mats, approved lightweight chassis stock', safetyGuidelines: 'Safety glasses, adult supervision for cutting/drilling/soldering, keep clear of rotating parts.' }
  ],
  coachCues: {
    leadCoach: 'Assigned STEM Coach',
    initiationCue: 'Anchor Week 1 in the driving question and clear separation between official rules and classroom kit limits.',
    frustrationDeescalationCue: 'Use Stage 6 systematic energy-chain fault tracing and celebrate documented failure iterations.',
    midCheckCue: 'Enforce mandatory Stage 4 Design Approval and Stage 6 Human Safety Inspection.',
    showcaseCue: 'Ensure every learner delivers an individual oral defence citing honest measured vs simulated evidence.'
  },
  competencies: [...new Set(RAW_STAGES.flatMap((s) => s.competencies))].map((id) => ({ framework: 'welearn', id })),
  milestones: RAW_STAGES.map((st) => ({
    id: `ms-${st.stageNumber}-solar-motion`,
    stageNumber: st.stageNumber,
    stageName: st.title,
    title: st.title,
    week: st.week,
    durationMin: 180,
    learningGoal: st.learningGoal,
    activities: st.sessions.flatMap((s) => s.activities),
    makerSpaceTools: ['Solar & Circuit Lab', 'Drivetrain Calculator', 'Engineering Drawing Workspace', 'Test & Data Notebook', 'Parts & Budget Planner', 'Design Review & Portfolio'],
    evidencePrompt: st.submissionTemplate,
    allowedSubmissions: ['photo', 'data', 'prototype', 'note', 'video'],
    coachCue: st.coachCue,
    competencies: st.competencies.map((id) => ({ framework: 'welearn', id })),
    contentBlocks: buildStageContentBlocks(st)
  })),
  sourcesUsed: SOLAR_MOTION_REFERENCE_SOURCES.verifiedOfficial.map((s) => s.url),
  status: 'published',
  publishedAt: 1798448400000
};
