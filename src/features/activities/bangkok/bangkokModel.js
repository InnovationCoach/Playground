/**
 * Activity 4: Bangkok Coastal Emergency. Pure model: binary decoding, the
 * Somchai conversation engine, evacuation shelters and the surge maths.
 * Nothing here touches the DOM or Firebase, so all of it is unit tested.
 *
 * Scenario numbers (SCENARIO, for the story; not a real forecast):
 * Storm Nai is 280 km away moving at 35 km/h. Surge 2.5 m + high tide 1.2 m
 * = 3.7 m total rise. The alert went out 2 hours ago.
 */

export const STORM = { distanceKm: 280, speedKmh: 35, surgeM: 2.5, tideM: 1.2, elapsedH: 2, peakFraction: 0.75 };
export const PEAK_WATER_M = STORM.surgeM + STORM.tideM; // 3.7
export const HOUSE_FLOOR_M = 1.8;
export const VILLAGE_POP = 420;
export const FREEBOARD_M = 0.5; // safety margin above the peak water level

// ---------------------------------------------------------------------------
// Stage 1: binary
// ---------------------------------------------------------------------------
export const SECRET_WORD = 'STORM';
export const PLACE_VALUES = [128, 64, 32, 16, 8, 4, 2, 1];
export const toByte = (ch) => ch.charCodeAt(0).toString(2).padStart(8, '0');
export const BYTES = [...SECRET_WORD].map(toByte);
export const byteValue = (bits) => bits.split('').reduce((s, b, k) => s + (b === '1' ? PLACE_VALUES[k] : 0), 0);
export const LETTER_CODES = Array.from({ length: 26 }, (_, k) => ({ letter: String.fromCharCode(65 + k), code: 65 + k }));

export function checkLetter(index, letter) {
  return String(letter || '').trim().toUpperCase() === SECRET_WORD[index];
}

/** Feedback for a wrong letter, from the number they would need. */
export function letterFeedback(index, letter) {
  const want = byteValue(BYTES[index]);
  const got = String(letter || '').trim().toUpperCase();
  if (!got) return null;
  if (!/^[A-Z]$/.test(got)) return 'Type one letter, A to Z.';
  const diff = got.charCodeAt(0) - want;
  if (diff === 0) return null;
  return `${got} is code ${got.charCodeAt(0)}. Add up the place values of the 1 bits again: this byte is ${Math.abs(diff) <= 2 ? 'very close' : diff > 0 ? 'a smaller number' : 'a bigger number'}.`;
}

// ---------------------------------------------------------------------------
// Stage 2: Somchai
// ---------------------------------------------------------------------------
export const START_TRUST = 20;
export const AGREE_TRUST = 70;

export const CONCERNS = [
  { id: 'respect', icon: '🤝', label: 'Respect his 40 years at sea and his fears' },
  { id: 'facts', icon: '📡', label: 'Give the real storm data (distance, speed, height, time)' },
  { id: 'danger', icon: '🌊', label: `Explain why his ${HOUSE_FLOOR_M} m stilt house will flood` },
  { id: 'shelter', icon: '🛡️', label: 'Name a safe, high shelter' },
  { id: 'plan', icon: '⛵', label: 'Make a plan for his boat and family' }
];

const RX = {
  respect: /\b(understand|respect|40 years|forty years|experience|hard work|you built|built (it|this|your)|i know (this|it)|sorry|worried|afraid|fear|scared|livelihood|1995|2011|you know the sea|survived|must be hard|i hear you|your life)\b/,
  danger: /(stilt|house|home|roof|floor).{0,60}(flood|under ?water|submerg|cover|wash|drown|sink|destroy|higher|above)|(flood|under ?water|submerg|cover|higher|above).{0,60}(stilt|house|home|roof|floor)|\b1\.8\b|higher than (your|the) (house|home|roof)/,
  shelter: /\b(bangkhunthian|bang khun thian|shelter|evacuation (centre|center|point)|high(er)? ground|3\.2|5\.2|lat krabang|safe place|refuge|temple on the hill)\b/,
  plan: /(boat|engine|nets?|motor).{0,50}(tie|secure|anchor|move|lift|protect|save|bring|take|pull|carry|safe)|(tie|secure|anchor|move|lift|protect|save|bring|take|pull|carry).{0,50}(boat|engine|nets?|motor)|\b(wife|family|daughter|son|grandchild|neighbou?rs?|together)\b/,
  rude: /\b(stupid|idiot|dumb|shut up|old man|crazy|fool|whatever|i don'?t care|just go|you have to|you must|do it now|hurry up|listen to me|obey)\b|!!!/,
  question: /\?/
};

const FACT_UNITS = /(\d+(?:\.\d+)?)\s*(km\/h|kmh|kph|km per hour|kilomet(?:re|er)s? per hour|km|kilomet(?:re|er)s?|m\b|met(?:re|er)s?|hours?|hrs?|h\b|minutes|mins?)/g;
const KNOWN = {
  dist: [280, 8, 12, 15, 4, 6],
  speed: [35],
  height: [3.7, 2.5, 1.2, 1.8, 3.2, 5.2, 0.5, 4.1, 5.6],
  time: [4, 8, 6, 2, 240]
};

/** Pull the numbers-with-units out of a message and sort them into right and wrong. */
export function extractFacts(text) {
  const out = { right: [], wrong: [] };
  const t = text.toLowerCase();
  let m;
  FACT_UNITS.lastIndex = 0;
  while ((m = FACT_UNITS.exec(t))) {
    const v = Number(m[1]);
    const u = m[2];
    const kind = /h$|hour|kmh|kph/.test(u) && /km|kilomet/.test(u) ? 'speed'
      : /km|kilomet/.test(u) ? 'dist'
      : /^m$|met/.test(u) ? 'height'
      : 'time';
    const ok = KNOWN[kind].some((k) => Math.abs(k - v) < 1e-6);
    (ok ? out.right : out.wrong).push(`${m[1]} ${u}`);
  }
  return out;
}

const STORM_FACT_RX = /\b(280|35|3\.7|2\.5|1\.2)\b|\b(4|four) hours?\b|satellite|sentinel|radar/;

/**
 * Score one learner message. Returns which concerns it addressed for the first
 * time, the trust change and flags. `memory` is the running conversation state.
 */
export function assessMessage(message, memory) {
  const raw = String(message || '').slice(0, 500);
  const t = raw.toLowerCase();
  const words = t.split(/\s+/).filter(Boolean);
  const covered = new Set(memory?.concerns || []);
  const flags = { rude: false, short: false, wrongFacts: [], repeat: [], question: false, shouting: false };

  if (words.length < 3) flags.short = true;
  flags.shouting = (raw.match(/\b[A-Z]{4,}\b/g) || []).filter((w) => w !== 'STORM').length >= 2;
  flags.rude = RX.rude.test(t) || flags.shouting;
  flags.question = RX.question.test(t) && /\b(you|your)\b/.test(t);

  const facts = extractFacts(raw);
  flags.wrongFacts = facts.wrong;
  const hits = [];
  if (RX.respect.test(t)) hits.push('respect');
  if (STORM_FACT_RX.test(t) && facts.right.length + (/(satellite|sentinel|radar)/.test(t) ? 1 : 0) > 0) hits.push('facts');
  if (RX.danger.test(t) || (/\b3\.7\b/.test(t) && /\b1\.8\b/.test(t))) hits.push('danger');
  if (RX.shelter.test(t)) hits.push('shelter');
  if (RX.plan.test(t)) hits.push('plan');

  const fresh = hits.filter((h) => !covered.has(h));
  flags.repeat = hits.filter((h) => covered.has(h));

  let delta = 0;
  if (!flags.short) {
    delta += fresh.length * 13;
    if (fresh.includes('facts')) delta += Math.min(9, Math.max(0, facts.right.length - 1) * 3);
    if (fresh.includes('respect') && /(40 years|forty years|1995|2011|your boat|your nets)/.test(t)) delta += 3;
    if (!fresh.length && flags.repeat.length) delta += 1;
    if (flags.question && (memory?.listenBonus || 0) < 9) delta += 3;
  }
  if (flags.wrongFacts.length) delta -= 5;
  if (flags.rude) delta -= 12;
  return { fresh, hits, delta, flags, listen: flags.question && !flags.short && (memory?.listenBonus || 0) < 9 ? 3 : 0 };
}

export function moodFor(trust) {
  if (trust >= AGREE_TRUST) return { id: 'convinced', face: '🙂', label: 'Ready to listen' };
  if (trust >= 50) return { id: 'thinking', face: '🤔', label: 'Thinking it over' };
  if (trust >= 30) return { id: 'doubtful', face: '🤨', label: 'Doubtful' };
  return { id: 'suspicious', face: '😠', label: 'Suspicious' };
}

export function hasAgreed(memory) {
  const c = new Set(memory.concerns);
  return memory.trust >= AGREE_TRUST && c.has('shelter') && c.size >= 4;
}

const REACT = {
  respect: ['Hm. Not many young people say that to me. Forty years I go out on this water, nong.', 'You see it. This boat is not just a boat, it is my whole life.'],
  facts: ['280 kilometres, 35 an hour... so it is not just radio talk. The satellite sees it.', 'Those numbers are bigger than 2011. That one already took my neighbour\'s pier.'],
  danger: ['My floor is 1.8 metres... and the water comes 3.7? Then the sea comes inside my house, up to my chest.', 'So my stilts are not tall enough this time. I did not think of it like that.'],
  shelter: ['The shelter on high ground... I know the road. How high is it, really?', 'Bangkhunthian. My cousin went there in 2011. He said the floor stayed dry.'],
  plan: ['If I tie the boat to the big posts and take the engine up, maybe she survives.', 'My wife has been asking me to go for two days. Maybe she is right, like always.']
};
const WORRY = {
  respect: ['You are young. Do you know what it means to lose your boat?', 'Everyone tells me what to do. Nobody asks what I lose.'],
  facts: ['Every year the radio says big storm, and every year I am fine. Why is this one different?', 'Show me. How far is this storm? How fast?'],
  danger: ['My house stands on stilts. The water never came inside before. Why now?', 'In 1995 the water stopped under my floor. Why would this time be worse?'],
  shelter: ['And if I go, where? The town hall floods every year.', 'Where is safe? You tell me a place, not just "go".'],
  plan: ['If I leave, the storm takes my boat. Then how do I feed my family?', 'What about my wife, and my nets? I cannot carry everything.']
};

/** Somchai's scripted reply: a reaction to what was said, then his next worry. */
export function scriptedReply(assessment, memory, turn = 0, justAgreed = hasAgreed(memory)) {
  const parts = [];
  const pick = (arr) => arr[turn % arr.length];
  const { fresh, flags } = assessment;
  if (flags.rude) parts.push('You speak to me like this? I was fishing before your parents were born. I will stay in my house.');
  else if (flags.short) parts.push('Hm.');
  else if (fresh.length) parts.push(pick(REACT[fresh[0]]));
  else if (flags.repeat.length) parts.push('You told me this already, nong. Tell me something new.');
  else parts.push(pick(['I don\'t understand what you want from me.', 'Talk to me straight. What do you know about this storm?']));
  if (flags.wrongFacts.length && !flags.rude) parts.push(`${flags.wrongFacts[0]}? That is not what the radio says. Are you sure?`);
  if (justAgreed) {
    parts.push('Okay. I trust you. I will tie the boat to the big posts, take the engine up, and go with my wife to Bangkhunthian before dark.');
  } else if (memory.agreed) {
    parts.push(pick(['I am packing now. Thank you, nong.', 'My wife is already carrying the rice. We go soon.']));
  } else {
    const next = CONCERNS.find((c) => !memory.concerns.includes(c.id));
    if (next) parts.push(pick(WORRY[next.id]));
    else parts.push('You answered everything... but I still need to feel I can trust you.');
  }
  return parts.join(' ');
}

/** Apply a message to the conversation memory. */
export function converse(memory, message) {
  const a = assessMessage(message, memory);
  const concerns = [...new Set([...memory.concerns, ...a.fresh])];
  const trust = Math.max(0, Math.min(100, memory.trust + a.delta));
  const turn = (memory.turn || 0) + 1;
  const next = { ...memory, concerns, trust, turn, listenBonus: (memory.listenBonus || 0) + a.listen };
  next.agreed = memory.agreed || hasAgreed(next);
  const justAgreed = next.agreed && !memory.agreed;
  return { memory: next, assessment: a, reply: scriptedReply(a, next, turn, justAgreed), justAgreed };
}

export function newConversation() {
  return { trust: START_TRUST, concerns: [], turn: 0, listenBonus: 0, agreed: false };
}

/** Strip a leading "Somchai:" a model or old script may add. */
export function cleanReply(text) {
  return String(text || '').replace(/^\s*\**\s*somchai(\s+seenoi)?\s*:?\s*\**\s*:?\s*/i, '').replace(/\|?\s*TRUST:\s*\d+\s*$/i, '').trim();
}

export const OPENING = 'Hello... you say a storm is coming? Every year the government says big storm, evacuate. My nets, my boat, my stilt house: 40 years I built this. Why should I trust this news?';

// ---------------------------------------------------------------------------
// Stage 3: shelters
// Ground = land height above mean sea level. Floor = refuge floor above the
// ground. A shelter is safe if ground + floor clears the peak by FREEBOARD.
// ---------------------------------------------------------------------------
export const SHELTERS = [
  { id: 'A', name: 'Bangkhunthian Shelter', groundM: 2.0, floorM: 3.2, km: 8, access: 4, capacity: 500, x: 560, y: 180, note: 'Raised refuge floor, good road on an embankment.' },
  { id: 'B', name: 'Lat Krabang High Vault', groundM: 4.1, floorM: 1.0, km: 12, access: 3, capacity: 300, x: 720, y: 90, note: 'High ground, but the road crosses an industrial zone.' },
  { id: 'C', name: 'Samut Sakhon Town Hall', groundM: 1.8, floorM: 0.5, km: 4, access: 5, capacity: 800, x: 300, y: 300, note: 'Close and large, but right by the coast.' },
  { id: 'D', name: 'Thawi Watthana Outpost', groundM: 5.6, floorM: 0, km: 15, access: 2, capacity: 150, x: 230, y: 60, note: 'Very high, but far, small and on a narrow road.' },
  { id: 'E', name: 'Bang Pakong River Hall', groundM: 2.1, floorM: 1.5, km: 6, access: 4, capacity: 600, x: 640, y: 270, note: 'Raised hall in the river basin.' }
];
export const VILLAGE = { x: 420, y: 340, label: 'Somchai\'s village' };

const ROAD_SPEED = { 5: 30, 4: 24, 3: 16, 2: 10, 1: 6 }; // ESTIMATE: km/h on evacuation-day roads

export function shelterStats(s, waterM = PEAK_WATER_M) {
  const refugeM = s.groundM + s.floorM;
  const marginM = +(refugeM - waterM).toFixed(2);
  const travelMin = Math.round((s.km / ROAD_SPEED[s.access]) * 60);
  const fits = s.capacity >= VILLAGE_POP;
  const safety = marginM >= FREEBOARD_M ? 40 : marginM >= 0 ? 15 : 0;
  const capacityPts = fits ? 20 : Math.round((20 * s.capacity) / VILLAGE_POP);
  const timePts = Math.max(0, 20 * (1 - travelMin / 240));
  const accessPts = 3 * s.access;
  let score = Math.round(safety + capacityPts + timePts + accessPts);
  if (safety === 0) score = Math.min(score, 30); // a flooded shelter can never be a good choice
  return { refugeM: +refugeM.toFixed(2), marginM, travelMin, fits, score, safe: marginM >= FREEBOARD_M, wet: marginM < 0 };
}

export const BEST_SHELTER = SHELTERS.reduce((best, s) => (shelterStats(s).score > shelterStats(best).score ? s : best), SHELTERS[0]);

export function shelterVerdict(s) {
  const st = shelterStats(s);
  const reasons = [];
  if (st.wet) reasons.push(`floods: refuge at ${st.refugeM} m, water peaks at ${PEAK_WATER_M} m`);
  else if (!st.safe) reasons.push(`only ${st.marginM} m above the peak, less than the ${FREEBOARD_M} m safety margin`);
  else reasons.push(`stays dry with ${st.marginM} m to spare`);
  reasons.push(st.fits ? `fits all ${VILLAGE_POP} villagers` : `only ${s.capacity} of ${VILLAGE_POP} villagers fit`);
  reasons.push(`about ${st.travelMin} min by road`);
  return { ...st, reasons };
}

// ---------------------------------------------------------------------------
// Stage 4: surge timeline
// ---------------------------------------------------------------------------
export const PHYSICS_STEPS = [
  { id: 'total', label: 'Total travel time = distance ÷ speed', unit: 'hours', answer: STORM.distanceKm / STORM.speedKmh },
  { id: 'peak', label: `Peak surge arrives at ${STORM.peakFraction * 100}% of the travel time`, unit: 'hours after the alert', answer: (STORM.distanceKm / STORM.speedKmh) * STORM.peakFraction },
  { id: 'left', label: `Time left now (the alert was ${STORM.elapsedH} hours ago)`, unit: 'hours from now', answer: (STORM.distanceKm / STORM.speedKmh) * STORM.peakFraction - STORM.elapsedH },
  { id: 'minutes', label: 'Convert to minutes', unit: 'minutes from now', answer: ((STORM.distanceKm / STORM.speedKmh) * STORM.peakFraction - STORM.elapsedH) * 60 }
];

const near = (a, b) => Math.abs(a - b) < 0.01 * Math.max(1, Math.abs(b));

/** Check one step and diagnose common slips. */
export function checkStep(id, value, previous = {}) {
  const step = PHYSICS_STEPS.find((s) => s.id === id);
  const v = Number(value);
  if (value === '' || value == null || Number.isNaN(v)) return { ok: false, feedback: 'Enter a number.' };
  if (near(v, step.answer)) return { ok: true, feedback: 'Correct.' };
  const { distanceKm: d, speedKmh: s, peakFraction: f, elapsedH: e } = STORM;
  const T = d / s;
  const slips = {
    total: [[d * s, 'You multiplied. Time = distance ÷ speed.'], [s / d, 'Divide the distance by the speed, not the other way round.']],
    peak: [[T / f, 'Multiply by 0.75 (75%), don\'t divide.'], [T * 0.25, '75% is 0.75 of the time, not 0.25.'], [T, 'The peak comes before landfall: take 75% of the travel time.']],
    left: [[T * f + e, 'The alert was 2 hours ago, so 2 hours have already passed: subtract.'], [T - e, 'Start from the peak time (step 2), not the total.']],
    minutes: [[(T * f - e) * 100, 'An hour has 60 minutes, not 100.'], [(T * f - e) / 60, 'Multiply hours by 60 to get minutes.'], [(T - e) * 60, 'Use the hours left until the peak (step 3).']]
  }[id] || [];
  const slip = slips.find(([x]) => near(v, x));
  if (slip) return { ok: false, feedback: slip[1] };
  if (id === 'peak' && previous.total && !near(Number(previous.total), T) && near(v, Number(previous.total) * f)) return { ok: false, feedback: 'Your method is right, but step 1 needs fixing first.' };
  return { ok: false, feedback: v > step.answer ? 'Too big. Check the operation.' : 'Too small. Check the operation.' };
}

/** Where the storm is h hours after the alert. */
export function stormAt(h) {
  const km = Math.max(0, STORM.distanceKm - STORM.speedKmh * h);
  const peakH = (STORM.distanceKm / STORM.speedKmh) * STORM.peakFraction;
  const rise = h <= 0 ? 0 : Math.min(PEAK_WATER_M, PEAK_WATER_M * Math.pow(Math.min(1, h / peakH), 2.2));
  return { km, water: +rise.toFixed(2), peakH };
}

// ---------------------------------------------------------------------------
// Scoring (550 like the original challenge)
// ---------------------------------------------------------------------------
export function scoreRun({ binaryWrong = 0, trust = 0, concerns = [], shelterId = null, physicsWrong = 0, physicsDone = false, seconds = null }) {
  const binary = Math.max(20, 50 - 10 * binaryWrong);
  const chat = Math.round(Math.min(100, trust) + 10 * Math.min(5, concerns.length));
  const shelterObj = SHELTERS.find((s) => s.id === shelterId);
  const shelter = shelterObj ? Math.round(1.5 * shelterStats(shelterObj).score) : 0;
  const physics = physicsDone ? Math.max(50, 150 - 15 * physicsWrong) : 0;
  const speed = seconds == null ? 0 : seconds <= 900 ? 50 : Math.max(0, Math.round(50 - ((seconds - 900) / 900) * 50));
  return { binary, chat, shelter, physics, speed, total: binary + chat + shelter + physics + speed, max: 550 };
}
