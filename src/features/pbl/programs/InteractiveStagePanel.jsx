import { PassionPlanner } from './PassionPlanner.jsx';
import { HeatComparison } from './HeatComparison.jsx';
import { lazy, Suspense, useCallback, useEffect, useState, useRef } from 'react';
import {
  Sparkles, BookOpen, Wrench, Bot, HelpCircle, CheckCircle2, XCircle,
  RotateCcw, ExternalLink, Compass, Layers, Send, Trash2, Award, SlidersHorizontal,
  ArrowRight, ArrowLeft, FlaskConical, Rocket, Volume2, VolumeX, Timer, Play, Pause, Eye, ShieldAlert, Video
} from 'lucide-react';
import {
  LEARNING_MODES,
  EVIDENCE_MODES,
  resolveInteractiveStagePack,
  stageVideos,
  matchEdmentumCoursesForStage
} from './ecocoolInteractive.js';
import {
  startCreativeLaunch,
  saveCreativeArtifact,
  getCreativeArtifacts,
  removeCreativeArtifact,
  artifactToPortfolioEvidence
} from '../creativeBridge.js';
import { KitTool } from './tools/ToolHost.jsx';
import { apiRequest } from '../../../services/api/apiClient.js';
import { hrefFor } from '../../../app/routes.js';
import { fetchMySubmissions, createSubmission } from '../../coach/evaluation/evaluationsStore.js';
import { confettiFrom, buzz } from '../../goals/celebrate.js';
import { GuidedStage } from './GuidedStage.jsx';
import { MediaEmbed } from '../MediaEmbed.jsx';
import { embedFor } from '../engine/mediaEmbed.js';
import { CompetencyChips } from '../ProjectJourney.jsx';
import { StageClassVideos } from './ProgramMediaPanel.jsx';
import { buildPortfolioEntry, resolveStageCompetencies } from './portfolioBridge.js';
import './missionCockpit.css';

const STEAM_LAB_KEY = '__steam_lab__';
const EMBEDDED_STEAM_LABS = {
  phase1: lazy(() => import('../../activities/urbanHeat/UrbanHeatDesigner.jsx').then((m) => ({ default: m.UrbanHeatDesigner }))),
  plants: lazy(() => import('../../activities/plantLab/PlantMicroscopeLab.jsx').then((m) => ({ default: m.PlantMicroscopeLab }))),
  coding: lazy(() => import('../../activities/microbit/MicrobitRobotLab.jsx').then((m) => ({ default: m.MicrobitRobotLab }))),
  balance: lazy(() => import('../../activities/balance/BalanceLab.jsx').then((m) => ({ default: m.BalanceLab }))),
  hexgrid: lazy(() => import('../../activities/hexGrid/ProjectHexGrid.jsx').then((m) => ({ default: m.ProjectHexGrid })))
};
const MovingFloorLesson = lazy(() => import('./movingFloor/MovingFloorLesson.jsx').then((m) => ({ default: m.MovingFloorLesson })));

const CampusStage = lazy(() => import('./movingFloor/CampusStage.jsx').then((m) => ({ default: m.CampusStage })));

const MODE_STORAGE_KEY = 'spark.pbl.learningMode.v1';
const EVIDENCE_STORAGE_KEY = 'spark.pbl.evidenceMode.v1';
const EASY_READ_STORAGE_KEY = 'spark.pbl.easyRead.v1';
const SPRINT_SECONDS = 300; // 5-minute ADHD micro-sprint

const REFLECTION_STARTERS = [
  'I discovered that ',
  'My simulation test showed that ',
  'The biggest challenge was ',
  'Next I want to improve '
];

const CONFIDENCE_LEVELS = [
  { n: 1, face: '😵', label: 'Need help' },
  { n: 2, face: '🤔', label: 'Getting it' },
  { n: 3, face: '🙂', label: 'Solid' },
  { n: 4, face: '😎', label: 'Confident' },
  { n: 5, face: '🚀', label: 'Ready to teach' }
];

function readStored(key, fallback) {
  try { return window.localStorage.getItem(key) || fallback; } catch { return fallback; }
}

/** Strip leading "1. ", "2) " numbering so <ol> never double-numbers ("1. 1."). */
function stripLeadingNumber(text) {
  return String(text || '').replace(/^\s*\d+[.)]\s+/, '');
}

function formatSeconds(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Stage-specific Socratic fallback hint when Gemini API key is not configured locally. */
function buildSocraticFallbackHint(stagePack, phaseTitle, question) {
  const q = String(question || '').toLowerCase();
  const primaryConn = stagePack?.academicConnections?.[0];
  const rubric = stagePack?.rubricCriteria?.[0];

  if (q.includes('adhd') || q.includes('dopamine') || q.includes('gaming') || q.includes('start') || q.includes('midnight') || q.includes('hyperfocus')) {
    return 'Socratic Hint: Notice how games give you a tiny 2-minute quest and an instant reward bar. What is ONE 5-minute starter move you could make right now — and what single notification or late-night trigger can you switch off tonight?';
  }
  if (q.includes('dyslex') || q.includes('read') || q.includes('canva') || q.includes('icon') || q.includes('audio')) {
    return 'Socratic Hint: Pick 3 icons that explain your brain faster than a paragraph (for example: a lightning bolt for hyperfocus, headphones for audio learning, and a 3D cube for visual building). Which 3 icons fit YOU best?';
  }
  if (q.includes('totem') || q.includes('fidget') || q.includes('base') || q.includes('micro:bit') || q.includes('micropython') || q.includes('led')) {
    return 'Socratic Hint: For stability, try making the base width at least 80% of the height so tapping your Focus Totem never tips it. On Micro:bit, try mapping 5 LED rows to 2 minutes each for a calm 10-minute visual countdown!';
  }
  if (q.includes('heat') || q.includes('asphalt') || q.includes('shade') || q.includes('cool') || q.includes('temp')) {
    return 'Socratic Hint: Compare the surface peak temperature of dark asphalt vs. shaded mulched soil in the simulator. What happens to root-zone temperature when you add a reflective canopy at a 15°–25° tilt, and why does blocking solar radiation work better than watering at noon?';
  }
  if (q.includes('moisture') || q.includes('hysteresis') || q.includes('chatter') || q.includes('pump') || q.includes('sensor')) {
    return 'Socratic Hint: Imagine your pump turns ON at 35% moisture and OFF at 36%. What would happen every 10 seconds? Try widening the gap between Pump ON and Pump OFF to 15–20% in the Moisture Lab and check how much water you save.';
  }
  if (q.includes('enclosure') || q.includes('ip54') || q.includes('3d') || q.includes('print') || q.includes('tinker')) {
    return 'Socratic Hint: Water always travels downward with gravity. If rain splashes your outdoor sensor box, where should the cable exit sit, how thick should your walls be (>=2.2 mm), and how will you separate the wet soil probe from the dry micro:bit?';
  }
  if (q.includes('budget') || q.includes('ratio') || q.includes('scale') || q.includes('water') || q.includes('thb') || q.includes('cut') || q.includes('%')) {
    return 'Socratic Hint: Start with the difference (Old − New), divide by the Old number, and multiply by 100 to get the percentage drop. Then multiply your weekly hours saved by 52 weeks to see your yearly total!';
  }
  if (q.includes('servo') || q.includes('gait') || q.includes('biped') || q.includes('robo-buddy') || q.includes('horn') || q.includes('trim')) {
    return 'Socratic Hint: Pre-center every servo horn to 90° BEFORE tightening screws, power all 4 servos from the external 4×AA pack (shared GND), and keep software trim within ±5°. Which single foot shifts weight first when lifting the left leg?';
  }
  if (q.includes('wireframe') || q.includes('persona') || q.includes('streetpaws') || q.includes('rescue') || q.includes('3-click') || q.includes('donation')) {
    return 'Socratic Hint: Check the 3-Click Rule from Home to your target action. What single real quote from a helper or feeder proves this screen solves their frustration — and what proof badge builds donor trust?';
  }
  if (q.includes('voyager') || q.includes('rc ') || q.includes('truck') || q.includes('wheel well') || q.includes('solar bay') || q.includes('no-go')) {
    return 'Socratic Hint: Check your No-Go Zones at full steering lock and full bump compression before finalizing CAD. Remember +5 cm clearance on front AND back adds 10 cm total to the bay length!';
  }
  if (q.includes('pump') || q.includes('valve') || q.includes('capillary') || q.includes('backflow') || q.includes('artery') || q.includes('perfusion') || q.includes('aneurysm')) {
    return 'Socratic Hint: Flow rate = Stroke Volume × BPM. Bleed out trapped air pockets first (air compresses, water does not), and check which one-way valve closes during refill so fluid keeps heading toward the fingers and toes.';
  }
  if (q.includes('piezo') || q.includes('rectifier') || q.includes('schottky') || q.includes('diode') || q.includes('deflection') || q.includes('roi') || q.includes('footstep')) {
    return 'Socratic Hint: Compare forward drop across two diodes (silicon ~1.4 V vs. Schottky ~0.5 V) and remember 1 kWh = 3,600,000 Joules. Keep tile deflection under 5 mm — and highlight real co-benefits like footfall counts or safety lighting!';
  }
  if (q.includes('eclss') || q.includes('exodus') || q.includes('ark') || q.includes('hydroponic') || q.includes('algae') || q.includes('rulebook') || q.includes('goldilocks')) {
    return 'Socratic Hint: Close every loop (CO₂ → plants/algae → O₂ + food, greywater → clean water) with backup reserve margin for blight or power dips. Which single rule keeps sharing fair when supplies suddenly get tight?';
  }
  if (q.includes('cogs') || q.includes('margin') || q.includes('break-even') || q.includes('markup') || q.includes('silent rule') || q.includes('customer') || q.includes('pitch')) {
    return 'Socratic Hint: Profit per unit = Selling Price − Unit Floor Cost (COGS). Break-Even Units = Startup Costs ÷ Profit per Unit (always round UP). Remember to test silently so real user stumbles stay visible!';
  }
  if (q.includes('script') || q.includes('subtext') || q.includes('storyboard') || q.includes('foley') || q.includes('ducking') || q.includes('world rule') || q.includes('flaw')) {
    return 'Socratic Hint: Replace "and then" with "THEREFORE" or "BUT". Show feelings through filmable physical actions instead of narration — and remember limits on powers make scenes far more suspenseful!';
  }
  if (q.includes('gear') || q.includes('torque') || q.includes('fmea') || q.includes('watchdog') || q.includes('square-cube') || q.includes('millis') || q.includes('running_time') || q.includes('h-bridge')) {
    return 'Socratic Hint: Compound gear ratio multiplies each stage (e.g., 3:1 × 3:1 = 9:1 torque!). Replace long sleep() calls with running_time() on the micro:bit so sensors stay alert, and fix the highest FMEA risk score (S × L × D) first.';
  }
  if (q.includes('neo-bangkok') || q.includes('livability') || q.includes('dilemma') || q.includes('sponge') || q.includes('boss') || q.includes('blackout') || q.includes('pod')) {
    return 'Socratic Hint: Balance beats maxing one stat! Keep your budget <=100%, pair green fixes with real resident win-wins, and boost your lowest Boss gauge (Heat, Flood, or Blackout) until all 3 hold >=75%.';
  }
  if (q.includes('buoyancy') || q.includes('hex') || q.includes('float') || q.includes('flood')) {
    return 'Socratic Hint: Compare the downward weight of your deck (kg) against the upward buoyant force of the water displaced by your pontoons. What happens to stability if one corner holds a heavy solar battery?';
  }
  if (primaryConn) {
    return `Socratic Hint (${primaryConn.subject} · ${primaryConn.topic}): Test one small change at a time. ${primaryConn.coachFallbackGuide}${rubric ? ` Keep your target in mind: ${rubric.criterion} (${rubric.target}).` : ''}`;
  }
  return `Socratic Hint for ${phaseTitle}: Pick one small test you can run right now in the simulator or Creative Space, record the before-and-after numbers, and explain what caused the difference.`;
}

/** Accessible inline SVG visual concept diagram tailored to each program. */
function VisualBriefDiagram({ programId, phaseId, program }) {
  if (programId === 'neo-bangkok-2040-2026') {
    return (
      <svg viewBox="0 0 340 112" role="img" style={{ width: '100%', maxWidth: '380px', height: 'auto', borderRadius: '10px', background: 'linear-gradient(135deg, #0c4a6e 0%, #0369a1 52%, #059669 100%)', border: '1px solid var(--gh-border)' }}>
        <title>Neo-Bangkok 2040 14-week challenge roadmap</title>
        <rect x="14" y="24" width="72" height="48" rx="8" fill="#0ea5e9" />
        <text x="50" y="45" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">Heat 3D</text>
        <text x="50" y="59" textAnchor="middle" fontSize="7.5" fill="#e0f2fe">Wks 1–2</text>
        <rect x="94" y="24" width="72" height="48" rx="8" fill="#8b5cf6" />
        <text x="130" y="45" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">Dilemmas</text>
        <text x="130" y="59" textAnchor="middle" fontSize="7.5" fill="#ede9fe">Wks 3–6</text>
        <rect x="174" y="24" width="72" height="48" rx="8" fill="#10b981" />
        <text x="210" y="45" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">Pod + Bot</text>
        <text x="210" y="59" textAnchor="middle" fontSize="7.5" fill="#d1fae5">Wks 7–10</text>
        <rect x="254" y="24" width="72" height="48" rx="8" fill="#f59e0b" />
        <text x="290" y="45" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">2040 Boss</text>
        <text x="290" y="59" textAnchor="middle" fontSize="7.5" fill="#fef3c7">Wks 11–14</text>
        <text x="170" y="96" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#f0f9ff">14 Weeks · 14 Challenges · 4 Badges · 5 XP Levels</text>
      </svg>
    );
  }
  if (programId === 'level-up-your-brain-2026') {
    return (
      <svg viewBox="0 0 340 112" role="img" style={{ width: '100%', maxWidth: '380px', height: 'auto', borderRadius: '10px', background: 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 52%, #ecfdf5 100%)', border: '1px solid var(--gh-border)' }}>
        <title>Dopamine spike trap versus calm 10-minute focus flow</title>
        <rect x="14" y="16" width="144" height="80" rx="10" fill="#fff1f2" stroke="#fda4af" strokeWidth="1.5" />
        <text x="86" y="34" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#9f1239">Passive Scroll Trap</text>
        <polyline points="28,78 52,44 72,82 96,46 116,84 144,72" fill="none" stroke="#e11d48" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <text x="86" y="90" textAnchor="middle" fontSize="8.5" fill="#881337">Fast spike → Energy crash</text>

        <rect x="176" y="16" width="150" height="80" rx="10" fill="#ecfdf5" stroke="#6ee7b7" strokeWidth="1.5" />
        <text x="251" y="34" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#065f46">Focus flow</text>
        <path d="M190 76 Q220 52 250 54 T312 44" fill="none" stroke="#059669" strokeWidth="3" strokeLinecap="round" />
        <text x="251" y="76" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#047857">5–10m Sprint + Active Build</text>
        <text x="251" y="90" textAnchor="middle" fontSize="8.5" fill="#065f46">Steady XP + Zero burnout</text>
      </svg>
    );
  }
  if (programId === 'hex-city-thailand-2026') {
    return (
      <svg viewBox="0 0 320 110" role="img" style={{ width: '100%', maxWidth: '360px', height: 'auto', borderRadius: '10px', background: 'linear-gradient(180deg, #e0f2fe 0%, #bae6fd 58%, #0284c7 58%, #0369a1 100%)', border: '1px solid var(--gh-border)' }}>
        <title>Floating hex module buoyancy diagram</title>
        <polygon points="110,48 135,34 185,34 210,48 185,62 135,62" fill="#f8fafc" stroke="#0f172a" strokeWidth="2" />
        <rect x="128" y="60" width="16" height="14" rx="3" fill="#0f766e" />
        <rect x="176" y="60" width="16" height="14" rx="3" fill="#0f766e" />
        <text x="160" y="51" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#003c69">HEX DECK</text>
        <text x="24" y="24" fontSize="9" fontWeight="700" fill="#003c69">Solar + Food Zone</text>
        <text x="24" y="88" fontSize="9" fontWeight="700" fill="#ffffff">Chao Phraya Buoyant Force ↑</text>
        <text x="218" y="24" fontSize="9" fontWeight="700" fill="#003c69">Downward Load ↓</text>
      </svg>
    );
  }
  if (programId === 'ecocool-smart-garden-2026') {
    if (['explore', 'empathise'].includes(phaseId)) return <HeatComparison />;
    const showMoisture = phaseId === 'define' || phaseId === 'prototype' || phaseId === 'test';
    if (showMoisture) {
      return (
        <svg viewBox="0 0 320 110" role="img" style={{ width: '100%', maxWidth: '360px', height: 'auto', borderRadius: '10px', background: 'linear-gradient(180deg, #ecfeff 0%, #cffafe 52%, #78350f 52%, #451a03 100%)', border: '1px solid var(--gh-border)' }}>
          <title>Smart drip hysteresis loop diagram</title>
          <rect x="24" y="20" width="84" height="28" rx="6" fill="#003c69" />
          <text x="66" y="37" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">Sensor &lt; 35%</text>
          <path d="M108 34 L134 34" stroke="#0284c7" strokeWidth="2.5" />
          <rect x="134" y="20" width="82" height="28" rx="6" fill="#059669" />
          <text x="175" y="37" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">Drip ON 17:00</text>
          <path d="M216 34 L240 34" stroke="#0284c7" strokeWidth="2.5" />
          <rect x="240" y="20" width="64" height="28" rx="6" fill="#7c3aed" />
          <text x="272" y="37" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">OFF ≥ 55%</text>
          <text x="160" y="82" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fef3c7">Root-Zone Soil · Hysteresis stops pump chatter (-40%+ water)</text>
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 320 110" role="img" style={{ width: '100%', maxWidth: '360px', height: 'auto', borderRadius: '10px', background: 'linear-gradient(180deg, #fef9c3 0%, #fde68a 58%, #334155 58%, #1e293b 100%)', border: '1px solid var(--gh-border)' }}>
        <title>Bangkok microclimate heat shielding diagram</title>
        <circle cx="40" cy="24" r="12" fill="#f59e0b" />
        <text x="62" y="27" fontSize="9.5" fontWeight="700" fill="#92400e">Bangkok Sun: 38°C Air</text>
        <rect x="22" y="64" width="118" height="32" rx="5" fill="#dc2626" opacity="0.88" />
        <text x="81" y="79" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">Bare Asphalt: 52°C</text>
        <text x="81" y="91" textAnchor="middle" fontSize="8.5" fill="#fee2e2">High heat stress</text>
        <polygon points="172,44 294,36 298,44 176,52" fill="#0ea5e9" stroke="#003c69" strokeWidth="1.5" />
        <rect x="174" y="64" width="124" height="32" rx="5" fill="#15803d" />
        <text x="236" y="79" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">Shaded Mulch: ≤28°C</text>
        <text x="236" y="91" textAnchor="middle" fontSize="8.5" fill="#dcfce7">Target met (-12°C+)</text>
      </svg>
    );
  }
  if (programId === 'robo-buddy-companion-2026') {
    return (
      <svg viewBox="0 0 340 112" role="img" style={{ width: '100%', maxWidth: '380px', height: 'auto', borderRadius: '10px', background: 'linear-gradient(135deg, #f3e8ff 0%, #e0e7ff 100%)', border: '1px solid var(--gh-border)' }}>
        <title>Robo-Buddy 4-servo bipedal walking desk pet architecture</title>
        <rect x="18" y="22" width="110" height="68" rx="10" fill="#ffffff" stroke="#7c3aed" strokeWidth="1.8" />
        <circle cx="52" cy="48" r="8" fill="#0ea5e9" />
        <circle cx="94" cy="48" r="8" fill="#0ea5e9" />
        <path d="M56 68 Q73 78 90 68" fill="none" stroke="#7c3aed" strokeWidth="2.5" strokeLinecap="round" />
        <text x="73" y="34" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#5b21b6">90° Centered</text>
        <rect x="148" y="18" width="174" height="34" rx="8" fill="#4c1d95" />
        <text x="235" y="34" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">4×AA External Servo Rail</text>
        <text x="235" y="45" textAnchor="middle" fontSize="8" fill="#ddd6fe">Shared GND with Controller</text>
        <rect x="148" y="60" width="174" height="34" rx="8" fill="#059669" />
        <text x="235" y="76" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">5-Mood Pet Brain</text>
        <text x="235" y="87" textAnchor="middle" fontSize="8" fill="#d1fae5">Trim ±5° · 32/40 Reliability</text>
      </svg>
    );
  }
  if (programId === 'streetpaws-animal-rescue-2026') {
    return (
      <svg viewBox="0 0 340 112" role="img" style={{ width: '100%', maxWidth: '380px', height: 'auto', borderRadius: '10px', background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)', border: '1px solid var(--gh-border)' }}>
        <title>StreetPaws 4-pillar rescue app flow</title>
        <rect x="14" y="20" width="70" height="54" rx="8" fill="#f59e0b" />
        <text x="49" y="44" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">Food</text>
        <text x="49" y="57" textAnchor="middle" fontSize="7.5" fill="#fef3c7">THB Meals</text>
        <rect x="94" y="20" width="70" height="54" rx="8" fill="#0284c7" />
        <text x="129" y="44" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">Map</text>
        <text x="129" y="57" textAnchor="middle" fontSize="7.5" fill="#e0f2fe">Volunteers</text>
        <rect x="174" y="20" width="70" height="54" rx="8" fill="#dc2626" />
        <text x="209" y="44" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">SOS</text>
        <text x="209" y="57" textAnchor="middle" fontSize="7.5" fill="#fee2e2">Vet Help</text>
        <rect x="254" y="20" width="72" height="54" rx="8" fill="#059669" />
        <text x="290" y="44" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">Adopt</text>
        <text x="290" y="57" textAnchor="middle" fontSize="7.5" fill="#d1fae5">Safe Homes</text>
        <text x="170" y="96" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#92400e">3-Click Rule · QR Feeding Station · 5-User Tested</text>
      </svg>
    );
  }
  if (programId === 'project-voyager-rc-solar-2026') {
    return (
      <svg viewBox="0 0 340 112" role="img" style={{ width: '100%', maxWidth: '380px', height: 'auto', borderRadius: '10px', background: 'linear-gradient(180deg, #e0f2fe 0%, #bae6fd 56%, #334155 56%, #1e293b 100%)', border: '1px solid var(--gh-border)' }}>
        <title>Project Voyager solar charging bay and 3D RC truck</title>
        <polygon points="36,36 164,20 168,28 40,44" fill="#0284c7" stroke="#003c69" strokeWidth="1.5" />
        <text x="102" y="16" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#003c69">Solar Bay · 15°–30° Tilt (+5 cm margin)</text>
        <rect x="188" y="46" width="124" height="32" rx="7" fill="#f97316" stroke="#7c2d12" strokeWidth="1.5" />
        <circle cx="212" cy="80" r="12" fill="#0f172a" stroke="#94a3b8" strokeWidth="2" />
        <circle cx="288" cy="80" r="12" fill="#0f172a" stroke="#94a3b8" strokeWidth="2" />
        <text x="250" y="66" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">3D Shell (2.5–3 mm)</text>
        <text x="102" y="88" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#e2e8f0">220×220 Bed Split · RC Safety Switch</text>
      </svg>
    );
  }
  if (programId === 'project-vital-flow-2026') {
    return (
      <svg viewBox="0 0 340 112" role="img" style={{ width: '100%', maxWidth: '380px', height: 'auto', borderRadius: '10px', background: 'linear-gradient(135deg, #fdf2f8 0%, #eff6ff 100%)', border: '1px solid var(--gh-border)' }}>
        <title>Project Vital Flow closed-loop circulatory diagram</title>
        <rect x="16" y="34" width="68" height="38" rx="8" fill="#e11d48" />
        <text x="50" y="57" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">Pump</text>
        <path d="M84 53 L114 53" stroke="#e11d48" strokeWidth="3" />
        <rect x="114" y="34" width="68" height="38" rx="8" fill="#7c3aed" />
        <text x="148" y="57" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">Valves</text>
        <path d="M182 53 L210 53" stroke="#0284c7" strokeWidth="3" />
        <rect x="210" y="34" width="114" height="38" rx="8" fill="#0284c7" />
        <text x="267" y="52" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">Fingers &amp; Toes</text>
        <text x="267" y="64" textAnchor="middle" fontSize="7.5" fill="#e0f2fe">Capillary Beds</text>
        <path d="M267 72 L267 90 L50 90 L50 72" fill="none" stroke="#059669" strokeWidth="2.5" strokeDasharray="5,3" />
        <text x="158" y="103" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#065f46">Closed Loop → Lung O₂ Station → Zero Backflow</text>
      </svg>
    );
  }
  if (programId === 'kinetic-smart-energy-2026') {
    return (
      <svg viewBox="0 0 340 112" role="img" style={{ width: '100%', maxWidth: '380px', height: 'auto', borderRadius: '10px', background: 'linear-gradient(135deg, #ecfdf5 0%, #e0f2fe 100%)', border: '1px solid var(--gh-border)' }}>
        <title>Kinetic smart tile energy harvesting flow</title>
        <rect x="14" y="28" width="76" height="44" rx="8" fill="#059669" />
        <text x="52" y="48" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">Footstep</text>
        <text x="52" y="61" textAnchor="middle" fontSize="7.5" fill="#d1fae5">&lt;5 mm dip</text>
        <path d="M90 50 L114 50" stroke="#0f766e" strokeWidth="2.5" />
        <rect x="114" y="28" width="96" height="44" rx="8" fill="#0284c7" />
        <text x="162" y="48" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">Schottky Bridge</text>
        <text x="162" y="61" textAnchor="middle" fontSize="7.5" fill="#e0f2fe">1N5819 Low Drop</text>
        <path d="M210 50 L234 50" stroke="#0f766e" strokeWidth="2.5" />
        <rect x="234" y="28" width="92" height="44" rx="8" fill="#0f172a" />
        <text x="280" y="48" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">1000 µF Cap</text>
        <text x="280" y="61" textAnchor="middle" fontSize="7.5" fill="#bae6fd">E = ½CV²</text>
        <text x="170" y="96" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#065f46">1,000-Step Test · Honest THB ROI &amp; Co-Benefits</text>
      </svg>
    );
  }
  if (programId === 'interstellar-ark-horizon-2026') {
    return (
      <svg viewBox="0 0 340 112" role="img" style={{ width: '100%', maxWidth: '380px', height: 'auto', borderRadius: '10px', background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)', border: '1px solid var(--gh-border)' }}>
        <title>Project Exodus closed-loop ark ecosystem</title>
        <circle cx="95" cy="54" r="34" fill="none" stroke="#38bdf8" strokeWidth="3" strokeDasharray="6,4" />
        <circle cx="95" cy="54" r="18" fill="#0284c7" />
        <text x="95" y="57" textAnchor="middle" fontSize="8" fontWeight="700" fill="#fff">ARK</text>
        <text x="95" y="102" textAnchor="middle" fontSize="8" fontWeight="700" fill="#bae6fd">Spin Gravity + Water Shield</text>
        <rect x="160" y="20" width="160" height="30" rx="7" fill="#065f46" />
        <text x="240" y="39" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#ecfdf5">500-Person ECLSS Loop (O₂/Food)</text>
        <rect x="160" y="60" width="160" height="30" rx="7" fill="#7c3aed" />
        <text x="240" y="79" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#f5f3ff">7-Part Fair Planet Rulebook</text>
      </svg>
    );
  }
  if (programId === 'entrepreneurship-product-creation-2026') {
    return (
      <svg viewBox="0 0 340 112" role="img" style={{ width: '100%', maxWidth: '380px', height: 'auto', borderRadius: '10px', background: 'linear-gradient(135deg, #fffbeb 0%, #ffedd5 100%)', border: '1px solid var(--gh-border)' }}>
        <title>Entrepreneurship MVP and Thai Baht unit economics</title>
        <rect x="14" y="24" width="96" height="50" rx="8" fill="#f59e0b" />
        <text x="62" y="47" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">3/5 Rule</text>
        <text x="62" y="61" textAnchor="middle" fontSize="7.5" fill="#fef3c7">Real Pain Proof</text>
        <rect x="122" y="24" width="96" height="50" rx="8" fill="#ea580c" />
        <text x="170" y="47" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">Silent Rule</text>
        <text x="170" y="61" textAnchor="middle" fontSize="7.5" fill="#ffedd5">MVP V1.1 Test</text>
        <rect x="230" y="24" width="96" height="50" rx="8" fill="#059669" />
        <text x="278" y="47" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">THB Math</text>
        <text x="278" y="61" textAnchor="middle" fontSize="7.5" fill="#d1fae5">Margin + Break-Even</text>
        <text x="170" y="96" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#9a3412">First 25 Customers · 3-Min Sales Pitch</text>
      </svg>
    );
  }
  if (programId === 'storytelling-genesis-2026') {
    return (
      <svg viewBox="0 0 340 112" role="img" style={{ width: '100%', maxWidth: '380px', height: 'auto', borderRadius: '10px', background: 'linear-gradient(135deg, #fdf2f8 0%, #f5f3ff 100%)', border: '1px solid var(--gh-border)' }}>
        <title>Genesis Engine movie universe production pipeline</title>
        <rect x="14" y="24" width="72" height="50" rx="8" fill="#be185d" />
        <text x="50" y="47" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">Bible</text>
        <text x="50" y="60" textAnchor="middle" fontSize="7.5" fill="#fce7f3">Flaw &amp; Rules</text>
        <rect x="94" y="24" width="72" height="50" rx="8" fill="#7c3aed" />
        <text x="130" y="47" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">Script</text>
        <text x="130" y="60" textAnchor="middle" fontSize="7.5" fill="#ede9fe">3 Scenes</text>
        <rect x="174" y="24" width="72" height="50" rx="8" fill="#0284c7" />
        <text x="210" y="47" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">Boards</text>
        <text x="210" y="60" textAnchor="middle" fontSize="7.5" fill="#e0f2fe">30+ Frames</text>
        <rect x="254" y="24" width="72" height="50" rx="8" fill="#0f172a" />
        <text x="290" y="47" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">Trailer</text>
        <text x="290" y="60" textAnchor="middle" fontSize="7.5" fill="#cbd5e1">Foley + Mix</text>
        <text x="170" y="96" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#831843">Therefore / But Pacing · 5-Min Grand Showcase</text>
      </svg>
    );
  }
  if (programId === 'passion-project-blueprint-2026') {
    return (
      <svg viewBox="0 0 340 112" role="img" style={{ width: '100%', maxWidth: '380px', height: 'auto', borderRadius: '10px', background: 'linear-gradient(135deg, #f5f3ff 0%, #fef9c3 100%)', border: '1px solid var(--gh-border)' }}>
        <title>Passion Project Blueprint 80/20 toolkit flow</title>
        <rect x="16" y="24" width="144" height="52" rx="10" fill="#7c3aed" />
        <text x="88" y="47" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">80% Strengths</text>
        <text x="88" y="61" textAnchor="middle" fontSize="8" fill="#ede9fe">Spark + Momentum</text>
        <rect x="178" y="24" width="144" height="52" rx="10" fill="#059669" />
        <text x="250" y="47" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">20% New Stretch</text>
        <text x="250" y="61" textAnchor="middle" fontSize="8" fill="#d1fae5">Custom Brain Scaffolds</text>
        <text x="170" y="96" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#5b21b6">15-Min Ugly Draft → Dream Audience → 3-Min Pitch</text>
      </svg>
    );
  }
  if (programId === 'biomechanics-robotics-2026') {
    return (
      <svg viewBox="0 0 340 112" role="img" style={{ width: '100%', maxWidth: '380px', height: 'auto', borderRadius: '10px', background: 'linear-gradient(135deg, #eff6ff 0%, #ecfeff 100%)', border: '1px solid var(--gh-border)' }}>
        <title>Biomechanics gear torque and control loop diagram</title>
        <rect x="14" y="24" width="96" height="50" rx="8" fill="#1e3a8a" />
        <text x="62" y="47" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">Biomimicry</text>
        <text x="62" y="60" textAnchor="middle" fontSize="7.5" fill="#bfdbfe">L² vs L³ Scaling</text>
        <rect x="122" y="24" width="96" height="50" rx="8" fill="#0369a1" />
        <text x="170" y="47" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">Torque Gears</text>
        <text x="170" y="60" textAnchor="middle" fontSize="7.5" fill="#bae6fd">τ·ω = P_mech</text>
        <rect x="230" y="24" width="96" height="50" rx="8" fill="#0f766e" />
        <text x="278" y="47" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">P/PD Control</text>
        <text x="278" y="60" textAnchor="middle" fontSize="7.5" fill="#ccfbf1">micro:bit + FMEA</text>
        <text x="170" y="96" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#0f172a">Runs 1–5 → Reinforce &amp; Watchdog → Runs 6–10</text>
      </svg>
    );
  }
  if (programId === 'solar-motion-solar-car-2026') {
    return (
      <figure className="mc-brief">
        <img src={program.defaultCoverUrl} alt="Full-size single-passenger solar car with rooftop solar array" style={{ objectPosition: '77% 50%' }} />
        <figcaption>
          <p><strong>The goal.</strong> Design, engineer, inspect, and build a real full-size, single-passenger solar car that runs safely on sunlight.</p>
          <p><strong>What you will make.</strong> A scrutineering-inspected single-passenger solar vehicle, CAD &amp; electrical blueprints, and real timed test data.</p>
        </figcaption>
      </figure>
    );
  }
  const label = (program?.theme || 'Design Thinking').slice(0, 34);
  return (
    <svg viewBox="0 0 340 112" role="img" style={{ width: '100%', maxWidth: '380px', height: 'auto', borderRadius: '10px', background: 'linear-gradient(135deg, #f5f3ff 0%, #eff6ff 100%)', border: '1px solid var(--gh-border)' }}>
      <title>{`Four-step project mission flow for ${label}`}</title>
      <rect x="14" y="26" width="72" height="44" rx="8" fill="#7c3aed" />
      <text x="50" y="51" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">1. Discover</text>
      <rect x="94" y="26" width="72" height="44" rx="8" fill="#0284c7" />
      <text x="130" y="51" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">2. Test Lab</text>
      <rect x="174" y="26" width="72" height="44" rx="8" fill="#059669" />
      <text x="210" y="51" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">3. Build</text>
      <rect x="254" y="26" width="72" height="44" rx="8" fill="#d97706" />
      <text x="290" y="51" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">4. Submit</text>
      <text x="170" y="94" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#334155">{label} · 4-Step Mission Flow</text>
    </svg>
  );
}

/**
 * 2e Calm Focus 4-Step Mission Cockpit for PBL Studio.
 * Designed for ADHD, Dyslexic, and Twice-Exceptional learners:
 * - Single-column calm focus cards (one clear action at a time, zero visual clutter)
 * - Built-in Read Aloud (Web Speech API), Easy-Read Dyslexia typography, and 5-Min ADHD Sprint Timer
 * - Direct cross-app quests into My Universe, Maths Lab, Edmentum, 3D TinkerStudio, Micro:bit & Canva
 */
export function InteractiveStagePanel({
  program,
  phase,
  uid,
  isCoach = false,
  kit = null,
  tools = null,
  phases = [],
  onSelectPhase = null,
  deliveryReady = true,
  compactHeader = false,
  onSaveArtifactToPortfolio = null,
  onQuickSaveToPortfolio = null,
  lesson = null,
  say = null,
  displayName = '',
  loading = false
}) {
  const phaseId = phase?.id || phase?.phaseId || 'explore';
  const stagePack = resolveInteractiveStagePack(program, phase);
  const stageVideoList = stageVideos(program, phase);
  const stageCompetencies = resolveStageCompetencies({ phase });

  const [deliveryError, setDeliveryError] = useState('');
  const lab = useRef(null);
  const send = async (item, artifact) => {
    setDeliveryError('');
    setSubmittedNotice('');
    const result = await onSaveArtifactToPortfolio?.(item, artifact);
    if (!result?.id) throw new Error('Missing delivery receipt');
  };
  const [activeStep, setActiveStep] = useState(1);
  const [mounted, setMounted] = useState(false);
  const [labDone, setLabDone] = useState(false);
  const [learningMode, setLearningMode] = useState(() => readStored(MODE_STORAGE_KEY + ':' + uid, 'guided'));
  const [evidenceMode, setEvidenceMode] = useState(() => readStored(EVIDENCE_STORAGE_KEY + ':' + uid, 'prototype'));
  const [easyRead, setEasyRead] = useState(() => readStored(EASY_READ_STORAGE_KEY + ':' + uid, 'false') === 'true');
  const [speaking, setSpeaking] = useState(false);

  // ADHD 5-Minute Micro-Sprint Timer
  const [timerSeconds, setTimerSeconds] = useState(SPRINT_SECONDS);
  const [timerRunning, setTimerRunning] = useState(false);

  const [artifacts, setArtifacts] = useState(() => getCreativeArtifacts(program?.id));

  // Embedded Lab selector (Step 2) — defaults to live 3D STEAM lab when configured
  const embeddedSteamLab = stagePack?.embeddedSteamLab && EMBEDDED_STEAM_LABS[stagePack.embeddedSteamLab.id]
    ? stagePack.embeddedSteamLab
    : null;
  const phaseToolIds = (kit?.phaseTools?.[phaseId] || []).filter((tid) => kit?.tools?.some((t) => t.id === tid));
  const fallbackToolIds = !phaseToolIds.length && kit?.tools?.length ? [kit.tools[0].id] : [];
  const availableToolIds = phaseToolIds.length ? phaseToolIds : fallbackToolIds;
  const defaultLabId = embeddedSteamLab ? STEAM_LAB_KEY : (availableToolIds[0] || null);
  const [selectedToolId, setSelectedToolId] = useState(defaultLabId);

  useEffect(() => { setMounted(true); }, []);

  // Formative concept quiz state (Step 1), persisted per learner/program/stage
  const quizStorageKey = uid && program?.id ? `spark.pbl.quiz.v1:${uid}:${program.id}:${phaseId}` : null;
  const readQuizState = (key) => {
    if (!key) return { answers: {}, submitted: {} };
    try {
      const parsed = JSON.parse(window.localStorage.getItem(key) || 'null');
      return {
        answers: parsed?.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
        submitted: parsed?.submitted && typeof parsed.submitted === 'object' ? parsed.submitted : {}
      };
    } catch {
      return { answers: {}, submitted: {} };
    }
  };
  const [quizAnswers, setQuizAnswers] = useState(() => readQuizState(quizStorageKey).answers);
  const [quizSubmitted, setQuizSubmitted] = useState(() => readQuizState(quizStorageKey).submitted);

  // Interactive pre-build / pre-power safety checklist state
  const [safetyChecked, setSafetyChecked] = useState({});

  // Truthful Edmentum links state (Step 2)
  const [edmentumState, setEdmentumState] = useState({ loading: false, providerStatus: 'unknown', enrolledCourses: [] });

  // Direct Stage Evidence submission state (Step 4)
  const draftKey = uid && !isCoach && program?.id ? 'spark.stageDraft.v1:' + JSON.stringify([uid,program.id,phaseId]) : null;
  const [draftWarning, setDraftWarning] = useState('');
  const [evTitle, setEvTitle] = useState(() => `${stagePack?.challenge?.title || phase?.title || 'Stage'} Evidence`);
  const [evNotes, setEvNotes] = useState('');
  const [evLink, setEvLink] = useState('');
  const [confidence, setConfidence] = useState(3);
  const [submittingEv, setSubmittingEv] = useState(false);
  const [localNotice, setLocalNotice] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState('');

  // Contextual Socratic AI Coach state
  const [aiOpen, setAiOpen] = useState(false);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMessages, setAiMessages] = useState([]);

  // Live coach evaluation feedback & revision resubmission state
  const [mySubmissions, setMySubmissions] = useState([]);
  const [revisionDrafts, setRevisionDrafts] = useState({});
  const [resubmittingId, setResubmittingId] = useState(null);

  useEffect(() => {
    setActiveStep(1);
    setDeliveryError('');
    setArtifacts(getCreativeArtifacts(program?.id));
    const savedQuiz = readQuizState(quizStorageKey);
    setQuizAnswers(savedQuiz.answers);
    setQuizSubmitted(savedQuiz.submitted);
    setSafetyChecked({});
    setAiMessages([]);
    let draft;
    try { if (draftKey) draft = JSON.parse(sessionStorage.getItem(draftKey)); } catch { /* private window */ }
    setEvTitle(typeof draft?.title === 'string' ? draft.title : `${stagePack?.challenge?.title || phase?.title || 'Stage'} Evidence`);
    setEvNotes(typeof draft?.notes === 'string' ? draft.notes : '');
    setEvLink(typeof draft?.link === 'string' ? draft.link : '');
    setConfidence(draft?.confidence || 3);
    setDraftWarning(draft ? 'Draft restored from this tab. Check it before sending.' : '');
    setSubmittedNotice('');
    setSelectedToolId(defaultLabId);
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
    }
    setSpeaking(false);
  }, [program?.id, phaseId, draftKey, quizStorageKey]);

  useEffect(() => {
    if (!timerRunning) return undefined;
    const id = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          buzz([20, 40, 20]);
          say?.('5-minute focus sprint done! Take a quick breath or keep going.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, say]);

  useEffect(() => {
    if (!uid || isCoach || !program?.id) return undefined;
    let cancelled = false;
    fetchMySubmissions({ programId: program.id })
      .then((items) => { if (!cancelled && Array.isArray(items)) setMySubmissions(items); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [uid, isCoach, program?.id, phaseId]);

  useEffect(() => {
    if (!uid || !stagePack) return undefined;
    let cancelled = false;
    setEdmentumState((prev) => ({ ...prev, loading: true }));
    apiRequest('GET', `/api/edmentum/pbl-links?programId=${encodeURIComponent(program.id)}`)
      .then((res) => {
        if (!cancelled && res) {
          setEdmentumState({
            loading: false,
            providerStatus: res.providerStatus || 'not_connected',
            enrolledCourses: Array.isArray(res.enrolledCourses) ? res.enrolledCourses : []
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setEdmentumState({ loading: false, providerStatus: 'not_connected', enrolledCourses: [] });
        }
      });
    return () => { cancelled = true; };
  }, [uid, program?.id, Boolean(stagePack)]);

  /** Puts the lesson's own work in the save form. It never replaces words the learner already wrote there. */
  const fillNotes = useCallback((text, onlyIfEmpty) => {
    setEvNotes((now) => (onlyIfEmpty && now.trim() ? now : text));
  }, []);

  if (!stagePack) return null;

  const toggleEasyRead = () => {
    setEasyRead((prev) => {
      const next = !prev;
      try { window.localStorage.setItem(EASY_READ_STORAGE_KEY + ':' + uid, String(next)); } catch { /* ignore */ }
      return next;
    });
  };

  const toggleReadAloud = (words) => {
    try {
      if (typeof window === 'undefined' || !window.speechSynthesis) {
        say?.('Read aloud is not supported in this browser.');
        return;
      }
      if (speaking) {
        window.speechSynthesis.cancel();
        setSpeaking(false);
        return;
      }
      window.speechSynthesis.cancel();
      const rawSteps = (stagePack.selfPacedSteps?.[learningMode] || stagePack.selfPacedSteps?.standard || []).map(stripLeadingNumber);
      const speechText = typeof words === 'string' ? words : `${phase.title}. ${stagePack.guided?.lead || stagePack.introHook} Here are your steps: ${rawSteps.join('. ')}`;
      const utter = new SpeechSynthesisUtterance(speechText);
      utter.rate = 0.95;
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeaking(false);
    }
  };

  const chooseLearningMode = (modeId) => {
    setLearningMode(modeId);
    try { window.localStorage.setItem(MODE_STORAGE_KEY + ':' + uid, modeId); } catch { /* ignore */ }
  };

  const chooseEvidenceMode = (modeId) => {
    setEvidenceMode(modeId);
    try { window.localStorage.setItem(EVIDENCE_STORAGE_KEY + ':' + uid, modeId); } catch { /* ignore */ }
  };

  const handleLaunchCreativeTool = (tool) => {
    const launch = startCreativeLaunch({
      programId: program.id,
      programTitle: program.title,
      phaseId,
      sessionTitle: phase.title,
      toolKind: tool.toolKind,
      starterTemplate: tool.starterTemplate || null,
      returnHash: hrefFor.program(program.id, 'plan') + '/' + encodeURIComponent(phaseId)
    });
    if (!launch) { setDeliveryError('Could not save your return path. Check browser storage and retry.'); return; }
    if (tool.actionType === 'phase' && typeof window.switchPhase === 'function') {
      window.switchPhase(tool.phaseTarget);
    } else if (tool.routeHash) {
      window.location.hash = tool.routeHash;
    }
  };

  /** A program tool saving its own result, such as a bench test, to the portfolio. */
  const attachToolItem = async (item) => {
    try {
      await onQuickSaveToPortfolio(buildPortfolioEntry({ program, phase, ...item, competencies: stageCompetencies }));
      setDeliveryError('');
      say?.(`Saved "${item.title}" to your portfolio.`);
    } catch {
      setDeliveryError('Could not save to your portfolio. Your results are still here. Check your connection and try again.');
    }
  };

  const handleAttachArtifact = async (artifact) => {
    if (artifact.ownerUid !== uid || !canSubmit(artifact)) return;
    const rawEv = artifactToPortfolioEvidence(artifact);
    const ev = buildPortfolioEntry({
      program,
      phase,
      ...rawEv,
      competencies: rawEv.competencies?.length ? rawEv.competencies : stageCompetencies
    });
    if (deliveryReady && onSaveArtifactToPortfolio) {
      try { await send(ev, artifact); }
      catch (err) { setDeliveryError(err.message === 'Coach received your work. Portfolio sync failed.' ? err.message : 'Could not confirm delivery. Your draft is still here. Check your class and connection, then retry.'); return; }
      say?.(`Saved "${artifact.title}" to Portfolio Maker & sent to your coach.`);
      setSubmittedNotice(`Saved "${artifact.title}" to Portfolio Maker (${ev.competencies.length} competencies) & sent to your coach.`);
    } else if (onQuickSaveToPortfolio) {
      try {
        await onQuickSaveToPortfolio(ev);
        setDeliveryError('');
        say?.(`Saved "${artifact.title}" to Portfolio Maker with ${ev.competencies.length} competencies.`);
        setSubmittedNotice(`Saved "${artifact.title}" to Portfolio Maker with ${ev.competencies.length} competencies attached.`);
      } catch {
        setDeliveryError('Could not save to Portfolio Maker right now. Keep your work and retry.');
      }
    }
  };

  const handleDeleteArtifact = (artifactId) => {
    setArtifacts(removeCreativeArtifact(program.id, artifactId));
  };

  function storeDraft(change) {
    if (!draftKey) return;
    try {
      const draft = {title:evTitle,notes:evNotes,link:evLink,confidence,...change};
      if (!draft.notes && !draft.link) sessionStorage.removeItem(draftKey);
      else sessionStorage.setItem(draftKey, JSON.stringify(draft));
      setDraftWarning('');
    } catch { setDraftWarning('This tab cannot save a draft. Copy your work before leaving.'); }
  }

  const handleDirectStageSubmit = async (e) => {
    e.preventDefault();
    if (submittingEv) return;
    if (evLink.trim() && !/^https?:\/\/[^\s]+$/i.test(evLink.trim())) {
      setDeliveryError('Use a complete web link or leave it blank.');
      return;
    }
    const cleanNotes = evNotes.trim();
    const cleanTitle = evTitle.trim() || `${phase.title} Evidence`;
    if (!cleanNotes && !evLink.trim()) {
      say?.('Add a short reflection or link before submitting.');
      return;
    }
    setSubmittingEv(true);
    try {
      const kindMap = { prototype: 'media', video: 'media', data_code: 'data', visual_poster: 'media' };
      const evItem = buildPortfolioEntry({
        program,
        phase,
        sourceKey: `${program.id}:${phaseId}:stage-evidence`,
        kind: kindMap[evidenceMode] || 'note',
        title: cleanTitle,
        body: `${cleanNotes}${confidence ? ` (Self-confidence: ${confidence}/5)` : ''}`.trim(),
        link: evLink.trim(),
        competencies: stageCompetencies
      });
      if (deliveryReady && onSaveArtifactToPortfolio) {
        await send(evItem, { toolKind: evidenceMode, title: cleanTitle });
        if (uid && !isCoach) {
          const refreshed = await fetchMySubmissions({ programId: program.id }).catch(() => null);
          if (Array.isArray(refreshed)) setMySubmissions(refreshed);
        }
        setSubmittedNotice(`Saved "${cleanTitle}" to Portfolio Maker (${evItem.competencies.length} competencies) & sent to your coach.`);
        say?.('Saved to Portfolio Maker & sent to your coach.');
      } else if (onQuickSaveToPortfolio) {
        await onQuickSaveToPortfolio(evItem);
        setDeliveryError('');
        setSubmittedNotice(`Saved "${cleanTitle}" to Portfolio Maker with ${evItem.competencies.length} competencies attached.`);
        say?.(`Saved to Portfolio Maker with ${evItem.competencies.length} competencies!`);
      } else {
        throw new Error('Portfolio unavailable');
      }
      storeDraft({notes:'',link:''});
      confettiFrom(e.currentTarget, { big: true });
      buzz([20, 40, 20]);
    } catch (err) {
      setDeliveryError(err.message === 'Coach received your work. Portfolio sync failed.' ? err.message : 'Could not confirm delivery. Keep your work here and check your class and connection before retrying.');
    } finally {
      setSubmittingEv(false);
    }
  };

  const askAiCoach = async (promptText) => {
    const clean = String(promptText || '').trim();
    if (!clean || aiBusy) return;
    setAiOpen(true);
    setAiQuestion('');
    setAiMessages((prev) => [...prev, { role: 'learner', text: clean }]);
    setAiBusy(true);
    try {
      const contextualPrompt = [
        `Project: ${program.title}`,
        `Current Stage: ${phase.title} (${phaseId})`,
        `Learning Mode: ${learningMode}`,
        'Coach using short, warm, neurodivergent-friendly Socratic questions and hints. Never give away final answers or write complete assignments.'
      ].join('\n');

      const res = await apiRequest('POST', '/api/tutor', { body: { message: clean, activityContext: contextualPrompt, action: 'custom_question' } });
      const reply = res?.reply || res?.response || res?.text;
      setAiMessages((prev) => [
        ...prev,
        { role: 'coach', text: reply || buildSocraticFallbackHint(stagePack, phase.title, clean) }
      ]);
    } catch {
      setAiMessages((prev) => [
        ...prev,
        { role: 'coach', text: 'Live coach unavailable. For personal or safety concerns, speak to a trusted adult. Offline project hint: ' + buildSocraticFallbackHint(stagePack, phase.title, clean) }
      ]);
    } finally {
      setAiBusy(false);
    }
  };

  const handleResubmitRevision = async (sub) => {
    const note = String(revisionDrafts[sub.id] || '').trim();
    if (!note || resubmittingId) return;
    setResubmittingId(sub.id);
    try {
      await createSubmission({
        requireReceipt: true, studentId: uid,
        classId: sub.classId,
        programId: program.id,
        projectTitle: program.title,
        milestoneStage: sub.milestoneStage || phaseId,
        milestoneTitle: sub.milestoneTitle,
        sessionNumber: sub.sessionNumber || 1,
        sourceKey: sub.sourceKey || `${program.id}:${sub.milestoneStage || phaseId}:${sub.milestoneTitle}`,
        competencies: sub.competencies || [],
        reflection: note,
        evidence: { ...(sub.evidence || {}), reflection: note }
      });
      setRevisionDrafts((prev) => ({ ...prev, [sub.id]: '' }));
      const refreshed = await fetchMySubmissions({ programId: program.id });
      setMySubmissions(refreshed);
      say?.('Revision resubmitted to your coach!');
    } catch { setDeliveryError('Revision delivery could not be confirmed. Your note is still here.'); }
    finally {
      setResubmittingId(null);
    }
  };

  const steps = (stagePack.selfPacedSteps?.[learningMode] || stagePack.selfPacedSteps?.standard || []).map(stripLeadingNumber);
  // Timed session activities ("15–35 min: …") are a plan for a whole lesson, so do not call them quick.
  const moves = steps.length <= 3 && !steps.some((st) => /\d+\s*[–-]\s*\d+\s*min/i.test(st));
  const matchedEdmentum = matchEdmentumCoursesForStage(edmentumState.enrolledCourses, stagePack.academicConnections);
  const stageArtifacts = artifacts.filter((a) => !a.phaseId || a.phaseId === phaseId);
  const stageSubmissions = mySubmissions.filter((s) => !s.milestoneStage || s.milestoneStage === phaseId);
  const conceptQuiz = Array.isArray(stagePack.conceptCheck) ? stagePack.conceptCheck : [];
  const quizDoneCount = conceptQuiz.filter((q) => quizSubmitted[q.id]).length;

  const step1Done = conceptQuiz.length > 0 && quizDoneCount === conceptQuiz.length;
  const canSubmit = a => Boolean(a.metadata?.experiment || (a.toolKind === 'canva' && /^https:\/\//i.test(a.link)));
  const planner = program.id === 'passion-project-blueprint-2026' && phaseId === 'explore';
  const hasSavedToolWork = (data) => {
    if (!data || typeof data !== 'object') return false;
    return Object.values(data).some((v) => {
      if (Array.isArray(v)) return v.length > 0;
      if (typeof v === 'string') return v.trim().length > 0;
      if (typeof v === 'boolean') return v;
      if (typeof v === 'number') return Number.isFinite(v) && v !== 0;
      return Boolean(v && typeof v === 'object' && Object.keys(v).length > 0);
    });
  };
  const stageSpecificTools = phaseToolIds.filter((tid) => tid !== 'portfolio-review');
  const step2Done = Boolean(
    (planner && (evNotes.includes('First prototype:') || stageSubmissions.length))
    || stageSpecificTools.some((tid) => hasSavedToolWork(tools?.data?.(tid)))
    || (embeddedSteamLab && stageArtifacts.some((a) => canSubmit(a) && a.toolKind === embeddedSteamLab.toolKind))
  );
  const cityTrials = stageArtifacts.map(a => a.metadata?.experiment).filter(e => Array.isArray(e?.readings));
  const latest = cityTrials[0];
  const earlier = cityTrials.slice(1).find(e => e.role === latest.role);
  const step3Done = stageArtifacts.some(canSubmit);
  const step4Done = stageSubmissions.some(s=>s.status === 'pending' || s.status === 'approved') || Boolean(submittedNotice);

  const currentPhaseIdx = phases.findIndex((ph) => (ph.id || ph.phaseId) === phaseId);
  const nextPhase = currentPhaseIdx >= 0 && currentPhaseIdx < phases.length - 1 ? phases[currentPhaseIdx + 1] : null;

  const cockpitSteps = [
    { n: 1, label: 'Discover & Check', icon: Compass, done: step1Done },
    { n: 2, label: planner ? 'Project Planner' : 'Hands-On Lab', icon: FlaskConical, done: step2Done },
    { n: 3, label: 'SPARK Quest Tools', icon: Wrench, done: step3Done },
    { n: 4, label: 'Save to Portfolio', icon: Rocket, done: step4Done }
  ];

  const supportBar = (<div className="mc-support-bar" role="region" aria-label="Focus and reading supports">
        <button
          type="button"
          className="mc-chip-btn"
          aria-pressed={speaking}
          onClick={toggleReadAloud}
        >
          {speaking ? <VolumeX size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
          {speaking ? 'Stop Audio' : 'Read Aloud'}
        </button>

        <button
          type="button"
          className="mc-chip-btn"
          aria-pressed={easyRead}
          onClick={toggleEasyRead}
        >
          <Eye size={15} aria-hidden="true" />
          Easy-Read {easyRead ? 'On' : 'Off'}
        </button>

        <div className="mc-timer-pill" aria-live="off">
          <Timer size={14} aria-hidden="true" />
          <span>5-Min Sprint: {formatSeconds(timerSeconds)}</span>
          <button
            type="button"
            className="gh-btn gh-btn-ghost gh-btn-sm"
            style={{ padding: '0.1rem 0.35rem', minHeight: '26px' }}
            aria-label={timerRunning ? 'Pause 5-minute sprint timer' : 'Start 5-minute sprint timer'}
            onClick={() => {
              if (timerSeconds === 0) setTimerSeconds(SPRINT_SECONDS);
              setTimerRunning((r) => !r);
            }}
          >
            {timerRunning ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="gh-btn gh-btn-ghost gh-btn-sm"
            style={{ padding: '0.1rem 0.3rem', minHeight: '26px' }}
            aria-label="Reset sprint timer"
            onClick={() => { setTimerRunning(false); setTimerSeconds(SPRINT_SECONDS); }}
          >
            <RotateCcw size={12} aria-hidden="true" />
          </button>
        </div>

        {/* Pace & Format tucked neatly inside a disclosure so ADHD eyes stay calm */}
        <details className="mc-pace-details">
          <summary>
            <SlidersHorizontal size={14} aria-hidden="true" />
            Pace: {LEARNING_MODES.find((m) => m.id === learningMode)?.label}
          </summary>
          <div className="mc-pace-drawer">
            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }} role="group" aria-label="Learning support mode">
              {LEARNING_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`gh-btn gh-btn-sm ${learningMode === m.id ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                  aria-pressed={learningMode === m.id}
                  onClick={() => chooseLearningMode(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', alignItems: 'center' }} role="group" aria-label="Preferred evidence format">
              <span style={{ fontSize: '0.78rem', color: 'var(--gh-text-3)' }}>Show your work as:</span>
              {EVIDENCE_MODES.map((em) => (
                <button
                  key={em.id}
                  type="button"
                  className={`gh-btn gh-btn-sm ${evidenceMode === em.id ? 'gh-btn-primary' : 'gh-btn-ghost'}`}
                  aria-pressed={evidenceMode === em.id}
                  onClick={() => chooseEvidenceMode(em.id)}
                >
                  {em.label}
                </button>
              ))}
            </div>
          </div>
        </details>
      </div>);

  const quizQuestion = (q, idx) => {
                const picked = quizAnswers[q.id];
                const submitted = Boolean(quizSubmitted[q.id]);
                const correct = picked === q.correctIndex;
                return (
                  <div key={q.id} style={{ marginBottom: idx < conceptQuiz.length - 1 ? '0.9rem' : 0 }}>
                    <p style={{ margin: '0 0 0.5rem', fontWeight: 600 }}>{idx + 1}. {q.prompt}</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      {q.options.map((opt, optIdx) => (
                        <button
                          key={opt}
                          type="button"
                          className={`gh-btn gh-btn-sm ${submitted && optIdx === q.correctIndex ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                          style={{ textAlign: 'start', justifyContent: 'flex-start', whiteSpace: 'normal', minBlockSize: '42px' }}
                          disabled={submitted}
                          onClick={() => {
                            const nextAnswers = { ...quizAnswers, [q.id]: optIdx };
                            const nextSubmitted = { ...quizSubmitted, [q.id]: true };
                            setQuizAnswers(nextAnswers);
                            setQuizSubmitted(nextSubmitted);
                            if (quizStorageKey) {
                              try { window.localStorage.setItem(quizStorageKey, JSON.stringify({ answers: nextAnswers, submitted: nextSubmitted })); } catch { /* ignore */ }
                            }
                          }}
                        >
                          <span>{String.fromCharCode(65 + optIdx)}. {opt}</span>
                        </button>
                      ))}
                    </div>
                    {submitted && (
                      <div style={{ marginTop: '0.45rem', padding: '0.55rem 0.75rem', borderRadius: '8px', background: correct ? 'rgba(22,163,74,0.12)' : 'rgba(220,38,38,0.1)' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 700 }}>
                          {correct ? <CheckCircle2 size={15} aria-hidden="true" /> : <XCircle size={15} aria-hidden="true" />}
                          {correct ? 'Spot on!' : 'Try thinking about this again:'}
                        </span>{' '}
                        {q.explanation}
                        {!correct && (
                          <button
                            type="button"
                            className="gh-btn gh-btn-ghost gh-btn-sm"
                            style={{ marginLeft: '0.5rem' }}
                            onClick={() => {
                              const nextAnswers = { ...quizAnswers }; delete nextAnswers[q.id];
                              const nextSubmitted = { ...quizSubmitted }; delete nextSubmitted[q.id];
                              setQuizAnswers(nextAnswers);
                              setQuizSubmitted(nextSubmitted);
                              if (quizStorageKey) {
                                try { window.localStorage.setItem(quizStorageKey, JSON.stringify({ answers: nextAnswers, submitted: nextSubmitted })); } catch { /* ignore */ }
                              }
                            }}
                          >
                            <RotateCcw size={13} aria-hidden="true" /> Retry
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              };

  const safetyItems = Array.isArray(stagePack.safetyCheck?.items) ? stagePack.safetyCheck.items : [];
  const safetyDoneCount = safetyItems.filter((_, idx) => safetyChecked[idx]).length;
  const safetyCard = safetyItems.length > 0 ? (
    <div
      className="mc-card"
      role="note"
      aria-label={stagePack.safetyCheck.title || 'Safety check'}
      style={{ borderLeft: '4px solid #d97706', background: 'rgba(245, 158, 11, 0.08)' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.5rem' }}>
        <strong style={{ fontSize: '0.94rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <ShieldAlert size={16} color="#b45309" aria-hidden="true" />
          {stagePack.safetyCheck.title || 'Safety Check'}
        </strong>
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          <span className="gh-badge">{stagePack.safetyCheck.coachRequired ? 'Coach check before power-on' : 'Safety check'}</span>
          <span className="gh-badge">{safetyDoneCount}/{safetyItems.length} checked</span>
        </div>
      </div>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
        {safetyItems.map((item, idx) => (
          <li key={idx}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', cursor: 'pointer', fontSize: '0.88rem', lineHeight: 1.45 }}>
              <input
                type="checkbox"
                checked={Boolean(safetyChecked[idx])}
                onChange={(e) => setSafetyChecked((prev) => ({ ...prev, [idx]: e.target.checked }))}
                style={{ marginTop: '0.2rem', flexShrink: 0 }}
              />
              <span>{item}</span>
            </label>
          </li>
        ))}
      </ul>
      {safetyDoneCount === safetyItems.length && (
        <p role="status" className="mc-safety-ready" style={{ margin: '0.6rem 0 0', fontSize: '0.84rem', fontWeight: 600, color: '#92400e' }}>
          All safety checks reviewed — ask your coach to inspect before powering on or testing.
        </p>
      )}
    </div>
  ) : null;

  const labCard = (planner ? (
            <PassionPlanner key={draftKey || phaseId} onReview={plan => {
              const notes = evNotes.includes(plan) ? evNotes : [evNotes, plan].filter(Boolean).join('\n');
              setEvNotes(notes);
              storeDraft({notes});
              setActiveStep(4);
              document.getElementById('mc-tab-4')?.focus();
            }} />
          ) : (embeddedSteamLab || (kit && tools && availableToolIds.length > 0)) ? (
            <div className="mc-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.65rem' }}>
                {!stagePack.guided && !phase.labFirst && <strong style={{ fontSize: '0.96rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <FlaskConical size={16} aria-hidden="true" /> Hands-On Interactive Simulator
                </strong>}
                {(embeddedSteamLab ? availableToolIds.length > 0 : availableToolIds.length > 1) && (
                  <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                    {embeddedSteamLab && (
                      <button
                        type="button"
                        className={`gh-btn gh-btn-sm ${selectedToolId === STEAM_LAB_KEY ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                        aria-pressed={selectedToolId === STEAM_LAB_KEY}
                        onClick={() => setSelectedToolId(STEAM_LAB_KEY)}
                      >
                        {embeddedSteamLab.label}
                      </button>
                    )}
                    {kit && tools && availableToolIds.map((tid) => {
                      const meta = kit.tools.find((t) => t.id === tid);
                      return (
                        <button
                          key={tid}
                          type="button"
                          className={`gh-btn gh-btn-sm ${selectedToolId === tid ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                          aria-pressed={selectedToolId === tid}
                          onClick={() => setSelectedToolId(tid)}
                        >
                          {meta?.emoji} {meta?.title?.split('&')[0]?.trim() || tid}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              {selectedToolId === STEAM_LAB_KEY && embeddedSteamLab ? (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', padding: '0.55rem 0.75rem', marginBottom: '0.65rem', borderRadius: '8px', background: 'rgba(130, 80, 160, 0.08)', border: '1px solid var(--gh-border)' }}>
                    <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                      {stagePack.guided ? 'Got a result you like? Save it, then send it to your coach in the last step.' : `${embeddedSteamLab.label} — live inside ${program.title.split(':')[0]}`}
                    </span>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {!isCoach && (
                        <button
                          type="button"
                          className="gh-btn gh-btn-primary gh-btn-sm"
                          onClick={() => {
                            const experiment = lab.current?.();
                            if (!experiment) { setDeliveryError(program.id === 'hex-city-thailand-2026' ? 'Choose a role in the Mission tab, then save your city for comparison.' : embeddedSteamLab.id === 'balance' ? 'Lift one foot safely first, then save.' : 'Run a trial and save a design in the lab first.'); return; }
                            const saved = saveCreativeArtifact({
                              programId: program.id,
                              phaseId,
                              toolKind: embeddedSteamLab.toolKind,
                              title: `${embeddedSteamLab.label.replace(/^[^\w]+/, '').trim()} (${phase.title.split(':')[0]})`,
                              summary: experiment.summary,
                              metadata: { experiment },
                              link: hrefFor.program(program.id, 'plan')
                            });
                            if (!saved) { setDeliveryError('Storage unavailable. Keep this experiment open and retry.'); return; }
                            setArtifacts(getCreativeArtifacts(program.id));
                            setDeliveryError('');
                            if (onQuickSaveToPortfolio) {
                              const labEntry = buildPortfolioEntry({
                                program,
                                phase,
                                title: saved.title,
                                kind: 'data',
                                body: experiment.summary,
                                sourceKey: `${program.id}:${phaseId}:lab-trial`,
                                competencies: stageCompetencies
                              });
                              onQuickSaveToPortfolio(labEntry)
                                .then(() => setLocalNotice(`Trial saved to Portfolio Maker with ${labEntry.competencies.length} competencies attached!`))
                                .catch(() => setLocalNotice('Trial saved on this device. Open ' + (stagePack.guided ? 'the Send step' : 'Save to Portfolio') + ' to sync.'));
                            } else {
                              setLocalNotice('Trial saved on this device. Review it in ' + (stagePack.guided ? 'the Send step' : 'Save to Portfolio') + ' before sending to your coach.');
                            }
                          }}
                        >
                          <Award size={13} aria-hidden="true" /> Save trial to review
                        </button>
                      )}
                      {embeddedSteamLab.phaseTarget && <button
                        type="button"
                        className="gh-btn gh-btn-secondary gh-btn-sm"
                        onClick={() => handleLaunchCreativeTool({
                          toolKind: embeddedSteamLab.toolKind,
                          actionType: 'phase',
                          phaseTarget: embeddedSteamLab.phaseTarget
                        })}
                      >
                        <ExternalLink size={13} aria-hidden="true" /> Open Full Screen
                      </button>}
                    </div>
                  </div>
                  <div style={{ borderRadius: '10px', overflow: 'auto', border: '1px solid var(--gh-border)' }}>
                    {mounted ? (
                      <Suspense fallback={<p className="pt-hint" style={{ padding: '1rem' }}>Loading 3D interactive lab…</p>}>
                        {(() => {
                          const EmbeddedLab = EMBEDDED_STEAM_LABS[embeddedSteamLab.id];
                          return <EmbeddedLab uid={uid} evidenceRef={lab} onDone={() => setLabDone(true)} />;
                        })()}
                      </Suspense>
                    ) : (
                      <p className="pt-hint" style={{ padding: '1rem' }}>{embeddedSteamLab.label} ready to load.</p>
                    )}
                  </div>
                </div>
              ) : selectedToolId && kit && tools ? (
                <KitTool
                  programId={program.id}
                  id={selectedToolId}
                  data={tools.data(selectedToolId)}
                  save={(d) => tools.save(selectedToolId, d)}
                  peek={tools.data}
                  {...(kit.stageSaves ? { saveOther: tools.save, isCoach, onAttachPortfolio: onQuickSaveToPortfolio ? attachToolItem : null } : {})}
                />
              ) : null}
            </div>
          ) : (
            <div className="mc-card">
              <strong style={{ fontSize: '0.96rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem' }}>
                <FlaskConical size={16} aria-hidden="true" /> Ready for Your Interactive Quest
              </strong>
              <p style={{ margin: '0 0 0.7rem' }}>
                Jump into Step 3 to launch the connected SPARK lab or 3D tool for this stage.
              </p>
              <button type="button" className="gh-btn gh-btn-primary gh-btn-sm" onClick={() => setActiveStep(3)}>
                Open SPARK Quest Tools <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          ));

  const academicCard = (<div className="mc-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '0.92rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <BookOpen size={15} aria-hidden="true" /> Edmentum Academic Connections
              </strong>
              <span className="gh-badge">
                {edmentumState.providerStatus === 'connected' ? 'Edmentum Live' : 'Study Guide'}
              </span>
            </div>

            {matchedEdmentum.length > 0 && (
              <div style={{ marginBottom: '0.6rem', padding: '0.55rem 0.7rem', borderRadius: '8px', background: 'rgba(22,163,74,0.1)' }}>
                <strong>Matched Edmentum Courses:</strong>
                <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.1rem' }}>
                  {matchedEdmentum.map((c) => (
                    <li key={c.classId}>
                      <a href={hrefFor.edmentum()} style={{ fontWeight: 600 }}>{c.title}</a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {(stagePack.academicConnections || []).map((conn) => (
                <li key={`${conn.subject}-${conn.topic}`} style={{ padding: '0.6rem 0.75rem', borderRadius: '8px', background: 'var(--gh-surface)', border: '1px solid var(--gh-border)' }}>
                  <strong style={{ color: 'var(--gh-purple, #8250a0)' }}>{conn.subject}:</strong> <span>{conn.topic}</span>
                  <p style={{ margin: '0.25rem 0 0', color: 'var(--gh-text-2)', fontSize: '0.86rem' }}>{conn.coachFallbackGuide}</p>
                </li>
              ))}
            </ul>
            <div style={{ marginTop: '0.6rem' }}>
              <a href={hrefFor.edmentum()} className="pb-link">
                Open Edmentum Learning Hub <ExternalLink size={13} aria-hidden="true" />
              </a>
            </div>
          </div>);

  const launchGrid = (<div className="mc-launch-grid">
              {(stagePack.creativeTools || []).map((tool) => (
                <button
                  key={`${tool.toolKind}-${tool.label}`}
                  type="button"
                  className="mc-launch-btn"
                  onClick={() => handleLaunchCreativeTool(tool)}
                >
                  <span>
                    <strong style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.2rem' }}>{tool.label}</strong>
                    <span style={{ color: 'var(--gh-text-2)', fontSize: '0.82rem', display: 'block', lineHeight: 1.4 }}>{tool.description}</span>
                  </span>
                  <ExternalLink size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '0.15rem' }} />
                </button>
              ))}
            </div>);

  const savedTrials = (stageArtifacts.length > 0 && (
              <div style={{ marginTop: '0.9rem', paddingTop: '0.75rem', borderTop: '1px dashed var(--gh-border)' }}>
                <strong style={{ fontSize: '0.88rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.5rem' }}>
                  <Layers size={15} aria-hidden="true" /> Saved from SPARK Tools ({stageArtifacts.length})
                </strong>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  {stageArtifacts.map((art) => (
                    <li key={art.id} style={{ padding: '0.65rem 0.8rem', borderRadius: '8px', background: 'var(--gh-surface)', border: '1px solid var(--gh-border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <strong>{art.title}</strong>
                        <span className="gh-badge">{art.toolKind}</span>
                      </div>
                      {art.summary && <p style={{ margin: '0.25rem 0 0.5rem', color: 'var(--gh-text-2)', fontSize: '0.85rem' }}>{art.summary}</p>}
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        {!canSubmit(art) && <span>Bookmark only. Add measurements or a reflection {stagePack.guided ? 'to the form below' : 'in step 4'}.</span>}
                        {!isCoach && canSubmit(art) && ((deliveryReady && onSaveArtifactToPortfolio) || onQuickSaveToPortfolio) && (
                          <button type="button" className="gh-btn gh-btn-primary gh-btn-sm" onClick={() => handleAttachArtifact(art)}>
                            <Award size={13} aria-hidden="true" /> {deliveryReady ? 'Save to Portfolio & Coach' : 'Save to Portfolio Maker'}
                          </button>
                        )}
                        <button type="button" className="gh-btn gh-btn-ghost gh-btn-sm" onClick={() => handleDeleteArtifact(art.id)} aria-label={`Remove ${art.title}`}>
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ));

  const sendPanel = (<>
{!isCoach && !deliveryReady && (
  <p role="status" style={{ fontSize: '0.84rem', color: 'var(--gh-text-2)', margin: 0 }}>
    {onQuickSaveToPortfolio
      ? 'Saves directly to your Portfolio Maker now. Join a project class to also send to a coach.'
      : 'Waiting for a project class. If several classes are listed, choose one before sending.'}
  </p>
)}
          {draftWarning && <p role="status">{draftWarning}</p>}
          <form onSubmit={handleDirectStageSubmit} className="mc-card">
            <strong style={{ fontSize: '0.96rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.35rem' }}>
              <Rocket size={16} aria-hidden="true" /> Save to Portfolio Maker{deliveryReady ? ' & Send to Coach' : ''}
            </strong>
            <p style={{ margin: '0 0 0.7rem', color: 'var(--gh-text-2)' }}>
              Share one real takeaway, link, or build from this stage. Competencies are attached automatically!
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div>
                <label htmlFor={`mc-ev-title-${phaseId}`} style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.2rem' }}>
                  Evidence Title
                </label>
                <input
                  id={`mc-ev-title-${phaseId}`}
                  type="text"
                  className="gh-input"
                  value={evTitle}
                  onChange={(e) => { setEvTitle(e.target.value); storeDraft({title:e.target.value}); }}
                  required
                />
              </div>

              <div>
                <label htmlFor={`mc-ev-notes-${phaseId}`} style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                  Your Reflection (tap a starter to jump in fast)
                </label>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
                  {REFLECTION_STARTERS.map((st) => (
                    <button
                      key={st}
                      type="button"
                      className="gh-btn gh-btn-ghost gh-btn-sm"
                      style={{ border: '1px solid var(--gh-border)' }}
                      onClick={() => { const notes = (evNotes ? evNotes+' ' : '')+st; setEvNotes(notes); storeDraft({notes}); }}
                    >
                      + {st.trim()}
                    </button>
                  ))}
                </div>
                <textarea
                  id={`mc-ev-notes-${phaseId}`}
                  className="gh-input"
                  rows={3}
                  style={{ width: '100%' }}
                  placeholder="What did you build, test, or discover?"
                  value={evNotes}
                  onChange={(e) => { setEvNotes(e.target.value); storeDraft({notes:e.target.value}); }}
                />
              </div>

              <div>
                <label htmlFor={`mc-ev-link-${phaseId}`} style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: '0.2rem' }}>
                  Optional Link (Canva, photo, video, or GitHub URL)
                </label>
                <input
                  id={`mc-ev-link-${phaseId}`}
                  type="url"
                  className="gh-input"
                  placeholder="https://"
                  value={evLink}
                  onChange={(e) => { setEvLink(e.target.value); storeDraft({link:e.target.value}); }}
                />
              </div>

              <div>
                <span style={{ fontSize: '0.84rem', fontWeight: 600, display: 'block', marginBottom: '0.3rem' }}>How confident do you feel?</span>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  {CONFIDENCE_LEVELS.map((c) => (
                    <button
                      key={c.n}
                      type="button"
                      className={`gh-btn gh-btn-sm ${confidence === c.n ? 'gh-btn-primary' : 'gh-btn-secondary'}`}
                      onClick={() => { setConfidence(c.n); storeDraft({confidence:c.n}); }}
                    >
                      {c.face} {c.label}
                    </button>
                  ))}
                </div>
              </div>

              {stageCompetencies.length > 0 && (
                <div>
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, display: 'block', marginBottom: '0.3rem' }}>
                    Competencies attached to Portfolio Maker ({stageCompetencies.length})
                  </span>
                  <CompetencyChips ids={stageCompetencies} />
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center', marginTop: '0.2rem' }}>
                {!isCoach && (
                  <button
                    type="submit"
                    className="gh-btn gh-btn-primary"
                    style={{ whiteSpace: 'normal', maxWidth: '100%' }}
                    disabled={submittingEv || !((deliveryReady && onSaveArtifactToPortfolio) || onQuickSaveToPortfolio)}
                  >
                    <Award size={15} aria-hidden="true" />{' '}
                    {submittingEv
                      ? 'Saving…'
                      : deliveryReady
                        ? 'Save to Portfolio Maker & Send to Coach'
                        : 'Save to Portfolio Maker'}
                  </button>
                )}
                <a href={hrefFor.journey()} className="pb-link">
                  Open Portfolio Maker <ArrowRight size={13} aria-hidden="true" />
                </a>
              </div>
            </div>
          </form>

          {stageSubmissions.length > 0 && (
            <div className="mc-card">
              <strong style={{ fontSize: '0.9rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.5rem' }}>
                <Award size={15} aria-hidden="true" /> Coach Evaluation &amp; Mastery Status ({stageSubmissions.length})
              </strong>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {stageSubmissions.map((sub) => (
                  <li key={sub.id} style={{ padding: '0.6rem 0.75rem', borderRadius: '8px', background: 'var(--gh-surface)', border: '1px solid var(--gh-border)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <strong>{sub.milestoneTitle}</strong>
                      <span className="gh-badge">
                        {sub.status === 'approved' ? 'Approved ✓' : sub.status === 'revision_requested' ? 'Revision Requested' : 'Pending Coach Review'}
                      </span>
                    </div>
                    {sub.reflection && <p>{sub.reflection}</p>}
                    {sub.status === 'approved' && <p>{sub.mastery?.status === 'recorded'
                      ? 'Mastery transcript recorded' : 'Coach approval saved in SPARK. External transcript recording is unconfirmed.'}</p>}
                    {sub.coachFeedback && (
                      <p style={{ margin: '0.3rem 0 0.4rem', color: 'var(--gh-text-2)' }}>
                        <strong>Coach feedback:</strong> {sub.coachFeedback}
                      </p>
                    )}
                    {sub.status === 'revision_requested' && (
                      <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.4rem', flexWrap: 'wrap' }}>
                        <input
                          type="text"
                          className="gh-input"
                          style={{ flex: '1 1 200px' }}
                          placeholder="Describe what you improved and resubmit..."
                          value={revisionDrafts[sub.id] || ''}
                          onChange={(e) => setRevisionDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                        />
                        <button
                          type="button"
                          className="gh-btn gh-btn-primary gh-btn-sm"
                          disabled={resubmittingId === sub.id || !String(revisionDrafts[sub.id] || '').trim()}
                          onClick={() => handleResubmitRevision(sub)}
                        >
                          Resubmit
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {Array.isArray(stagePack.rubricCriteria) && stagePack.rubricCriteria.length > 0 && (
            <div className="mc-card">
              <strong style={{ fontSize: '0.9rem', display: 'block', marginBottom: '0.4rem' }}>What Great Work Looks Like (Rubric)</strong>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                {stagePack.rubricCriteria.map((rc, idx) => (
                  <li key={idx} style={{ color: 'var(--gh-text-2)' }}>
                    <strong style={{ textTransform: 'capitalize', color: 'var(--gh-text-1)' }}>{rc.pillar}:</strong> {rc.criterion}{rc.target ? ` — ${rc.target}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}
</>);

  const aiCoach = (<details style={{ marginTop: '1rem', paddingTop: '0.85rem', borderTop: '1px solid var(--gh-border)' }} open={aiOpen} onToggle={(e) => setAiOpen(e.currentTarget.open)}>
        <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Bot size={16} aria-hidden="true" /> Stuck? Ask Context-Aware AI Coach (Hints, Not Answers)
        </summary>
        <div style={{ marginTop: '0.65rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.55rem' }}>
            {(stagePack.aiCoachPrompts || []).map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="gh-btn gh-btn-ghost gh-btn-sm"
                style={{ border: '1px solid var(--gh-border)', textAlign: 'start', whiteSpace: 'normal' }}
                onClick={() => askAiCoach(prompt)}
                disabled={aiBusy}
              >
                {prompt}
              </button>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); askAiCoach(aiQuestion); }} style={{ display: 'flex', gap: '0.45rem' }}>
            <input
              type="text"
              className="gh-input"
              aria-label={`Ask for a hint on ${phase.title}`}
              placeholder={`Ask for a gentle hint on ${phase.title}…`}
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              disabled={aiBusy}
            />
            <button type="submit" className="gh-btn gh-btn-primary gh-btn-sm" disabled={aiBusy || !aiQuestion.trim()}>
              <Send size={13} aria-hidden="true" /> Get Hint
            </button>
          </form>
          {aiMessages.length > 0 && (
            <div style={{ marginTop: '0.6rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '220px', overflowY: 'auto' }}>
              {aiMessages.map((msg, i) => (
                <div
                  key={i}
                  style={{
                    padding: '0.55rem 0.75rem',
                    borderRadius: '8px',
                    fontSize: '0.85rem',
                    background: msg.role === 'learner' ? 'rgba(130,80,160,0.12)' : 'var(--gh-surface-2, #f8fafc)',
                    border: '1px solid var(--gh-border)'
                  }}
                >
                  <strong>{msg.role === 'learner' ? 'You' : 'SPARK AI Coach'}:</strong> {msg.text}
                </div>
              ))}
            </div>
          )}
        </div>
      </details>);

  const universeCard = stagePack.universeLink && (
            <div className="mc-card" style={{ background: 'linear-gradient(135deg, rgba(0,60,105,0.08), rgba(130,80,160,0.12))', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div>
                <strong style={{ display: 'block' }}>{stagePack.universeLink.title}</strong>
                <span style={{ color: 'var(--gh-text-2)', fontSize: '0.86rem' }}>{stagePack.universeLink.description}</span>
              </div>
              <a href="#/dashboard/universe" className="gh-btn gh-btn-secondary gh-btn-sm">
                Explore My Universe <ExternalLink size={13} aria-hidden="true" />
              </a>
            </div>
          );

  if (stagePack.movingFloor) {
    const Lesson = phaseId === 'explore' ? MovingFloorLesson : CampusStage;
    if (loading) return <p role="status">Loading your work…</p>;
    return (
      <Suspense fallback={<p role="status">Loading the lesson…</p>}>
        <Lesson
          stageId={phaseId}
          onStage={onSelectPhase ? (n) => onSelectPhase(phases[n - 1]?.id || phases[n - 1]?.phaseId) : null}
          tools={tools}
          easyRead={easyRead}
          isCoach={isCoach}
          displayName={displayName}
          stageCount={phases.length || 7}
          videos={stageVideoList}
          notices={[deliveryError && ['alert', deliveryError], (submittedNotice || localNotice) && ['status', submittedNotice || localNotice]].filter(Boolean)}
          supports={supportBar}
          send={<>{savedTrials}{sendPanel}</>}
          fillNotes={fillNotes}
          more={<>{launchGrid}{academicCard}{universeCard}</>}
          speaking={speaking}
          onReadAloud={toggleReadAloud}
          onNextStage={nextPhase && onSelectPhase ? () => onSelectPhase(nextPhase.id || nextPhase.phaseId) : null}
        />
      </Suspense>
    );
  }

  if (stagePack.guided) {
    return (
      <GuidedStage
        storageKey={`spark.guidedStage.v1:${uid}:${program.id}:${phaseId}`}
        phase={phase}
        videos={stageVideos(program, phase)}
        stageNumber={currentPhaseIdx + 1}
        stageCount={phases.length}
        pack={stagePack}
        easyRead={easyRead}
        notices={[deliveryError && ['alert', deliveryError], (submittedNotice || localNotice) && ['status', submittedNotice || localNotice]].filter(Boolean)}
        supports={supportBar}
        lesson={{ ...lesson, quickMoves: steps }}
        help={academicCard}
        safety={safetyCard}
        lab={labCard}
        questions={conceptQuiz.map((q, i) => ({ id: q.id, right: Boolean(quizSubmitted[q.id]) && quizAnswers[q.id] === q.correctIndex, node: quizQuestion(q, i) }))}
        tools={launchGrid}
        savedTrials={savedTrials}
        send={<>{sendPanel}{universeCard}</>}
        coachHelp={aiCoach}
        isCoach={isCoach}
        labDone={labDone || step3Done}
        sent={step4Done}
        nextStage={nextPhase}
        onNextStage={nextPhase && onSelectPhase ? () => onSelectPhase(nextPhase.id || nextPhase.phaseId) : null}
      />
    );
  }

  // One main action: the experiment is the page, and the other parts fold below it.
  if (phase.labFirst && !isCoach) {
    const fold = (n, label, done, children) => (
      <details className="mc-fold" open={activeStep === n} onToggle={(e) => { const isOpen = e.currentTarget.open; setActiveStep((now) => (isOpen ? n : now === n ? 0 : now)); }}>
        <summary>{label}{done && <span className="mc-fold-done"> Done</span>}</summary>
        <div className="mc-stage-stack">{children}</div>
      </details>
    );
    return (
      <section className={`mc-cockpit mc-labfirst${easyRead ? ' mc-easy-read' : ''}`} aria-label={phase.title}>
        {deliveryError && <p role="alert" className="mc-card">{deliveryError}</p>}
        {(submittedNotice || localNotice) && <p role="status" className="mc-card">{submittedNotice || localNotice}</p>}
        <div className="mc-head">
          <div>
            <h3 className="mc-stage-name">{phase.title}</h3>
            <p className="mc-hook">{phase.labFirst.lead}</p>
          </div>
          <details className="mc-fold mc-tools"><summary>Reading and focus tools</summary>{supportBar}</details>
        </div>
        {labCard}
        <div className="mc-folds">
          {fold(3, 'Check what you know', step1Done, conceptQuiz.map(quizQuestion))}
          {fold(4, 'Send your work to your coach', step4Done, <>{savedTrials}{sendPanel}{universeCard}</>)}
          {fold(5, 'Creative tools and school subjects', step3Done, <>{launchGrid}{academicCard}</>)}
        </div>
        {aiCoach}
        {nextPhase && onSelectPhase && (
          <div className="mc-footer-nav"><span /><button type="button" className="gh-btn gh-btn-secondary" onClick={() => onSelectPhase(nextPhase.id || nextPhase.phaseId)}>
            {nextPhase.title} <ArrowRight size={15} aria-hidden="true" />
          </button></div>
        )}
      </section>
    );
  }

  return (
    <section
      className={`mc-cockpit${easyRead ? ' mc-easy-read' : ''}`}
      aria-label="Interactive Self-Paced Stage Experience"
    >
      {deliveryError && <p role="alert" className="mc-card">{deliveryError}</p>}
      {localNotice && !submittedNotice && (
        <p role="status" className="mc-card" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <span>{localNotice}</span>
          <a href={hrefFor.journey()} className="pb-link">Open Portfolio Maker <ArrowRight size={13} aria-hidden="true" /></a>
        </p>
      )}
      {submittedNotice && (
        <p role="status" className="mc-card" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <span>{submittedNotice}</span>
          <a href={hrefFor.journey()} className="pb-link">Open Portfolio Maker <ArrowRight size={13} aria-hidden="true" /></a>
        </p>
      )}
      <div className="mc-head">
        <div>
          <span className="pb-kicker" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', textTransform: 'none', letterSpacing: 'normal', fontSize: '0.82rem' }}>
            <Sparkles size={14} aria-hidden="true" />
            {currentPhaseIdx >= 0 ? `Stage ${currentPhaseIdx + 1} of ${phases.length} · ` : ''}WeLearn Academy Bangkok
          </span>
          {!compactHeader && <h3 className="mc-title">{phase.title}</h3>}
          {!compactHeader && <p className="mc-hook">{stagePack.introHook}</p>}
        </div>
        <details className="mc-fold mc-tools">
          <summary><SlidersHorizontal size={15} aria-hidden="true" /> Reading &amp; focus tools</summary>
          {supportBar}
        </details>
      </div>

      {/* Single-Row Accessible Mission Stepper Tabs */}
      <div className="mc-stepper" role="tablist" aria-label="Mission steps">
        {cockpitSteps.map(({ n, label, icon: Icon, done }) => (
          <button
            key={n}
            id={`mc-tab-${n}`}
            type="button"
            role="tab"
            aria-selected={activeStep === n}
            className="mc-step-tab"
            onClick={() => setActiveStep(n)}
          >
            <span className={`mc-step-num${done ? ' is-done' : ''}`}>{done ? '✓' : n}</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Icon size={15} aria-hidden="true" /> {label}
            </span>
          </button>
        ))}
      </div>

      {/* ==================== STEP 1: DISCOVER & QUICK CHECK ==================== */}
      <div role="tabpanel" aria-labelledby="mc-tab-1" hidden={activeStep !== 1}>
        <div className="mc-stage-stack">
          {stagePack.videoSpotlight && (
            <div className="mc-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '0.96rem' }}>{stagePack.videoSpotlight.title}</strong>
                <span className="gh-badge">Visual Brief</span>
              </div>
              <div style={{ marginBottom: '0.65rem' }}>
                <VisualBriefDiagram programId={program.id} phaseId={phaseId} program={program} />
              </div>
              <ul className="pb-bullets" style={{ margin: 0 }}>
                {stagePack.videoSpotlight.keyTakeaways.map((kt) => <li key={kt} style={{ marginBottom: '0.25rem' }}>{kt}</li>)}
              </ul>
            </div>
          )}

          {stageVideoList.length > 0 && (
            <div className="mc-card" id="mc-stage-videos" aria-label="Stage videos">
              <strong style={{ fontSize: '0.94rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.55rem' }}>
                <Video size={16} aria-hidden="true" /> Watch in this stage ({stageVideoList.length})
              </strong>
              <div style={{ display: 'grid', gap: '0.8rem' }}>
                {stageVideoList.map((v) => {
                  const rawUrl = v.url || v.embedUrl;
                  return (
                    <section key={v.id || rawUrl} className="mc-stage-video" aria-label={`Video: ${v.title}`}>
                      <strong style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.25rem' }}>{v.title}</strong>
                      {v.description && <p style={{ margin: '0 0 0.45rem', color: 'var(--gh-text-2)', fontSize: '0.84rem' }}>{v.description}</p>}
                      {embedFor(rawUrl)?.src
                        ? <MediaEmbed url={rawUrl} title={v.title} />
                        : rawUrl && <a className="pb-link" href={rawUrl} target="_blank" rel="noopener noreferrer">Open video <ExternalLink size={13} aria-hidden="true" /></a>}
                    </section>
                  );
                })}
              </div>
            </div>
          )}

          <StageClassVideos program={program} phase={phase} />

          <details className="mc-card mc-fold">
            <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '0.92rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <Compass size={15} aria-hidden="true" /> Step-by-step guide ({steps.length} steps)
            </summary>
            {!moves && <p style={{ margin: '0.45rem 0 0.4rem', color: 'var(--gh-text-2)', fontSize: '0.86rem' }}>Full session plan — do one small part at a time.</p>}
            <ol style={{ margin: '0.45rem 0 0', paddingLeft: '1.3rem' }}>
              {steps.map((st, idx) => <li key={idx} style={{ marginBottom: '0.35rem' }}>{st}</li>)}
            </ol>
          </details>

          {conceptQuiz.length > 0 && (
            <div className="mc-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                <strong style={{ fontSize: '0.94rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <HelpCircle size={15} aria-hidden="true" /> Interactive Concept Check
                </strong>
                <span className="gh-badge">{quizDoneCount}/{conceptQuiz.length} checked</span>
              </div>
              {conceptQuiz.map(quizQuestion)}
            </div>
          )}
        </div>

        <div className="mc-footer-nav">
          <span />
          <button type="button" className="gh-btn gh-btn-primary" onClick={() => setActiveStep(2)}>
            Next · Step 2: Hands-On Lab <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* ==================== STEP 2: HANDS-ON LAB & STUDY BOOST ==================== */}
      <div role="tabpanel" aria-labelledby="mc-tab-2" hidden={activeStep !== 2}>
        <div className="mc-stage-stack">
          {safetyCard}
          {labCard}

          {/* Edmentum Academic Connections */}
          {academicCard}
        </div>

        <div className="mc-footer-nav">
          <button type="button" className="gh-btn gh-btn-secondary" onClick={() => setActiveStep(1)}>
            <ArrowLeft size={15} aria-hidden="true" /> Back
          </button>
          <button type="button" className="gh-btn gh-btn-primary" onClick={() => setActiveStep(3)}>
            Next · Step 3: SPARK Quest Tools <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* ==================== STEP 3: CROSS-APP SPARK QUEST TOOLS ==================== */}
      <div role="tabpanel" aria-labelledby="mc-tab-3" hidden={activeStep !== 3}>
        <div className="mc-stage-stack">
          <div className="mc-card">
            <strong style={{ fontSize: '0.96rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.35rem' }}>
              <Wrench size={16} aria-hidden="true" /> Creative Space Launchpad
            </strong>
            <p style={{ margin: '0 0 0.75rem', color: 'var(--gh-text-2)' }}>
              Pick a tool below to jump straight into My Universe, Maths Lab, 3D TinkerStudio, Micro:bit, or Canva. Tap <strong>Save &amp; Return to Project</strong> when you finish and your work lands right here!
            </p>
            {launchGrid}

            {earlier && <section className="mc-card">
              <h3>How did your city change?</h3>
              <table style={{width:'100%',textAlign:'left',overflowWrap:'anywhere'}}>
                <thead><tr><th>Measure</th><th>Previous</th><th>Latest</th></tr></thead>
                <tbody>{latest.readings.map(r => <tr key={r.id}>
                  <th scope="row">{r.label}</th>
                  <td>{earlier.readings.find(other=>other.id===r.id)?.value ?? '—'}</td>
                  <td>{r.value}</td>
                </tr>)}</tbody>
              </table>
              <p>What improved? What did it cost your residents? Use one number to defend your next change.</p>
            </section>}
            {savedTrials}
          </div>
        </div>

        <div className="mc-footer-nav">
          <button type="button" className="gh-btn gh-btn-secondary" onClick={() => setActiveStep(2)}>
            <ArrowLeft size={15} aria-hidden="true" /> Back
          </button>
          <button type="button" className="gh-btn gh-btn-primary" onClick={() => setActiveStep(4)}>
            Next · Step 4: Save to Portfolio <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* ==================== STEP 4: SUBMIT EVIDENCE & LEVEL UP ==================== */}
      <div role="tabpanel" aria-labelledby="mc-tab-4" hidden={activeStep !== 4}>
        <div className="mc-stage-stack">
          {sendPanel}

          {universeCard}
        </div>

        <div className="mc-footer-nav">
          <button type="button" className="gh-btn gh-btn-secondary" onClick={() => setActiveStep(3)}>
            <ArrowLeft size={15} aria-hidden="true" /> Back
          </button>
          {nextPhase && onSelectPhase && (
            <button
              type="button"
              className="gh-btn gh-btn-primary"
              onClick={() => onSelectPhase(nextPhase.id || nextPhase.phaseId)}
            >
              Next Stage: {nextPhase.title} <ArrowRight size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* ==================== COMPACT COLLAPSIBLE SOCRATIC AI COACH ==================== */}
      {aiCoach}
    </section>
  );
}
