/** Words for stage 1 of the moving floor: short sentences for 14-year-olds who are learning English. */
export const BIG_QUESTION = 'How can a floor that moves when we step on it make electricity?';
export const SCENARIO = 'Your school is building a new campus. The building team asks you: can the floor make electricity from footsteps? First, learn how it works. Then you will plan, build and test your own floor.';

export const METHOD_INFO = {
  induction: { name: 'Magnet and coil', science: 'Induction', line: 'The floor moves down and spins a small motor.' },
  piezo: { name: 'Crystal disc', science: 'Piezo', line: 'The floor bends a thin crystal disc.' },
  thermal: { name: 'Hot and cold sides', science: 'Thermal', line: 'One side is hot. The other side is cold.' }
};

/** `id` is used to light up the matching part of the diagram. */
export const CHAIN = [
  { id: 'step', label: 'Footstep' },
  { id: 'panel', label: 'Panel moves down' },
  { id: 'gear', label: 'Gear turns' },
  { id: 'motor', label: 'Small motor makes electricity' },
  { id: 'rectifier', label: 'Diodes send it one way' },
  { id: 'capacitor', label: 'Capacitor stores it' },
  { id: 'led', label: 'LED uses it' },
  { id: 'spring', label: 'Spring lifts the panel' }
];

export const SCREENS = [
  { id: 'predict', label: 'Predict', title: 'Which method will work best?', task: 'Choose one method. Then say why. A wrong guess is fine.' },
  { id: 'see', label: 'See it', title: 'See how each method works', task: 'Try all three. Move things and watch the meter.' },
  { id: 'test', label: 'Test', title: 'Test your floor', task: 'Run one test for each method. Change only the method to keep it fair.' },
  { id: 'compare', label: 'Compare', title: 'Compare your results', task: 'Copy the numbers from your own tests into the table.' },
  { id: 'explain', label: 'Explain', title: 'Explain your choice', task: 'Write three short parts. Use the sentence starters.' },
  { id: 'build', label: 'Build', title: 'Build a small moving floor', task: 'Do one step, then check it. Work with your coach.' },
  { id: 'save', label: 'Save', title: 'Save your work', task: 'Read your work one more time. Then save it.' }
];

export const REASONS = [
  { id: 'moves', text: 'The floor moves, and movement can spin something.' },
  { id: 'press', text: 'A person is heavy, so they press hard.' },
  { id: 'warm', text: 'Feet are warm, so they can heat the floor.' }
];

export const TAKEAWAYS = {
  induction: 'Electricity flows only while the magnet moves. A small DC motor has magnets and coils inside. Spin it and it makes electricity.',
  piezo: 'Bending the disc makes a quick voltage spike. The current is very small, so little energy is stored.',
  thermal: 'This needs a hot side and a cold side. Footsteps do not power it.'
};

/** One quick question after each main action. Every wrong answer is a mistake people really make. */
export const QUESTIONS = {
  see: {
    prompt: 'The magnet is inside the coil, but it is not moving. What does the meter show?',
    options: [
      { text: 'A high voltage, because the magnet is strong', why: 'A strong magnet helps, but only when it moves. Hold the slider still and look at the meter.' },
      { text: 'A small steady voltage', why: 'A battery gives a steady voltage. A magnet and coil need movement.' },
      { text: 'Zero', right: true, why: 'Yes. No movement means no electricity.' }
    ]
  },
  test: {
    prompt: 'A 50 kg student moves the panel 5 mm. Could the capacitor store 3 J from that one step?',
    options: [
      { text: 'Yes, if the motor is very good', why: 'Even a perfect motor cannot give more than it gets. The step gives only 2.45 J.' },
      { text: 'No, the step gives only 2.45 J', right: true, why: 'Yes. 50 × 9.81 × 0.005 = 2.45 J. You cannot store more than that.' },
      { text: 'Yes, because the capacitor adds energy', why: 'A capacitor only stores energy. It does not make any.' }
    ]
  },
  compare: {
    prompt: 'Your efficiency is very low. What does that mean?',
    options: [
      { text: 'Most of the energy turned into heat, sound and spring movement', right: true, why: 'Yes. The energy is not gone. It changed into forms we cannot use.' },
      { text: 'Most of the energy disappeared', why: 'Energy never disappears. It changes into heat, sound and movement.' },
      { text: 'The test is wrong', why: 'Low efficiency is normal for a small floor. Honest engineers report it.' }
    ]
  }
};

export const STARTERS = {
  claim: { label: 'Claim: what is your answer?', start: 'The best method for our floor is ' },
  evidence: { label: 'Evidence: which numbers show it?', start: 'In our tests, ' },
  reason: { label: 'Reason: why does it work?', start: 'This works because ' }
};

/** Prepared hints: a question, then a clue, then an example with different numbers. They work with no internet. */
export const HINTS = {
  predict: ['What does a footstep do to the floor: move it, bend it, or heat it?', 'Think about what is left after the foot has gone. Is the floor hot?', 'Example: a bicycle light works when the wheel spins a small generator. What could our floor spin?'],
  see: ['When does the needle move: while the magnet moves, or while it is still?', 'Move the magnet slowly. Then move it fast. Compare the needle.', 'Example: a wind turbine makes electricity while the wind turns it. In still air it makes none.'],
  test: ['Did you change only the method?', 'Keep the mass, travel and steps the same. Then change the method and run again.', 'Example: a 40 kg person moves a panel 3 mm. 40 × 9.81 × 0.003 = 1.18 J for one step.'],
  compare: ['Which two numbers does your test card show?', 'Energy in is in joules (J). Energy stored is in millijoules (mJ). 1,000 mJ = 1 J.', 'Example: a card says "In 11.8 J, stored 1.18 mJ". Write 11.8, then 1.18.'],
  explain: ['Which method stored the most energy in your tests?', 'Put one number with its unit in your evidence. Then say what moves inside the motor.', 'Example about a wind turbine: "It stored 6 mJ in our test. The wind turns magnets near a coil."'],
  build: ['Which part did you connect last?', 'Look at the picture. Check plus and minus before anything else.', 'Example: on a torch, the battery only works one way round. Diodes and capacitors also have a direction.']
};

export const WORDS = [
  { en: 'footstep', th: 'ก้าวเท้า' },
  { en: 'panel', th: 'แผ่นพื้น', note: 'the part you step on' },
  { en: 'spring', th: 'สปริง', note: 'pushes the panel back up' },
  { en: 'magnet', th: 'แม่เหล็ก' },
  { en: 'coil', th: 'ขดลวด', note: 'wire wound in circles' },
  { en: 'generator', th: 'เครื่องกำเนิดไฟฟ้า', note: 'turns movement into electricity' },
  { en: 'energy', th: 'พลังงาน', note: 'measured in joules (J)' },
  { en: 'voltage', th: 'แรงดันไฟฟ้า', note: 'measured in volts (V)' },
  { en: 'diode', th: 'ไดโอด', note: 'lets current flow one way only' },
  { en: 'capacitor', th: 'ตัวเก็บประจุ', note: 'stores a little energy' },
  { en: 'efficiency', th: 'ประสิทธิภาพ', note: 'how much of the energy you keep' },
  { en: 'evidence', th: 'หลักฐาน', note: 'facts that support your answer' }
];

export const PARTS = ['Cardboard or plywood panel and base', 'Springs or firm foam', 'Hard stops, 5 mm', 'Small DC gear motor', 'Rack and pinion, or a lever', '4 × 1N5819 diodes', '1000 µF capacitor, 16 V or higher', '5.1 V Zener diode (the clamp)', 'Red LED and 330 Ω resistor', 'Multimeter'];

export const SAFETY = ['Low voltage only. Never use wall electricity.', 'Keep fingers out from under the panel.', 'An adult helps with cutting, hot glue and soldering.', 'Your coach checks the build before anyone stands on it.'];

/** One instruction each, 15 words or fewer (tested). */
export const LAB_STEPS = [
  { id: 'frame', title: 'Build the frame', part: 'panel', do: 'Put the panel over the base. Leave a 5 mm gap.', see: 'The panel sits level. You can see a thin gap on every side.', fix: 'If it rocks, check that the base is flat.' },
  { id: 'spring', title: 'Add springs and stops', part: 'spring', do: 'Put a spring and a 5 mm hard stop in each corner.', see: 'Press with your hand. It moves down, stops, and comes back up.', fix: 'If it stays down, use stronger springs or more foam.' },
  { id: 'motor', title: 'Connect the motor', part: 'motor', do: 'Join the rack to the panel. Let it turn the motor gear.', see: 'Press the panel. The motor shaft turns both ways.', fix: 'If the gear slips, move the motor closer to the rack.' },
  { id: 'rectifier', title: 'Build the rectifier', part: 'rectifier', do: 'Connect four diodes in a diamond. Follow the stripe on each diode.', see: 'The meter shows plus when the panel goes down and when it comes up.', fix: 'If one direction shows zero, one diode is backwards.' },
  { id: 'capacitor', title: 'Add the capacitor and clamp', part: 'capacitor', do: 'Join the capacitor and clamp across plus and minus. Ask your coach to check.', see: 'Press a few times. The voltage climbs slowly and stays below about 5 V.', fix: 'If it stays at zero, check plus and minus. Stop if a part feels hot.' },
  { id: 'led', title: 'Add the LED', part: 'led', do: 'Connect the resistor and LED. The long leg goes to plus.', see: 'The LED glows for a moment, then fades.', fix: 'If it stays dark, press more times or turn the LED around.' },
  { id: 'steps', title: 'Take 10, 20 and 50 steps', part: 'step', do: 'Unplug the LED. Start each run at 0 V. Count your steps.', see: 'More steps give a higher voltage.', fix: 'To get back to 0 V, hold the resistor across the capacitor.' },
  { id: 'record', title: 'Record the voltage', part: 'capacitor', do: 'Write the voltage after 10, 20 and 50 steps.', see: 'Three readings that go up, all below about 5 V.', fix: 'If a reading looks strange, do that run again.' }
];

export const DONE_WHEN = [
  { id: 'predict', text: 'I made a prediction' },
  { id: 'see', text: 'I tried all three methods' },
  { id: 'test', text: 'I ran a test for each method' },
  { id: 'compare', text: 'I filled the table from my own tests' },
  { id: 'explain', text: 'I wrote a claim, evidence and a reason' },
  { id: 'build', text: 'I recorded 10, 20 and 50 steps' }
];
export const NEXT_STAGE = 'Take your method and your numbers to stage 2. There you will find the best place on the new campus.';
