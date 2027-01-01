import { EXTRA_INTERACTIVE_PROGRAM_PACKS } from './pblInteractivePacks.js';
import { cleanDeliverableLabels } from './portfolioBridge.js';

/**
 * Interactive Self-Paced Stage Enrichment Pack for EcoCool and all PBL programs.
 *
 * Reusable architecture: any existing PBL program can register an interactive pack
 * in INTERACTIVE_PROGRAM_PACKS below without duplicating program content or overwriting
 * coach-edited Firestore stages.
 *
 * Strictly preserves truthful Edmentum alignment (never invents Edmentum course IDs;
 * provides subject concepts + coach-managed fallback study guides when API is offline).
 */

export const LEARNING_MODES = [
  {
    id: 'guided',
    label: 'Visual & Guided',
    shortDesc: 'Shorter micro-steps, visual cues, and sentence starters for independent momentum.'
  },
  {
    id: 'standard',
    label: 'Independent Builder',
    shortDesc: 'Balanced self-paced challenge brief with hands-on labs and checkpoints.'
  },
  {
    id: 'stretch',
    label: 'Stretch Inquiry',
    shortDesc: 'Deeper physics/math modeling, trade-off analysis, and open-ended engineering targets.'
  }
];

export const EVIDENCE_MODES = [
  { id: 'prototype', label: '3D / Physical Prototype' },
  { id: 'video', label: 'Photo or Video Demo' },
  { id: 'data_code', label: 'Data Table or Code' },
  { id: 'visual_poster', label: 'Visual Poster / Diagram' }
];

export const CREATIVE_TOOL_CATALOG = [
  {
    toolKind: 'tinker',
    label: '3D TinkerStudio (CAD & Print)',
    description: 'Design 3D prototypes, run mesh checks, and attach directly to project evidence.',
    actionType: 'route',
    routeHash: '#/tinker'
  },
  {
    toolKind: 'canva',
    label: 'Canva Studio (Visuals & Pitch)',
    description: 'Create empathy maps, system diagrams, posters, and showcase decks.',
    actionType: 'route',
    routeHash: '#/canva'
  },
  {
    toolKind: 'urbanHeat',
    label: 'Urban Heat Island Lab',
    description: 'Interactive Bangkok microclimate and urban cooling simulation.',
    actionType: 'phase',
    phaseTarget: 'phase1'
  },
  {
    toolKind: 'plantLab',
    label: 'Plant Biology Lab',
    description: 'Simulate seedling health, moisture stress, and transpiration.',
    actionType: 'phase',
    phaseTarget: 'plants'
  },
  {
    toolKind: 'hexGrid',
    label: 'Hex-Grid Floating City Lab',
    description: 'Design modular hexagonal city sectors and test flood & energy resilience.',
    actionType: 'phase',
    phaseTarget: 'hexgrid'
  },
  {
    toolKind: 'solarCar',
    label: 'Solar Car Physics Lab',
    description: 'Test photovoltaic power, tilt angle, weight, and drive ratios.',
    actionType: 'phase',
    phaseTarget: 'solar'
  },
  {
    toolKind: 'microbit',
    label: 'Micro:bit & Coding Lab',
    description: 'Build sensor hysteresis loops and microcontroller automation logic.',
    actionType: 'phase',
    phaseTarget: 'coding'
  },
  {
    toolKind: 'universe',
    label: 'My Universe STEM & Maths Missions',
    description: 'Complete live STEM crew missions and solve Maths Lab ratio & fraction challenges.',
    actionType: 'route',
    routeHash: '#/dashboard/universe'
  },
  {
    toolKind: 'edmentum',
    label: 'Edmentum Math & Science Hub',
    description: 'Practice linked maths, science, and engineering concepts.',
    actionType: 'route',
    routeHash: '#/edmentum'
  }
];

const ECOCOOL_PHASES = {
  explore: {
    embeddedSteamLab: {
      id: 'phase1',
      label: '🌴 3D Urban Heat Island Designer',
      phaseTarget: 'phase1',
      toolKind: 'urbanHeat'
    },
    introHook: 'Bangkok afternoons push rooftop and community garden beds above 42°C. Before building anything, investigate how heat builds up on different surfaces and why midday watering loses nearly half its water to evaporation.',
    videoSpotlight: {
      title: 'Urban Heat Islands & Microclimate Cooling Explained',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Dark surfaces absorb solar radiation and re-radiate heat into surrounding plant beds.',
        'Passive shade + root-zone watering lowers soil temperature far more efficiently than spraying leaves at noon.',
        'Capacitive moisture sensors measure soil dielectric constant without corroding like cheap resistive prongs.'
      ]
    },
    selfPacedSteps: {
      guided: [
        '1. Open the Bangkok Urban Heat & Shading Simulator below and compare Asphalt vs. Shaded Soil at 38°C.',
        '2. Launch the interactive Urban Heat Lab in Creative Space to see how shade trees and cool roofs lower city heat.',
        '3. Answer the 2 quick Concept Check questions below to verify your understanding.',
        '4. Save one finding (temperature delta or screenshot note) to your Mastery Portfolio.'
      ],
      standard: [
        'Model thermal gain across dark asphalt, concrete, and mulched garden beds at 38°C ambient.',
        'Run an experiment inside the Urban Heat Lab simulation and record at least a 2–4°C cooling intervention.',
        'Complete the formative Concept Check and log your heat-delta finding as stage evidence.'
      ],
      stretch: [
        'Calculate percentage thermal reduction across all 4 surfaces and analyze albedo vs. evaporative cooling trade-offs.',
        'Cross-check soil thermal inertia principles with a Plant Lab transpiration test in Creative Space.',
        'Document a quantitative microclimate hypothesis predicting root-zone temperature stability under 40°C peaks.'
      ]
    },
    academicConnections: [
      {
        subject: 'Science',
        topic: 'Thermal Energy Transfer, Albedo & Urban Microclimates',
        edmentumKeywords: ['earth', 'science', 'energy', 'climate', 'environment', 'physics'],
        coachFallbackGuide: 'Compare conduction, convection, and solar radiation across asphalt vs. soil; explain why reflective surfaces lower peak heat.'
      },
      {
        subject: 'Mathematics',
        topic: 'Temperature Deltas, Percentages & Rates of Change',
        edmentumKeywords: ['math', 'algebra', 'ratio', 'percent', 'geometry'],
        coachFallbackGuide: 'Compute absolute temperature drops (°C) and percentage reductions ((T_before - T_after) / T_before × 100).'
      }
    ],
    creativeTools: [
      {
        toolKind: 'urbanHeat',
        label: 'Open Urban Heat Island Lab',
        description: 'Run interactive Bangkok heat-island cooling experiments right in Creative Space.',
        actionType: 'phase',
        phaseTarget: 'phase1'
      },
      {
        toolKind: 'plantLab',
        label: 'Open Plant Biology Lab',
        description: 'Explore how heat and water stress affect seedling growth and transpiration.',
        actionType: 'phase',
        phaseTarget: 'plants'
      }
    ],
    conceptCheck: [
      {
        id: 'eco-exp-q1',
        prompt: 'Why does watering a Bangkok garden bed with an overhead hose at 13:00 waste so much water?',
        options: [
          'Plants close their roots completely during daylight.',
          'High solar heat and hot surfaces evaporate a large share of water before it reaches the root zone.',
          'Tap water turns salty above 35°C.'
        ],
        correctIndex: 1,
        explanation: 'Midday heat drives rapid surface evaporation. Root-targeted drip pulses after 17:00 cut evaporation loss dramatically.'
      },
      {
        id: 'eco-exp-q2',
        prompt: 'Why do we use a capacitive soil moisture sensor instead of a bare metal resistive sensor outdoors?',
        options: [
          'Capacitive probes resist rust/corrosion because the metal is sealed from direct soil electrolysis.',
          'Resistive probes cannot work with 3.3V microcontrollers.',
          'Capacitive sensors measure air pressure instead of moisture.'
        ],
        correctIndex: 0,
        explanation: 'Bare resistive prongs corrode quickly in wet soil when current flows through them, causing readings to drift.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Microclimate Heat Data', target: 'Compares peak surface temperatures (°C) and computes percentage thermal drop.' },
      { pillar: 'project', criterion: 'Explore Evidence Log', target: 'Records one Urban Heat Lab intervention delta and explains why root-zone watering beats midday spray.' }
    ],
    aiCoachPrompts: [
      'Help me calculate the percentage cooling drop between 43°C bare soil and 27.5°C shaded soil.',
      'Explain why capacitive moisture readings are higher in dry air than in wet soil without giving away the answer.',
      'What two measurements should I include in my Explore evidence?'
    ],
    universeLink: {
      title: 'Connect to My Universe: Thermal Shielding Challenge',
      description: 'Reinforce heat-transfer physics and ratio maths in an independent space-habitat challenge.'
    }
  },
  empathise: {
    embeddedSteamLab: {
      id: 'phase1',
      label: '🌴 3D Urban Heat Island Designer',
      phaseTarget: 'phase1',
      toolKind: 'urbanHeat'
    },
    introHook: 'Great engineering solves real human struggles. Community gardeners and school elders in Bangkok face midday heat fatigue and unpredictable plant wilting. Map their real routine before designing your solution.',
    videoSpotlight: {
      title: 'Human-Centred Interviews & Empathy Mapping',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Ask open "Tell me about the last time..." questions instead of yes/no questions.',
        'Look for hidden constraints: carrying heavy watering cans, forgetting evening schedules, or reading tiny text in bright sun.',
        'Turn gardener frustrations into clear visual insights.'
      ]
    },
    selfPacedSteps: {
      guided: [
        '1. Pick 3 interview questions from the Empathy checklist (e.g., "What is hardest about keeping seedlings alive in April?").',
        '2. Open Canva Studio to build a 1-page visual Gardener Empathy Map (Says / Thinks / Does / Feels).',
        '3. Return to EcoCool and attach your Canva view link directly to your evidence.',
        '4. Complete the quick Concept Check on user-centred design.'
      ],
      standard: [
        'Interview a school gardener, parent, or community volunteer about heat stress and watering routines.',
        'Synthesize pain points into a visual Empathy Map or daily routine storyboard in Canva Studio.',
        'Attach your empathy artifact and reflect on one insight that surprised you.'
      ],
      stretch: [
        'Compare pain points across two stakeholders (e.g., student tenders vs. elderly community volunteers).',
        'Quantify daily tending minutes (current ~45 min/day) to establish a measurable baseline for your Impact Model.'
      ]
    },
    academicConnections: [
      {
        subject: 'English',
        topic: 'Structured Interviewing, Active Listening & Synthesis',
        edmentumKeywords: ['english', 'language', 'writing', 'reading', 'communication'],
        coachFallbackGuide: 'Draft 5 open-ended interview questions, summarize key quotes accurately, and organize insights into clear themes.'
      },
      {
        subject: 'Social Studies',
        topic: 'Urban Food Resilience & Community Well-being',
        edmentumKeywords: ['social', 'geography', 'civic', 'humanities'],
        coachFallbackGuide: 'Examine how shared green spaces support neighborhood food security and protect vulnerable groups during heatwaves.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'canva',
        label: 'Build Empathy Map in Canva Studio',
        description: 'Design a visual Gardener Empathy Map or routine storyboard and attach the view link back here.',
        actionType: 'route',
        routeHash: '#/canva'
      }
    ],
    conceptCheck: [
      {
        id: 'eco-emp-q1',
        prompt: 'Which interview question gives the most useful design insight from a community gardener?',
        options: [
          '"Would you like a micro:bit moisture sensor?"',
          '"Walk me through what happens to your garden beds during the hottest week of the year."',
          '"Do you like plants?"'
        ],
        correctIndex: 1,
        explanation: 'Open narrative questions reveal real routines, pain points, and constraints without biasing the user toward your first idea.'
      }
    ],
    rubricCriteria: [
      { pillar: 'community', criterion: 'Gardener Empathy Insights', target: 'Synthesizes real open-ended interview notes into Says/Thinks/Does/Feels themes.' },
      { pillar: 'project', criterion: 'Visual Empathy Artifact', target: 'Attaches a clear Canva Empathy Map or storyboard with one surprising finding.' }
    ],
    aiCoachPrompts: [
      'Review my 3 interview questions and suggest how to make them more open-ended.',
      'Help me turn my gardener notes into a clear "How Might We..." problem statement.'
    ]
  },
  define: {
    introHook: 'Turn your microclimate data and gardener interviews into concrete engineering boundaries: voltage safety (3.3V–5V only), water conservation targets (>=40%), and reliable hysteresis thresholds.',
    videoSpotlight: {
      title: 'Writing Measurable Engineering Specifications & Hysteresis Bands',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Every requirement needs a testable number (e.g., root soil <= 28°C, water savings >= 40%).',
        'A hysteresis band (pump ON at 35%, pump OFF at 55%) stops the pump relay from rapidly clicking on and off.',
        'Always separate water tubing physically below electronics.'
      ]
    },
    selfPacedSteps: {
      guided: [
        '1. Open the Soil Moisture & Hysteresis Loop Lab below and test Dry vs. Wet calibration values.',
        '2. Adjust Pump ON and Pump OFF sliders until you avoid pump chatter AND reach >= 40% water savings.',
        '3. Check your understanding in the Concept Check quiz.',
        '4. Save your calibrated threshold spec to your Portfolio.'
      ],
      standard: [
        'Calibrate dry-air vs. saturated-soil ADC readings and compute a safe hysteresis deadband (10–30%).',
        'Define clear boundary constraints: 5V low-voltage isolation, reservoir volume, and shade canopy trigger.',
        'Log your technical specification sheet as stage evidence.'
      ],
      stretch: [
        'Derive the linear interpolation formula mapping raw 10-bit ADC readings (0–1023) to volumetric moisture percentage.',
        'Evaluate trade-offs between narrow hysteresis (tighter moisture control, higher relay wear) vs. wide hysteresis.'
      ]
    },
    academicConnections: [
      {
        subject: 'Mathematics',
        topic: 'Linear Interpolation, Inequalities & Threshold Intervals',
        edmentumKeywords: ['math', 'algebra', 'linear', 'function', 'ratio'],
        coachFallbackGuide: 'Map sensor values between Wet_ADC and Dry_ADC using proportions and write compound inequalities for hysteresis.'
      },
      {
        subject: 'Engineering',
        topic: 'Requirements Traceability & Electrical Safety',
        edmentumKeywords: ['engineering', 'technology', 'computer', 'science'],
        coachFallbackGuide: 'Link each user need to a verifiable technical constraint and verify 3.3V–5V low-voltage separation rules.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'canva',
        label: 'Create System Schematic in Canva',
        description: 'Diagram your sensor, micro:bit, relay, pump, and power isolation layout.',
        actionType: 'route',
        routeHash: '#/canva'
      }
    ],
    conceptCheck: [
      {
        id: 'eco-def-q1',
        prompt: 'Why should your code use a hysteresis band (e.g., pump ON < 35%, pump OFF > 55%) instead of a single threshold (ON < 45%, OFF >= 45%)?',
        options: [
          'To stop sensor noise near 45% from rapidly switching the pump and relay on/off ("chatter").',
          'Because micro:bit cannot compare numbers to 45.',
          'To make the water pump run continuously all afternoon.'
        ],
        correctIndex: 0,
        explanation: 'Small analog sensor fluctuations around a single threshold cause rapid relay switching that damages hardware and wastes power.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Hysteresis & ADC Calibration', target: 'Sets safe deadband (10–30%) and hits >=40% projected water savings without pump chatter.' },
      { pillar: 'project', criterion: 'Testable Specification Sheet', target: 'Defines measurable targets for soil temperature, 5V isolation, and reservoir layout.' }
    ],
    aiCoachPrompts: [
      'Walk me through converting my dry (820) and wet (340) ADC readings into a 35% trigger value.',
      'Check if my technical requirements cover all 4 EcoCool impact targets.'
    ]
  },
  ideate: {
    introHook: 'Sketch and compare mechanical shade canopies and waterproof electronics enclosures before printing or cutting. Passive reflective shading beats constant active pumping!',
    videoSpotlight: {
      title: 'Passive Shading Geometry & 3D Printable Enclosures',
      duration: '4 min visual brief',
      keyTakeaways: [
        'An angled reflective canopy (15–30°) blocks midday sun while letting hot air escape underneath.',
        'Wall thickness of 2.5–3.0 mm balances strength and print speed on Bambu Lab 3D printers.',
        'Add a drip-lip overhang so rain and splashes run away from the micro:bit.'
      ]
    },
    selfPacedSteps: {
      guided: [
        '1. Use the IP54 Sensor Housing & Canopy Spec Builder below to check bed fit, wall thickness, and safety.',
        '2. Click "Launch 3D TinkerStudio" to open the EcoCool Sensor Enclosure starter model and customize it.',
        '3. Click "Save & Attach to EcoCool Evidence" right inside TinkerStudio — no manual file upload needed!',
        '4. Reflect on one mechanical trade-off you chose.'
      ],
      standard: [
        'Compare at least two shade canopy concepts (e.g., origami fold vs. angled Mylar frame) on durability and power use.',
        'Verify your enclosure dimensions in the Spec Builder and design a 3D model in TinkerStudio.',
        'Attach your TinkerStudio prototype directly back to this stage and submit to your Portfolio.'
      ],
      stretch: [
        'Optimize enclosure internal volume and PLA filament mass while preserving separate dry/wet routing channels.',
        'Run TinkerStudio Mesh Diagnostics and reach a Print-Ready score >= 90/100 before attaching evidence.'
      ]
    },
    academicConnections: [
      {
        subject: 'Mathematics',
        topic: '3D Geometry, Volume, Surface Area & Scale Modeling',
        edmentumKeywords: ['geometry', 'math', 'measurement', 'scale'],
        coachFallbackGuide: 'Calculate bounding-box volume (mm³ to cm³), wall thickness tolerances, and canopy tilt angles.'
      },
      {
        subject: 'Engineering',
        topic: 'Design for Manufacturing (DFM) & Mechanical Trade-offs',
        edmentumKeywords: ['engineering', 'design', 'physics'],
        coachFallbackGuide: 'Evaluate overhang angles (<= 45°), print bed limits (220×220 mm), and weather-sealing geometry.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'tinker',
        label: 'Design IP54 Enclosure in 3D TinkerStudio',
        description: 'Opens TinkerStudio with the EcoCool Weatherproof Enclosure starter template and 1-click return to EcoCool.',
        actionType: 'route',
        routeHash: '#/tinker',
        starterTemplate: 'ecocool_enclosure'
      },
      {
        toolKind: 'canva',
        label: 'Sketch Concept Board in Canva',
        description: 'Compare 2–3 shading canopy sketches side by side.',
        actionType: 'route',
        routeHash: '#/canva'
      }
    ],
    conceptCheck: [
      {
        id: 'eco-ide-q1',
        prompt: 'What is the safest layout for the water reservoir relative to the micro:bit and battery pack?',
        options: [
          'Mount the water bottle directly above the micro:bit for easy gravity flow.',
          'Place the water reservoir and tubing in a physically partitioned compartment BELOW and isolated from electronics.',
          'Put the battery pack inside the water tank to keep it cool.'
        ],
        correctIndex: 1,
        explanation: 'Physical separation below electronics ensures any tubing leak drains safely away from circuits and batteries.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'IP54 Enclosure & Canopy CAD', target: 'Verified TinkerStudio model with >=2.2 mm walls, drip lip, and separate dry/wet zones.' },
      { pillar: 'independence', criterion: 'Design Trade-Off Rationale', target: 'Compares two shade canopy concepts and justifies material/power choices.' }
    ],
    aiCoachPrompts: [
      'Help me check whether my 120×90×60 mm enclosure fits a micro:bit breakout board and battery pack.',
      'What are the pros and cons of a fixed angled shade canopy vs. a servo-motor canopy?'
    ]
  },
  prototype: {
    introHook: 'Bring your hardware, 3D enclosure, and MicroPython control logic together safely. Verify every low-voltage connection (3.3V–5V only) and test your code logic before connecting water.',
    videoSpotlight: {
      title: 'MicroPython Hysteresis Loops & Safe 5V Pump Wiring',
      duration: '5 min visual brief',
      keyTakeaways: [
        'Test sensor readings and LED indicators dry BEFORE connecting water tubing.',
        'Include both moisture (< 35%) AND time/heat conditions before pulsing the 5V mini-pump.',
        'Export your verified 3D TinkerStudio enclosure as .STL for Bambu printing.'
      ]
    },
    selfPacedSteps: {
      guided: [
        '1. Review the 3 safety checks (3.3V–5V only, water isolated below electronics, coach check before power-on).',
        '2. Refine and run Mesh Check on your 3D enclosure in TinkerStudio, then attach it as prototype evidence.',
        '3. Test your control logic step-by-step (dry run first) and log your MicroPython or MakeCode link.',
        '4. Ask SPARK AI Coach to review your hysteresis logic using Socratic hints.'
      ],
      standard: [
        'Finalize your IP54 3D housing in TinkerStudio (Print-Ready check passed) and attach it directly to this stage.',
        'Write and test your MicroPython hysteresis pump loop and canopy servo trigger.',
        'Document wiring safety and firmware evidence in your Mastery Portfolio.'
      ],
      stretch: [
        'Implement sensor-smoothing (rolling average of 5 readings) in MicroPython to filter analog noise.',
        'Add multi-sensor logic combining soil moisture + ambient temperature threshold before triggering canopy deployment.'
      ]
    },
    academicConnections: [
      {
        subject: 'Computer Science & Engineering',
        topic: 'Control Loops, Conditional Logic & Sensor Filtering',
        edmentumKeywords: ['computer', 'coding', 'python', 'technology', 'engineering'],
        coachFallbackGuide: 'Trace if/elif/else state transitions, boolean AND/OR guards, and rolling-average noise filtering.'
      },
      {
        subject: 'Physics',
        topic: 'Low-Voltage DC Circuits & Relay/MOSFET Switching',
        edmentumKeywords: ['physics', 'electricity', 'circuit', 'science'],
        coachFallbackGuide: 'Explain why a microcontroller GPIO pin drives a MOSFET/relay instead of powering a 5V water pump directly.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'tinker',
        label: 'Refine & Mesh-Check in 3D TinkerStudio',
        description: 'Inspect wall thickness, run Auto-Fix, export STL/GLB, and attach directly to your EcoCool evidence.',
        actionType: 'route',
        routeHash: '#/tinker',
        starterTemplate: 'ecocool_enclosure'
      },
      {
        toolKind: 'microbit',
        label: 'Open Coding / Micro:bit Lab',
        description: 'Test your sensor loop logic in the interactive coding environment.',
        actionType: 'phase',
        phaseTarget: 'coding'
      }
    ],
    conceptCheck: [
      {
        id: 'eco-pro-q1',
        prompt: 'Why should a micro:bit control a 5V water pump through a relay or MOSFET driver instead of plugging the pump straight into Pin 0?',
        options: [
          'Microcontroller signal pins supply very small current and would be damaged by a motor load.',
          'Pin 0 can only output AC electricity.',
          'Water pumps only run in MicroPython, not MakeCode.'
        ],
        correctIndex: 0,
        explanation: 'GPIO pins are logic signals (a few milliamps). A MOSFET or relay safely switches higher motor current from a separate 5V supply.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Safe 5V Hardware & Control Loop', target: 'Drives 5V pump via MOSFET/relay, separates water below electronics, and verifies dry logic first.' },
      { pillar: 'knowledge', criterion: 'Hysteresis Firmware Clarity', target: 'Clean MicroPython or MakeCode loop combining moisture threshold with time/heat guards.' }
    ],
    safetyCheck: {
      title: 'Pre-Power Low-Voltage & Water Safety Check',
      coachRequired: true,
      items: [
        'Power only with 3.3V–5V DC battery/USB supplies — never wall mains AC.',
        'Place the water reservoir and drip tubing physically below and partitioned from the micro:bit and battery pack.',
        'Verify the 5V pump runs through a MOSFET or relay driver (never directly from a micro:bit GPIO pin).',
        'Run a dry logic test first and get a coach check before connecting water and power.'
      ]
    },
    aiCoachPrompts: [
      'My moisture reading jumps up and down by 30 units — give me a hint on how to smooth it in code.',
      'Check my state-machine conditions for watering only when soil is dry and it is past 17:00.'
    ]
  },
  test: {
    embeddedSteamLab: {
      id: 'plants',
      label: '🔬 Plant Microscope Lab',
      phaseTarget: 'plants',
      toolKind: 'plantLab'
    },
    introHook: 'Real engineers celebrate bugs caught during testing! Deploy your station, log real temperature and water measurements, and quantify whether you hit all four EcoCool impact metrics.',
    videoSpotlight: {
      title: 'Field Benchmarking, Failure Analysis & Impact Ratios',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Compare your automated garden bed against a baseline hose-watered control bed.',
        'Record every failure (drift, leak, battery drop) as valuable engineering iteration evidence.',
        'Prove water conservation >= 40% and tending time <= 10 min/day with real data.'
      ]
    },
    selfPacedSteps: {
      guided: [
        '1. Open the 14-Day Water Conservation & Community Impact Model below and enter your bed & water numbers.',
        '2. Check whether your design meets >= 40% water savings and <= 10 min/day volunteer tending time.',
        '3. Log one failure or surprise you found during testing and how you patched it.',
        '4. Submit your test telemetry summary to your Mastery Portfolio.'
      ],
      standard: [
        'Run a structured soak test logging soil moisture, root-zone temperature, and water liters applied.',
        'Use the Impact Model to compute 14-day water savings, THB budget per bed, and volunteer hours saved.',
        'Document a Failure Mode & Patch Log as stage evidence.'
      ],
      stretch: [
        'Analyze sensor drift under peak solar irradiance and compute confidence intervals on your 14-day water-saving estimate.',
        'Calculate payback period and scaling cost for deploying EcoCool across 10 Bangkok community garden beds.'
      ]
    },
    academicConnections: [
      {
        subject: 'Mathematics',
        topic: 'Ratios, Percentages, Cost Budgeting (THB) & Data Analysis',
        edmentumKeywords: ['math', 'ratio', 'percent', 'statistics', 'data', 'algebra'],
        coachFallbackGuide: 'Compute baseline vs. intervention percentages, unit economics per garden bed in THB, and multi-day totals.'
      },
      {
        subject: 'Science',
        topic: 'Controlled Experiments, Variables & Empirical Evidence',
        edmentumKeywords: ['science', 'biology', 'experiment', 'data'],
        coachFallbackGuide: 'Identify independent, dependent, and controlled variables when comparing your EcoCool bed to a baseline bed.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'plantLab',
        label: 'Check Plant Vigor in Plant Lab',
        description: 'Compare seedling health indicators under controlled vs. heat-stressed conditions.',
        actionType: 'phase',
        phaseTarget: 'plants'
      }
    ],
    conceptCheck: [
      {
        id: 'eco-tst-q1',
        prompt: 'A baseline bed uses 12 L/day of water. Your EcoCool bed uses 6.6 L/day. What percentage of water did you save?',
        options: [
          '35% — below the 40% target',
          '45% — exceeds the 40% water conservation target',
          '55% — more than half saved'
        ],
        correctIndex: 1,
        explanation: 'Water saved = 12 - 6.6 = 5.4 L. 5.4 / 12 = 0.45 = 45%, which exceeds the >=40% target!'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: '14-Day Water & Budget Proof', target: 'Accurately computes savings (%) against control bed, THB cost per bed, and tending minutes saved.' },
      { pillar: 'project', criterion: 'Failure Mode & Patch Log', target: 'Documents at least one real leak, drift, or power failure and how it was fixed.' }
    ],
    aiCoachPrompts: [
      'Help me check my percentage water-savings calculation step by step.',
      'How should I write up a sensor leak failure so it strengthens my engineering portfolio?'
    ]
  },
  showcase: {
    introHook: 'Lead with the human and ecological story before the tech specs! Build a visual Expo Poster and operator guide so community gardeners in Bangkok can actually use your EcoCool monitor.',
    videoSpotlight: {
      title: 'Storytelling for Impact: 90-Second Demo & Portfolio Reflection',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Structure your pitch: (1) The Bangkok heat problem, (2) Your prototype demo, (3) Verified impact numbers, (4) What you improved.',
        'Use Canva Studio to create a clear visual poster and simple illustrated maintenance card.',
        'Confirm your Mastery Portfolio evidence so your coach can validate competencies.'
      ]
    },
    selfPacedSteps: {
      guided: [
        '1. Open Canva Studio and design your 1-page EcoCool Community Impact Poster using your Impact Model numbers.',
        '2. Attach your Canva view link right back to EcoCool.',
        '3. Write or record a short reflection answering: "What did I learn that I could teach someone else?"',
        '4. Open your Mastery Portfolio to verify all artifacts are ready for your coach review.'
      ],
      standard: [
        'Create a visual Expo Poster and illustrated gardener operator manual in Canva Studio.',
        'Prepare a 60–90 second live or recorded demonstration showing your automated watering trigger and impact data.',
        'Submit final showcase evidence and review your competency progress in your Mastery Portfolio.'
      ],
      stretch: [
        'Present a scalable Bangkok neighborhood rollout plan with THB cost-per-bed, maintenance cadence, and measurable ecological outcomes.',
        'Peer-review another team’s showcase using the 4-pillar mastery lens.'
      ]
    },
    academicConnections: [
      {
        subject: 'English',
        topic: 'Persuasive Technical Communication & Audience-Adapted Writing',
        edmentumKeywords: ['english', 'writing', 'speaking', 'presentation', 'communication'],
        coachFallbackGuide: 'Structure an evidence-backed 90-second presentation and write clear, jargon-free operator instructions for community users.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'canva',
        label: 'Design Expo Poster in Canva Studio',
        description: 'Build your EcoCool showcase poster & gardener guide and attach the link back to your project.',
        actionType: 'route',
        routeHash: '#/canva'
      }
    ],
    conceptCheck: [
      {
        id: 'eco-shw-q1',
        prompt: 'What is the most compelling way to open your Community Impact Expo presentation?',
        options: [
          'Read every line of your MicroPython code from line 1 to line 80.',
          'Start with the real Bangkok heatwave problem for gardeners, then show how your prototype cuts water waste and heat stress.',
          'List the part numbers of every wire you used.'
        ],
        correctIndex: 1,
        explanation: 'Leading with human and ecological impact helps your audience care before you dive into the engineering evidence.'
      }
    ],
    rubricCriteria: [
      { pillar: 'community', criterion: 'Human-First Impact Pitch', target: 'Leads 90-second demo with Bangkok heat problem, live prototype, and verified impact numbers.' },
      { pillar: 'independence', criterion: 'Gardener Operator Guide', target: 'Delivers clear jargon-free Canva poster/maintenance card and reflective learning summary.' }
    ],
    aiCoachPrompts: [
      'Help me tighten my 90-second EcoCool pitch script so it leads with community impact.',
      'Give me feedback on my final reflection — did I explain what I learned clearly?'
    ],
    universeLink: {
      title: 'Continue Your Journey in My Universe',
      description: 'Apply your thermal engineering and ratio skills to exoplanet habitat survival missions!'
    }
  }
};

const HEX_CITY_PHASES = {
  explore: {
    embeddedSteamLab: {
      id: 'hexgrid',
      label: '⬡ 3D Hex-Grid Floating City Lab',
      phaseTarget: 'hexgrid',
      toolKind: 'hexGrid'
    },
    introHook: 'Bangkok and the Chao Phraya delta face rising seasonal flooding and monsoon storm surges. Investigate how modular hexagonal floating platforms stay stable, harvest clean energy, and protect urban communities.',
    videoSpotlight: {
      title: 'Why Hexagons? Buoyancy, Tessellation & Resilient Coastal Cities',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Hexagons tessellate seamlessly with zero wasted gaps and share structural loads across 6 edges.',
        'Keeping heavy water tanks and battery banks centered low in the hull prevents tipping in storm waves.',
        'At 1:2500 scale, a 3.0 km floating city maps cleanly to a 120 cm physical tabletop model.'
      ]
    },
    selfPacedSteps: {
      guided: [
        '1. Open the Hex-Grid Floating City Lab in Creative Space and place at least 3 balanced sectors (Energy, Food, Civic).',
        '2. Pick one of the 6 Hex-City engineering roles (Structures, Energy, Food, Water, Civic, or Health).',
        '3. Complete the quick Concept Check quiz below to verify scale-ratio and buoyancy principles.',
        '4. Save your initial sector plan to your Mastery Portfolio.'
      ],
      standard: [
        'Explore modular tessellation in the Hex-Grid Lab and test how sector placement affects resilience and happiness.',
        'Calculate the 1:2500 scale conversion between the 3.0 km full-scale city and your 120 cm prototype.',
        'Submit your role selection and initial resilience hypothesis as stage evidence.'
      ],
      stretch: [
        'Analyze structural load paths across hexagonal mooring connectors under a monsoon surge.',
        'Model backup LiFePO4 battery sizing required to survive 7 overcast monsoon days without solar input.'
      ]
    },
    academicConnections: [
      {
        subject: 'Mathematics',
        topic: 'Scale Ratios (1:2500), Hexagonal Geometry & THB Budgeting',
        edmentumKeywords: ['math', 'geometry', 'ratio', 'scale', 'algebra'],
        coachFallbackGuide: 'Convert full-scale meters to 1:2500 model centimeters and calculate area/perimeter ratios of regular hexagons.'
      },
      {
        subject: 'Science',
        topic: 'Buoyancy, Center of Mass & Closed-Loop Ecosystems',
        edmentumKeywords: ['physics', 'science', 'environment', 'energy', 'water'],
        coachFallbackGuide: 'Apply Archimedes buoyancy principles and explain how low center-of-gravity placement stabilizes floating hulls.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'hexGrid',
        label: 'Open Hex-Grid Floating City Lab',
        description: 'Build and stress-test modular floating city sectors in Creative Space.',
        actionType: 'phase',
        phaseTarget: 'hexgrid'
      },
      {
        toolKind: 'tinker',
        label: 'Model Hex Connector in 3D TinkerStudio',
        description: 'Design snap-fit 3D printed mooring brackets and attach directly back to Hex-City.',
        actionType: 'route',
        routeHash: '#/tinker',
        starterTemplate: 'ecocool_enclosure'
      }
    ],
    conceptCheck: [
      {
        id: 'hex-exp-q1',
        prompt: 'At a 1:2500 engineering scale, a 3,000 m (3.0 km) full-scale floating city corresponds to what physical model length?',
        options: [
          '12 cm',
          '120 cm (1.2 m)',
          '300 cm (3.0 m)'
        ],
        correctIndex: 1,
        explanation: '3,000 m / 2,500 = 1.2 m = 120 cm — the exact tabletop build dimension of Hex-City Thailand.'
      },
      {
        id: 'hex-exp-q2',
        prompt: 'Where should heavy water tanks and battery banks be mounted inside a floating hexagon hull?',
        options: [
          'High on the roof deck near the solar panels',
          'Centered low inside the hull to keep the center of gravity stable',
          'Only along one outer corner edge'
        ],
        correctIndex: 1,
        explanation: 'A low, centered center of gravity maximizes righting stability and prevents capsizing during waves.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Scale & Buoyancy Accuracy', target: 'Converts full-scale meters to 1:2500 model cm and explains low center-of-mass stability.' },
      { pillar: 'project', criterion: 'Balanced Sector Plan', target: 'Places at least 3 balanced sectors in the Hex-Grid Lab and documents team role choice.' }
    ],
    aiCoachPrompts: [
      'Help me convert a 250 m floating sector into centimeters at 1:2500 scale.',
      'Give me a hint on balancing Energy, Water, and Food sectors so citizens survive a 7-day monsoon.'
    ],
    universeLink: {
      title: 'Connect to My Universe: Ocean-World Habitat Resilience',
      description: 'Apply closed-loop buoyancy and energy budgeting on ocean exoplanet Thalassa.'
    }
  },
  empathise: {
    introHook: 'A resilient floating city must feel like a joyful home, not just a concrete barge. Research how coastal Bangkok residents experience flooding, noise, heat, and community life.',
    videoSpotlight: {
      title: 'Designing Flood-Resilient Cities People Love Living In',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Engineering resilience fails if homes feel noisy, cramped, or disconnected from neighborhood life.',
        'Interviewing diverse residents (vendors, students, elders) reveals hidden heat, mobility, and safety needs.',
        'Cross-team planning separates 24/7 pump and generator noise from sleeping and learning zones.'
      ]
    },
    selfPacedSteps: {
      guided: [
        '1. Open Canva Studio and create a Resident Persona Card (e.g., street vendor, student, elder).',
        '2. List 3 daily needs your assigned subsystem must protect (quiet sleep, fresh food, safe clean water).',
        '3. Attach your Canva view link back here for your Mastery Portfolio.'
      ],
      standard: [
        'Interview or research coastal community flood experiences and map stakeholder needs across all 6 roles.',
        'Build a visual Civic Empathy Board in Canva Studio and attach it directly to this stage.'
      ],
      stretch: [
        'Draft a balanced Citizen Charter resolving trade-offs between 24/7 generator noise, density, and acoustic comfort.'
      ]
    },
    academicConnections: [
      {
        subject: 'Social Studies & English',
        topic: 'Urban Resilience, Stakeholder Interviews & Civic Design',
        edmentumKeywords: ['social', 'geography', 'english', 'civic', 'writing'],
        coachFallbackGuide: 'Synthesize resident needs into clear human-centred design criteria.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'canva',
        label: 'Build Resident Empathy Board in Canva',
        description: 'Map community needs and attach the verified view link straight back to Hex-City.',
        actionType: 'route',
        routeHash: '#/canva'
      }
    ],
    conceptCheck: [
      {
        id: 'hex-emp-q1',
        prompt: 'Why must Civic & Wellbeing engineers coordinate closely with Energy & Water teams?',
        options: [
          'To isolate residential sleeping pods from 24/7 pump and generator hum while preserving fresh airflow.',
          'Because residential pods do not need electricity.',
          'To put water filtration plants inside every bedroom.'
        ],
        correctIndex: 0,
        explanation: 'Cross-subsystem design prevents noise fatigue and keeps shared civic spaces healthy and livable.'
      }
    ],
    rubricCriteria: [
      { pillar: 'community', criterion: 'Resident Empathy Insights', target: 'Captures daily flood, noise, and wellbeing needs from real coastal stakeholder perspectives.' },
      { pillar: 'project', criterion: 'Civic Empathy Board', target: 'Attaches a clear Canva persona card connecting resident needs to your subsystem role.' }
    ],
    aiCoachPrompts: [
      'What questions should I ask to understand how flood-prone families prioritize safety vs. community space?'
    ]
  },
  define: {
    introHook: 'Lock down measurable engineering targets for your sector: 92% greywater recycling, 1.8 kg/citizen daily food output, and 7-day monsoon power autonomy.',
    videoSpotlight: {
      title: 'Per-Capita Resource Math & Sector Interface Specs',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Multiply per-capita daily rates (food, clean water, kWh) by population (1,500 residents) to size real sectors.',
        'Every floating sector depends on neighboring modules for power cables, greywater pipes, and safe walkways.',
        'Testable numerical limits turn a nice idea into a buildable engineering specification.'
      ]
    },
    selfPacedSteps: {
      guided: [
        '1. Review your role’s key engineering challenge and write 2 testable specifications.',
        '2. Check how your subsystem connects to at least one neighboring sector.',
        '3. Submit your sector specification to your Mastery Portfolio.'
      ],
      standard: [
        'Translate community needs into quantitative subsystem requirements and inter-sector interface specs.',
        'Log your Bill of Quantities (THB) share and verification criteria.'
      ],
      stretch: [
        'Build a full cross-sector dependency matrix identifying single points of failure during a barge impact or monsoon.'
      ]
    },
    academicConnections: [
      {
        subject: 'Mathematics',
        topic: 'Per-Capita Rates, Percentages & Resource Budgets',
        edmentumKeywords: ['math', 'ratio', 'percent', 'algebra'],
        coachFallbackGuide: 'Calculate total daily water and food demand for 1,500 citizens from per-capita rates.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'hexGrid',
        label: 'Test Sector Balance in Hex-Grid Lab',
        description: 'Verify energy, water, and food balance across your hexagonal layout.',
        actionType: 'phase',
        phaseTarget: 'hexgrid'
      }
    ],
    conceptCheck: [
      {
        id: 'hex-def-q1',
        prompt: 'If 1,500 citizens each need 1.8 kg of food per day, how much total food must the floating city supply daily?',
        options: [
          '1,500 kg/day',
          '2,700 kg/day',
          '4,500 kg/day'
        ],
        correctIndex: 1,
        explanation: '1,500 × 1.8 kg = 2,700 kg of food every day before counting reserve buffer!'
      },
      {
        id: 'hex-def-q2',
        prompt: 'Why is a greywater recycling target of 92% essential on a floating delta city?',
        options: [
          'It cuts freshwater intake and storage weight dramatically so barges stay buoyant during dry or storm weeks.',
          'Because rain never falls in Bangkok.',
          'To eliminate the need for clean drinking water tanks.'
        ],
        correctIndex: 0,
        explanation: 'Recycling greywater slashes dead-weight tank mass and keeps communities independent when river water quality drops.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Quantitative Demand Math', target: 'Calculates per-capita daily water, food, or power targets accurately for 1,500 citizens.' },
      { pillar: 'project', criterion: 'Inter-Sector Interface Spec', target: 'Lists at least 2 testable requirements and how your sector docks with a neighbor.' }
    ],
    aiCoachPrompts: [
      'Help me calculate daily food mass needed for 1,500 residents at 1.8 kg per citizen.'
    ]
  },
  ideate: {
    introHook: 'Design modular hexagonal hulls, snap-fit connectors, and vertical hydroponic or solar decks that assemble quickly and detach safely during a crisis.',
    videoSpotlight: {
      title: 'Hexagonal Geometry, Modular Connectors & Rapid Isolation',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Each interior angle of a regular hexagon measures 120°, letting identical decks lock flat with zero gaps.',
        'Modular snap-fit mooring brackets let crews detach one damaged sector without sinking the whole city.',
        'Vertical decks stack hydroponics, solar canopies, and shading while preserving open airflow.'
      ]
    },
    selfPacedSteps: {
      guided: [
        '1. Open 3D TinkerStudio and sketch a modular hexagonal platform or snap-fit connector.',
        '2. Run Mesh Check to verify printability and click "Save & Attach to Project Evidence".',
        '3. Compare two alternative deck layouts.'
      ],
      standard: [
        'Model your sector’s 3D structural deck or connector in TinkerStudio and attach it directly to Hex-City.',
        'Document how your design isolates failure during an emergency.'
      ],
      stretch: [
        'Optimize connector tolerances and modular buoyancy distribution across multi-hex clusters.'
      ]
    },
    academicConnections: [
      {
        subject: 'Engineering & Geometry',
        topic: '3D CAD Modeling, Modular Interfaces & Structural Symmetry',
        edmentumKeywords: ['geometry', 'engineering', 'design'],
        coachFallbackGuide: 'Ensure 60° hexagonal edge geometry and uniform connector tolerances for interlocking modules.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'tinker',
        label: 'Design Hex Module in 3D TinkerStudio',
        description: 'Model 3D hexagonal connectors or deck pods and save straight back to Hex-City.',
        actionType: 'route',
        routeHash: '#/tinker'
      }
    ],
    conceptCheck: [
      {
        id: 'hex-ide-q1',
        prompt: 'What is the interior angle of every corner of a regular hexagonal deck module?',
        options: [
          '90°',
          '108°',
          '120°'
        ],
        correctIndex: 2,
        explanation: 'Three 120° corners meet at 360°, which is why regular hexagons tessellate seamlessly with zero gaps!'
      },
      {
        id: 'hex-ide-q2',
        prompt: 'What is the biggest engineering advantage of modular detachable connectors between city hexagons?',
        options: [
          'They allow crews to isolate a damaged module quickly during a barge impact or storm repair.',
          'They make every hexagon heavier and harder to move.',
          'They prevent solar panels from facing the sun.'
        ],
        correctIndex: 0,
        explanation: 'Detachable connectors stop localized damage from cascading across the entire floating city.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Modular 3D Hex Design', target: 'Builds a clean 60°/120° TinkerStudio deck or connector that passes Mesh Check.' },
      { pillar: 'knowledge', criterion: 'Concept Comparison', target: 'Compares two deck or connector layouts explaining buoyancy and repair trade-offs.' }
    ],
    aiCoachPrompts: [
      'What internal angle do regular hexagon connectors need to snap together cleanly?'
    ]
  },
  prototype: {
    embeddedSteamLab: {
      id: 'hexgrid',
      label: '⬡ 3D Hex-Grid Floating City Lab',
      phaseTarget: 'hexgrid',
      toolKind: 'hexGrid'
    },
    introHook: 'Build your physical bench-lab prototype and digital 3D twin — whether a buoyancy hull test, solar-to-battery switch, biochar water filter, or 3D-printed connector.',
    videoSpotlight: {
      title: 'Bench Prototyping: Buoyancy Tests & Safe Low-Voltage Builds',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Test hull balance dry first, then add equal ballast slowly in a shallow tank while measuring tilt.',
        'Always mount 5V solar/battery wiring strictly above the splash line and isolated from water.',
        'Pair your physical bench-test photo with measurable before/after data (grams held, clarity, or volts).'
      ]
    },
    selfPacedSteps: {
      guided: [
        '1. Build or refine your subsystem 3D model in TinkerStudio (or bench prototype photo).',
        '2. Record one clear test measurement (buoyancy load, filter clarity, or battery switchover).',
        '3. Submit your prototype evidence directly for Coach Evaluation.'
      ],
      standard: [
        'Fabricate and test your role’s bench lab alongside your verified TinkerStudio 3D artifact.',
        'Document wiring/material safety and submit to Mastery Portfolio.'
      ],
      stretch: [
        'Integrate cross-sector physical interfaces so two student roles dock and exchange power/water data cleanly.'
      ]
    },
    academicConnections: [
      {
        subject: 'Engineering & Physics',
        topic: 'Prototyping, Experimental Measurement & Safety Testing',
        edmentumKeywords: ['physics', 'engineering', 'science'],
        coachFallbackGuide: 'Record baseline vs. loaded measurements and verify low-voltage DC circuit safety.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'tinker',
        label: 'Finalize 3D Prototype in TinkerStudio',
        description: 'Run Mesh Check + Auto-Fix and attach directly to Hex-City evidence.',
        actionType: 'route',
        routeHash: '#/tinker'
      },
      {
        toolKind: 'solarCar',
        label: 'Test Solar Power Curves in Solar Lab',
        description: 'Explore solar angle and output drop under cloud cover.',
        actionType: 'phase',
        phaseTarget: 'solar'
      }
    ],
    conceptCheck: [
      {
        id: 'hex-pro-q1',
        prompt: 'During a buoyancy tank test, what happens when you add a heavy battery block only to one outer edge of the foam hull?',
        options: [
          'The hull stays perfectly flat regardless of weight placement.',
          'The center of mass shifts off-center, creating a tipping torque that tilts that edge toward the water.',
          'Buoyant force disappears completely.'
        ],
        correctIndex: 1,
        explanation: 'Off-center mass creates an overturning moment; keeping heavy parts low and centered maximizes stability.'
      },
      {
        id: 'hex-pro-q2',
        prompt: 'Where must 5V solar and battery test wiring be placed during a floating-hull prototype test?',
        options: [
          'Inside the bottom of the water tank for cooling.',
          'Sealed inside a dry compartment mounted safely above the splash zone.',
          'Wrapped loosely around wet foam edges.'
        ],
        correctIndex: 1,
        explanation: 'Physical separation above the waterline prevents shorts, corrosion, and component damage.'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Bench Prototype & 3D Twin', target: 'Produces a verified TinkerStudio part or physical subsystem model with clean build quality.' },
      { pillar: 'knowledge', criterion: 'Baseline Measurement', target: 'Logs concrete loaded test data (buoyancy mass, filter clarity, or DC switchover reading).' }
    ],
    safetyCheck: {
      title: 'Pre-Build & Water-Tank Safety Check',
      coachRequired: true,
      items: [
        'Keep all low-voltage 5V solar/battery wiring physically above and sealed away from the water test tank.',
        'Use cutting mats, safety rulers, and coach supervision for foam-board knives or hot glue.',
        'Confirm hull stability dry before adding weighted ballast blocks in water.',
        'Get your coach to inspect wiring polarity and wet-zone separation before power-on.'
      ]
    },
    aiCoachPrompts: [
      'Give me a hint on testing whether my foam hull stays level when I add weight to one side.'
    ]
  },
  test: {
    introHook: 'Stress-test Hex-City against Bangkok crisis scenarios: a runaway barge hull impact, a 7-day monsoon blackout, or a biosecurity water alert!',
    videoSpotlight: {
      title: 'Crisis Stress-Testing: Monsoon Blackouts & Patch Protocols',
      duration: '4 min visual brief',
      keyTakeaways: [
        'Calculate battery autonomy directly: Storage (MWh) ÷ Load (MW) = Hours of backup power.',
        'Trace the single weakest link first when simulating a barge strike or cloudy monsoon week.',
        'Good resilience engineering records both the failure AND the manual override or patch that recovers it.'
      ]
    },
    selfPacedSteps: {
      guided: [
        '1. Pick one Crisis Scenario (Barge Impact or 7-Day Monsoon) and trace what breaks first in your sector.',
        '2. Design one concrete patch or manual override protocol.',
        '3. Log your Failure Mode & Patch evidence in your Mastery Portfolio.'
      ],
      standard: [
        'Run a structured crisis simulation in the Hex-Grid Lab and log resilience score recovery before and after patching.',
        'Submit verified test data and engineering iteration notes.'
      ],
      stretch: [
        'Quantify cascading multi-sector failure risks and verify redundant failsafes across power, water, and health.'
      ]
    },
    academicConnections: [
      {
        subject: 'Mathematics & Science',
        topic: 'Systems Resilience, Percentage Loss & Recovery Metrics',
        edmentumKeywords: ['math', 'data', 'statistics', 'science'],
        coachFallbackGuide: 'Measure percentage capacity retained during crisis scenarios and verify recovery thresholds.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'hexGrid',
        label: 'Run Crisis Simulation in Hex-Grid Lab',
        description: 'Stress-test your city grid and capture resilience recovery metrics.',
        actionType: 'phase',
        phaseTarget: 'hexgrid'
      }
    ],
    conceptCheck: [
      {
        id: 'hex-tst-q1',
        prompt: 'A floating city holds 40 MWh of battery storage and drops to an emergency load of 0.5 MW during a monsoon. How many hours will the backup last?',
        options: [
          '20 hours',
          '40 hours',
          '80 hours'
        ],
        correctIndex: 2,
        explanation: '40 MWh ÷ 0.5 MW = 80 hours (3.3 days) — showing why load shedding + secondary generation matter for a 7-day storm!'
      },
      {
        id: 'hex-tst-q2',
        prompt: 'After a crisis drops city water output from 100 L to 60 L, a patch restores it to 90 L. What percentage of original capacity is restored?',
        options: [
          '60%',
          '90%',
          '150%'
        ],
        correctIndex: 1,
        explanation: '90 L ÷ 100 L = 90% of baseline capacity recovered, meeting high resilience standards.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Crisis Telemetry Analysis', target: 'Measures capacity retained (%) and battery/resource duration accurately under stress.' },
      { pillar: 'project', criterion: 'Actionable Patch Protocol', target: 'Documents one realistic failure mode plus a verified patch or manual override.' }
    ],
    aiCoachPrompts: [
      'Walk me through calculating how many hours our 40 MWh battery bank lasts during a monsoon blackout.'
    ]
  },
  showcase: {
    introHook: 'Present Hex-City Thailand to Bangkok urban planners and families! Combine your 3D modules, Hex-Grid telemetry, and Canva blueprint into a compelling public showcase.',
    videoSpotlight: {
      title: 'Civic Expo Pitch: Data, Scale Model & Human Impact',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Open with the real Chao Phraya flood challenge before walking through technical subsystem specs.',
        'Back every feasibility claim with one concrete number (scale ratio, recovery %, or THB budget share).',
        'Highlight one honest bug your team caught during crisis testing and how your patch fixed it.'
      ]
    },
    selfPacedSteps: {
      guided: [
        '1. Create a visual Sector Blueprint Poster in Canva Studio and attach the view link back here.',
        '2. Prepare a 90-second demonstration of how your sector protects Bangkok families.',
        '3. Verify all evidence in your Mastery Portfolio for coach mastery validation.'
      ],
      standard: [
        'Design your team’s Hex-City Thailand Expo Poster in Canva Studio and link it directly to your portfolio.',
        'Deliver a clear evidence-backed pitch showing measurable resilience and THB feasibility.'
      ],
      stretch: [
        'Present a phased Chao Phraya deployment roadmap addressing environmental impact, civic governance, and maintenance economics.'
      ]
    },
    academicConnections: [
      {
        subject: 'English & Presentation',
        topic: 'Evidence-Backed Technical Storytelling & Civic Pitching',
        edmentumKeywords: ['english', 'writing', 'speaking', 'communication'],
        coachFallbackGuide: 'Lead with the human Bangkok flood challenge, prove feasibility with data, and explain one key iteration.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'canva',
        label: 'Design Hex-City Expo Poster in Canva',
        description: 'Create your showcase poster & blueprint deck and attach straight back to Hex-City.',
        actionType: 'route',
        routeHash: '#/canva'
      }
    ],
    conceptCheck: [
      {
        id: 'hex-shw-q1',
        prompt: 'Which opening makes a Bangkok urban-planning showcase most persuasive to families and engineers?',
        options: [
          'Listing every fastener size before mentioning floods.',
          'Connecting a real local flood risk to one verified resilience metric and a clear scale-model demonstration.',
          'Claiming the city can never experience any storms or maintenance needs.'
        ],
        correctIndex: 1,
        explanation: 'Ground your pitch in real human stakes, verified numbers, and a concrete physical or digital demo.'
      },
      {
        id: 'hex-shw-q2',
        prompt: 'Why should your final expo presentation include at least one failure caught during stress-testing?',
        options: [
          'It proves real engineering rigor and shows how evidence guided a stronger final design.',
          'To convince judges that the design should be abandoned.',
          'Because failing a test automatically earns full credit.'
        ],
        correctIndex: 0,
        explanation: 'Honest iteration evidence distinguishes authentic engineering from untested slogans.'
      }
    ],
    rubricCriteria: [
      { pillar: 'community', criterion: 'Evidence-Backed Civic Pitch', target: 'Delivers clear 90-second story uniting flood problem, resilience metrics, and THB feasibility.' },
      { pillar: 'project', criterion: 'Complete Blueprint Poster', target: 'Links a cohesive Canva Sector Poster, 3D artifact, and test reflection in portfolio.' }
    ],
    aiCoachPrompts: [
      'Help me structure a 90-second pitch for our Hex-City Water & Energy resilience design.'
    ],
    universeLink: {
      title: 'Continue Exploring in My Universe',
      description: 'Test modular colony survival strategies on deep-space ocean worlds!'
    }
  }
};

const LEVEL_UP_BRAIN_PHASES = {
  explore: {
    introHook: 'Ever wonder why a 3-hour gaming session feels like 15 minutes, while starting homework feels like climbing a wall? Hack the dopamine loop, then jump into My Universe for an active STEM mission!',
    videoSpotlight: {
      title: 'Why Gaming Hijacks Dopamine (and How to Take Back Control)',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Games give instant feedback, clear tiny quests, and visible XP bars — many brains, including many with ADHD, find that structure easier to start. Finding it hard to start isn’t laziness.',
        'Random loot boxes and auto-scroll spike dopamine fast and crash your energy right after.',
        'Tiny 5–10 minute starter sprints turn overwhelming tasks into playable quests.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Try the Dopamine Loop Simulator in Step 2 — slide Sleep to 8.5h and turn OFF loot-box alerts.',
        'Launch My Universe in Step 3 and play one active mission instead of passive scrolling.',
        'Answer the 2 quick check questions below and hit Step 4 to save your first win.'
      ],
      standard: [
        'Model your current sleep, scroll, and gaming pattern in the Dopamine Loop Simulator until Focus Energy hits >=75.',
        'Complete a quick STEM mission in My Universe and click Save & Return to attach it.',
        'Log one focus hijack and one healthy hyperfocus trigger in your Mastery Portfolio.'
      ],
      stretch: [
        'Compare variable-ratio reward loops (loot boxes) against mastery-based intrinsic loops (building a 3D prototype).',
        'Complete a Crew Mission in My Universe and analyze why clear micro-goals kept you engaged.',
        'Draft a 1-sentence dopamine rule you will test over the next 5 days.'
      ]
    },
    academicConnections: [
      {
        subject: 'Science',
        topic: 'Brain Reward Loops, Dopamine & Sleep Cycles',
        edmentumKeywords: ['biology', 'science', 'health', 'human', 'nervous'],
        coachFallbackGuide: 'Explain the difference between short dopamine spikes (notifications, auto-scroll) and steady flow focus (sleep + clear micro-goals).'
      },
      {
        subject: 'Mathematics',
        topic: 'Daily Time Ratios & Energy Percentages',
        edmentumKeywords: ['math', 'ratio', 'percent', 'algebra'],
        coachFallbackGuide: 'Calculate what percentage of your waking hours goes to passive scrolling vs. active creating.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'universe',
        label: 'Play a Mission in My Universe',
        description: 'Swap passive scrolling for an active STEM crew mission, then click Save & Return to Project.',
        actionType: 'route',
        routeHash: '#/dashboard/universe'
      },
      {
        toolKind: 'canva',
        label: 'Sketch Your Dopamine Trigger Map in Canva',
        description: 'Map what drains your energy vs. what puts you into superpower flow.',
        actionType: 'route',
        routeHash: '#/canva'
      }
    ],
    conceptCheck: [
      {
        id: 'brain-q1',
        prompt: 'Why does a 5-minute starter sprint work better for an ADHD brain than saying "finish the whole project tonight"?',
        options: [
          'It lowers the scary start barrier so your brain gets an early win and momentum.',
          'Because 5 minutes is always enough to finish an entire 7-week project.',
          'Because timers force you to never take breaks.'
        ],
        correctIndex: 0,
        explanation: 'Breaking the starting wall into 5–10 minutes creates quick momentum and dopamine from real progress!'
      },
      {
        id: 'brain-q2',
        prompt: 'What makes random loot boxes and endless short videos so hard to put down?',
        options: [
          'They have zero colors or sound effects.',
          'Unpredictable rewards keep your brain chasing "maybe the next tap will be amazing."',
          'They require 9 hours of sleep before opening.'
        ],
        correctIndex: 1,
        explanation: 'Unpredictable ("variable-ratio") rewards spike anticipation dopamine and make stopping feel frustrating.'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Dopamine Loop Understanding', target: 'Distinguishes passive reward spikes from intentional flow.' },
      { pillar: 'independence', criterion: 'Active Mission Completion', target: 'Completes simulator target + My Universe mission independently.' }
    ],
    aiCoachPrompts: [
      'Why is starting a task harder for ADHD than staying in hyperfocus?',
      'Help me spot one gaming trigger that keeps me up past midnight.'
    ],
    universeLink: {
      title: 'Active Play Quest: My Universe',
      description: 'Jump into a crew mission or storm challenge — active problem-solving trains focus!'
    }
  },
  empathise: {
    introHook: 'People read in different ways. Some people with dyslexia or ADHD say they notice 3D patterns, stories, and big-picture ideas quickly, yet cramped walls of text get in the way. Tune your calmest reading setup now!',
    videoSpotlight: {
      title: 'Why Text Walls Tire Out Dyslexic Eyes (and 4 Fixes That Work in Seconds)',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Wider letter spacing, taller line height, and shorter lines (45–60 characters) cut visual crowding dramatically.',
        'Warm cream or sage backgrounds reduce harsh white screen glare.',
        'Listening via Read-Aloud while scanning visuals uses two brain channels at once.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Turn ON the Easy-Read toggle at the top of this screen and press Read Aloud to hear it.',
        'Use the Sensory Reading Tuner in Step 2 until Reading Comfort hits >=85.',
        'Open Canva in Step 3 to build a 1-page visual "My Brain User Manual" using icons, not essays!'
      ],
      standard: [
        'Test 4 paper tints and spacing presets in the Sensory Reading Tuner to find your exact comfort recipe.',
        'Design a 1-page visual "My Brain User Manual" in Canva showing your strengths and focus helpers.',
        'Attach your Canva manual to your Mastery Portfolio.'
      ],
      stretch: [
        'Time yourself reading a cramped paragraph vs. your tuned Easy-Read preset and compute your comfort gain.',
        'Design an inclusive poster in Canva that teaches classmates how dyslexia and ADHD strengths work.',
        'Document 3 concrete accommodations you can self-advocate for in any class.'
      ]
    },
    academicConnections: [
      {
        subject: 'English & Communication',
        topic: 'Visual Hierarchy, Plain Language & Self-Advocacy',
        edmentumKeywords: ['english', 'reading', 'writing', 'communication', 'language'],
        coachFallbackGuide: 'Replace 1 dense 80-word paragraph with 3 crisp visual bullet icons that communicate the exact same idea faster.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'canva',
        label: 'Design "My Brain User Manual" in Canva',
        description: 'Build a 1-page visual guide of your strengths, triggers, and best focus tools.',
        actionType: 'route',
        routeHash: '#/canva'
      }
    ],
    conceptCheck: [
      {
        id: 'brain-emp-q1',
        prompt: 'Which combination helps reduce visual crowding for dyslexic readers the most?',
        options: [
          'Tiny 9px text stretching full width across a bright white screen.',
          'Generous line height, wider letter spacing, warm low-glare tint, and shorter lines.',
          'ALL CAPS paragraphs with zero spacing between lines.'
        ],
        correctIndex: 1,
        explanation: 'Shorter lines, generous spacing, and warm low-glare backgrounds let your eyes track smoothly.'
      }
    ],
    rubricCriteria: [
      { pillar: 'application', criterion: 'Personalized Sensory Setup', target: 'Identifies concrete spacing, tint, and audio preferences.' },
      { pillar: 'project', criterion: 'Visual Brain User Manual', target: 'Communicates strengths & focus helpers clearly with visuals.' }
    ],
    aiCoachPrompts: [
      'Give me 3 icon ideas for my Brain User Manual in Canva.',
      'How do I explain to teachers that audio + visuals help me learn faster?'
    ]
  },
  define: {
    introHook: 'Time blindness makes 2 hours feel like 10 minutes. No judgment — let’s use real ratios, fractions, and My Universe Maths Lab to see how many creative hours you can reclaim this year!',
    videoSpotlight: {
      title: 'The Power of Reclaiming 1 Hour a Day (Math That Changes Your Year)',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Trimming just 1 hour of autopilot scrolling per day reclaims 365 hours a year — enough to design a game or 3D collection.',
        'Ratios and percentages turn vague guilt into an empowering weekly game plan.',
        'Protecting >=8 hours of sleep boosts focus more than any willpower hack.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Use the Focus Budget Calculator in Step 2 to test reclaiming 5+ hours/week while keeping fun gaming time.',
        'Jump into My Universe Maths Lab (or Edmentum Math) in Step 3 to solve 2 quick ratio/percentage missions!',
        'Save your weekly Focus Ratio target in Step 4.'
      ],
      standard: [
        'Model your real weekly gaming, sleep, and creative hours in the Focus Budget Calculator.',
        'Complete a Maths Lab ratio/percentage challenge inside My Universe and link Edmentum Math if available.',
        'Write your exact personal Focus Ratio goal (e.g., 2h creating for every 3h gaming).'
      ],
      stretch: [
        'Calculate your exact annual reclaimed hours and design a multi-step energy budget accounting for 15-minute task-switching costs.',
        'Complete an advanced Maths Lab band in My Universe and verify your percentage calculations.',
        'Define 3 measurable success targets for your 5-day flow experiment.'
      ]
    },
    academicConnections: [
      {
        subject: 'Mathematics',
        topic: 'Ratios, Fractions, Percentages & Annual Scaling',
        edmentumKeywords: ['math', 'ratio', 'fraction', 'percent', 'algebra', 'statistics'],
        coachFallbackGuide: 'Compute % change = ((Old Hours - New Hours) / Old Hours) × 100, and scale weekly reclaimed hours × 52 weeks/year.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'universe',
        label: 'Open My Universe · Maths Lab',
        description: 'Open the Playground Maths Lab inside My Universe to crush ratio & percentage problems, then return here!',
        actionType: 'route',
        routeHash: '#/dashboard/universe'
      },
      {
        toolKind: 'edmentum',
        label: 'Open Edmentum Math Practice Hub',
        description: 'Access your linked Edmentum Math lessons or study guides and return straight to this stage.',
        actionType: 'route',
        routeHash: '#/edmentum'
      }
    ],
    conceptCheck: [
      {
        id: 'brain-def-q1',
        prompt: 'If you trade 7 hours/week of late-night scrolling for building projects, how many hours do you reclaim in 1 year (52 weeks)?',
        options: ['52 hours', '182 hours', '364 hours'],
        correctIndex: 2,
        explanation: '7 hours × 52 weeks = 364 hours — over 9 full work-weeks of pure creative time!'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Accurate Ratio & Percentage Math', target: 'Correctly calculates weekly % change and 52-week reclaimed hours.' },
      { pillar: 'independence', criterion: 'Realistic Self-Chosen Target', target: 'Keeps >=8h sleep and a realistic gaming budget.' }
    ],
    aiCoachPrompts: [
      'Help me calculate what % I cut if I go from 20h to 12h of gaming per week.',
      'How do I pick a gaming budget that feels fun and fair?'
    ],
    universeLink: {
      title: 'Maths Lab Inside My Universe',
      description: 'Earn Universe credits by solving ratio & percentage puzzles in Maths Lab!'
    }
  },
  ideate: {
    introHook: 'Phones pull us into gaming autopilot every time we check the clock. Let’s invent a physical, zero-screen 3D Focus Totem for your desk — with a tactile fidget ring and mission-card slot — in 3D TinkerStudio!',
    videoSpotlight: {
      title: 'Designing Tactile Desk Tools for ADHD & Kinesthetic Thinkers',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Keeping hands gently occupied with a silent tactile ring helps ADHD brains listen and plan.',
        'An angled card/timer slot keeps ONLY ONE task visible in front of your eyes.',
        'Physical desk cues replace phone-checking so notifications never hijack your flow.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Tune your totem dimensions in Step 2 (aim for Calm Score >=80).',
        'Click "Open Focus Totem in 3D TinkerStudio" in Step 3 — it loads your starter 3D model automatically!',
        'Customize the colors/shapes, run Mesh Check, and click Save & Attach to Project Evidence.'
      ],
      standard: [
        'Configure an ergonomic, desk-stable totem in the Focus Gadget Builder.',
        'Customize the Focus Totem preset in 3D TinkerStudio (add a timer slot, fidget groove, or initials).',
        'Run Mesh Check (score >=80) and attach directly to your Mastery Portfolio.'
      ],
      stretch: [
        'Engineer an integrated Micro:bit dock slot (52mm × 42mm) inside your 3D Focus Totem with cable routing.',
        'Verify clean manifold geometry in 3D TinkerStudio and export an orthographic Blueprint.',
        'Explain how physical ergonomics reduce visual and auditory distractions.'
      ]
    },
    academicConnections: [
      {
        subject: 'Engineering & Geometry',
        topic: '3D Spatial Reasoning, Volume & Millimeter Tolerances',
        edmentumKeywords: ['geometry', 'math', 'engineering', 'design', 'volume'],
        coachFallbackGuide: 'Calculate bounding-box volume (L × W × H in mm³) and check base width-to-height ratio so your totem never tips.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'tinker',
        label: 'Build Your 3D Focus Totem in TinkerStudio',
        description: 'Loads the Focus Totem starter 3D model — customize, run Mesh Check, and attach straight back!',
        actionType: 'route',
        routeHash: '#/tinker',
        starterTemplate: 'focus_totem'
      }
    ],
    conceptCheck: [
      {
        id: 'brain-id-q1',
        prompt: 'Why is a physical desk timer totem better than using your phone timer during a study sprint?',
        options: [
          'Phones cannot count seconds.',
          'Checking a phone timer exposes you to notifications and game apps that break focus.',
          'Physical objects always glow brighter than phones.'
        ],
        correctIndex: 1,
        explanation: 'Every time you wake your phone to check the time, notifications compete for your attention!'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: '3D Focus Totem Model', target: 'Print-ready 3D model customized in TinkerStudio with Mesh Check.' },
      { pillar: 'application', criterion: 'Zero-Screen Ergonomics', target: 'Explains how tactile/visual cues support ADHD or dyslexia.' }
    ],
    aiCoachPrompts: [
      'How wide should my 3D base be so a 70mm tall Focus Totem stays super stable?',
      'What tactile shape works best for quiet fidgeting during reading?'
    ]
  },
  prototype: {
    embeddedSteamLab: {
      id: 'coding',
      label: '🤖 Micro:bit Coding Lab',
      phaseTarget: 'coding',
      toolKind: 'microbit'
    },
    introHook: 'Don’t let game companies be the only ones writing algorithms that guide your attention. Open the Micro:bit Coding Lab and code YOUR OWN calm focus-sprint & stretch-break companion!',
    videoSpotlight: {
      title: 'Flip the Script: Code Your Own Attention Companion',
      duration: '3 min visual brief',
      keyTakeaways: [
        'A simple state machine (FOCUS -> STRETCH -> CELEBRATE) makes time visible without loud panic.',
        'Button A starts a 10-minute focus sprint; LED bars light up as you earn each minute.',
        'Button B triggers a 3-minute water + stretch reset so your brain stays fresh.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Launch the Micro:bit Coding Lab in Step 3.',
        'Build a simple focus-timer or break-alert script in MicroPython and test it in the simulator.',
        'Click Save Lab Session & Return to Project, then submit your prototype in Step 4!'
      ],
      standard: [
        'Code a 2-state Micro:bit focus & break companion (Focus Sprint + Stretch Alert) in the Micro:bit Coding Lab.',
        'Match your Micro:bit dock dimensions with your 3D Focus Totem in TinkerStudio.',
        'Attach your saved lab session and explain how your code prevents hyperfocus burnout.'
      ],
      stretch: [
        'Add tilt-to-snooze and progressive LED bar feedback in MicroPython so transitions feel rewarding like a game HUD.',
        'Document your state machine diagram and test edge cases (pausing mid-sprint).',
        'Attach both your Micro:bit session and updated 3D Focus Totem dock.'
      ]
    },
    academicConnections: [
      {
        subject: 'Computer Science',
        topic: 'State Machines, Loops, Conditionals & Timers',
        edmentumKeywords: ['computer', 'coding', 'python', 'programming', 'logic'],
        coachFallbackGuide: 'Trace states: IDLE -> FOCUS_SPRINT (10m) -> BREAK_RESET (3m) -> IDLE, using button inputs to transition cleanly.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'microbit',
        label: 'Code Your Companion in Micro:bit Lab',
        description: 'Write and test MicroPython focus-timer logic in the live robot/micro:bit simulator.',
        actionType: 'phase',
        phaseTarget: 'coding'
      },
      {
        toolKind: 'tinker',
        label: 'Refine Micro:bit Dock in 3D TinkerStudio',
        description: 'Adjust your Focus Totem 3D model to cradle your Micro:bit companion.',
        actionType: 'route',
        routeHash: '#/tinker',
        starterTemplate: 'focus_totem'
      }
    ],
    conceptCheck: [
      {
        id: 'brain-pro-q1',
        prompt: 'Why is a visual LED progress bar helpful for learners with ADHD time blindness?',
        options: [
          'It makes passing time visible at a glance without jarring alarm shocks.',
          'It slows down actual clock seconds.',
          'It turns off the internet automatically.'
        ],
        correctIndex: 0,
        explanation: 'Externalizing time visually helps your brain feel how much sprint is left calmly.'
      }
    ],
    rubricCriteria: [
      { pillar: 'application', criterion: 'Working Timer / Alert Logic', target: 'Demonstrates clean start, focus, and break states in Micro:bit Lab.' },
      { pillar: 'project', criterion: 'Maker Ownership', target: 'Connects code behavior to personal focus or transition needs.' }
    ],
    aiCoachPrompts: [
      'Give me a hint for structuring a 10-minute focus + 3-minute break loop in MicroPython.',
      'How can I show remaining sprint time on a 5×5 LED grid?'
    ]
  },
  test: {
    embeddedSteamLab: {
      id: 'plants',
      label: '🔬 Plant Microscope Lab',
      phaseTarget: 'plants',
      toolKind: 'plantLab'
    },
    introHook: 'Real scientists test on real data — never perfection! Run your focus system for 5 days, then explore how plants and resilient cities stay balanced in our STEAM labs to see why rest cycles matter in every living system.',
    videoSpotlight: {
      title: 'Systems Balance: Why Plants, Cities, and Brains All Need Cycles',
      duration: '3 min visual brief',
      keyTakeaways: [
        'Push any living system (a seedling, a city grid, or a teen brain) nonstop without recovery and output crashes.',
        'One rough day in a 5-day test is valuable data — ask "what trigger happened?" instead of giving up.',
        'Comparing Day 1 vs. Day 5 proves which tiny habit gave you the biggest energy boost.'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Enter your real 5-day numbers into the Flow Calculator in Step 2.',
        'Launch Plant Biology Lab OR Hex-Grid City Lab in Step 3 to see how systems collapse under overload vs. balanced cycles.',
        'Record 1 habit that worked great and 1 small tweak in Step 4.'
      ],
      standard: [
        'Evaluate your 5-day sleep, sprint, and gaming balance in the Flow Calculator.',
        'Run an overload vs. balance test in Plant Biology Lab or Hex-Grid City Lab and save your observation.',
        'Submit your 5-day data proof and next iteration tweak to your coach.'
      ],
      stretch: [
        'Calculate your percentage increase in completed sprints and percentage drop in late-night gaming across 5 days.',
        'Compare biological homeostasis (Plant Lab) with urban load balancing (Hex-Grid) and executive function energy cycles.',
        'Propose a v2 upgrade to your Focus Totem or Micro:bit timer based on your data.'
      ]
    },
    academicConnections: [
      {
        subject: 'Science & Data Analysis',
        topic: 'Homeostasis, Controlled Self-Experiments & Percent Change',
        edmentumKeywords: ['science', 'biology', 'data', 'statistics', 'experiment'],
        coachFallbackGuide: 'Compare your Day 1 baseline vs. Day 5 result and identify which single variable made the biggest difference.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'plantLab',
        label: 'Explore Balance in Plant Biology Lab',
        description: 'See how stress vs. balanced water/light cycles impact living cells, then save & return.',
        actionType: 'phase',
        phaseTarget: 'plants'
      },
      {
        toolKind: 'hexGrid',
        label: 'Test Overload vs. Balance in Hex-Grid City Lab',
        description: 'See how balancing energy & resilience keeps a Bangkok city thriving.',
        actionType: 'phase',
        phaseTarget: 'hexgrid'
      }
    ],
    conceptCheck: [
      {
        id: 'brain-test-q1',
        prompt: 'If Day 3 of your 5-day focus experiment goes off track, what does a good scientist do?',
        options: [
          'Quit the entire experiment immediately.',
          'Log what triggered the slip, adjust one small thing, and test Day 4.',
          'Hide Day 3 data so the chart looks perfect.'
        ],
        correctIndex: 1,
        explanation: 'Real experiments use setbacks as clues — adjusting one trigger is how lasting habits are built!'
      }
    ],
    rubricCriteria: [
      { pillar: 'knowledge', criterion: 'Evidence-Based Reflection', target: 'Uses honest 5-day numbers and connects to systems balance.' },
      { pillar: 'independence', criterion: 'Growth Mindset Iteration', target: 'Identifies one realistic v2 adjustment without self-blame.' }
    ],
    aiCoachPrompts: [
      'Day 3 was tough and I gamed longer than planned — help me turn that into useful experiment data.',
      'How is brain burnout similar to overloading a city power grid?'
    ]
  },
  showcase: {
    introHook: 'Time to own your story! Combine your 3D Focus Totem, Brain User Manual, Math proof, and My Universe wins into a crisp 3-slide Superpower Playbook that parents and coaches will actually understand in 60 seconds.',
    videoSpotlight: {
      title: 'How to Pitch Your Superpower Playbook in 60 Seconds',
      duration: '2 min visual brief',
      keyTakeaways: [
        'Slide 1: My Brain Superpowers & Focus Recipe (visual, zero dense walls of text).',
        'Slide 2: What I Built (3D Focus Totem + Micro:bit Timer + My Universe Maths/STEM wins).',
        'Slide 3: My Real Data Proof (hours/year reclaimed + how parents/coaches can support me best).'
      ]
    },
    selfPacedSteps: {
      guided: [
        'Open Canva in Step 3 and drop your screenshots onto 3 clean slides (or record a 60-sec voice/video demo!).',
        'Attach your Canva link or reflection in Step 4 and submit to your Coach.',
        'Celebrate — your coach-verified milestones will appear on your Parent Growth Dashboard!'
      ],
      standard: [
        'Create a 3-slide visual Superpower Playbook in Canva featuring your 3D Totem, Math ratios, and 5-day data.',
        'Submit your final showcase evidence to Mastery Portfolio & Coach Evaluation Desk.',
        'Share one clear "How you can support my focus" tip for your parent & coach.'
      ],
      stretch: [
        'Produce a multimedia showcase combining your 3D TinkerStudio Blueprint, Micro:bit code, and 5-day quantitative chart.',
        'Lead a 2-minute peer Q&A explaining how game-design mechanics can be repurposed for positive learning.',
        'Submit final portfolio evidence for human coach competency validation.'
      ]
    },
    academicConnections: [
      {
        subject: 'Communication & Self-Advocacy',
        topic: 'Audience-Friendly Visual Storytelling & Evidence Pitching',
        edmentumKeywords: ['english', 'speech', 'presentation', 'communication'],
        coachFallbackGuide: 'Lead with your strongest visual artifact and 1 clear number (e.g., "+260 hours/year reclaimed") before explaining details.'
      }
    ],
    creativeTools: [
      {
        toolKind: 'canva',
        label: 'Build 3-Slide Superpower Playbook in Canva',
        description: 'Combine your Brain User Manual, 3D Totem, and 5-Day Proof into a bold visual deck.',
        actionType: 'route',
        routeHash: '#/canva'
      },
      {
        toolKind: 'universe',
        label: 'Celebrate in My Universe',
        description: 'Carry your new focus superpowers into your next galaxy mission!',
        actionType: 'route',
        routeHash: '#/dashboard/universe'
      }
    ],
    conceptCheck: [
      {
        id: 'brain-shw-q1',
        prompt: 'What makes a 60-second Superpower Playbook pitch clearest for parents and coaches?',
        options: [
          'Three crowded paragraphs explaining every detail of dopamine chemistry.',
          'Three visual slides: Brain Superpowers, What I Built, and Real 5-Day Data Proof with one support request.',
          'Hiding any tough days from your 5-day sprint chart.'
        ],
        correctIndex: 1,
        explanation: 'Clear visual highlights plus one honest number and actionable ask help adults support your brain immediately.'
      },
      {
        id: 'brain-shw-q2',
        prompt: 'Why is sharing a real number like "+260 hours/year reclaimed" stronger than saying "I focused better"?',
        options: [
          'Concrete numbers show measurable impact and help you track what actually works for your focus.',
          'Adults only read paragraphs that have zero visuals.',
          'Numbers mean you never need to adjust your habits again.'
        ],
        correctIndex: 0,
        explanation: 'Quantifying small wins turns self-advocacy into clear, undeniable evidence you can build on!'
      }
    ],
    rubricCriteria: [
      { pillar: 'project', criterion: 'Complete Multi-Tool Portfolio', target: 'Unites 3D model, code/math evidence, and visual playbook.' },
      { pillar: 'independence', criterion: 'Self-Advocacy Clarity', target: 'Clearly communicates personal focus strengths and needs to adults.' }
    ],
    aiCoachPrompts: [
      'Help me write a bold 3-bullet script for my 60-second Superpower Playbook pitch.',
      'How can I ask my parents to support my gaming balance positively?'
    ],
    universeLink: {
      title: 'Level Up Continues in My Universe',
      description: 'Use your new 10-minute focus sprints to unlock higher galaxy ranks!'
    }
  }
};

export const INTERACTIVE_PROGRAM_PACKS = {
  'level-up-your-brain-2026': {
    programId: 'level-up-your-brain-2026',
    featured: true,
    bangkokContext: 'WeLearn Academy Bangkok — 2e Focus, Dyslexia & Gaming Superpower Quest',
    phases: LEVEL_UP_BRAIN_PHASES
  },
  'ecocool-smart-garden-2026': {
    programId: 'ecocool-smart-garden-2026',
    featured: true,
    bangkokContext: 'WeLearn Academy Bangkok — Independent PBL Learning Experience',
    phases: ECOCOOL_PHASES
  },
  'hex-city-thailand-2026': {
    programId: 'hex-city-thailand-2026',
    featured: true,
    bangkokContext: 'WeLearn Academy Bangkok — Modular Resilient Floating City Experience',
    phases: HEX_CITY_PHASES
  },
  ...EXTRA_INTERACTIVE_PROGRAM_PACKS
};

export function getInteractiveProgramPack(programId) {
  return INTERACTIVE_PROGRAM_PACKS[programId] || null;
}

export function hasInteractiveExperience(program) {
  if (!program) return false;
  if (getInteractiveProgramPack(program.id)) return true;
  return Array.isArray(program.phases) && program.phases.length > 0;
}

export function getInteractivePhasePack(programId, phaseId) {
  const pack = getInteractiveProgramPack(programId);
  if (!pack || !phaseId) return null;
  const key = String(phaseId).toLowerCase();
  if (pack.phases[key]) return pack.phases[key];
  if (key === 'share' && pack.phases.showcase) return pack.phases.showcase;
  if (key === 'showcase' && pack.phases.share) return pack.phases.share;
  if (key === 'reflect' && (pack.phases.showcase || pack.phases.share)) {
    return pack.phases.showcase || pack.phases.share;
  }
  // Match partial phase keys (e.g. 'phase-1-explore' -> 'explore')
  const matchedKey = Object.keys(pack.phases).find((k) => key.includes(k));
  return matchedKey ? pack.phases[matchedKey] : null;
}

/**
 * Synthesizes a clean EcoCool-style Mission Cockpit pack for any custom
 * coach-authored PBL stage that does not yet have a built-in pack or
 * custom `phase.interactive` config.
 */
function buildDefaultInteractiveStagePack(program, phase) {
  const phaseTitle = phase.title || 'This Stage';
  const goal = (phase.learningGoal || phase.goal || phase.instructions || '').trim();
  const tasks = Array.isArray(phase.tasks) ? phase.tasks.filter(Boolean) : [];
  const sessionTitles = Array.isArray(phase.sessions)
    ? phase.sessions.map((s) => s?.title || s?.sessionTitle).filter(Boolean)
    : [];
  const rawDeliverables = Array.isArray(phase.evidence) && phase.evidence.length
    ? phase.evidence.filter(Boolean)
    : (Array.isArray(phase.deliverables) ? phase.deliverables.filter(Boolean) : []);
  const deliverables = cleanDeliverableLabels(rawDeliverables);
  const starters = Array.isArray(phase.aiPromptStarters) ? phase.aiPromptStarters.filter(Boolean) : [];

  const baseSteps = tasks.length
    ? tasks.slice(0, 4)
    : (sessionTitles.length
      ? sessionTitles.slice(0, 4).map((t) => `Work through: ${t}.`)
      : [
          `Explore the core question for ${phaseTitle}.`,
          'Build or test a quick idea using one SPARK Quest Tool in Step 3.',
          'Capture one clear piece of evidence or reflection in Step 4.'
        ]);

  const defaultTools = ['canva', 'tinker', 'universe', 'edmentum']
    .map((k) => CREATIVE_TOOL_CATALOG.find((t) => t.toolKind === k))
    .filter(Boolean);

  return {
    introHook: goal || `Work through ${phaseTitle} for ${program.title || 'this project'} one calm step at a time.`,
    videoSpotlight: {
      title: `${phaseTitle} — Quick Mission Brief`,
      duration: 'Visual guide',
      keyTakeaways: [
        goal || `Focus on the main outcome for ${phaseTitle}.`,
        deliverables[0] ? `Target evidence: ${deliverables[0]}` : 'Test one small idea and record what actually happened.',
        'Share your work in Step 4 so your coach can confirm mastery and give feedback.'
      ]
    },
    selfPacedSteps: {
      guided: baseSteps,
      standard: baseSteps,
      stretch: [
        ...baseSteps.slice(0, 2),
        'Add a measurable comparison (before vs. after) and justify your trade-offs clearly.'
      ]
    },
    academicConnections: [
      {
        subject: program.theme || 'Project Inquiry',
        topic: phaseTitle,
        edmentumKeywords: ['science', 'math', 'english', 'writing'],
        coachFallbackGuide: goal || 'Connect your hands-on build to real evidence, numbers, and clear reasoning.'
      }
    ],
    creativeTools: defaultTools,
    conceptCheck: [],
    rubricCriteria: deliverables.length
      ? deliverables.slice(0, 2).map((d, i) => ({
          pillar: i === 0 ? 'project' : 'knowledge',
          criterion: d,
          target: 'Submitted clearly with a brief learner reflection.'
        }))
      : [
          { pillar: 'project', criterion: 'Stage Evidence', target: 'Includes concrete output, link, or test note.' },
          { pillar: 'independence', criterion: 'Clear Reflection', target: 'Explains what worked and one next step.' }
        ],
    aiCoachPrompts: starters.length
      ? starters
      : [
          `What is one quick 5-minute starter step for ${phaseTitle}?`,
          `What evidence should I include to show my learning in ${phaseTitle}?`
        ],
    universeLink: {
      title: 'Connect to My Universe',
      description: 'Reinforce science, maths, and teamwork skills in a live crew mission.'
    },
    embeddedSteamLab: null
  };
}

/**
 * Reusable Interactive Stage Resolver:
 * Works for ANY PBL program (all 13 built-in programs AND any custom coach-authored
 * Program Maker unit!). Coach-authored `phase.interactive` fields take priority and
 * merge cleanly over built-in or synthesized default packs, preserving all coach
 * videos, quizzes, and rubrics.
 */
/** A stage's videos: the one its guide recommends, then any its coach added. */
export function stageVideos(program, phase) {
  const pack = resolveInteractiveStagePack(program, phase);
  const own = pack?.guided?.video || pack?.introVideo;
  const added = Array.isArray(phase.videos) ? phase.videos : [];
  return own ? [own, ...added.filter((v) => v.id !== own.id && v.embedUrl !== own.embedUrl)] : added;
}

/** Two versions of a program can share an id, so the guide follows the stage title being shown. */
function guideFor(phase, pack) {
  const own = pack.guided?.byTitle?.[phase.title];
  if (!own) return pack;
  const { lab, ...words } = own;
  return { ...pack, ...(lab === undefined ? {} : { embeddedSteamLab: lab }), guided: { ...pack.guided, ...words } };
}

export function resolveInteractiveStagePack(program, phase) {
  if (!program || !phase) return null;
  const phaseId = phase.id || phase.phaseId || 'explore';
  const builtIn = getInteractivePhasePack(program.id, phaseId);
  const authored = phase.interactive && typeof phase.interactive === 'object' ? phase.interactive : null;

  // Map stage-authored quizzes even when `phase.interactive` is absent (e.g., Solar Motion)
  const authoredQuiz = Array.isArray(phase.quiz) && phase.quiz.length > 0
    ? phase.quiz.map((q, idx) => ({
        id: q.id || `stage-q-${idx}`,
        prompt: q.prompt,
        options: Array.isArray(q.options) ? q.options : [],
        correctIndex: Number.isInteger(q.correctIndex) ? q.correctIndex : (Array.isArray(q.answers) ? q.answers[0] : 0),
        explanation: q.explanation || ''
      }))
    : [];

  if (!builtIn && !authored) {
    const defPack = buildDefaultInteractiveStagePack(program, phase);
    return authoredQuiz.length > 0 ? { ...defPack, conceptCheck: authoredQuiz } : defPack;
  }

  const base = guideFor(phase, builtIn || buildDefaultInteractiveStagePack(program, phase));

  if (!authored) {
    return authoredQuiz.length > 0 ? { ...base, conceptCheck: authoredQuiz } : base;
  }

  const authoredSteps = authored.selfPacedSteps || {};
  const mergedSteps = {
    guided: authoredSteps.guided?.length ? authoredSteps.guided : (base.selfPacedSteps?.guided || []),
    standard: authoredSteps.standard?.length ? authoredSteps.standard : (base.selfPacedSteps?.standard || []),
    stretch: authoredSteps.stretch?.length ? authoredSteps.stretch : (base.selfPacedSteps?.stretch || [])
  };

  return {
    ...base,
    // An opening the coach wrote replaces the guided one.
    ...(base.guided && authored.introHook?.trim() ? { guided: { ...base.guided, lead: null } } : {}),
    introHook: authored.introHook?.trim() ? authored.introHook.trim() : base.introHook,
    selfPacedSteps: mergedSteps,
    academicConnections: authored.academicConnections?.length ? authored.academicConnections : (base.academicConnections || []),
    creativeTools: authored.creativeTools?.length ? authored.creativeTools : (base.creativeTools || []),
    rubricCriteria: authored.rubricCriteria?.length ? authored.rubricCriteria : (base.rubricCriteria || []),
    aiCoachPrompts: authored.aiCoachPrompts?.length ? authored.aiCoachPrompts : (base.aiCoachPrompts || []),
    conceptCheck: authoredQuiz.length > 0 ? authoredQuiz : (base.conceptCheck || []),
    safetyCheck: authored.safetyCheck || base.safetyCheck || null,
    embeddedSteamLab: base.embeddedSteamLab || null
  };
}

/**
 * Matches truthful live Edmentum enrolled courses against a stage's subject keywords.
 * Never fabricates course IDs: returns matched live courses only when present.
 */
export function matchEdmentumCoursesForStage(enrolledCourses = [], academicConnections = []) {
  if (!Array.isArray(enrolledCourses) || enrolledCourses.length === 0) return [];
  const keywords = new Set();
  for (const conn of academicConnections || []) {
    (conn.edmentumKeywords || []).forEach((kw) => keywords.add(String(kw).toLowerCase()));
    if (conn.subject) keywords.add(String(conn.subject).toLowerCase());
  }
  return enrolledCourses.filter((course) => {
    const haystack = `${course.title || ''} ${course.subject || ''}`.toLowerCase();
    for (const kw of keywords) {
      if (kw && haystack.includes(kw)) return true;
    }
    return false;
  });
}
