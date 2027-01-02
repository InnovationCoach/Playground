/** Build guide: parts, wiring and assembly steps. Each step has a drawing (BuildGuide.jsx) and a check. */
import { idList } from '../tools/kit.js';

export const PARTS = [
  { id: 'microbit', label: '2 × BBC micro:bit V2', note: 'One in the robot, one as the radio link on your laptop.' },
  { id: 'board', label: '1 × INEX PROJECT:BIT board', note: '67 × 50 mm, with M3 standoffs.' },
  { id: 'servos', label: '4 × SG90 servo, 180° type', note: 'Not the 360° continuous type. Keep the small bag of horns and screws.' },
  { id: 'battery', label: '1 × 4×AA battery holder with fresh AA batteries', note: 'About 6 V. Bare wire ends for the screw terminal.' },
  { id: 'usb', label: '1 × USB data cable', note: 'Some cables only charge. Use one that came with a micro:bit if you can.' },
  { id: 'tools', label: 'Small Phillips screwdriver and zip ties', note: '' },
  { id: 'touch', label: 'Optional: touch sensor (TTP223)', note: 'The gold logo on the micro:bit also works.' },
  { id: 'distance', label: 'Optional: distance sensor, 3.3 V type', note: 'The board’s sensor pins give about 3 V. A 5 V sensor can damage the micro:bit.' }
];

/** The robot body has not been designed yet, so there is nothing to print or download. */
export const PRINT_FILES = [];
export const PRINT_PARTS = ['Head', 'Body', 'Left leg', 'Right leg', 'Left foot', 'Right foot'];

export const STEPS = [
  { id: 'sort', art: 'parts', title: 'Lay out your parts', do: 'Put every part on the table and match it to the parts list.', check: 'All four servos say SG90, and none says 360° or continuous. Do not force them round by hand: it can strip the gears.' },
  { id: 'seat', art: 'seat', title: 'Fit the micro:bit', do: 'Push the micro:bit straight down into the slot. The LED side faces the row of sensor pins.', check: 'It sits level and does not wobble.' },
  { id: 'battery', art: 'battery', title: 'Wire the battery holder', do: 'Batteries OUT, board switch OFF. Put red in + and black in − on the blue screw terminal, then tighten.', check: 'A gentle tug does not pull either wire out. No bare wire shows.' },
  { id: 'servos', art: 'ports', title: 'Plug in the servos', do: 'Left hip in 8, right hip in 12, left foot in 13, right foot in 14. Brown goes to ⊖, red to +V, orange to SV. Do not fit any horns yet.', check: 'All four brown wires are on the ⊖ row.' },
  { id: 'coach', art: 'coach', title: 'Coach check before first power-on', do: 'Show your coach the wiring. Finish the coach check in Movement Test.', check: 'Your coach has checked the wiring and entered their name.', coach: true },
  { id: 'centre', art: 'centre', title: 'Centre the servos', do: 'Send “Centre at 90°” from the Walking Robot Lab. Unplug USB, switch the battery on, then press A.', check: 'All four servos moved and stopped. Switch the battery OFF again.' },
  { id: 'horns', art: 'horn', title: 'Fit the horns', do: 'Press each horn on so it points straight, without turning the servo. Then add the small screw.', check: 'Each horn is as straight as the teeth allow. Trim fixes the last few degrees.' },
  { id: 'hips', art: 'hips', title: 'Fit the hips and legs', do: 'Screw the hip servos into the body and join each leg to its hip horn.', check: 'Each leg turns left and right without touching the body.', design: true },
  { id: 'feet', art: 'feet', title: 'Fit the feet', do: 'Screw a foot servo into each leg and join each foot to its horn.', check: 'Both soles sit flat on the table.', design: true },
  { id: 'cables', art: 'cables', title: 'Tidy the cables', do: 'Run the foot cables up the legs. Leave a small loop at each joint, then zip-tie them.', check: 'Move every joint by hand, with the power OFF. No cable pulls tight or gets pinched.', design: true },
  { id: 'range', art: 'range', title: 'Measure the safe range and trim', do: 'Open Movement Test. Find how far each joint can turn safely, then trim until the robot stands level.', check: 'All four joints are measured and every trim is within ±5°.', design: true }
];
const STEP_IDS = STEPS.map((s) => s.id);
export const cleanGuide = (d) => ({ parts: idList(d?.parts, PARTS.map((p) => p.id)), done: idList(d?.done, STEP_IDS) });

export const WIRING = [
  ['Left hip servo', '8'], ['Right hip servo', '12'], ['Left foot servo', '13'], ['Right foot servo', '14']
];
