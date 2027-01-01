/** The coach's guide for the moving-floor project: 24 sessions, one or two 45-minute missions each. Session numbers never change. */
const s = (stage, title, learningGoal, activities, teacherTips, prompt, reflectionPrompt, durationMin = 45) => ({ stage, title, learningGoal, activities, teacherTips, prompt, reflectionPrompt, durationMin });

export const COACH_SESSIONS = {
  1: s('explore', 'How can a footstep make electricity?', 'Learners test three methods in the simulator and explain which one is best.',
    ['Watch the introduction video together, then make a guess.', 'Try the three methods and run one fair test for each.', 'Copy the numbers into the table.', 'Write a claim, evidence and a reason.'],
    'The numbers in the simulator are simulated. Say so. If a learner compares methods with different weights, ask “Is that fair?”', 'Results table, and a claim with evidence and a reason.', 'What surprised you in your results?'),
  2: s('explore', 'Build a small moving floor', 'Learners build a small floor that flashes an LED, with a hard stop at 5 mm.',
    ['Mission 1: build the panel, springs and hard stops, then add the motor.', 'Mission 2: add the diodes, capacitor, clamp and LED. Then test it by hand.'],
    'Build it once yourself first. Check the capacitor’s + and − and the 5.1 V clamp before anyone presses the panel. You do the cutting, hot glue and soldering with them.', 'A photo of the small floor, with its parts named.', 'Which part was hardest to get right? Why?', 90),
  3: s('empathise', 'Ask three people', 'Learners find out what different people need from a floor.',
    ['Practise one interview in pairs.', 'Talk to three different people on the campus you have now.', 'Write their words, then write what each person needs.'],
    'Agree who learners may talk to, and where. No names, photos or recordings. Try to include someone who finds walking hard.', 'Notes from three people, without names.', 'Whose answer changed your mind?'),
  4: s('empathise', 'Count footsteps and choose a place', 'Learners count people fairly and choose a safe place for the floor.',
    ['Mission 1: count people at three places, 5 minutes each.', 'Mission 2: count again at another time. Compare the places and check that the best one is safe.'],
    'Do the two missions at different times of day. The stairs are often the busiest place, and never a safe one. Current and future student numbers come from you.', 'Two counts at each of three places, the chosen place and the reason.', 'Is the busiest place always the best place?', 90),
  5: s('define', 'What can footsteps really power?', 'Learners use their own count to find a job the floor can do.',
    ['Look at the count from stage 2.', 'Compare four jobs and see how many steps each one needs.', 'Choose a job that is possible.'],
    'Most learners hope to charge a phone. Let them find out that it needs far too many steps. 50 kg on a 5 mm panel gives 2.45 J at most.', 'The chosen job and the number of steps it needs.', 'What did you think a footstep could power before today?'),
  6: s('define', 'Why do we need each part?', 'Learners explain the diodes, the capacitor and the clamp.',
    ['Follow the energy from the foot to the LED.', 'Answer the three circuit questions.', 'Use the small floor from stage 1 to show each part.'],
    'Use the real small floor while they answer. The Bridge Rectifier Bench in the Toolkit is a good extra for fast finishers.', 'A short explanation of each part.', 'Which part would you explain to a younger student, and how?'),
  7: s('define', 'Write the design rules', 'Learners write rules that they can test later.',
    ['Read the notes from the three people again.', 'Write the problem in one sentence.', 'Fill in every design rule, with a number and a unit.'],
    'Ask “How will you test that?” for every rule. The safety limits are fixed: 5 mm or less, and under 12 V.', 'A one-page design plan.', 'Which rule will be the hardest to meet?'),
  8: s('define', 'Check the plan with your coach', 'Learners get feedback and improve their design plan.',
    ['Swap plans with another team. Ask one question each.', 'Change one thing in the plan.', 'Show the plan to your coach.'],
    'Spare time is planned here for teams who are still writing. Do not start designing before the job and the rules are clear.', 'The design plan after feedback.', 'What did the other team help you to see?'),
  9: s('ideate', 'Try three ideas', 'Learners see how a gear, a lever and a spring use a small movement.',
    ['Step on each 3D model and watch what moves.', 'Make the lever from cardboard.', 'Say which part moves the most.'],
    'Listen for “the lever makes more energy”. It does not. It makes a bigger movement with a smaller push.', 'One sentence about each idea.', 'Which idea would you trust under your own foot?'),
  10: s('ideate', 'Draw two designs', 'Learners draw and explain two different designs.',
    ['Draw the first design on paper, with arrows and names.', 'Draw a second design that works in another way.', 'Write how each one works.'],
    'The two designs must really be different. Changing the colour or size is not a second design.', 'Photos of two labelled sketches.', 'Could a friend build it from your drawing?'),
  11: s('ideate', 'Compare and choose', 'Learners score both designs with the same questions, then choose.',
    ['Score both designs: movement, safety, easy to build, parts.', 'Choose one and write why.', 'Explain the choice to another team.'],
    'A design that is not safe cannot win, even with a high score.', 'The comparison table and the reason.', 'What did you like in the design you did not choose?'),
  12: s('ideate', 'Plan the build', 'Teams check every part and share the jobs.',
    ['Check the parts list.', 'Choose a builder, an electrician, a coder and a recorder.', 'Show the plan to your coach before building.'],
    'Order missing parts now. In a small team, one learner can have two jobs. Say yes to each plan before any cutting starts.', 'The parts list and the team jobs.', 'What could go wrong, and what will you do?'),
  13: s('prototype', 'Build the base and the springs', 'Teams make a panel that moves 5 mm or less.',
    ['Read the safety rules together.', 'Fit the four springs and the four hard stops.', 'Press by hand and measure the movement.'],
    'Measure the movement yourself. More than 5 mm means stop and fix the hard stops. An adult helps with all cutting.', 'A photo of the base and the measured movement.', 'How do you know that the panel is safe to press?'),
  14: s('prototype', 'Make the motor move', 'Teams connect the panel to the motor or the magnet.',
    ['Fit the gear, lever or magnet.', 'Press the panel slowly and watch it turn.', 'Measure the voltage by hand.'],
    'Rubbing is the usual problem. Let learners find it before you show them. Keep fingers out from under the panel.', 'The first voltage reading.', 'Where does your floor lose energy?'),
  15: s('prototype', 'Connect the circuit', 'Teams add the circuit and store energy from real steps.',
    ['Check every diode and the capacitor’s + and −.', 'Connect the circuit and the clamp.', 'Press ten times and watch the voltage.'],
    'Check every circuit before the first press. Hot, smoking or sparking? Stop and disconnect it. Nobody stands on the tile yet.', 'A photo of the circuit, checked by the coach.', 'Which part did you check twice?'),
  16: s('prototype', 'Code the micro:bit counter', 'Learners write code that counts one step at a time.',
    ['Put the code in order and try it on screen.', 'Copy the code to the micro:bit.', 'Touch the two foil wires together and count.'],
    'The micro:bit has its own battery box. Never connect it to the motor or the capacitor. Try the code on a real board before the lesson.', 'The code, and a count made by hand.', 'Why does the code wait until the foot lifts?'),
  17: s('prototype', 'Count 20 real steps', 'Teams check that the counter agrees with real steps.',
    ['Your coach checks the whole build first.', 'Take 20 steps and read the micro:bit.', 'Fix the foil switch and try again if you need to.'],
    'Check the build before anyone stands on it: no wobble, hard stops in place, wires taped. Two mistakes or fewer in 20 steps is good enough.', 'The real count of 20 steps.', 'Was your counter too high or too low? Why?'),
  18: s('prototype', 'Finish and check the build', 'Teams finish the tile and record what they built.',
    ['Fix the last problems.', 'Take a photo or short video of the floor working.', 'Save stage 5.'],
    'Only tick “our coach checked it” when you really did. No faces in photos or videos.', 'A photo or video link of the working tile.', 'What are you most proud of?'),
  19: s('test', 'Test the floor three times', 'Teams repeat one test and find the average.',
    ['Start at 0 V.', 'Take 20 steps and write the voltage.', 'Do it three times, then find the average.'],
    'Same person, same shoes, same speed. Show learners how to empty the capacitor safely with the resistor before each test.', 'Three measured voltages.', 'Why were your three results not the same?'),
  20: s('test', 'Improve one thing', 'Teams choose one change and predict what it will do.',
    ['Look for the biggest problem.', 'Choose one change and make a guess.', 'Make the change.'],
    'Only one change. With two changes, nobody knows which one worked. Check the build again before the next test.', 'The change and the prediction.', 'Why did you choose this change first?'),
  21: s('test', 'Test again', 'Teams repeat the same test and compare.',
    ['Do the same test three more times.', 'Compare the two averages.', 'Say whether the guess was right.'],
    'A worse result is still a good result when the test is fair. Praise honest numbers.', 'Three new voltages and the comparison.', 'What would you change next?'),
  22: s('test', 'Check the design rules', 'Teams check the real floor against every rule from stage 3.',
    ['Read each design rule.', 'Measure or try it on the real floor.', 'Write “yes” or “not yet”.'],
    '“Not yet” is a good answer. Teams who want more can log 1,000 steps in the Stress Test & Honest ROI tool.', 'The checked list of design rules.', 'Which rule do you not meet yet?'),
  23: s('share', 'Write the talk and prepare the demo', 'Teams write a 3-minute talk from their own results.',
    ['Write one sentence for each part of the talk.', 'Try the demo five times.', 'Make a short backup video.'],
    'Ask for one measured number and one thing the floor cannot do. Invite the building team early.', 'The six parts of the talk.', 'What is the one thing people must remember?'),
  24: s('share', 'Show the building team', 'Teams present the working floor and answer questions honestly.',
    ['Mission 1: answer the hard questions and practise with a clock.', 'Mission 2: give the talk and show the floor.', 'Save the whole project.'],
    'Check the floor again on the day, and stay next to it during the demo. Ask the school before you film anyone.', 'The finished talk and the working floor.', 'What can you do now that you could not do in session 1?', 90)
};

const EVIDENCE_KIND = { 1: 'data', 4: 'data', 5: 'data', 14: 'data', 16: 'code', 17: 'data', 19: 'data', 21: 'data', 22: 'data' };
export const sessionWords = (number) => {
  const w = COACH_SESSIONS[number];
  return w && { title: w.title, learningGoal: w.learningGoal, activities: w.activities, teacherTips: w.teacherTips, durationMin: w.durationMin, reflectionPrompt: w.reflectionPrompt, learnerChoices: undefined };
};
export const sessionEvidence = (number) => ({ kind: EVIDENCE_KIND[number] || 'note', prompt: COACH_SESSIONS[number]?.prompt });

export const COACH_GUIDANCE = {
  pedagogicalScaffolding: [
    'Every stage uses the work from the stage before it. If a team is missing something, go back together. Do not fill it in for them.',
    'One mission is 45 minutes or less. Sessions 2, 4 and 24 have two missions. Sessions 8 and 18 give slower teams time to finish.',
    'Read the words on the word cards together first. Many learners are still learning English.',
    'On-screen practice is marked “simulated”. Stages 5 and 6 need measurements from the real floor.'
  ],
  aiEthicsRules: [
    'The AI coach gives hints, never answers. If it does not work, prepared hints appear.',
    'Do not type names or personal details into the AI coach.',
    'The AI coach cannot approve a build, a safety check or a badge. Only a teacher can.'
  ],
  differentiationNotes: [
    'More help: use read-aloud, sentence starters and the gear design from stage 1.',
    'More challenge: compare diodes in the Bridge Rectifier Bench, or log a 1,000-step test.',
    'Cannot stand or step? The learner can press the panel by hand, or be the coder, recorder or test leader.'
  ]
};
export const PROJECT_FACTS = {
  levelsNote: 'Written for learners around 14, with extra help for English learners. The Teaching guide has easier and harder choices. Everyone uses the micro:bit.',
  realProblem: {
    type: 'both',
    summary: 'The school is building a new campus, and many people will walk there every day. Can a floor that moves a little turn some of those steps into useful electricity?',
    peopleImpact: 'The floor must be safe and useful for everyone, also for people who use a wheelchair or a stick.',
    environmentalImpact: 'Learners find out how little energy a footstep really gives, and tell the building team the truth about it.'
  },
  measurableImpactCriteria: [
    { id: 'metric-kinetic-prototype', metric: 'A working floor tile', target: 'The real tile moves 5 mm or less, stays below 12 V and counts 20 steps with 2 or fewer mistakes.', verificationMethod: 'The coach checks the build in stage 5' },
    { id: 'metric-kinetic-blueprint', metric: 'A plan based on research', target: 'Three interviews, counts at three places, and design rules that can be tested.', verificationMethod: 'The coach reads the design plan in stage 3' },
    { id: 'metric-kinetic-roi-report', metric: 'An honest result', target: 'Three readings before and after one change, and a 3-minute talk that says what the floor cannot do.', verificationMethod: 'The test table in stage 6 and the talk in stage 7' }
  ],
  assumptions: [
    ['schedule', 'Time', '24 sessions over 12 weeks. Most are 45 minutes.', 'Check that this fits your timetable.'],
    ['hardware', 'Parts and a first build', 'Every team has a micro:bit V2, a multimeter and the parts on the Kit & safety page.', 'A teacher builds one tile and tries the code on a real micro:bit before the class starts.'],
    ['campus', 'The new campus', 'The four places and the 3D map are examples. They are not the school’s real plan.', 'Get the real plan, the place names and the student numbers.'],
    ['numbers', 'Energy numbers', 'The simulator guesses how much energy is lost and how much one change helps.', 'Compare them with the teacher’s own measurements.']
  ].map(([id, domain, assumption, ownerVerificationNeeded]) => ({ id: `asmp-kinetic-${id}`, domain, assumption, ownerVerificationNeeded, confirmation: { status: 'needs_owner_confirmation' } }))
};
export const AI_STARTERS = {
  explore: ['What does a motor do when I turn it by hand?', 'How can I make my test fair?'],
  empathise: ['What is a good second question after “yes” or “no”?', 'How can I count people in a fair way?'],
  define: ['How can I make this rule easy to test?', 'Why is a big voltage not always a lot of energy?'],
  ideate: ['How does a lever change a small movement?', 'What should I ask when I compare two designs?'],
  prototype: ['My micro:bit counts one step twice. What could I check?', 'Why must the micro:bit have its own battery?'],
  test: ['Why should I change only one thing?', 'My three results are different. What could be the reason?'],
  share: ['Which question might the building team ask me?', 'How can I say clearly what my floor cannot do?']
};
