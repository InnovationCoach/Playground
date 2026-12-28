/** The 7-mission robotic hand, kept only to recognise saved copies of it (see programEditions.js). */
export const RETIRED_BIOMECHANICS_HAND = {
  id: 'biomechanics-robotics-2026',
  slug: 'biomechanics-robotics-2026',
  title: 'Quantitative Biomechanics & Bio-Inspired Robotics',
  drivingQuestion: 'How might we engineer bio-inspired prosthetic mechanisms or robotic limbs using kinematic analysis and 3D rapid prototyping?',
  theme: 'Biomimetic Robotics & Human Ergonomics',
  impact: {
    people: 'Develops affordable, accessible assistive mechanisms for individuals with upper-limb differences.',
    environment: 'Applies biomimicry principles to minimize motor energy consumption and lightweight structures.'
  },
  frameworkId: 'welearn-dt',
  frameworkVersion: 1,
  ageBand: '14-16',
  durationWeeks: 12,
  authorId: 'system-library',
  source: 'library',
  status: 'published',
  visibility: 'centre',
  tags: ['biomechanics', 'robotics', 'prosthetics', 'engineering', 'cad', 'microbit', 'biomimicry'],
  phases: [
    {
      phaseId: 'explore',
      title: 'Explore: Natural Anatomy & Mechanical Linkages',
      learningGoal: 'Examine human musculoskeletal anatomy and animal biomechanics to identify tendon linkage geometries.',
      sessions: [
        {
          title: 'Anatomy Kinematics & Bio-Inspired Linkages',
          minutes: 90,
          activities: [
            'Dissect avian tendon mechanisms or analyze high-speed motion capture of human hand articulation.',
            'Calculate mechanical advantage in class 1, 2, and 3 lever systems.',
            'Measure maximum grip force and degrees of freedom in human hands.'
          ]
        }
      ],
      tools: ['Dynamometer', 'Kinematic Software Tracker', 'Skeletal Models'],
      deliverables: ['Linkage kinematics diagram', 'Grip force measurement data table'],
      coachCue: 'Highlight how human tendons route through pulleys (annular ligaments) to eliminate bulk.'
    },
    {
      phaseId: 'empathise',
      title: 'Empathise: Ergonomics & Assistive Technology Needs',
      learningGoal: 'Understand daily living challenges and sensory feedback requirements for prosthetic users.',
      sessions: [
        {
          title: 'Assistive Ergonomics & User Needs Analysis',
          minutes: 90,
          activities: [
            'Simulate one-handed daily living activities (zipping jacket, typing, pouring water).',
            'Interview assistive technology specialists or occupational therapists.',
            'Identify critical weight thresholds (prosthesis must be under 350g to prevent shoulder fatigue).'
          ]
        }
      ],
      tools: ['Ergonomic Assessment Protocol', 'Simulation Constraints Kit'],
      deliverables: ['User requirements profile', 'Ergonomic constraint specification'],
      coachCue: 'Emphasize that the lightest device with high comfort often beats an over-engineered heavy hand.'
    },
    {
      phaseId: 'define',
      title: 'Define: Actuation & Payload Target Specifications',
      learningGoal: 'Set precise quantitative engineering goals for payload capacity, actuation speed, and weight.',
      sessions: [
        {
          title: 'Actuator Sizing & Degrees-of-Freedom Spec',
          minutes: 90,
          activities: [
            'Calculate required servo torque for a 500g vertical pinch payload.',
            'Specify motor voltage, current draw, and lithium battery capacity.',
            'Establish pass/fail criteria for 5 standard grasping shapes (cylinder, sphere, pinch).'
          ]
        }
      ],
      tools: ['Motor Torque Calculator', 'Battery Sizing Worksheet'],
      deliverables: ['Engineering requirements document', 'Payload & battery target matrix'],
      coachCue: 'Guide learners in verifying servo stall currents to avoid brownout resets.'
    },
    {
      phaseId: 'ideate',
      title: 'Ideate: Compliant Mechanisms & Tendon Routing',
      learningGoal: 'Design innovative compliant flexible hinges (living hinges) and non-stretch tendon routing paths.',
      sessions: [
        {
          title: 'Compliant Joint Design & Tendon Routing',
          minutes: 90,
          activities: [
            'Design 3D-printable flexible TPU hinges eliminating metallic pin joints.',
            'Prototype Dyneema cord routing paths to optimize curling motion.',
            'Simulate stress concentrations in CAD FEA tools.'
          ]
        }
      ],
      tools: ['Fusion 360 / Onshape', 'Laser Cut MDF / Cardboard', 'Dyneema Cord'],
      deliverables: ['Joint flexure comparison models', 'Tendon routing schematic'],
      coachCue: 'TPU compliant joints reduce part count from 20 down to 1!'
    },
    {
      phaseId: 'prototype',
      title: 'Prototype: 3D Printing & Microcontroller Firmware',
      learningGoal: 'Print mechanical finger assemblies, calibrate high-torque servos, and program EMG / flex sensor controls.',
      sessions: [
        {
          title: 'Mechanical Assembly & Servo Actuation',
          minutes: 90,
          activities: [
            '3D print palm and finger phalanges in carbon-fiber reinforced PETG and TPU.',
            'Assemble servo motor harness and string tensioning turnbuckles.',
            'Practise servo code in the Micro:bit & Coding Lab simulator, then write MicroPython for the micro:bit that maps potentiometer / flex sensor input to servo angles.'
          ]
        }
      ],
      tools: ['Bambu 3D Printer', 'BBC micro:bit V2', 'Metal Gear Servos', 'Bench Power Supply'],
      deliverables: ['Assembled robotic hand prototype', 'MicroPython control code for the micro:bit'],
      coachCue: 'Ensure separate power rails for logic and high-current servo motors.'
    },
    {
      phaseId: 'test',
      title: 'Test & Improve: Grasping Benchmarks & Stress Cycles',
      learningGoal: 'Subject the robotic hand to 500-cycle grip endurance tests and payload weight measurements.',
      sessions: [
        {
          title: 'Payload Testing & Cycle Endurance',
          minutes: 90,
          activities: [
            'Execute 500 automated open/close cycles logging servo temperatures and cable wear.',
            'Benchmark grasp success rate across 10 varied objects (egg, key, soda can, pencil).',
            'Reinforce cable termination anchors that show signs of fraying.'
          ]
        }
      ],
      tools: ['Test Object Set', 'Infrared Thermometer', 'Cycle Counter Rig'],
      deliverables: ['Grip test evaluation matrix', 'Failure cycle report & mechanical modifications'],
      coachCue: 'Encourage testing delicate objects like eggs to demonstrate compliant touch control.'
    },
    {
      phaseId: 'showcase',
      title: 'Showcase: Live Robotics Demonstration & Expo',
      learningGoal: 'Demonstrate functional robotic prosthesis in real time, showcasing grasping capability and technical documentation.',
      sessions: [
        {
          title: 'Live Actuation Demo & Technical Poster Session',
          minutes: 90,
          activities: [
            'Perform live dexterity demonstration grasping and lifting objects in front of evaluators.',
            'Present technical engineering poster highlighting biomimetic advantages.',
            'Provide open-source CAD repository link for assistive community reuse.'
          ]
        }
      ],
      tools: ['Demo Arena', 'Technical Poster', 'Live Video Feed'],
      deliverables: ['Demonstration performance', 'Technical poster PDF', 'Open-source build repository'],
      coachCue: 'Have learners explain the exact mechanical advantage equation behind their joint.'
    }
  ],
  searchTokens: [],
  createdAt: 1729000000000,
  updatedAt: 1729000000000,
  publishedAt: 1729000000000
};
