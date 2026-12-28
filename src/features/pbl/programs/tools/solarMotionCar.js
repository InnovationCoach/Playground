/**
 * Where every part of the Solar Motion 3D car goes. Pure maths, no Three.js, so
 * tests/solar-motion-car.test.js can prove the picture agrees with the numbers
 * the learner typed. 1 unit = 100 mm. +x is the front, +y is up, z is across.
 * The sun is always towards +x, so a tilted panel must lean its face to +x.
 */
export const MM = 0.01;
export const ENVELOPE_MM = Object.freeze({ length: 300, width: 200, height: 150 });

const PANEL_THICKNESS = 0.024;
const PANEL_GAP = 0.003;
const rad = (deg) => (deg * Math.PI) / 180;
const clamp = (value, min, max, fallback = min) => {
  const n = Number(value);
  return Math.min(max, Math.max(min, value != null && value !== '' && Number.isFinite(n) ? n : fallback));
};

export function driveKind(driveType) {
  return { belt_pulley: 'belt', worm_gear: 'worm', direct: 'direct' }[driveType] || 'gears';
}

/**
 * Gear sizes share one tooth size, as real gears must, so the drawn ratio is
 * always the typed ratio. The larger gear is kept clear of the floor.
 */
export function layoutDrive({ kind, driverTeeth, drivenTeeth, wheelR, axleR, overhang }) {
  const driver = Math.round(clamp(driverTeeth, 4, 200, 12));
  const driven = Math.round(clamp(drivenTeeth, 4, 200, 36));
  const maxOuter = Math.max(0.035, Math.min(wheelR * 0.82, overhang - 0.05));
  const drivenLimit = kind === 'worm' ? driven : Math.max(driver, driven);
  const module = maxOuter / (drivenLimit / 2 + 0.9);
  const drivenR = (driven * module) / 2;
  const wormR = Math.max(0.02, drivenR * 0.3);
  const driverR = kind === 'worm' ? wormR : (driver * module) / 2;
  const gap = kind === 'belt' ? (drivenR + driverR) * 0.5 + 0.04 : 0;
  const centreDistance = kind === 'direct' ? 0 : drivenR + driverR + gap;
  const motorR = Math.max(0.03, kind === 'gears' || kind === 'belt'
    ? Math.min(0.12, wheelR * 0.5, centreDistance - axleR - 0.012)
    : Math.min(0.12, wheelR * 0.5));
  return { kind, driver, driven, module, drivenR, driverR, centreDistance, motorR, outerR: drivenR + module * 0.9 };
}

/** The motor's angle for a wheel angle. Gears counter-rotate, belts do not. */
export function driverAngle({ kind, driver, driven }, wheelAngle) {
  if (kind === 'direct') return wheelAngle;
  if (kind === 'gears') return -wheelAngle * (driven / driver) + Math.PI + Math.PI / driver;
  return wheelAngle * (driven / driver);
}

export function layoutCar({
  mode = 'assembly', tiltDeg, sunAltitudeDeg, driverTeeth, drivenTeeth, driveType,
  chassisLengthMm, chassisWidthMm, chassisThicknessMm, overallHeightMm,
  wheelDiameterMm, wheelWidthMm, wheelClearanceMm, axleDiameterMm, panelLengthMm, panelWidthMm
} = {}) {
  const L = clamp(chassisLengthMm, 40, 500, 210) * MM;
  const W = clamp(chassisWidthMm, 25, 300, 110) * MM;
  const deckT = clamp(chassisThicknessMm, 2, 40, 6) * MM;
  const wheelR = (clamp(wheelDiameterMm, 10, 150, 42) * MM) / 2;
  const wheelW = clamp(wheelWidthMm, 3, 50, 12) * MM;
  const clearance = clamp(wheelClearanceMm, 0, 40, 6) * MM;
  const axleR = Math.min(wheelR * 0.4, (clamp(axleDiameterMm, 1, 15, 3) * MM) / 2);
  const axleX = L * 0.32;
  const wheelZ = W / 2 + clearance + wheelW / 2;
  const deckBottom = wheelR + axleR + 0.002;
  const deckTop = deckBottom + deckT;

  const drive = layoutDrive({ kind: driveKind(driveType), driverTeeth, drivenTeeth, wheelR, axleR, overhang: L / 2 - axleX });
  const gearZ = Math.max(W * 0.12, Math.min(W * 0.3, W * 0.42 - 0.1));
  const motorLength = Math.min(0.36, W * 0.33);
  const motorX = -axleX + drive.centreDistance;
  // The deck is cut away around the gears and motor, like a real kit car.
  const reach = drive.kind === 'worm' ? drive.driverR : Math.max(drive.motorR, drive.driverR + drive.module);
  const bay = {
    x0: Math.max(-L / 2 + 0.02, -axleX - Math.max(drive.outerR, drive.motorR) - 0.025),
    x1: Math.min(L / 2 - 0.02, motorX + reach + 0.03),
    z0: drive.kind === 'worm' ? gearZ - 0.06 : Math.max(-W / 2 + 0.03, gearZ - 0.05 - motorLength - 0.03),
    z1: Math.min(W / 2 - 0.02, gearZ + 0.06)
  };

  const tilt = rad(clamp(tiltDeg, 0, 90, 15));
  const panelL = clamp(panelLengthMm, 20, 300, Math.min(185, (L * 0.78) / MM)) * MM;
  const panelW = clamp(panelWidthMm, 20, 250, Math.min(115, (W * 0.94) / MM)) * MM;
  const halfRise = (panelL / 2) * Math.sin(tilt) + (PANEL_THICKNESS / 2) * Math.cos(tilt);
  const lowestCentre = deckTop + PANEL_GAP + halfRise;
  // Only the drawing states an overall height; elsewhere the panel sits just above the deck.
  const wantedCentre = mode === 'assembly' && overallHeightMm != null
    ? clamp(overallHeightMm, 15, 250) * MM - halfRise
    : lowestCentre + 0.12;
  const panelY = Math.max(lowestCentre, wantedCentre);

  return {
    L, W, deckT, deckTop, deckBottom, deckY: deckBottom + deckT / 2, wheelR, wheelW, wheelZ, axleR, axleX,
    drive, gearZ, motorLength, motorX, bay,
    panel: { length: panelL, width: panelW, thickness: PANEL_THICKNESS, tilt, y: panelY, bottom: panelY - halfRise, top: panelY + halfRise, normal: [Math.sin(tilt), Math.cos(tilt)] },
    sun: sunDirection(sunAltitudeDeg),
    heightMm: Math.round((panelY + halfRise) / MM),
    lowestHeightMm: Math.ceil((lowestCentre + halfRise) / MM - 1e-6),
    raisedToFit: wantedCentre < lowestCentre - 1e-9
  };
}

export function sunDirection(sunAltitudeDeg) {
  const altitude = rad(clamp(sunAltitudeDeg, 5, 90, 75));
  return [Math.cos(altitude), Math.sin(altitude)];
}

const SKY = { full_sun: 1, partly_cloudy: 0.6, hazy: 0.6, shade: 0.15 };
/** 0 to 1: how much sunlight the drawn panel catches. Only sets how fast the wheels turn. */
export function sunlightOnPanel({ panel, sun, condition = 'full_sun', shadingPct = 0 }) {
  const facing = Math.max(0, panel.normal[0] * sun[0] + panel.normal[1] * sun[1]);
  return facing * (1 - clamp(shadingPct, 0, 100, 0) / 100) * (SKY[condition] ?? 1);
}

/** The box a view must show, so any size of car fills the frame. */
export function frameBox(car, { mode, view, exploded = false } = {}) {
  if (view === 'mesh') {
    const { drive, axleX, motorX, gearZ, wheelR } = car;
    const r = Math.max(drive.outerR, drive.motorR);
    return { min: [-axleX - r, wheelR - r, gearZ - 0.12], max: [motorX + Math.max(drive.driverR, drive.motorR), wheelR + r + (drive.kind === 'worm' ? car.motorLength : 0), gearZ + 0.06] };
  }
  const outZ = car.wheelZ + car.wheelW / 2 + (exploded ? 0.38 : 0);
  const top = mode === 'drivetrain' ? Math.max(car.deckTop, car.wheelR * 2) : car.panel.top + (exploded ? 0.68 : 0);
  const box = { min: [-car.L / 2, 0, -outZ], max: [car.L / 2, top, outZ] };
  if (mode === 'solar') {
    box.max[0] = Math.max(box.max[0], car.sun[0] * 0.8);
    box.max[1] = Math.max(box.max[1], car.panel.top + car.sun[1] * 0.85);
  }
  if (mode === 'assembly') {
    const half = [ENVELOPE_MM.length, 0, ENVELOPE_MM.width].map((v) => (v * MM) / 2);
    for (const i of [0, 2]) { box.min[i] = Math.min(box.min[i], -half[i]); box.max[i] = Math.max(box.max[i], half[i]); }
    box.max[1] = Math.max(box.max[1], ENVELOPE_MM.height * MM);
  }
  return box;
}

export const VIEW_DIRECTIONS = Object.freeze({
  iso: [0.66, 0.42, 0.72], top: [0.001, 1, 0.002], side: [0, 0.12, 1], front: [1, 0.14, 0.001], mesh: [0.3, 0.32, 0.9]
});

/** Closest camera position from `direction` that still shows the whole box. */
export function fitCamera(box, direction, fovDeg, aspect, margin = 1.1) {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => a.map((v) => v / Math.hypot(...a));
  const dir = unit(direction);
  const right = unit(cross([0, 1, 0], dir));
  const up = cross(dir, right);
  const target = box.min.map((v, i) => (v + box.max[i]) / 2);
  const tan = Math.tan(rad(fovDeg) / 2);
  let distance = 0;
  for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) {
    const p = [x, y, z].map((pick, i) => (pick ? box.max[i] : box.min[i]) - target[i]);
    distance = Math.max(distance, dot(p, dir) + Math.max(Math.abs(dot(p, up)), Math.abs(dot(p, right)) / aspect) * (margin / tan));
  }
  return { position: target.map((v, i) => v + dir[i] * distance), target };
}
