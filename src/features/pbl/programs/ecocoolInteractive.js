/**
 * Interactive Self-Paced Stage Enrichment Pack for EcoCool (ecocool-smart-garden-2026).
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

const ECOCOOL_PHASES = {
  explore: {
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
    aiCoachPrompts: [
      'My moisture reading jumps up and down by 30 units — give me a hint on how to smooth it in code.',
      'Check my state-machine conditions for watering only when soil is dry and it is past 17:00.'
    ]
  },
  test: {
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

export const INTERACTIVE_PROGRAM_PACKS = {
  'ecocool-smart-garden-2026': {
    programId: 'ecocool-smart-garden-2026',
    featured: true,
    bangkokContext: 'WeLearn Academy Bangkok — Independent PBL Learning Experience',
    phases: ECOCOOL_PHASES
  }
};

export function getInteractiveProgramPack(programId) {
  return INTERACTIVE_PROGRAM_PACKS[programId] || null;
}

export function getInteractivePhasePack(programId, phaseId) {
  const pack = getInteractiveProgramPack(programId);
  if (!pack || !phaseId) return null;
  const key = String(phaseId).toLowerCase();
  if (pack.phases[key]) return pack.phases[key];
  if (key === 'share' && pack.phases.showcase) return pack.phases.showcase;
  if (key === 'reflect' && pack.phases.showcase) return pack.phases.showcase;
  // Match partial phase keys (e.g. 'phase-1-explore' -> 'explore')
  const matchedKey = Object.keys(pack.phases).find((k) => key.includes(k));
  return matchedKey ? pack.phases[matchedKey] : null;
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
