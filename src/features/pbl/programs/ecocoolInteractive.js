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
  }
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

const HEX_CITY_PHASES = {
  explore: {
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
    aiCoachPrompts: [
      'What questions should I ask to understand how flood-prone families prioritize safety vs. community space?'
    ]
  },
  define: {
    introHook: 'Lock down measurable engineering targets for your sector: 92% greywater recycling, 1.8 kg/citizen daily food output, and 7-day monsoon power autonomy.',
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
    conceptCheck: [],
    aiCoachPrompts: [
      'Help me calculate daily food mass needed for 1,500 residents at 1.8 kg per citizen.'
    ]
  },
  ideate: {
    introHook: 'Design modular hexagonal hulls, snap-fit connectors, and vertical hydroponic or solar decks that assemble quickly and detach safely during a crisis.',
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
    conceptCheck: [],
    aiCoachPrompts: [
      'What internal angle do regular hexagon connectors need to snap together cleanly?'
    ]
  },
  prototype: {
    introHook: 'Build your physical bench-lab prototype and digital 3D twin — whether a buoyancy hull test, solar-to-battery switch, biochar water filter, or 3D-printed connector.',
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
    conceptCheck: [],
    aiCoachPrompts: [
      'Give me a hint on testing whether my foam hull stays level when I add weight to one side.'
    ]
  },
  test: {
    introHook: 'Stress-test Hex-City against Bangkok crisis scenarios: a runaway barge hull impact, a 7-day monsoon blackout, or a biosecurity water alert!',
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
    conceptCheck: [],
    aiCoachPrompts: [
      'Walk me through calculating how many hours our 40 MWh battery bank lasts during a monsoon blackout.'
    ]
  },
  showcase: {
    introHook: 'Present Hex-City Thailand to Bangkok urban planners and families! Combine your 3D modules, Hex-Grid telemetry, and Canva blueprint into a compelling public showcase.',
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
    conceptCheck: [],
    aiCoachPrompts: [
      'Help me structure a 90-second pitch for our Hex-City Water & Energy resilience design.'
    ],
    universeLink: {
      title: 'Continue Exploring in My Universe',
      description: 'Test modular colony survival strategies on deep-space ocean worlds!'
    }
  }
};

export const INTERACTIVE_PROGRAM_PACKS = {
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
 * Reusable Interactive Stage Resolver:
 * Works for ANY PBL program (EcoCool, Hex-City Thailand, or any custom coach-authored
 * Program Maker unit!). Coach-authored `phase.interactive` fields take priority and
 * merge cleanly over built-in packs, preserving all coach videos, quizzes, and rubrics.
 */
export function resolveInteractiveStagePack(program, phase) {
  if (!program || !phase) return null;
  const phaseId = phase.id || phase.phaseId || 'explore';
  const builtIn = getInteractivePhasePack(program.id, phaseId);
  const authored = phase.interactive && typeof phase.interactive === 'object' ? phase.interactive : null;

  if (!builtIn && !authored) {
    return null;
  }

  const base = builtIn || {
    introHook: phase.learningGoal || phase.goal || phase.instructions || '',
    selfPacedSteps: { guided: [], standard: [], stretch: [] },
    academicConnections: [],
    creativeTools: [],
    conceptCheck: [],
    rubricCriteria: [],
    aiCoachPrompts: []
  };

  if (!authored) return base;

  const authoredSteps = authored.selfPacedSteps || {};
  const mergedSteps = {
    guided: authoredSteps.guided?.length ? authoredSteps.guided : (base.selfPacedSteps?.guided || []),
    standard: authoredSteps.standard?.length ? authoredSteps.standard : (base.selfPacedSteps?.standard || []),
    stretch: authoredSteps.stretch?.length ? authoredSteps.stretch : (base.selfPacedSteps?.stretch || [])
  };

  // Include stage-authored quizzes cleanly alongside built-in formative checks
  const authoredQuiz = Array.isArray(phase.quiz) && phase.quiz.length > 0
    ? phase.quiz.map((q, idx) => ({
        id: q.id || `stage-q-${idx}`,
        prompt: q.prompt,
        options: Array.isArray(q.options) ? q.options : [],
        correctIndex: Number.isInteger(q.correctIndex) ? q.correctIndex : (Array.isArray(q.answers) ? q.answers[0] : 0),
        explanation: q.explanation || ''
      }))
    : [];

  return {
    ...base,
    introHook: authored.introHook?.trim() ? authored.introHook.trim() : base.introHook,
    selfPacedSteps: mergedSteps,
    academicConnections: authored.academicConnections?.length ? authored.academicConnections : (base.academicConnections || []),
    creativeTools: authored.creativeTools?.length ? authored.creativeTools : (base.creativeTools || []),
    rubricCriteria: authored.rubricCriteria?.length ? authored.rubricCriteria : (base.rubricCriteria || []),
    aiCoachPrompts: authored.aiCoachPrompts?.length ? authored.aiCoachPrompts : (base.aiCoachPrompts || []),
    conceptCheck: authoredQuiz.length > 0 ? authoredQuiz : (base.conceptCheck || [])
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
