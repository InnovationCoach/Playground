/**
 * Text-to-model helper for 3D Tinker Studio.
 *
 * Learners reported that the old co-pilot answered every request with a ring of
 * 12 cylinders: it only knew "pillar / ring / circle" (and "ring" also matched
 * words such as "spring" and "string"), while every other prompt silently did nothing.
 *
 * This module reads the prompt locally (no network, no paid AI) and returns real
 * shapes in the studio's ShapeSpec format: { id, type, name, x, y, z, w, h, d,
 * rotX, rotY, rotZ (degrees), color, isHole }. Sizes are millimetres; x/y/z are
 * shape centres with y up. It understands:
 *   - ~30 named objects (rocket, house, table, keychain, robot, tree, rover…)
 *   - plain shapes with sizes and colours ("a 40mm red sphere", "3 blue cubes")
 *   - counts, size words (tiny…huge), "hole", and arrangements ("ring of 8 pillars",
 *     "row of 5 cubes", "stack of 4 boxes", "grid of 3 by 3 cylinders")
 *   - edits to the selected shape ("make it bigger", "make it red", "rotate 45")
 * When it does not understand, it says so and suggests prompts instead of guessing.
 */

const COLORS = {
  red: '#ef4444', orange: '#f97316', yellow: '#facc15', gold: '#eab308', green: '#22c55e', lime: '#84cc16',
  teal: '#14b8a6', cyan: '#06b6d4', blue: '#3b82f6', navy: '#1e3a8a', purple: '#8b5cf6', violet: '#7c3aed',
  pink: '#ec4899', magenta: '#d946ef', brown: '#92400e', black: '#1f2937', grey: '#9ca3af', gray: '#9ca3af',
  silver: '#cbd5e1', white: '#f8fafc', wood: '#b45309', glass: '#bae6fd'
};

const SIZE_WORDS = { tiny: 0.4, mini: 0.5, small: 0.7, little: 0.7, medium: 1, normal: 1, big: 1.4, large: 1.5, huge: 2, giant: 2.2 };

const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, a: 1, an: 1, single: 1, pair: 2, couple: 2, few: 3, several: 4
};

const PRIMITIVE_WORDS = [
  ['cube', 'box'], ['box', 'box'], ['block', 'box'], ['brick', 'box'], ['plate', 'box'], ['slab', 'box'], ['wall', 'box'],
  ['cylinder', 'cylinder'], ['pillar', 'cylinder'], ['column', 'cylinder'], ['post', 'cylinder'], ['tube', 'cylinder'], ['disc', 'cylinder'], ['disk', 'cylinder'], ['coin', 'cylinder'],
  ['sphere', 'sphere'], ['ball', 'sphere'], ['orb', 'sphere'], ['bead', 'sphere'],
  ['cone', 'cone'], ['spike', 'cone'], ['pyramid', 'cone'],
  ['torus', 'torus'], ['donut', 'torus'], ['doughnut', 'torus'], ['ring', 'torus'], ['hoop', 'torus'],
  ['wedge', 'wedge'], ['ramp', 'wedge'], ['roof', 'roof']
];

const PRIMITIVE_DEFAULTS = {
  box: { w: 20, h: 20, d: 20 },
  cylinder: { w: 20, h: 24, d: 20 },
  sphere: { w: 24, h: 24, d: 24 },
  cone: { w: 22, h: 28, d: 22 },
  torus: { w: 30, h: 8, d: 8 },
  wedge: { w: 30, h: 16, d: 20 },
  roof: { w: 30, h: 16, d: 30 }
};

let idCounter = 0;
const uid = (tag) => `ai_${tag}_${Date.now().toString(36)}_${(idCounter += 1)}`;

function part(type, name, x, y, z, w, h, d, color, extra = {}) {
  return { id: uid(type), type, name, x, y, z, w, h, d, rotX: 0, rotY: 0, rotZ: 0, color, isHole: false, ...extra };
}

/* ------------------------------------------------------------------ objects */
// Each builder receives { s: scale, c: colour override or null } and returns parts resting on y = 0.

const OBJECTS = [
  { words: ['rocket', 'spaceship', 'space ship', 'missile'], name: 'Rocket', build: ({ s, c }) => [
    part('cylinder', 'Fuselage', 0, 40 * s, 0, 22 * s, 60 * s, 22 * s, c || '#f8fafc'),
    part('cone', 'Nose Cone', 0, 82 * s, 0, 22 * s, 24 * s, 22 * s, '#ef4444'),
    part('wedge', 'Fin 1', 15 * s, 16 * s, 0, 14 * s, 20 * s, 3 * s, '#ef4444'),
    part('wedge', 'Fin 2', -15 * s, 16 * s, 0, 14 * s, 20 * s, 3 * s, '#ef4444', { rotY: 180 }),
    part('wedge', 'Fin 3', 0, 16 * s, 15 * s, 14 * s, 20 * s, 3 * s, '#ef4444', { rotY: -90 }),
    part('cylinder', 'Engine Bell', 0, 6 * s, 0, 16 * s, 12 * s, 16 * s, '#475569'),
    part('cylinder', 'Window', 0, 55 * s, 11 * s, 8 * s, 2 * s, 8 * s, '#38bdf8', { rotX: 90 })
  ] },
  { words: ['house', 'home', 'cottage', 'hut', 'cabin'], name: 'House', build: ({ s, c }) => [
    part('box', 'Walls', 0, 15 * s, 0, 50 * s, 30 * s, 40 * s, c || '#fde68a'),
    part('roof', 'Roof', 0, 38 * s, -20 * s, 56 * s, 16 * s, 40 * s, '#b91c1c'),
    part('box', 'Door', 0, 9 * s, 20 * s, 10 * s, 18 * s, 2 * s, '#92400e'),
    part('box', 'Window L', -15 * s, 18 * s, 20 * s, 9 * s, 9 * s, 2 * s, '#38bdf8'),
    part('box', 'Window R', 15 * s, 18 * s, 20 * s, 9 * s, 9 * s, 2 * s, '#38bdf8'),
    part('box', 'Chimney', 15 * s, 44 * s, -5 * s, 7 * s, 14 * s, 7 * s, '#7f1d1d')
  ] },
  { words: ['table', 'desk'], name: 'Table', build: ({ s, c }) => [
    part('box', 'Table Top', 0, 42 * s, 0, 70 * s, 5 * s, 40 * s, c || '#b45309'),
    ...[[-30, -16], [30, -16], [-30, 16], [30, 16]].map(([x, z], i) => part('box', `Leg ${i + 1}`, x * s, 20 * s, z * s, 5 * s, 40 * s, 5 * s, '#78350f'))
  ] },
  { words: ['chair', 'stool', 'seat'], name: 'Chair', build: ({ s, c }) => [
    part('box', 'Seat', 0, 24 * s, 0, 30 * s, 4 * s, 30 * s, c || '#2563eb'),
    part('box', 'Backrest', 0, 42 * s, -13 * s, 30 * s, 32 * s, 4 * s, c || '#2563eb'),
    ...[[-12, -12], [12, -12], [-12, 12], [12, 12]].map(([x, z], i) => part('box', `Leg ${i + 1}`, x * s, 11 * s, z * s, 4 * s, 22 * s, 4 * s, '#334155'))
  ] },
  { words: ['keychain', 'key chain', 'key ring', 'keyring', 'tag', 'name tag'], name: 'Keychain', build: ({ s, c }) => [
    part('box', 'Tag', 0, 3 * s, 0, 60 * s, 6 * s, 26 * s, c || '#3b82f6'),
    part('cylinder', 'Loop', -32 * s, 3 * s, 0, 16 * s, 6 * s, 16 * s, c || '#3b82f6'),
    part('cylinder', 'Loop Hole', -32 * s, 3 * s, 0, 8 * s, 10 * s, 8 * s, '#ffffff', { isHole: true })
  ] },
  { words: ['cup', 'mug', 'glass', 'vase', 'pot', 'planter'], name: 'Cup', build: ({ s, c }) => [
    part('cylinder', 'Outer Cup', 0, 40 * s, 0, 56 * s, 80 * s, 56 * s, c || '#10b981'),
    part('cylinder', 'Cavity', 0, 44 * s, 0, 48 * s, 76 * s, 48 * s, '#ffffff', { isHole: true }),
    part('torus', 'Handle', 32 * s, 40 * s, 0, 30 * s, 8 * s, 10 * s, c || '#10b981')
  ] },
  { words: ['snowman', 'snow man'], name: 'Snowman', build: ({ s, c }) => [
    part('sphere', 'Base', 0, 20 * s, 0, 40 * s, 40 * s, 40 * s, c || '#f8fafc'),
    part('sphere', 'Body', 0, 50 * s, 0, 30 * s, 30 * s, 30 * s, c || '#f8fafc'),
    part('sphere', 'Head', 0, 73 * s, 0, 20 * s, 20 * s, 20 * s, c || '#f8fafc'),
    part('cone', 'Carrot Nose', 0, 73 * s, 12 * s, 4 * s, 10 * s, 4 * s, '#f97316', { rotX: 90 }),
    part('cylinder', 'Hat', 0, 88 * s, 0, 16 * s, 12 * s, 16 * s, '#1f2937')
  ] },
  { words: ['tree', 'pine'], name: 'Tree', build: ({ s, c }) => [
    part('cylinder', 'Trunk', 0, 12 * s, 0, 10 * s, 24 * s, 10 * s, '#92400e'),
    part('cone', 'Leaves Low', 0, 34 * s, 0, 44 * s, 28 * s, 44 * s, c || '#16a34a'),
    part('cone', 'Leaves High', 0, 52 * s, 0, 32 * s, 24 * s, 32 * s, c || '#22c55e')
  ] },
  { words: ['car', 'truck', 'vehicle', 'buggy', 'van'], name: 'Car', build: ({ s, c }) => [
    part('box', 'Chassis', 0, 14 * s, 0, 80 * s, 14 * s, 36 * s, c || '#ef4444'),
    part('box', 'Cabin', -4 * s, 28 * s, 0, 40 * s, 14 * s, 32 * s, '#bae6fd'),
    ...[[-26, -19], [26, -19], [-26, 19], [26, 19]].map(([x, z], i) => part('cylinder', `Wheel ${i + 1}`, x * s, 9 * s, z * s, 18 * s, 6 * s, 18 * s, '#1f2937', { rotX: 90 }))
  ] },
  { words: ['rover', 'mars rover', 'lander'], name: 'Planet Rover', build: ({ s, c }) => [
    part('box', 'Body', 0, 22 * s, 0, 60 * s, 14 * s, 40 * s, c || '#e2e8f0'),
    part('box', 'Solar Deck', 0, 31 * s, 0, 70 * s, 3 * s, 46 * s, '#1e3a8a'),
    part('cylinder', 'Mast', 20 * s, 44 * s, 0, 4 * s, 24 * s, 4 * s, '#94a3b8'),
    part('box', 'Camera Head', 20 * s, 58 * s, 0, 12 * s, 8 * s, 8 * s, '#334155'),
    ...[-24, 0, 24].flatMap((x, i) => [-24, 24].map((z, j) => part('cylinder', `Wheel ${i * 2 + j + 1}`, x * s, 9 * s, z * s, 18 * s, 8 * s, 18 * s, '#1f2937', { rotX: 90 })))
  ] },
  { words: ['robot', 'droid', 'android'], name: 'Robot', build: ({ s, c }) => [
    part('box', 'Torso', 0, 40 * s, 0, 30 * s, 34 * s, 20 * s, c || '#94a3b8'),
    part('box', 'Head', 0, 66 * s, 0, 22 * s, 18 * s, 18 * s, c || '#cbd5e1'),
    part('sphere', 'Eye L', -5 * s, 68 * s, 9 * s, 5 * s, 5 * s, 5 * s, '#22d3ee'),
    part('sphere', 'Eye R', 5 * s, 68 * s, 9 * s, 5 * s, 5 * s, 5 * s, '#22d3ee'),
    part('cylinder', 'Antenna', 0, 80 * s, 0, 2 * s, 10 * s, 2 * s, '#475569'),
    part('box', 'Arm L', -20 * s, 42 * s, 0, 8 * s, 28 * s, 8 * s, '#64748b'),
    part('box', 'Arm R', 20 * s, 42 * s, 0, 8 * s, 28 * s, 8 * s, '#64748b'),
    part('box', 'Leg L', -8 * s, 12 * s, 0, 10 * s, 24 * s, 10 * s, '#475569'),
    part('box', 'Leg R', 8 * s, 12 * s, 0, 10 * s, 24 * s, 10 * s, '#475569')
  ] },
  { words: ['castle', 'fort', 'fortress'], name: 'Castle', build: ({ s, c }) => [
    part('box', 'Keep', 0, 20 * s, 0, 50 * s, 40 * s, 50 * s, c || '#a8a29e'),
    ...[[-30, -30], [30, -30], [-30, 30], [30, 30]].flatMap(([x, z], i) => [
      part('cylinder', `Tower ${i + 1}`, x * s, 26 * s, z * s, 16 * s, 52 * s, 16 * s, c || '#78716c'),
      part('cone', `Tower Roof ${i + 1}`, x * s, 60 * s, z * s, 20 * s, 16 * s, 20 * s, '#b91c1c')
    ]),
    part('box', 'Gate', 0, 10 * s, 25 * s, 14 * s, 20 * s, 2 * s, '#451a03')
  ] },
  { words: ['tower', 'skyscraper', 'lighthouse'], name: 'Tower', build: ({ s, c }) => [
    part('cylinder', 'Base', 0, 30 * s, 0, 30 * s, 60 * s, 30 * s, c || '#f8fafc'),
    part('cylinder', 'Stripe', 0, 30 * s, 0, 31 * s, 10 * s, 31 * s, '#ef4444'),
    part('cylinder', 'Lamp Room', 0, 66 * s, 0, 22 * s, 12 * s, 22 * s, '#fde047'),
    part('cone', 'Cap', 0, 79 * s, 0, 26 * s, 14 * s, 26 * s, '#1f2937')
  ] },
  { words: ['bridge'], name: 'Bridge', build: ({ s, c }) => [
    part('box', 'Deck', 0, 22 * s, 0, 120 * s, 4 * s, 24 * s, c || '#64748b'),
    ...[-45, -15, 15, 45].map((x, i) => part('box', `Pier ${i + 1}`, x * s, 10 * s, 0, 6 * s, 20 * s, 20 * s, '#475569')),
    part('box', 'Rail L', 0, 28 * s, -11 * s, 120 * s, 8 * s, 2 * s, '#f59e0b'),
    part('box', 'Rail R', 0, 28 * s, 11 * s, 120 * s, 8 * s, 2 * s, '#f59e0b')
  ] },
  { words: ['phone stand', 'stand', 'holder'], name: 'Phone Stand', build: ({ s, c }) => [
    part('box', 'Base', 0, 4 * s, 0, 80 * s, 8 * s, 60 * s, c || '#1e293b'),
    part('box', 'Back Rest', 0, 32 * s, -14 * s, 80 * s, 56 * s, 6 * s, c || '#1e293b', { rotX: -20 }),
    part('box', 'Lip', 0, 12 * s, 16 * s, 80 * s, 10 * s, 5 * s, '#f59e0b')
  ] },
  { words: ['dome', 'habitat', 'biodome', 'igloo'], name: 'Habitat Dome', build: ({ s, c }) => [
    part('cylinder', 'Foundation', 0, 3 * s, 0, 70 * s, 6 * s, 70 * s, '#475569'),
    part('sphere', 'Dome', 0, 6 * s, 0, 64 * s, 64 * s, 64 * s, c || '#bae6fd'),
    part('box', 'Airlock', 0, 12 * s, 34 * s, 16 * s, 18 * s, 14 * s, '#e2e8f0')
  ] },
  { words: ['solar panel', 'solar array', 'solar'], name: 'Solar Panel', build: ({ s, c }) => [
    part('cylinder', 'Post', 0, 15 * s, 0, 6 * s, 30 * s, 6 * s, '#94a3b8'),
    part('box', 'Panel', 0, 32 * s, 0, 60 * s, 3 * s, 36 * s, c || '#1e3a8a', { rotX: -25 })
  ] },
  { words: ['wind turbine', 'turbine', 'windmill'], name: 'Wind Turbine', build: ({ s, c }) => [
    part('cylinder', 'Mast', 0, 50 * s, 0, 8 * s, 100 * s, 8 * s, c || '#f8fafc'),
    part('box', 'Nacelle', 0, 102 * s, 2 * s, 10 * s, 8 * s, 18 * s, '#e2e8f0'),
    ...[0, 120, 240].map((a, i) => part('box', `Blade ${i + 1}`, Math.sin((a * Math.PI) / 180) * 22 * s, 102 * s + Math.cos((a * Math.PI) / 180) * 22 * s, 12 * s, 6 * s, 44 * s, 2 * s, '#f8fafc', { rotZ: -a }))
  ] },
  { words: ['satellite'], name: 'Satellite', build: ({ s, c }) => [
    part('box', 'Bus', 0, 30 * s, 0, 20 * s, 20 * s, 20 * s, c || '#facc15'),
    part('box', 'Wing L', -32 * s, 30 * s, 0, 40 * s, 2 * s, 18 * s, '#1e3a8a'),
    part('box', 'Wing R', 32 * s, 30 * s, 0, 40 * s, 2 * s, 18 * s, '#1e3a8a'),
    part('cone', 'Dish', 0, 46 * s, 0, 18 * s, 8 * s, 18 * s, '#e2e8f0', { rotX: 180 })
  ] },
  { words: ['boat', 'ship', 'sailboat'], name: 'Boat', build: ({ s, c }) => [
    part('wedge', 'Bow', 34 * s, 8 * s, 0, 20 * s, 16 * s, 24 * s, c || '#b45309', { rotY: 0 }),
    part('box', 'Hull', 0, 8 * s, 0, 50 * s, 16 * s, 24 * s, c || '#b45309'),
    part('cylinder', 'Mast', 0, 40 * s, 0, 3 * s, 50 * s, 3 * s, '#78350f'),
    part('wedge', 'Sail', 8 * s, 42 * s, 0, 22 * s, 40 * s, 2 * s, '#f8fafc', { rotY: 180 })
  ] },
  { words: ['plane', 'airplane', 'aeroplane', 'jet', 'drone'], name: 'Plane', build: ({ s, c }) => [
    part('cylinder', 'Fuselage', 0, 20 * s, 0, 14 * s, 80 * s, 14 * s, c || '#e2e8f0', { rotZ: 90 }),
    part('cone', 'Nose', 46 * s, 20 * s, 0, 14 * s, 12 * s, 14 * s, c || '#e2e8f0', { rotZ: -90 }),
    part('box', 'Wings', 4 * s, 20 * s, 0, 22 * s, 3 * s, 90 * s, '#3b82f6'),
    part('box', 'Tail Wing', -34 * s, 22 * s, 0, 12 * s, 3 * s, 30 * s, '#3b82f6'),
    part('box', 'Tail Fin', -36 * s, 30 * s, 0, 12 * s, 16 * s, 3 * s, '#ef4444')
  ] },
  { words: ['flower'], name: 'Flower', build: ({ s, c }) => [
    part('cylinder', 'Stem', 0, 20 * s, 0, 3 * s, 40 * s, 3 * s, '#16a34a'),
    part('sphere', 'Centre', 0, 42 * s, 0, 10 * s, 10 * s, 10 * s, '#facc15'),
    ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return part('sphere', `Petal ${i + 1}`, Math.cos(a) * 9 * s, 42 * s, Math.sin(a) * 9 * s, 10 * s, 4 * s, 10 * s, c || '#ec4899'); })
  ] },
  { words: ['bed'], name: 'Bed', build: ({ s, c }) => [
    part('box', 'Frame', 0, 8 * s, 0, 90 * s, 10 * s, 50 * s, '#92400e'),
    part('box', 'Mattress', 0, 16 * s, 0, 86 * s, 8 * s, 46 * s, c || '#f8fafc'),
    part('box', 'Headboard', -44 * s, 22 * s, 0, 4 * s, 34 * s, 50 * s, '#78350f'),
    part('box', 'Pillow', -32 * s, 22 * s, 0, 14 * s, 5 * s, 30 * s, '#bae6fd')
  ] },
  { words: ['bottle'], name: 'Bottle', build: ({ s, c }) => [
    part('cylinder', 'Body', 0, 30 * s, 0, 30 * s, 60 * s, 30 * s, c || '#22c55e'),
    part('cone', 'Shoulder', 0, 66 * s, 0, 30 * s, 12 * s, 30 * s, c || '#22c55e'),
    part('cylinder', 'Neck', 0, 76 * s, 0, 12 * s, 14 * s, 12 * s, c || '#22c55e'),
    part('cylinder', 'Cap', 0, 85 * s, 0, 14 * s, 6 * s, 14 * s, '#1f2937')
  ] },
  { words: ['star'], name: 'Star', build: ({ s, c }) => [
    part('cylinder', 'Core', 0, 4 * s, 0, 24 * s, 8 * s, 24 * s, c || '#facc15'),
    ...Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * 360; const r = (a * Math.PI) / 180; return part('cone', `Point ${i + 1}`, Math.sin(r) * 18 * s, 4 * s, Math.cos(r) * 18 * s, 14 * s, 18 * s, 8 * s, c || '#facc15', { rotX: 90, rotY: a }); })
  ] },
  { words: ['heart'], name: 'Heart', build: ({ s, c }) => [
    part('cylinder', 'Lobe L', -9 * s, 4 * s, -6 * s, 24 * s, 8 * s, 24 * s, c || '#ef4444'),
    part('cylinder', 'Lobe R', 9 * s, 4 * s, -6 * s, 24 * s, 8 * s, 24 * s, c || '#ef4444'),
    part('box', 'Point', 0, 4 * s, 8 * s, 24 * s, 8 * s, 24 * s, c || '#ef4444', { rotY: 45 })
  ] },
  { words: ['letter', 'sign', 'nameplate', 'name plate', 'plaque'], name: 'Name Sign', build: ({ s, c }) => [
    part('box', 'Stand Base', 0, 4 * s, 0, 100 * s, 8 * s, 35 * s, '#1e293b'),
    part('box', 'Sign Face', 0, 22 * s, 4 * s, 90 * s, 30 * s, 5 * s, c || '#f59e0b', { rotX: -15 })
  ] },
  { words: ['box with lid', 'storage box', 'container', 'case'], name: 'Storage Box', build: ({ s, c }) => [
    part('box', 'Box', 0, 20 * s, 0, 60 * s, 40 * s, 40 * s, c || '#8b5cf6'),
    part('box', 'Cavity', 0, 23 * s, 0, 54 * s, 38 * s, 34 * s, '#ffffff', { isHole: true }),
    part('box', 'Lid', 0, 44 * s, 0, 62 * s, 4 * s, 42 * s, '#a78bfa')
  ] },
  { words: ['mushroom'], name: 'Mushroom', build: ({ s, c }) => [
    part('cylinder', 'Stalk', 0, 12 * s, 0, 12 * s, 24 * s, 12 * s, '#fef3c7'),
    part('sphere', 'Cap', 0, 24 * s, 0, 40 * s, 20 * s, 40 * s, c || '#ef4444')
  ] },
  { words: ['spring', 'coil', 'helix'], name: 'Spring', build: ({ s, c }) => Array.from({ length: 6 }, (_, i) =>
    part('torus', `Coil ${i + 1}`, 0, (4 + i * 7) * s, 0, 30 * s, 8 * s, 8 * s, c || '#94a3b8', { rotX: 90 + (i % 2 ? 6 : -6) })) },
  { words: ['gear', 'cog'], name: 'Gear', build: ({ s, c }) => [
    part('cylinder', 'Gear Body', 0, 4 * s, 0, 40 * s, 8 * s, 40 * s, c || '#94a3b8'),
    part('cylinder', 'Axle Hole', 0, 4 * s, 0, 10 * s, 12 * s, 10 * s, '#ffffff', { isHole: true }),
    ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 360, r = (a * Math.PI) / 180; return part('box', `Tooth ${i + 1}`, Math.sin(r) * 22 * s, 4 * s, Math.cos(r) * 22 * s, 6 * s, 8 * s, 8 * s, c || '#94a3b8', { rotY: a }); })
  ] }
];

/* ------------------------------------------------------------------ parsing */

const round = (v) => Math.round(v * 10) / 10;

function findColor(text) {
  for (const [word, hex] of Object.entries(COLORS)) {
    if (new RegExp(`\\b${word}\\b`).test(text)) return hex;
  }
  return null;
}

function findScale(text) {
  for (const [word, k] of Object.entries(SIZE_WORDS)) {
    if (new RegExp(`\\b${word}\\b`).test(text)) return k;
  }
  return 1;
}

/** First explicit count: "5 cubes", "five cubes", "ring of 8". Never reads a size such as "40mm". */
function findCount(text) {
  const digit = text.match(/\b(\d{1,3})\b(?!\s*(mm|cm|millimet|centimet|°|deg|x\b|by\b|%))/);
  if (digit) return Number(digit[1]);
  for (const [word, n] of Object.entries(NUMBER_WORDS)) {
    if (n > 1 && new RegExp(`\\b${word}\\b`).test(text)) return n;
  }
  return null;
}

/** Sizes in mm: "40mm", "4 cm", "30 x 20 x 10", "30 by 20". */
function findSize(text) {
  const triple = text.match(/(\d+(?:\.\d+)?)\s*(?:mm)?\s*(?:x|by|×)\s*(\d+(?:\.\d+)?)\s*(?:mm)?\s*(?:(?:x|by|×)\s*(\d+(?:\.\d+)?))?\s*(mm|cm)?/);
  if (triple) {
    const k = triple[4] === 'cm' ? 10 : 1;
    const a = Number(triple[1]) * k, b = Number(triple[2]) * k, c = triple[3] ? Number(triple[3]) * k : null;
    return { w: a, d: c ? b : a, h: c ?? b, match: triple[0] };
  }
  const single = text.match(/(\d+(?:\.\d+)?)\s*(mm|cm|millimet\w*|centimet\w*)/);
  if (single) {
    const v = Number(single[1]) * (single[2].startsWith('c') ? 10 : 1);
    return { all: v, match: single[0] };
  }
  return null;
}

function findPrimitive(text) {
  for (const [word, type] of PRIMITIVE_WORDS) {
    if (new RegExp(`\\b${word}(e?s)?\\b`).test(text)) return { word, type };
  }
  return null;
}

function findObject(text) {
  // Longest phrase first so "wind turbine" wins over "turbine" and "phone stand" over "stand".
  const candidates = OBJECTS.flatMap((o) => o.words.map((w) => ({ o, w }))).sort((a, b) => b.w.length - a.w.length);
  const hit = candidates.find(({ w }) => new RegExp(`\\b${w}(e?s)?\\b`).test(text));
  return hit ? hit.o : null;
}

function arrangement(text) {
  if (/\b(ring|circle|around)\s+of\b|\bin a (ring|circle)\b|\bcircular\b/.test(text)) return 'ring';
  if (/\b(stack|tower|pile)\s+of\b|\bstacked\b|\bon top of each other\b/.test(text)) return 'stack';
  if (/\bgrid\b|\b\d+\s*(x|by)\s*\d+\s+(grid|array)\b/.test(text)) return 'grid';
  if (/\b(row|line)\s+of\b|\bin a (row|line)\b/.test(text)) return 'row';
  return null;
}

/** Lifts a group so its lowest point rests on the workplane, then offsets it sideways. */
function placeGroup(parts, offsetX = 0, offsetZ = 0) {
  const bottom = Math.min(...parts.map((p) => p.y - p.h / 2));
  const lift = bottom < 0 ? -bottom : 0;
  return parts.map((p) => ({ ...p, x: round(p.x + offsetX), y: round(p.y + lift), z: round(p.z + offsetZ),
    w: round(p.w), h: round(p.h), d: round(p.d) }));
}

function footprint(parts) {
  if (!parts.length) return { minX: 0, maxX: 0 };
  return {
    minX: Math.min(...parts.map((p) => p.x - p.w / 2)),
    maxX: Math.max(...parts.map((p) => p.x + p.w / 2))
  };
}

function primitiveParts(type, { count, size, color, scale, layout, hole, label }) {
  const base = PRIMITIVE_DEFAULTS[type];
  let w = base.w * scale, h = base.h * scale, d = base.d * scale;
  if (size?.all) {
    if (type === 'torus') { w = size.all; } else if (type === 'box') { w = h = d = size.all; } else { w = d = size.all; h = type === 'sphere' ? size.all : Math.max(size.all, h); }
  } else if (size) { w = size.w; h = size.h; d = size.d; }
  const n = Math.max(1, Math.min(40, count || 1));
  const nice = label.charAt(0).toUpperCase() + label.slice(1);
  const out = [];
  const flat = type === 'torus' ? { rotX: 90 } : {};
  const extra = { ...flat, ...(hole ? { isHole: true } : {}) };
  const col = hole ? '#ffffff' : (color || null);
  const palette = ['#3b82f6', '#f97316', '#22c55e', '#8b5cf6', '#ec4899', '#14b8a6', '#facc15'];
  const pick = (i) => col || palette[i % palette.length];
  const span = Math.max(w, d);
  if (layout === 'ring' && n > 1) {
    const radius = Math.max(span * 1.2, (n * span * 1.3) / (2 * Math.PI));
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      out.push(part(type, `${nice} ${i + 1}`, Math.cos(a) * radius, h / 2, Math.sin(a) * radius, w, h, d, pick(0), { ...extra, rotY: round((-a * 180) / Math.PI) }));
    }
  } else if (layout === 'stack' && n > 1) {
    const step = type === 'torus' ? d : h;
    for (let i = 0; i < n; i += 1) out.push(part(type, `${nice} ${i + 1}`, 0, step / 2 + i * step, 0, w, h, d, pick(i), extra));
  } else if (layout === 'grid' && n > 1) {
    const cols = Math.ceil(Math.sqrt(n));
    for (let i = 0; i < n; i += 1) {
      const r = Math.floor(i / cols), c = i % cols;
      out.push(part(type, `${nice} ${i + 1}`, (c - (cols - 1) / 2) * span * 1.4, h / 2, (r - (Math.ceil(n / cols) - 1) / 2) * span * 1.4, w, h, d, pick(i), extra));
    }
  } else {
    for (let i = 0; i < n; i += 1) out.push(part(type, `${nice} ${n > 1 ? i + 1 : ''}`.trim(), (i - (n - 1) / 2) * span * 1.4, h / 2, 0, w, h, d, pick(i), extra));
  }
  return out;
}

/* ------------------------------------------------------------- python text */

function pythonFor(prompt, shapes) {
  const lines = [`# AI Co-Pilot: "${String(prompt).slice(0, 70)}"`, 'import bpy, bmesh, math', ''];
  shapes.slice(0, 24).forEach((s) => {
    const op = s.type === 'box' || s.type === 'wedge' || s.type === 'roof' ? `bmesh.ops.create_cube(bm, size=1)`
      : s.type === 'sphere' ? 'bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=0.5)'
        : s.type === 'torus' ? '# torus: use bpy.ops.mesh.primitive_torus_add'
          : `bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=0.5, radius2=${s.type === 'cone' ? 0 : 0.5}, depth=1)`;
    lines.push(`bm = bmesh.new(); ${op}`);
    lines.push(`obj = bpy.data.objects.new(${JSON.stringify(s.name)}, bpy.data.meshes.new(${JSON.stringify(s.name)})); bm.to_mesh(obj.data); bm.free()`);
    lines.push(`obj.scale = (${(s.w / 1000).toFixed(3)}, ${(s.d / 1000).toFixed(3)}, ${(s.h / 1000).toFixed(3)}); obj.location = (${(s.x / 1000).toFixed(3)}, ${(s.z / 1000).toFixed(3)}, ${(s.y / 1000).toFixed(3)})`);
    lines.push('bpy.context.scene.collection.objects.link(obj)');
  });
  if (shapes.length > 24) lines.push(`# … ${shapes.length - 24} more parts`);
  return lines.join('\n');
}

export const COPILOT_EXAMPLES = ['Build a rocket', 'A red house', '5 blue cubes in a row', 'Ring of 8 pillars', 'Make it bigger'];

const HELP = 'Try an object (rocket, house, table, robot, rover, keychain, tree, castle…), a shape with size and colour ("a 40mm red sphere"), or an arrangement ("ring of 8 pillars", "stack of 4 boxes").';

/**
 * Turns a prompt into a result the studio can apply.
 * @param {string} prompt
 * @param {{ shapes?: object[], selectedId?: string|null }} context current scene, used to place new parts beside it and for edits.
 * @returns {{ ok: boolean, mode: 'add'|'replace'|'edit'|'none', shapes: object[]|null, message: string, code: string }}
 */
export function generateCopilotResult(prompt, { shapes = [], selectedId = null } = {}) {
  const text = ` ${String(prompt || '').toLowerCase().replace(/[^\w\s.×°%-]/g, ' ').replace(/\s+/g, ' ')} `;
  if (!text.trim()) return { ok: false, mode: 'none', shapes: null, message: HELP, code: '' };

  const color = findColor(text);
  const scale = findScale(text);
  const replace = /\b(new scene|start over|clear|replace|only)\b/.test(text);

  // 1. Edits to the selected shape (or the whole scene): "make it bigger / red / taller", "rotate 45", "delete it".
  const editIntent = /\b(make|turn|change|rotate|paint|colou?r|resize|scale|move|lift|raise|lower|delete|remove)\b/.test(text) && /\b(it|this|that|selected|everything|all)\b/.test(text);
  if (editIntent && shapes.length) {
    const targetAll = /\b(everything|all)\b/.test(text) || !selectedId;
    const ids = new Set(targetAll ? shapes.map((s) => s.id) : [selectedId]);
    if (/\b(delete|remove)\b/.test(text)) {
      const next = shapes.filter((s) => !ids.has(s.id));
      return { ok: true, mode: 'edit', shapes: next, message: `Removed ${ids.size} part${ids.size === 1 ? '' : 's'}.`, code: '# bpy.data.objects.remove(obj)' };
    }
    const grow = /\b(bigger|larger|grow|double)\b/.test(text) ? (/\bdouble\b/.test(text) ? 2 : 1.25) : /\b(smaller|shrink|half)\b/.test(text) ? (/\bhalf\b/.test(text) ? 0.5 : 0.8) : 1;
    const taller = /\btaller|higher\b/.test(text) ? 1.3 : /\bshorter|flatter\b/.test(text) ? 0.75 : 1;
    const wider = /\bwider|fatter\b/.test(text) ? 1.3 : /\bthinner|narrower\b/.test(text) ? 0.75 : 1;
    const rot = text.match(/rotate\w*\s*(?:by\s*)?(-?\d+)/);
    const lift = /\b(lift|raise)\b/.test(text) ? 10 : /\blower\b/.test(text) ? -10 : 0;
    const hole = /\b(into a hole|as a hole|make it a hole)\b/.test(text);
    const solid = /\b(solid|not a hole)\b/.test(text);
    const changed = grow !== 1 || taller !== 1 || wider !== 1 || rot || lift || color || hole || solid;
    if (changed) {
      const next = shapes.map((s) => {
        if (!ids.has(s.id)) return s;
        const k = grow;
        const h = round(s.h * k * taller);
        return {
          ...s,
          w: round(s.w * k * wider), d: round(s.d * k * wider), h,
          x: targetAll ? round(s.x * k) : s.x, z: targetAll ? round(s.z * k) : s.z,
          y: round(Math.max(h / 2, (targetAll ? s.y * k * taller : s.y + (h - s.h) / 2) + lift)),
          rotY: rot ? (Number(s.rotY || 0) + Number(rot[1])) % 360 : s.rotY,
          color: color && !s.isHole ? color : s.color,
          isHole: hole ? true : solid ? false : s.isHole
        };
      });
      return { ok: true, mode: 'edit', shapes: next, message: `Updated ${ids.size === shapes.length && ids.size > 1 ? 'the whole model' : 'the selected part'}.`, code: '# edit: obj.scale / obj.rotation_euler / material colour' };
    }
  }

  const size = findSize(text);
  const count = findCount(size ? text.replace(size.match, ' ') : text);
  const layout = arrangement(text);
  const object = findObject(text);
  const primitive = findPrimitive(text);
  let built = [];
  let label = '';

  // "tower of 5 cubes" is a stack of cubes; "row of 3 trees" is three trees.
  if (object && !(layout && primitive)) {
    const n = Math.max(1, Math.min(6, count || 1));
    const s = scale * (size?.all ? size.all / 60 : 1);
    let cursor = 0;
    for (let i = 0; i < n; i += 1) {
      const one = placeGroup(object.build({ s, c: color }));
      const fp = footprint(one);
      const shift = i === 0 ? -fp.minX : cursor - fp.minX + 15;
      const moved = one.map((p) => ({ ...p, x: round(p.x + shift), name: n > 1 ? `${p.name} (${object.name} ${i + 1})` : p.name }));
      cursor = footprint(moved).maxX;
      built.push(...moved);
    }
    // Centre the group on x = 0.
    const fp = footprint(built), mid = (fp.minX + fp.maxX) / 2;
    built = built.map((p) => ({ ...p, x: round(p.x - mid) }));
    label = n > 1 ? `${n} ${object.name.toLowerCase()}s` : `a ${object.name.toLowerCase()}`;
  } else if (primitive) {
    const throughHole = /\bwith (a |an )?(\d+(?:\.\d+)?\s*mm\s*)?hole\b/.test(text);
    const hole = !throughHole && /\bhole\b/.test(text);
    built = placeGroup(primitiveParts(primitive.type, { count, size: throughHole ? null : size, color, scale, layout, hole, label: primitive.word }));
    if (throughHole) {
      // "a cube with a 10mm hole": a vertical hole through the middle of each solid.
      built = built.flatMap((b) => {
        const dia = size?.all || round(Math.min(b.w, b.d) * 0.4);
        return [b, part('cylinder', `${b.name} Hole`, b.x, b.y, b.z, dia, b.h + 4, dia, '#ffffff', { isHole: true })];
      });
    }
    const n = built.filter((b) => !b.isHole || hole).length;
    const plural = /(x|s|ch|sh)$/.test(primitive.word) ? `${primitive.word}es` : `${primitive.word}s`;
    label = `${n > 1 ? `${n} ${plural}` : `a ${primitive.word}`}${layout ? ` in a ${layout}` : ''}${throughHole ? ' with a hole' : ''}`;
  } else {
    return { ok: false, mode: 'none', shapes: null, message: `I couldn't match "${String(prompt).trim().slice(0, 50)}" to a model yet. ${HELP}`, code: '' };
  }

  // Add beside what is already on the workplane, unless the learner asked for a fresh scene.
  let next = built;
  if (!replace && shapes.length) {
    const existing = footprint(shapes), fresh = footprint(built);
    const shift = existing.maxX - fresh.minX + 20;
    next = [...shapes, ...built.map((p) => ({ ...p, x: round(p.x + shift) }))];
  }
  return {
    ok: true,
    mode: replace || !shapes.length ? 'replace' : 'add',
    shapes: next,
    added: built,
    message: `Built ${label} from ${built.length} part${built.length === 1 ? '' : 's'}. Select any part to edit it, or ask "make it bigger".`,
    code: pythonFor(prompt, built)
  };
}
