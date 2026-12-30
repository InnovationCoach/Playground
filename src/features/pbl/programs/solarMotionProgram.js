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
        'Documents the multi-station pre-race technical and safety inspection process every car must pass before entering the track, including a Sample Scrutineering Packet and advisor tips. Used here as inspiration for our full multi-station single-passenger scrutineering gate.'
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
    'Electrical power P = V × I assumes steady DC voltage and current; a real BLDC motor load varies sharply at standing-start launch, cushioned by the supervised 48 V LiFePO4 buffer pack.',
    'Open-circuit voltage (Voc) times short-circuit current (Isc) overestimates real panel output; our lab uses a fill-factor estimate FF ≈ 0.70 (typical silicon cells: 0.65–0.75) unless you measure a real loaded V–I curve.',
    'Ideal geometric speed v = (motor RPM under load / gear ratio) × wheel circumference / 60 assumes zero tire slip, constant pack voltage, and steady RPM.',
    'Full-size physics crossover: during slow standing starts (< 5 m/s), rolling resistance (~12 N on high-pressure tires) dominates, whereas at cruise speed (10.6 m/s ≈ 38 km/h), aerodynamic drag (~24 N) exceeds rolling resistance because drag scales with v².',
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
    summary: 'Leads multimeter measurements, circuit sketches, panel angle/shading tests, benchtop ≤ 6 V calibration, and supervised 48 V array/battery isolation & kill-switch checks.'
  },
  {
    id: 'mechanical-engineer',
    title: 'Mechanical engineer',
    rotateWeeks: 'Rotates every 2 weeks',
    summary: 'Leads tubular chassis/roll cage layout, Ackermann steering, dual disc brakes, chain alignment, wheel traction, fasteners, and mechanical reliability checks.'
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
  { id: 'lo-s6', domain: 'Safety & Testing', objective: 'Complete human full-scrutineering inspection, run repeatable closed-track trials, and diagnose faults from observations.', stage: 6, task: 'Stage 6: Full Scrutineering & Track Baseline Trials', evidence: 'Safety record (coach-signed), test plan, 3+ 100 m baseline trials & fault log', rubric: 'testing-iteration' },
  { id: 'lo-s7', domain: 'Data & Iteration', objective: 'Change one variable at a time, calculate mean/spread/% improvement, update drawings, and justify trade-offs.', stage: 7, task: 'Stage 7: Single-Variable Improvement Sprint', evidence: 'Before/after comparison chart, updated revision drawing & trade-off memo', rubric: 'testing-iteration' },
  { id: 'lo-s8', domain: 'Communication & Defence', objective: 'Run the closed-track reliability showcase, present portfolio evidence (separating sim vs measured), and defend decisions orally.', stage: 8, task: 'Stage 8: Closed-Track Showcase & Oral Defence', evidence: 'Final 100 m run & brake record, portfolio dossier, oral defence & individual reflection', rubric: 'collaboration-individual' }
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
      body: 'A <strong>constraint</strong> is a hard limit you cannot break (example: "48 V / 600 W rooftop array + supervised fused LiFePO4 pack + dual kill switches + roll cage + dual independent disc brakes; envelope ≤ 3.5 × 1.5 × 1.3 m"). A <strong>criterion</strong> is a measurable goal you try to optimise (example: "complete 3 consecutive 100 m closed-track runs with mean speed ≥ 7.0 m/s (25.2 km/h) and clean emergency stop"). Always keep three buckets separate: (1) Verified official Solar Car Challenge 2027 Rules (external event, not affiliated), (2) SPARK full-size single-passenger build & safety rules, and (3) Simplified educational models (equations that ignore slip, wind gusts, or passing clouds).'
    },
    workedExample: 'Weak criterion: "Make a fast, cool solar car." Strong measurable criterion: "Single-passenger car completes 3 consecutive 100 m runs on flat closed track in ≥ 600 W/m² sun with mean time ≤ 14.0 s (≥ 7.1 m/s ≈ 25.7 km/h), zero electrical/mechanical faults, and emergency brake stop ≤ 8.0 m from 25 km/h." Constraint: "Fits inside ≤ 3.5 × 1.5 × 1.3 m envelope; estimated BOM ≤ 65,000 THB."',
    independentApplication: 'Write 3 measurable success criteria and 4 hard constraints for your team’s car. Mark each item as either [SPARK Safety Rule] or [Team Target], and include a unit on every number.',
    foundationScaffold: 'Use the fill-in criterion sentence frame: "Our car must travel [distance in m] in under [time in s] on [surface] and stop within [braking distance in m] without [failure mode]." Pick your first team role from the 5 role cards.',
    advancedExtension: 'Include a weighted priority trade-off statement comparing driver safety margin, chassis mass vs roll-cage stiffness, solar power margin, braking distance, and maintainability, explaining why every mass addition in a 150 kg passenger vehicle must earn its structural or safety keep.',
    misconceptions: [
      '"Our car is automatically entered in the official Solar Car Challenge." → False. We are NOT an official Solar Car Challenge qualifier — we build our own supervised full-size single-passenger solar car under SPARK\'s engineering and multi-station scrutineering gates.',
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
        reflectionPrompt: 'Which safety rule (roll cage, dual disc brakes, or dual kill switches) changes your car layout the most, and why?',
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
      { id: 'sm-q1-2', prompt: 'Which statement is a measurable engineering criterion?', options: ['Make the car super cool', 'Use the fastest motor anywhere', 'Mean speed ≥ 7.0 m/s across three 100 m closed-track runs with clean emergency stop', 'Use sunlight'], answers: [2], explanation: 'A measurable criterion specifies a number, unit, and repeatable test condition.' },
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
    missionIntro: 'Sunlight is your fuel tank—but how much usable electrical power does your rooftop array actually deliver? Start with our safe single-module benchtop shade calibration (5.5 V kit/simulator) to see series-cell shading physics first-hand, then scale those calculations to our full-size 48 V / 600 W rooftop array (4 × 150 W, 24 V panels in 2S2P + MPPT + fused 48 V / 20 Ah LiFePO4 pack).',
    whatYouWillLearn: [
      'Energy conversion chain: radiant light energy → electrical energy → kinetic energy (+ thermal & friction losses).',
      'How voltage (V), current (A or mA), power (W = V × I), and energy (J = W × s; Wh = W × h) relate.',
      'Why partial shading collapses series-cell current and why panel angle follows the cosine rule.',
      'How to run a controlled (fair) investigation by changing one variable and holding others constant.'
    ],
    materials: [
      'Safe benchtop calibration panel (5.5 V / 1–2 W kit or simulator) for hands-on shade experiments, digital multimeter, insulated clips.',
      'Full-size reference datasheets: 4 × 150 W (24 V) monocrystalline panels wired 2S2P = 48 V / 600 W, MPPT charge controller, fused 48 V / 20 Ah (960 Wh) LiFePO4 pack.',
      'Protractor/angle card, opaque shading cards (25%, 50%), ruler to fix test distance (supervised indoor lamp or outdoor sun).',
      'Solar & Circuit Lab tool in SPARK (supports both benchtop calibration and full-size 48 V array entries).'
    ],
    miniLesson: {
      title: 'Power (W) vs Energy (Wh), 2S2P Arrays & Voc × Isc Limits',
      body: '<strong>Power</strong> is the rate of transferring energy: <code>P (W) = V (V) × I (A)</code> (1 A = 1,000 mA). <strong>Energy</strong> is power multiplied by time: <code>E (J) = P (W) × t (s)</code> or <code>E (Wh) = P (W) × t (h)</code>. Four 150 W (24 V) rooftop panels wired <strong>2S2P</strong> deliver 48 V × 12.5 A = 600 W steady (600 Wh per hour of peak sun). Open-circuit voltage (Voc) and short-circuit current (Isc) never occur simultaneously; approximate max power uses fill factor: <code>P_max ≈ Voc × Isc × 0.70</code>.'
    },
    workedExample: 'Benchtop-to-full-size scaling: After measuring series shading safely on our 5.5 V lab module, scale to our 48 V / 600 W rooftop array (two parallel strings of 2 × 150 W panels in series = 48.0 V × 12.5 A = 600 W). Over a 60 s closed-track run, E = 600 W × 60 s = 36,000 J = 10.0 Wh (600 Wh per hour). If one series cell on ONE 2S string is shaded, that string drops ~70% (6.25 A → 1.88 A), pulling total array power from 600 W to ~390 W (−35% across 2S2P, or −70% on a single un-bypassed string!).',
    independentApplication: 'First complete the quick benchtop shade experiment above to verify series-cell behaviour. Then enter tilt tests at 0°, 15°, 30°, and 45° (plus one shading test) in the Solar & Circuit Lab, mark Measured vs Simulated honestly, and compute the % power drop for both the benchtop module and a 2S2P 48 V / 600 W array.',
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
    submissionTemplate: 'Data Mode: [Measured / Simulated (Model)] | Light Source: [Full sun / Halogen @ X cm / Model] | Constants Held: [3 items] | Angle Table (deg, V, mA, W) | Shading % loss (module & 2S2P 600 W array) | Energy for 60 s run (J & Wh) | Decision checkpoint',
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
      { id: 'sm-q2-1', prompt: 'A 48 V rooftop solar array delivers 12.5 A at full sun. What is its steady electrical power?', options: ['60 W', '600 W', '3.84 W', '6,000 W'], answers: [1], explanation: 'P = V × I = 48.0 V × 12.5 A = 600 W (four 150 W panels wired 2S2P).' },
      { id: 'sm-q2-2', prompt: 'What is the difference between 600 W and 600 Wh?', options: ['They are identical units', '600 W is power (rate); 600 Wh is total energy (600 W delivered for 1 hour)', '600 Wh is current', '600 W is only for batteries'], answers: [1], explanation: 'Watts measure the rate of energy transfer; Watt-hours measure total energy transferred over time.' },
      { id: 'sm-q2-3', prompt: 'Why can shading just 20% of a series-wired solar string cut power by more than 50%?', options: ['Solar panels only work in pitch dark', 'One shaded cell limits current through the entire series chain', 'Shading reverses gravity'], answers: [1], explanation: 'Cells in series share one current path, so the weakest (shaded) cell bottlenecks the string.' }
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
    missionIntro: 'Guessing sprocket ratios wastes build time and metal. Before cutting or welding your full-size chassis, use mathematics to predict how fast a 48 V / 1,500 W BLDC motor and 20-inch wheels carry a 150 kg car + driver—and see where aerodynamic drag overtakes rolling resistance!',
    whatYouWillLearn: [
      'Speed = distance / time, wheel circumference C = π × d, and ideal travel speed from wheel RPM.',
      'Gear ratio defined unambiguously: Gear Ratio = driven sprocket teeth ÷ driver (motor sprocket) teeth.',
      'Torque–speed trade-offs and the full-size crossover where aerodynamic drag (∝ v²) exceeds rolling resistance at cruise speed.',
      'Advanced: wheel torque τ, force balance, electrical-to-mechanical efficiency η, and uncertainty propagation.'
    ],
    materials: [
      'Tape measure/callipers for 20-inch (Ø508 mm) wheel diameter, sprocket tooth counts, and 48 V BLDC motor datasheet RPM.',
      'Vehicle + driver mass budget (~96 kg unloaded car + ~54 kg driver = 150 kg total target).',
      'Drivetrain Calculator tool in SPARK (pre-loaded with full-size defaults).',
      'Simulation-first alternative: compare 12T:24T, 12T:36T, and 12T:48T chain/sprocket sets inside the calculator.'
    ],
    miniLesson: {
      title: 'Driver vs Driven Sprockets, Full-Size Force Balance & Cruise Power',
      body: 'Always label BOTH sprockets: the <strong>driver sprocket</strong> sits on the BLDC motor shaft; the <strong>driven sprocket</strong> sits on the rear axle. <code>Gear Ratio G = N_driven / N_driver</code>. When G = 3.0:1 (36T ÷ 12T), the rear wheel spins 3× slower than the motor, multiplying torque by ~3× to launch a 150 kg car + driver cleanly from rest. Ideal geometric speed is <code>v = (RPM_motor_loaded / G) × (π × d) / 60</code>. At slow launch speeds rolling resistance dominates—but at 35–40 km/h (10 m/s), <code>F_aero = ½·ρ·C_d·A·v²</code> becomes MORE than double rolling resistance!'
    },
    workedExample: 'Full-size 1-passenger car: 48 V 1,500 W BLDC motor (1,600 RPM no-load, 75% loaded = 1,200 RPM), 12T motor sprocket (driver) → 36T rear axle sprocket (driven) → G = 36 / 12 = 3.0:1. Wheel RPM = 1,200 / 3.0 = 400 RPM. 20-inch wheel (d = 508 mm = 0.508 m) → C = π × 0.508 = 1.596 m. Ideal steady speed v = (400 × 1.596) / 60 = 10.64 m/s (38.3 km/h). Steady 100 m time = 9.40 s (standing start slower due to 150 kg inertia!). Force balance at 10.64 m/s (150 kg = 96 kg car + 54 kg driver, C_rr = 0.008, C_d = 0.35, A = 1.0 m²): F_roll = 11.8 N, F_aero = 24.3 N (F_total = 36.0 N). Mechanical cruise power P_mech = 36.0 × 10.64 ≈ 384 W → ~480 W electrical at 80% overall η, fitting inside our 600 W rooftop array!',
    independentApplication: 'Compare at least TWO sprocket-and-wheel options in the Drivetrain Calculator (e.g., 12T:24T vs 12T:36T vs 12T:48T). Record predicted cruise speed, rolling vs aero drag at 10 m/s, and justify which ratio launches 150 kg safely within our 600 W solar array.',
    foundationScaffold: 'Follow the 4-step strip: (1) Convert mm → m (÷ 1,000), (2) Multiply by π (3.14), (3) Divide motor RPM by gear ratio, (4) Divide by 60 for m/s. Use the Drivetrain Calculator to verify your hand calculation.',
    advancedExtension: 'Calculate total resisting force F_r = C_rr·m·g + ½·ρ·C_d·A·v², solve mechanical power required P = F_r·v, estimate overall efficiency η = P_mech / P_elec, and propagate ±5% RPM and ±2 mm wheel-diameter uncertainty into your predicted speed.',
    misconceptions: [
      '"Bigger wheels always make a solar car faster." → False. Bigger wheels raise top speed per rotation, but reduce thrust force at the contact patch—the 150 kg car can struggle to accelerate or draw excessive current.',
      '"Aerodynamics don\'t matter on a student solar car." → False! At slow launch (3 m/s) rolling resistance dominates, but at 35–40 km/h (10 m/s) on a 150 kg single-passenger car, aerodynamic drag (~24 N) is MORE than double rolling resistance (~12 N) because drag scales with v²!',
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
          '0–15 min: Review Stage 2 solar array power (600 W) and compare to motor/chain losses (~85% BLDC × ~92% chain drive ≈ 78–80% overall).',
          '15–45 min: Test mass changes (±10 kg driver/frame mass), tire rolling resistance (C_rr 0.008 high-pressure vs 0.020 under-inflated tires), and aero fairing C_d in Drivetrain Calculator.',
          '45–70 min: Advanced track computes torque, force balance & uncertainty; Foundation sets clear sprocket ratio + 100 m target time.',
          '70–85 min: Attach Drivetrain Calculator snapshot to portfolio with "Explain your decision" checkpoint.',
          '85–90 min: Quiz check and preview Stage 4 chassis & cockpit sketching.'
        ],
        evidenceToCollect: { kind: 'data', prompt: 'Drivetrain Calculator snapshot with justified design targets and assumption list.', targetCompetencies: ['ctps-02', 'ct-03'] },
        reflectionPrompt: 'At what speed does air drag overtake tire rolling resistance on our 150 kg solar car?',
        teacherTips: 'Watch for confusion between gear ratio G and its reciprocal 1/G—enforce "driven ÷ driver" consistently.'
      }
    ],
    quiz: [
      { id: 'sm-q3-1', prompt: 'A motor pinion (driver) has 10 teeth and the axle gear (driven) has 40 teeth. What is the gear ratio and effect?', options: ['0.25:1 — wheels spin 4× faster', '4.0:1 — wheels spin 4× slower with ~4× torque before losses', '30:1 — wheels stop', '1:1 — no change'], answers: [1], explanation: 'Gear ratio = driven ÷ driver = 40 ÷ 10 = 4:1, trading speed for torque.' },
      { id: 'sm-q3-2', prompt: 'A 20-inch solar car wheel has diameter 508 mm (0.508 m). What is its circumference in metres?', options: ['1.596 m', '159.6 m', '0.798 m', '0.508 m'], answers: [0], explanation: 'd = 0.508 m; C = π × 0.508 ≈ 1.596 m per revolution.' },
      { id: 'sm-q3-3', prompt: 'Why does aerodynamic drag overtake rolling resistance at 35–40 km/h on a full-size 150 kg solar car?', options: ['Rolling resistance disappears above 20 km/h', 'Aerodynamic drag grows with speed squared (v²), overtaking nearly constant tire rolling resistance', 'Tires have zero friction on tarmac'], answers: [1], explanation: 'F_aero = ½·ρ·C_d·A·v² quadruples whenever speed doubles, overtaking ~12 N rolling resistance near 38 km/h.' }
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
    missionIntro: 'A drawing is a promise between engineers. Before any steel/aluminium tube is cut, welded, or ordered, your single-passenger cockpit ergonomics, roll cage, Ackermann steering, dual disc brakes, 48 V isolation schematic, and ฿61,500 est. BOM must be signed off by your coach and engineer at our mandatory Stage 4 Gate!',
    whatYouWillLearn: [
      'How to sketch rapid full-size concepts and score them fairly in a weighted decision matrix.',
      'How to draw aligned Top, Front, and Side 1:10 scale orthographic views (mm on sheet = cm on car) with driver helmet clearance and roll-hoop dimensions.',
      'How to lay out Ackermann steering, dual independent disc brakes, and a 48 V electrical schematic (array → MPPT → fused LiFePO4 → contactor → dual E-stops → controller → motor).',
      'How to draft a full-size THB Bill of Materials (~฿61,500 est. within ฿65,000 cap, ~96 kg unloaded mass) and revision log.'
    ],
    materials: [
      'Graph paper/pencils/rulers for freehand concept, cockpit ergonomics, and 1:10 scale orthographic sketches.',
      'SPARK Engineering Drawing Workspace (1:10 scale orthographic sheet: ≤ 300 × 200 × 150 mm on sheet = ≤ 3.0 × 2.0 × 1.5 m full-size car — NOT production CAD).',
      'SPARK 3D Tinker Studio (#/tinker) with concept Solar Car layout & 3-view blueprint modal.',
      'SPARK Parts & Budget Planner (THB default; ~฿61,500 est. across 8 full-size subsystems, all unverified prices labelled Estimate).'
    ],
    miniLesson: {
      title: '1:10 Scale Orthographic Views, Cockpit Ergonomics & 48 V Isolation',
      body: 'A <strong>1:10 scale orthographic drawing</strong> maps every 100 mm on paper to 1.0 m on the full-size car, aligning Top/Plan, Front, and Side views so fabricators never guess a tube length. Every design MUST reserve <strong>≥ 50 mm helmet clearance</strong> under the roll hoop, <strong>≤ 5 s unaided driver egress</strong>, dual independent disc brakes, and a 48 V power chain: <code>Array → MPPT → Fused LiFePO4 → Contactor → Cockpit & Exterior E-stops → Controller → Motor</code>.'
    },
    workedExample: 'Full-size target envelope: 3,000 mm (L) × 1,400 mm (W) × 1,150 mm (H), drawn on a 1:10 sheet as 300 × 140 × 115 mm. Wheelbase 1,900 mm, track width 1,240 mm, 20-inch (Ø508 mm) wheels with ≥ 35 mm steering lock-to-lock fender clearance. Roll hoop rises 65 mm above seated driver helmet top. Estimated unloaded mass: ~96.0 kg; estimated BOM: ~฿61,500 (within ฿65,000 cap). Revision Rev B: shifted 11 kg battery enclosure forward 180 mm to balance front/rear weight 48/52%.',
    independentApplication: 'Compare 3 full-size vehicle concepts (e.g., tadpole 3-wheel vs stable 4-wheel) in a decision matrix (roll stability, helmet clearance/egress, brake stopping, mass vs stiffness, cost THB). Complete 1:10 orthographic sheets + 48 V schematic + THB BOM, then submit for Stage 4 Engineer & Coach Approval.',
    foundationScaffold: 'Start from a starter Solar Car layout inside 3D Tinker Studio (#/tinker), inspect the auto-generated Top/Side/Front blueprint, and map each 1:10 sheet dimension to metres (× 10) for the full-size car.',
    advancedExtension: 'Include explicit tolerances (±2 mm) on steering knuckle geometry and diagonal frame symmetry, an electrical wiring diagram with AWG wire gauges and 60 A main fuse rating, and a verified local-supplier BOM comparing tubular mild steel vs 6061-T6 aluminium.',
    misconceptions: [
      '"A 2D sketch tool is the same as production CAD." → False. Our Engineering Drawing Workspace is a 1:10 educational drafting aid; full structural/welding CAD (e.g. Solid Edge from official resources) must be checked by a qualified engineer before fabrication.',
      '"Exact 0 mm wheel-arch gaps give the cleanest look." → False. Zero clearance causes tires to rub the frame or canopy when turning, flexing, or carrying a driver.',
      '"AI can approve our Stage 4 drawing so we can start welding." → False. Stage 4 approval is a mandatory human coach and engineer gate.'
    ],
    successCriteria: [
      'Weighted decision matrix comparing ≥ 3 distinct full-size concepts.',
      '1:10 orthographic Top/Front/Side sheets with consistent dimensions, ≥ 50 mm helmet clearance, ≤ 5 s egress plan, dual brakes, and 48 V isolation schematic.',
      '3D Tinker Studio concept layout and THB Bill of Materials (~฿61,500 est., unverified quotes labelled Estimate).',
      'HUMAN Coach & Engineer Design Approval recorded before Stage 5 fabrication begins.'
    ],
    submissionTemplate: 'Selected Concept & Matrix Score | Scale (1:10) & Full-Size Envelope (L×W×H m) | Roll-Hoop Clearance, Egress & Brake Layout | 48 V Schematic Note | Revision History (Rev A/B) | THB BOM Total (Estimated vs Verified) | Gate Status: [Pending Coach / Approved by Coach Name]',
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
        teacherTips: 'Make sure teams include an estimate for fasteners, fuses, wiring, brake cables, and safety gear—small items add up in cost and mass.'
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
        teacherTips: 'MANDATORY GATE: Do not unlock cutting, welding, or parts ordering until you physically verify envelope, roll-cage clearance, dual brakes, 48 V isolation schematic, and THB BOM.'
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
    strap: 'Week 5 · Frame, Steering, Brakes & 48 V Integration',
    learningGoal: 'Fabricate the approved tubular chassis & roll hoop under certified adult supervision, align Ackermann steering and dual disc brakes, integrate the 48 V solar/battery system safely, and log every deviation from Stage 4 drawings.',
    missionIntro: 'Time to turn blueprints into real hardware! All welding and grinding are performed by a certified adult fabricator or under direct qualified engineering supervision. Measure twice, align steering and brakes meticulously, and log every deviation honestly.',
    whatYouWillLearn: [
      'Tubular spaceframe & roll-hoop stiffness vs mass (triangulation, gussets, and certified weld inspection).',
      'Ackermann steering geometry, front wheel toe-in alignment, diagonal frame X-check (±2 mm), and hydraulic/mechanical disc brake setup.',
      'Chain/sprocket alignment, tensioning, protective guards, and 48 V fused battery enclosure with dual red mushroom emergency kill switches.',
      'Why recording build deviations (and updating drawings) matters in engineering.'
    ],
    materials: [
      'Coach- & engineer-approved Stage 4 full-size parts (~96 kg unloaded est. BOM): 25 mm tubular steel/6061-T6 frame & roll hoop, 20-inch (Ø508 mm) wheels + hubs, Ackermann steering knuckles/tie rods, dual independent disc brakes.',
      '48 V / 600 W rooftop array (4 × 150 W panels), MPPT, fused 48 V / 20 Ah LiFePO4 battery enclosure, 1,500 W BLDC motor + controller, chain/sprocket set, guards, cockpit + exterior red mushroom kill switches, 60 A main fuse, AWG 8 cable.',
      'PPE (safety glasses, welding screen/gloves for adult fabricator, ear protection, closed-toe boots), torque wrench, alignment strings, laser/straightedge.',
      'Simulation-first alternative: complete 3D Tinker Studio concept + full step-by-step virtual assembly & torque-check procedure (explicitly labelled SIMULATED — not physical build proof).'
    ],
    miniLesson: {
      title: 'Frame X-Check, Chain Alignment & Dual Kill-Switch Rule',
      body: 'If front and rear axles are not parallel or the steering toes out, tires scrub sideways and waste precious solar watts. Check diagonal X-measurements corner-to-corner on the tubular frame within <strong>±2 mm</strong>. Align the 12T motor and 36T axle sprockets with a straightedge (≤ 1 mm offset) and set chain slack (~10–15 mm mid-span) before tightening guards. Wire <strong>BOTH</strong> cockpit and exterior red mushroom kill switches in series with the main contactor coil so either press kills all power immediately.'
    },
    workedExample: 'During assembly, Team B\'s rear chain rubbed slightly against the inner chain guard, slowing free-wheel spin to 2 s. Instead of bending the frame, they fabricated a +2.0 mm laser-cut aluminium spacer behind the rear sprocket carrier (logged as Deviation D-01, updating Drawing Rev C). Free-wheel spin jumped from 2 s to 14 s with smooth alignment and zero guard rub!',
    independentApplication: 'Under adult/fabricator supervision, assemble frame/roll hoop, steering, dual disc brakes, wheels, BLDC chain drive, guards, rooftop solar panels, fused battery box, and dual E-stops. Perform an unpowered roll & brake push-check, then log ≥ 2 dated photos and every deviation from Stage 4.',
    foundationScaffold: 'Use colour-coded tape and checklist cards to dry-fit brackets and label every bolt torque & wire polarity (+/− red/black) before final tightening.',
    advancedExtension: 'Measure total unpowered coast-down deceleration on flat tarmac to estimate empirical tire rolling resistance C_rr, and compare actual weighed vehicle mass (kg) vs the 96.0 kg BOM prediction (% variance).',
    misconceptions: [
      '"Welding just a few quick tacks without a helmet or supervisor is fine." → False. All welding and grinding require certified adult fabrication or direct qualified engineering supervision and full PPE.',
      '"Tighter chain tension transfers more power." → False. Over-tightened chains overload motor bearings and waste watts; keep ~10–15 mm mid-span slack.',
      '"Deviations from the drawing are cheating." → False. Hiding deviations is dangerous; documenting them in your revision log is professional practice.'
    ],
    successCriteria: [
      'Physical build matches coach/engineer-approved Stage 4 design (or documented deviations logged).',
      'Frame X-check within ±2 mm; steering & dual disc brakes functional; chain aligned with guards; 48 V wiring fused & insulated with dual E-stops.',
      'Dated build log photos, assembly/torque checklist, and Rev C deviation notes attached.'
    ],
    submissionTemplate: 'Build Mode: [Physical Build / Virtual Sim Procedure] | Weighed Mass (kg) vs 96.0 kg Est. | Diagonal X-Check (mm / mm) | Chain/Brake/Steering Check | Deviations Log (D-01, D-02…) | Photo/link references',
    competencies: ['ct-03', 'ct-12', 'lc-01', 'sdl-03'],
    stretchCompetencies: ['ct-10', 'lc-02'],
    sessions: [
      {
        sessionNumber: 9,
        week: 5,
        title: 'Session 5A: Tubular Chassis, Roll Hoop, Steering & Brakes',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Supervise tubular frame & roll-hoop fabrication, verify diagonal X-check, and mount Ackermann steering & dual disc brakes.',
        activities: [
          '0–10 min: Safety briefing — PPE, certified adult welding station boundary, torque wrench & jack-stand rules.',
          '10–40 min: Lay out approved Stage 4 dimensions on tubular stock; adult fabricator welds/tacks frame & roll hoop with ≥ 50 mm helmet clearance check.',
          '40–70 min: Check diagonal X-symmetry (±2 mm), mount hubs/wheels, Ackermann steering knuckles/tie rods, and dual independent disc brake calipers & rotors.',
          '70–85 min: Perform unpowered push & brake-hold check on flat floor; log measurements and photo.',
          '85–90 min: Tidy bay, torque-mark fasteners with paint pen, and note deviations.'
        ],
        evidenceToCollect: { kind: 'media', prompt: 'Frame/steering/brake build photos, diagonal X-check, and deviation entry.', targetCompetencies: ['ct-03', 'sdl-03'] },
        reflectionPrompt: 'How did you keep the tubular frame rigid for a passenger without exceeding the 96 kg unloaded mass target?',
        teacherTips: 'Welding and grinding strictly by certified adult fabricator. Do NOT energize the 48 V drivetrain or seat a driver on track yet—Stage 6 Full Scrutineering comes first.'
      },
      {
        sessionNumber: 10,
        week: 5,
        title: 'Session 5B: BLDC Chain Drive, Solar Array & 48 V Integration',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Install BLDC motor/chain drive with guards, rooftop 48 V solar panels, fused LiFePO4 pack, and dual kill switches.',
        activities: [
          '0–35 min: Mount 1,500 W BLDC motor, align 12T:36T sprockets with straightedge, set 10–15 mm chain slack, and bolt protective chain guard.',
          '35–60 min: Mount 4 × 150 W rooftop panels (2S2P) and secure fused 48 V / 20 Ah LiFePO4 enclosure with strain-relieved AWG 8 cable.',
          '60–80 min: Wire MPPT, contactor, cockpit & exterior red mushroom kill switches, and controller with clear +/− labels. Keep main fuse OUT until Stage 6.',
          '80–90 min: Complete torque/assembly checklist, weigh unloaded car (kg), log deviations in Drawing Workspace, and attach build log.'
        ],
        evidenceToCollect: { kind: 'media', prompt: 'Integrated build photos, assembly checklist, total mass (kg), and updated Rev notes.', targetCompetencies: ['ct-12', 'lc-01'] },
        reflectionPrompt: 'Which subsystem took the most adjustment to match your drawing, and what would you update in Rev C?',
        teacherTips: 'Verify main fuse stays disconnected during wiring and both emergency kill switches are unobstructed and clearly labelled.'
      }
    ],
    quiz: [
      { id: 'sm-q5-1', prompt: 'Why do engineers leave ~10–15 mm mid-span slack and align sprockets with a straightedge?', options: ['So the chain looks loose', 'To prevent binding friction, bearing overload, and thrown chains', 'To increase vehicle mass'], answers: [1], explanation: 'Proper sprocket alignment and slight slack minimise drivetrain losses and mechanical failures.' },
      { id: 'sm-q5-2', prompt: 'If you must add a spacer or modify a bracket during fabrication, what is the right engineering step?', options: ['Hide the change', 'Log the deviation and update your drawing revision history', 'Erase your earlier plan'], answers: [1], explanation: 'Recording build deviations preserves accurate documentation for scrutineering, testing, and Stage 7 iteration.' }
    ],
    coachCue: 'Total Stage 5 time: 180 min. Certified adult welding only. Remember: NO energized drivetrain or driver seating on track before Stage 6 Full Scrutineering approval.'
  },
  {
    id: 'stage-6-inspect-test',
    stageNumber: 6,
    week: 6,
    portfolioPhaseId: 'test',
    title: 'Stage 6: Inspect and test',
    strap: 'Week 6 · Full Multi-Station Scrutineering & 100 m Baseline Trials',
    learningGoal: 'Pass human-signed Full Multi-Station Scrutineering, complete progressive safety runs, execute ≥ 3 timed 100 m baseline trials, and diagnose faults systematically.',
    missionIntro: 'In the real Solar Car Challenge, NO car touches the track until it passes multi-station scrutineering. Today you clear every full-size safety station—roll cage, 4-point harness, ≤ 5 s egress, dual independent brakes, 48 V fuse/isolation, dual kill switches—and ONLY after adult sign-off capture your 100 m baseline speed!',
    whatYouWillLearn: [
      'How multi-station technical inspection verifies structural, braking, steering, electrical, and egress safety before energizing a passenger vehicle.',
      'How progressive track testing works: (1) unoccupied roll/brake test → (2) low-speed supervised driver crawl → (3) ≥ 3 timed 100 m baseline runs.',
      'How to diagnose drivetrain and electrical faults systematically from observations instead of guessing.'
    ],
    materials: [
      'Completed single-passenger vehicle (or clearly labelled simulation plan if equipment unavailable).',
      'Closed flat 100 m test lane with cones/barriers, adult spotters, helmet/closed shoes, Class C/ABC fire extinguisher, stopwatch/timing gates, array voltmeter/ammeter.',
      'Design Review & Portfolio tool (Full Scrutineering checklist + Human Safety Gate) and Test & Data Notebook.'
    ],
    miniLesson: {
      title: 'Systematic Fault Diagnosis & Progressive Track Protocol',
      body: 'Never jump straight to full speed. Follow the 3-step sequence: <strong>(1) Unoccupied unpowered roll & brake test</strong>, <strong>(2) Slow driver crawl & emergency-stop check</strong>, <strong>(3) Timed 100 m runs</strong>. If performance falls short, trace energy in order: <strong>Light → 48 V Array → MPPT/Battery Fuse → Contactor & Dual E-stops → Controller → BLDC Motor → Chain/Sprockets → Wheel Toe-In & Tire Pressure → Track</strong>.'
    },
    workedExample: 'Baseline Test Plan (post-scrutineering): Closed flat 100 m tarmac lane. Sunlight ref: 48.2 V / 11.8 A (~570 W array) at 10:30–10:50. Unoccupied push-brake & slow crawl passed. Timed 100 m runs: Run 1 = 15.8 s (6.33 m/s), Run 2 = 15.4 s (6.49 m/s), Run 3 = 15.7 s (6.37 m/s). Mean time = 15.63 s, Mean speed = 6.40 m/s (23.0 km/h), Speed range = 0.16 m/s. Note: emergency brake stop from 25 km/h = 6.4 m (PASS ≤ 8.0 m).',
    independentApplication: 'Complete the Full Scrutineering self-check, request HUMAN Coach/Engineer Safety Approval (Stage 6 gate), and ONLY after approval run progressive tests plus ≥ 3 timed 100 m baseline trials in Test & Data Notebook. Log one fault or variability note.',
    foundationScaffold: 'Assign one dedicated spotter at the start, one at 50 m, and one at the finish/braking zone for all 3 timed runs, using the same timer operator each run.',
    advancedExtension: 'Calculate timing uncertainty (±0.2 s) and distance uncertainty (±0.2 m), propagate them into baseline speed uncertainty, and compare measured 6.40 m/s against your Stage 3 steady-state prediction (10.64 m/s — explaining launch inertia & rolling losses).',
    misconceptions: [
      '"Testing just once gives our true speed." → False. A single trial hides wind gusts, driver throttle differences, and timing error. Always run ≥ 3 trials.',
      '"Spark AI can pass our scrutineering check if we tell it our brakes work." → False. Physical safety certification MUST be done in person by a qualified adult/engineer.',
      '"Skipping the slow crawl test saves time." → False. Always verify braking, steering, and exterior E-stop cutoff at crawling speed before any timed run.'
    ],
    successCriteria: [
      'Full Multi-Station Scrutineering checklist complete AND signed off by a qualified human coach/engineer BEFORE energized or driver testing.',
      'Progressive test plan (unoccupied roll/brake → slow crawl → 100 m lane) with spotters, helmet, extinguisher, and sunlight ref logged.',
      '≥ 3 timed 100 m baseline trials recorded in Test & Data Notebook (Measured or clearly labelled Simulated) + fault diagnosis log.'
    ],
    submissionTemplate: 'Scrutineering Gate: [Approved by Coach/Engineer Name / Date] | Track (100 m surface) | Array Ref (V / A) | Brake Stop (m) | 3+ Trial Times (s) | Mean Speed (m/s) & Range | Fault Log',
    approvalGate: SOLAR_MOTION_APPROVAL_GATES[1],
    competencies: ['ctps-03', 'ctps-12', 'sdl-03', 'sea-12'],
    stretchCompetencies: ['ctps-02', 'sea-03'],
    sessions: [
      {
        sessionNumber: 11,
        week: 6,
        title: 'Session 6A: Full Multi-Station Scrutineering & Track Plan',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Inspect the full-size vehicle across all safety stations and secure human coach/engineer approval before any energized or driver test.',
        activities: [
          '0–20 min: Review Full Scrutineering packet (envelope, roll cage/≥ 50 mm helmet clearance, 4-point harness, ≤ 5 s egress, dual independent brakes, steering lock-to-lock, 48 V fuse/isolation, interior + exterior E-stops, guards, helmet/extinguisher).',
          '20–50 min: Peer pre-inspection swap: check another team’s unpowered vehicle station-by-station and log repair items.',
          '50–70 min: Fix inspection findings and complete formal closed-track progressive test plan.',
          '70–90 min: HUMAN Coach/Engineer Stage 6 Safety Gate sign-off (including live ≤ 5 s egress & both E-stop cutoffs). Vehicles failing any station remain in pit bay.'
        ],
        evidenceToCollect: { kind: 'note', prompt: 'Completed Full Scrutineering checklist with human coach/engineer sign-off and test plan.', targetCompetencies: ['sea-12', 'sdl-03'] },
        reflectionPrompt: 'Which scrutineering station caught an issue you would not have spotted from a visual glance?',
        teacherTips: 'MANDATORY HUMAN GATE: Personally test both interior & exterior kill switches, dual brake hold, 4-point harness, ≤ 5 s egress, and 48 V fuse rating before clearing the track.'
      },
      {
        sessionNumber: 12,
        week: 6,
        title: 'Session 6B: Progressive Track Runs & 100 m Baseline Trials',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Run unoccupied roll/brake check, slow driver crawl, and ≥ 3 timed 100 m baseline trials (approved cars only).',
        activities: [
          '0–15 min: Verify closed lane clear, spotters positioned, helmet/extinguisher ready, heat/hydration plan, and array V/I reference.',
          '15–55 min: Step 1 unoccupied roll/brake check → Step 2 slow supervised driver crawl & E-stop test → Step 3 ≥ 3 timed 100 m baseline trials entered in Test & Data Notebook.',
          '55–75 min: Compare measured baseline speed against Stage 3 prediction; run systematic fault diagnosis for drag, wobble, or power limits.',
          '75–90 min: Log baseline mean/range/stdDev, attach notebook snapshot, and identify the #1 limitation for Stage 7.'
        ],
        evidenceToCollect: { kind: 'data', prompt: '100 m baseline dataset (≥ 3 trials), emergency brake distance, summary stats, and fault entry.', targetCompetencies: ['ctps-03', 'ctps-12'] },
        reflectionPrompt: 'What caused the biggest gap between your Stage 3 steady-state prediction (10.64 m/s) and your standing-start 100 m baseline?',
        teacherTips: 'Abort immediately if braking feels soft, steering binds, or any smell/heat appears in the 48 V pack.'
      }
    ],
    quiz: [
      { id: 'sm-q6-1', prompt: 'When MUST Stage 6 human scrutineering approval happen?', options: ['After the final showcase', 'Before ANY energized or driver testing on the track', 'Only after a mechanical failure'], answers: [1], explanation: 'Full multi-station scrutineering always precedes powered or occupied driver runs.' },
      { id: 'sm-q6-2', prompt: 'Your car stalls or feels sluggish on launch during baseline trials. What is the best first diagnostic step?', options: ['Rebuild the entire frame from scratch', 'Check systematically along the energy & mechanical chain (light → array/fuse → E-stops → motor → chain → toe-in/tires)', 'Bypass the main fuse'], answers: [1], explanation: 'Systematic observation isolates the actual fault safely without bypassing protection.' }
    ],
    coachCue: 'Total Stage 6 time: 180 min. HARD GATE: No energized or driver track runs without qualified adult sign-off. Require helmet, fire extinguisher, spotters, and heat breaks.'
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
      'Stage 6 baseline car & logged 100 m baseline dataset (same track, matched sunlight).',
      'Optional swappable/adjustable setups: front Ackermann toe-in adjustment, alternate rear sprocket, front wheel aero fairings, non-structural mass reduction.',
      'Test & Data Notebook, Engineering Drawing Workspace (Rev D), and Data Analyst AI mode.'
    ],
    miniLesson: {
      title: 'Percentage Improvement & Signal vs Noise',
      body: '<code>% Improvement (speed) = ((v_new − v_baseline) / v_baseline) × 100%</code>. Be careful: faster time means SMALLER seconds, so for time: <code>((t_baseline − t_new) / t_baseline) × 100%</code>. Always check trial spread! If your baseline 100 m speeds scattered ±0.25 m/s and your new mean only moved +0.10 m/s, that gain sits inside your measurement noise—you cannot claim proof yet.'
    },
    workedExample: 'Stage 6 showed front wheel toe-out scrubbing and under-inflated tires (limit #1). Single variable changed: aligned front Ackermann toe-in to 0° ± 0.2° and set high-pressure tires to rated 5.5 bar (verified safe by coach). Paired 100 m closed-track runs under matched sun (~820 W/m²): Baseline mean = 6.40 m/s (range 0.17 m/s) → Improved mean = 7.84 m/s (28.2 km/h, range 0.14 m/s). Improvement = (7.84 − 6.40) / 6.40 × 100% = +22.5% — over 8× larger than trial spread! Trade-off: firmer ride on rough tarmac and stricter pre-run tire-pressure checks.',
    independentApplication: 'Select ONE variable to modify, state your hypothesis + predicted % change, execute the modification, update Drawing Revision History (Rev D), pass a quick safety re-check, re-run ≥ 3 matched 100 m trials, and compute % improvement plus trade-off explanation.',
    foundationScaffold: 'Pick from one clear variable card: (A) Front wheel toe-in alignment, (B) Rear sprocket ratio swap, (C) Add front wheel aero fairings, or (D) Reduce non-structural mass. Keep every other setting locked.',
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
      { id: 'sm-q7-1', prompt: 'Mean speed increased from 6.40 m/s to 8.00 m/s on the 100 m track. What is the percentage improvement?', options: ['+20%', '+25%', '+1.60%', '+125%'], answers: [1], explanation: '(8.00 − 6.40) / 6.40 × 100% = 1.60 / 6.40 × 100% = +25%.' },
      { id: 'sm-q7-2', prompt: 'Which change makes it impossible to know what actually helped performance?', options: ['Keeping the 100 m lane identical', 'Changing sprocket ratio, tire pressure, AND wheel fairings all before one test batch', 'Measuring reference irradiance before each heat'], answers: [1], explanation: 'Changing multiple variables simultaneously confounds cause and effect.' }
    ],
    coachCue: 'Total Stage 7 time: 180 min. Re-verify safety after any electrical/structural change. Completion: 1-variable change, ≥ 3 matched trials, Rev D, % improvement, trade-offs.'
  },
  {
    id: 'stage-8-demonstrate-defend',
    stageNumber: 8,
    week: 8,
    portfolioPhaseId: 'share',
    title: 'Stage 8: Demonstrate and defend',
    strap: 'Week 8 · Closed-Track Reliability Showcase, Portfolio & Oral Defence',
    learningGoal: 'Complete the closed-track reliability showcase (3 consecutive 100 m runs + clean emergency stop), present the engineering portfolio, and individually defend decisions orally.',
    missionIntro: 'Showtime! Today your single-passenger car completes 3 consecutive 100 m closed-track runs plus a clean emergency braking check—then you share your full engineering story (failures included!) and defend your decisions independently.',
    whatYouWillLearn: [
      'How to communicate engineering evidence clearly: question → model → build → scrutineering → iteration → limits.',
      'How to present measured vs simulated data transparently without over-claiming.',
      'How to answer technical oral-defence questions individually and reflect honestly on teamwork and growth.'
    ],
    materials: [
      'Scrutineering-approved single-passenger car (helmet, spotters, extinguisher, pit tools) OR labelled simulation showcase deck if sim-first.',
      'Complete Design Review & Portfolio dossier (1:10 drawings, calculations, THB BOM, scrutineering record, 100 m test notebook, AI assistance summaries, coach feedback).',
      'Presentation Coach AI mode for rehearsal.'
    ],
    miniLesson: {
      title: 'The 3-Minute Evidence-First Defence',
      body: 'Great engineers don’t just say "our car was fast." Structure your pitch in 4 beats: <strong>(1) Problem & Rules (20 s)</strong> — driving question & key safety constraint. <strong>(2) Prediction vs Build (50 s)</strong> — Stage 2/3 science & maths choice + Rev C/D update. <strong>(3) Proof of Improvement (60 s)</strong> — Stage 6 scrutineering & Stage 7 baseline vs improved 100 m graph (honest units & sunlight note). <strong>(4) Trade-off & Limit (50 s)</strong> — what still limits performance and one next test you would run.'
    },
    workedExample: 'Strong oral defence answer: "We kept the 3:1 sprocket ratio because at 570 W effective solar power, a 2:1 ratio lugged the 150 kg vehicle during standing starts. Setting front toe-in to 0° and inflating tires to 5.5 bar lifted 100 m mean speed from 6.40 to 7.84 m/s (+22.5%), well outside our ±1.5% trial scatter, while keeping emergency braking under 7 m."',
    independentApplication: 'Deliver your team presentation AND complete your individual 2-minute oral defence explaining one science concept, one math calculation, and one mechanical/safety decision without reading from AI notes.',
    foundationScaffold: 'Use the 4-card cue sheet (1. Our Goal, 2. Our Prediction, 3. Our Change & Graph, 4. One Thing We Learned) during oral defence.',
    advancedExtension: 'Include a critical appendix evaluating end-to-end solar-to-wheel efficiency (irradiance → 48 V array → MPPT/battery → BLDC → road), measurement uncertainty impact, and how your vehicle strategy would adapt for multi-hour endurance racing (MPPT + battery SOC management).',
    misconceptions: [
      '"If our car wins the race, we automatically get 4/4 on the rubric." → False. The rubric evaluates science, maths, drawing, mechanics, safety, iteration, collaboration, and communication—not speed alone.',
      '"One person can answer all oral-defence questions for the team." → False. Every individual learner must demonstrate understanding personally.'
    ],
    successCriteria: [
      '3 consecutive 100 m closed-track reliability runs + clean emergency-stop verification completed (or clearly labelled simulation showcase).',
      'Exported/saved portfolio dossier includes 1:10 drawings, calculations, THB BOM, scrutineering record, measured vs simulated tables, and AI assistance summaries.',
      'Individual oral defence and honest reflection completed.'
    ],
    submissionTemplate: 'Final Run Record (3 × 100 m trials, emergency stop m, sunlight ref, reliability pass/fail) | Portfolio Dossier Export | 3-min Team Pitch Outline | Individual Defence Notes (1 science, 1 math, 1 mechanical/safety) | Final Reflection',
    competencies: ['ec-01', 'ec-04', 'ec-11', 'sdl-04'],
    stretchCompetencies: ['ec-02', 'ec-12'],
    sessions: [
      {
        sessionNumber: 15,
        week: 8,
        title: 'Session 8A: Closed-Track Reliability Showcase & Braking Check',
        minutes: 90,
        durationMin: 90,
        learningGoal: 'Run safe, fair closed-track reliability heats (3 × 100 m + emergency stop) under logged sunlight and record official results.',
        activities: [
          '0–15 min: Final pre-run safety spot-check (tires, brakes, E-stops, harness, helmet, extinguisher) and array V/I reading.',
          '15–65 min: Run 3 consecutive supervised 100 m closed-track reliability runs plus clean emergency-stop verification; record raw times, mean, brake distance, and sunlight ref.',
          '65–85 min: Rehearse 3-minute team presentation + individual oral defence questions with Presentation Coach AI.',
          '85–90 min: Export final Portfolio Dossier checklist.'
        ],
        evidenceToCollect: { kind: 'data', prompt: 'Final 3 × 100 m run record, emergency-stop distance, and reliability result.', targetCompetencies: ['ec-04', 'sdl-04'] },
        reflectionPrompt: 'How reliably did your vehicle launch, track, and brake across all three showcase runs?',
        teacherTips: 'Keep spotters and extinguisher active for every run, enforce heat/hydration breaks, and pair runs closely so cloud shifts stay fair.'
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
    { id: 'mic-reliability', metric: 'Mechanical & Braking Reliability', target: '3 consecutive 100 m supervised closed-track runs + clean emergency stop, 0 faults', verificationMethod: 'Stage 8 showcase log' },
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
    microcontrollers: ['None required by default (direct MPPT + BLDC controller keeps focus on physics, maths, drawing, electrical safety, and mechanical engineering).'],
    sensorsAndActuators: [
      'Stage 2 benchtop calibration module (5.5 V / 1–2 W safe PV kit or simulator) + digital multimeter (V and mA ranges).',
      'Full-size power train: 4 × 150 W (24 V) solar panels in 2S2P (48 V / 600 W), MPPT charge controller, supervised fused 48 V / 20 Ah (960 Wh) LiFePO4 battery + BMS.',
      '48 V 1,500 W BLDC motor + controller + throttle, main contactor, 60 A main fuse, AWG 8 cable, and dual cockpit + exterior red mushroom emergency kill switches.'
    ],
    fabricationMaterials: [
      'Tubular steel / 6061-T6 aluminium 25 mm spaceframe & roll hoop (≥ 50 mm helmet clearance; welding/grinding strictly by certified adult fabricator).',
      '4 × 20-inch (Ø508 mm) high-pressure solar-car wheels/tires with sealed hubs, Ackermann steering knuckles/tie rods, and dual independent hydraulic/mechanical disc brakes.',
      '12T:36T (3:1) chain/sprocket kit with protective chain guard, bucket seat, 4-point safety harness, lightweight canopy shell.',
      'Track & safety gear: closed flat 100 m lane with cones/barriers, adult spotters, helmet/closed shoes, Class C/ABC fire extinguisher, and shade/hydration station.'
    ],
    softwareAndTools: [
      'SPARK Solar & Circuit Lab, Drivetrain Calculator, Engineering Drawing Workspace (1:10 scale), Test & Data Notebook, Parts & Budget Planner (THB), Design Review & Portfolio.',
      'Existing SPARK 3D Tinker Studio (#/tinker) with concept Solar Car layouts & 3-view blueprint viewer.',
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
      domain: 'Approved Full-Size Drivetrain & Budget',
      assumption: 'Assumes school confirms exact 48 V / 600 W rooftop array, 1,500 W BLDC motor datasheet, fused 48 V / 20 Ah LiFePO4 pack, and ~฿65,000 THB budget cap before Stage 1 (default BOM prices are unverified estimates).',
      confirmation: { status: 'needs_owner_confirmation', ownerVerificationNeeded: 'Confirm full-size drivetrain specs, certified fabricator access, and THB budget cap with school STEM lead.' }
    },
    {
      id: 'sm-course-space',
      domain: 'Closed Test Track & Safety Support',
      assumption: 'Assumes access to a flat, closed, debris-free 100 m test lane with cones/barriers, adult spotters, helmet, Class C/ABC fire extinguisher, and shade/hydration station.',
      confirmation: { status: 'needs_owner_confirmation', ownerVerificationNeeded: 'Confirm closed 100 m track site, emergency response plan, and heat/shade schedule.' }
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
      assumption: 'Requires named qualified engineer/adult(s) assigned to sign off Stage 4 Design Approval and Stage 6 Full Scrutineering Safety Approval before any fabrication, energized run, or driver seating.',
      confirmation: { status: 'needs_owner_confirmation', ownerVerificationNeeded: 'Assign named coach, certified fabricator, and lab safety reviewer before student cohort begins.' }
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
    { toolType: '48 V Electrical & Benchtop PV Lab', specs: '5.5 V benchtop shade kit + 48 V / 600 W array, MPPT, fused 48 V / 20 Ah LiFePO4 pack, 60 A fuse, dual red mushroom E-stops', safetyGuidelines: 'Main fuse removed during wiring. Qualified adult inspects polarity, insulation, and both kill switches before any energized test.' },
    { toolType: 'Full-Size Chassis, Welding & Track Pit', specs: '25 mm tubular frame & roll hoop, 20" wheels, Ackermann steering, dual disc brakes, torque wrench, closed 100 m lane', safetyGuidelines: 'Welding/grinding strictly by certified adult fabricator. Full PPE, spotters, helmet, 4-point harness, ≤ 5 s egress, and Class C/ABC fire extinguisher required.' }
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
