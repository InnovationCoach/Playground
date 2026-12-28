/**
 * Balance sums for a four-legged robot, in millimetres from the middle of its stance.
 * x points forward and y points left, the same as the lesson's worked example.
 */
export const LEGS = [
  { id: 'fl', name: 'front left', x: 60, y: 45 },
  { id: 'fr', name: 'front right', x: 60, y: -45 },
  { id: 'rl', name: 'rear left', x: -60, y: 45 },
  { id: 'rr', name: 'rear right', x: -60, y: -45 }
];
export const SAFE_MARGIN = 10;
export const WEIGHT_HEIGHT = 60;
const BODY_REACH = 40, FOOT_REACH = 20;
const AROUND = ['fl', 'fr', 'rr', 'rl']; // order around the outside of the stance

export const CHALLENGES = [
  {
    id: 'one', title: 'Lift one foot', legs: ['fr'], slope: 0, showTriangle: true, showMargin: true,
    brief: 'The robot wants to lift its front right foot. Move the body until the weight dot is inside the triangle with 10 mm to spare.',
    done: 'You leaned the body away from the lifted foot. That is what a crawling animal does before every step.'
  },
  {
    id: 'all', title: 'Every foot in turn', legs: ['fl', 'fr', 'rl', 'rr'], slope: 0, showTriangle: true, showMargin: false,
    brief: 'Pick a foot, choose your lean, then lift. The margin stays hidden until you lift, so judge it by eye first.',
    done: 'Four feet, four leans. Draw these four triangles in your notebook.'
  },
  {
    id: 'slope', title: 'On a 15° slope', legs: ['rl', 'rr'], slope: 15, showTriangle: false, showMargin: false,
    brief: 'The robot faces uphill, so its weight lands about 16 mm further back. The triangle is hidden until you lift. Lift each rear foot safely.',
    done: 'On a slope the weight dot moves downhill, so the rear feet need a bigger lean than they did on flat ground.'
  }
];

export const newStance = () => ({ body: { x: 0, y: 0 }, feet: Object.fromEntries(LEGS.map(({ id, x, y }) => [id, { x, y }])) });

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Moves the body or one foot, never further than the legs can reach. */
export function moveTo(stance, id, x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return stance;
  const home = LEGS.find((l) => l.id === id);
  if (id !== 'body' && !home) return stance;
  const reach = home ? FOOT_REACH : BODY_REACH, cx = home?.x || 0, cy = home?.y || 0;
  const at = { x: Math.round(clamp(x, cx - reach, cx + reach)), y: Math.round(clamp(y, cy - reach, cy + reach)) };
  return home ? { ...stance, feet: { ...stance.feet, [id]: at } } : { ...stance, body: at };
}

/** Where a string hung from the robot's middle would touch the ground. A slope moves it back. */
export function weightPoint({ body }, slope = 0) {
  return { x: body.x - WEIGHT_HEIGHT * Math.tan(slope * Math.PI / 180), y: body.y };
}

export const supportShape = (stance, lifted) => AROUND.filter((id) => id !== lifted).map((id) => stance.feet[id]);

/**
 * Distance from the weight point to the nearest edge of the support shape.
 * Positive is inside, negative is outside. `edge` is where it would tip over.
 */
export function stability(stance, lifted, slope = 0) {
  const p = weightPoint(stance, slope), shape = supportShape(stance, lifted);
  let nearest = null;
  shape.forEach((a, i) => {
    const b = shape[(i + 1) % shape.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    // The shape runs clockwise seen from above, so the outside is on the left of each edge.
    const out = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
    const margin = -((p.x - a.x) * out.x + (p.y - a.y) * out.y);
    if (!nearest || margin < nearest.margin) nearest = { margin, edge: { a, b, out } };
  });
  return nearest;
}

export function verdict(margin) {
  const mm = Math.round(margin * 10) / 10;
  if (mm <= 0) return 'tipped';
  return mm < SAFE_MARGIN ? 'close' : 'safe';
}

export const leanWords = (x, y) => `${Math.abs(x)} mm ${x < 0 ? 'back' : 'forward'}, ${Math.abs(y)} mm ${y < 0 ? 'right' : 'left'}`;

/** The record a coach reads. Null until one foot has been lifted safely. */
export function trialRecord(results, attempts) {
  const rows = CHALLENGES.flatMap((c) => c.legs.filter((leg) => results[c.id]?.[leg]).map((leg) => ({
    challenge: c.title, lifted: LEGS.find((l) => l.id === leg).name, ...results[c.id][leg]
  })));
  if (!rows.length) return null;
  return {
    rows, attempts,
    summary: `Balance Lab · ${attempts} lift${attempts === 1 ? '' : 's'} tried · ` + rows.map((r) =>
      `${r.challenge}, ${r.lifted}: body moved ${leanWords(r.forwardMm, r.leftMm)}, margin ${r.marginMm} mm`).join('; ')
  };
}
