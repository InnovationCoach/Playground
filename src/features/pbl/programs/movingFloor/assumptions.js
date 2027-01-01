/**
 * Every number the moving-floor model assumes, in one place.
 *
 * These are teaching guesses, NOT product specifications or measurements. When a
 * teacher has built and measured the tile, change `captureShare` here and every
 * screen, table and test follows.
 */
export const GRAVITY = 9.81; // m/s2

export const LIMITS = {
  massKg: { min: 30, max: 100, start: 50 },
  travelMm: { min: 1, max: 5, start: 5 }, // 5 mm is the trip-safe limit
  steps: { min: 1, max: 50, start: 10 }
};

/** Share of a footstep's energy that ends up in the capacitor. Real builds vary a lot. */
export const captureShare = {
  induction: 0.0001, // small geared DC motor, hand-built: most energy is lost in the spring, gears, diodes and wires
  piezo: 0.00001, // one disc
  thermal: 0 // a footstep makes almost no lasting hot side and cold side
};

export const CAPACITOR_F = 1000e-6; // 1000 uF, rated 16 V or higher
export const CLAMP_V = 5.1; // the clamp stops the capacitor voltage here
export const SAFE_MAX_V = 12; // nothing in the build may reach this
export const LED_MIN_V = 1.8; // a red LED goes dark below about this
export const LED_POWER_W = 0.004; // dim red LED: about 2 V at 2 mA

/* ---- Stages 2 to 7: the new campus floor. Teaching guesses too. ---- */
export const DESIGN_KG = 50; // the person we design the energy for
export const TEST_STEPS = 20; // every test in stages 5 and 6 uses 20 steps
/** Energy each job needs, in joules. The phone and room light are rounded, everyday values. */
export const JOB_J = { flash: LED_POWER_W * 0.5, glow: LED_POWER_W * 2, phone: 40000, room: 10 * 3600 };
/** How much more energy the simulator stores after one improvement. Invented so learners can practise; a real retest replaces it. */
export const IMPROVE_SHARE = { gear: 1.3, rail: 1.2, spring: 1.15, wires: 1.05 };
