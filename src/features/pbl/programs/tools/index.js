/**
 * Hands-on tools per PBL program. A program without an entry here keeps the
 * plain session cards; add a toolkit to give it tools, badges and levels.
 *
 * Data only: the screens are loaded on demand by ToolHost.jsx, so opening one
 * program never downloads another program's tools.
 */
import * as entrepreneurship from './entrepreneurship.js';
import * as roboBuddy from './roboBuddy.js';
import * as streetPaws from './streetPaws.js';
import * as voyager from './voyager.js';
import * as vitalFlow from './vitalFlow.js';
import * as kineticEnergy from './kineticEnergy.js';
import * as exodus from './exodus.js';
import * as ecocool from './ecocool.js';
import * as focusSuperpower from './focusSuperpower.js';
import * as neoBangkok from './neoBangkok.js';
import * as solarMotion from './solarMotion.js';

const kit = (m) => ({
  tools: m.TOOLS,
  sessionTools: m.SESSION_TOOLS,
  phaseTools: m.PHASE_TOOLS || null,
  sessionXp: m.SESSION_XP,
  badges: m.BADGES,
  earnedBadges: m.earnedBadges,
  autoBadge: m.autoBadge,
  levels: m.LEVELS || null,
  stageSaves: m.STAGE_SAVES === true
});

const TOOLKITS = Object.fromEntries(
  [entrepreneurship, roboBuddy, streetPaws, voyager, vitalFlow, kineticEnergy, exodus, ecocool, focusSuperpower, neoBangkok, solarMotion].map((m) => [m.PROGRAM_ID, kit(m)])
);

export const toolkitFor = (programId) => TOOLKITS[programId] || null;
export const toolkitProgramIds = () => Object.keys(TOOLKITS);
