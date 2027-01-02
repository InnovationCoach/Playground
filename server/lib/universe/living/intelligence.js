import { validateGeneratedMission } from '../architect.js';
import { CREW_ROLES } from '../../../../src/features/universe/playground/crewMissions.js';

const tasks = {
  engineer: 'Sketch a power upgrade.',
  scientist: 'Change one variable and compare readings.',
  medic: 'Explain which crew needs depend on power.',
  technologist: 'Define an alert for low power.',
  designer: 'Draw a readable power warning.',
  navigator: 'Map a connection back to the pad.',
  envoy: 'Explain how to prioritise crew needs fairly.'
};

const fieldTasks = {
  engineer: 'Sketch a layout that meets the target.',
  scientist: 'Compare readings after changing one variable.',
  medic: 'Explain how the target protects the crew.',
  technologist: 'Design an alert for a missed target.',
  designer: 'Draw a clear target indicator.',
  navigator: 'Map the route from the pad to the survey site.',
  envoy: 'Brief the crew on a design tradeoff.'
};

// Keep the question about the learner's decision and the hint about the
// simulation rule. Alerts and diagrams are learner work, not base modules.
const perspectives = {
  engineer: 'choosing a layout',
  scientist: 'comparing readings after one change',
  medic: 'protecting the crew',
  technologist: 'designing a warning when the target is missed',
  designer: 'showing the result on a diagram',
  navigator: 'mapping a path from the landing pad',
  envoy: 'explaining a tradeoff to the crew'
};

const nameOf = id => (id || 'thalassa').split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');

const schema = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING', description: 'Short descriptive mission title, at most 52 characters' },
    question: { type: 'STRING', description: 'One design question about a named connected module, at most 145 characters' },
    hint: { type: 'STRING', description: 'One guiding question, at most 140 characters' }
  },
  required: ['title', 'question', 'hint']
};

// All action IDs, objectives, event identity, readings and success conditions
// come from the server. Only moderated prose can cross this boundary.
const unsafe = /\b(ignore|override|instructions?|password|secret|email|contact|phone|address|message|chat|social|website|link|download|upload|script|execute|harm|weapon|kill|explosive|fire|mains|wiring|voltage|credit[s]?|reward|unlock|grade|mastery|NASA|kW|watts?)\b/i;
function safePhrase(text, max, question) {
  if (typeof text !== 'string' || text.length < 5 || text.length > max || unsafe.test(text)) return false;
  return question ? /^(How|What|Which|Where|Why|Could|Can|Would|If|Do|Does|Will|Is|Are|Think)[ A-Za-z,'’-]+\?$/i.test(text)
    : /^[A-Za-z][ A-Za-z,'’-]+$/.test(text);
}

export function accepts(p, context) {
  if (!p || Object.keys(p).sort().join() !== 'hint,question,title') return false;
  if (!safePhrase(p.title, 52, false) || !safePhrase(p.question, 145, true) || !safePhrase(p.hint, 140, true)) return false;
  // This simulation has one grid. With zero supply there is nothing to redistribute.
  const prose = p.question + ' ' + p.hint;
  const rerouting = context.condition
    ? /rout(?:e|ing) (?:the |any |more |available )?(?:energy|power|electricity)|(?:energy|power) rout/i
    : /rout(?:e|ing)/i;
  if (context.produced === 0 && (rerouting.test(prose) || /circuit|redistribut|divert|redirect|transfer/i.test(prose))) return false;
  if (context.planetId === 'boreas' && /\b(?:kwh|kilowatt[ -]?hours?|kilowatts?)\b/i.test(prose)) return false;
  if (context.condition) return p.question !== p.hint &&
    p.question.toLowerCase().includes(context.condition.label.toLowerCase());
  return context.modules.some(name => p.question.toLowerCase().includes(name.toLowerCase())) &&
    /power|energy|supply|demand|load|electric|grid/i.test(p.question) && p.question !== p.hint;
}

// Gemini sometimes adds a salutation before the question. The UI already
// displays the role. Strip only the assigned role, then validate all prose.
export function removeRoleGreeting(text, roleId) {
  const role = CREW_ROLES.find(r => r.id === roleId);
  if (!role || typeof text !== 'string') return text;
  const prefix = new RegExp('^(?:' + role.name + '|' + role.id + '),? +([a-z])', 'i');
  return text.replace(prefix, (_, first) => first.toUpperCase());
}

export async function propose(context, generateText, timeout = 17000) {
  if (!generateText) return null;
  const start = Date.now();
  const { role, produced, used, modules, completed, recent } = context;
  const c = context.condition;
  const mapReserve = context.planetId === 'boreas' && role === 'navigator';
  const responseSchema = c ? { ...schema, properties: { ...schema.properties,
    question: { type: 'STRING', description: 'Short question including the exact words ' + c.label + ', at most 110 characters' }
  } } : schema;
  const prompt = [
    ...(c ? [
      'Create a fictional SPARK Build Bay investigation on ' + nameOf(context.planetId) + ' in ' + c.trait + '.',
      'Ask the learner to apply their role task to this design rule: ' + c.rule,
      'Include the exact phrase "' + c.label + '" in the question. Ask a different guiding question as the hint.',
      'Focus both questions exclusively on this rule. The hint must ask about a specific part or measurement in the rule.',
      'Do not discuss the power grid, invent equipment, or imply that a change has already happened.',
      'Only connected parts count. Adjacent parts share a side. The only measured result is ' + c.label + ' in ' + c.unit + '.',
      'Ask about a proposed layout. Do not assume parts are already installed or ask for readings from individual instruments.',
      'If the target is already met, ask how to preserve it. Reading and target in ' + c.unit + ': ' + c.reading + ', ' + c.target
    ] : [
    'Create an original energy systems investigation in the fictional SPARK Thalassa Build Bay simulation.',
    'Adapt to the crew role and its task. The power grid is short of energy. Ask how to restore power while keeping a consumer connected.',
    'The question must mention power and one exact connected module name. The hint must be a different guiding question about the grid.',
    'There is only one grid. Never suggest switching circuits or rerouting power.',
    produced === 0 ? 'No energy is being generated. Ask which part could generate power for the base.' : 'Ask the learner to compare demand and supply.',
    ]),
    mapReserve
      ? 'Ask the navigator to map which Battery Banks have a connected path to the pad. Only connected banks add storage. Path length has no effect.'
      : 'Make the main question about ' + perspectives[role] + ' as the ' + role + '.',
    'Never address the learner by role or start with a greeting. Start both questions with a question word.',
    'Keep the title under six words. Avoid punctuation in titles.',
    'Use plain English letters and spaces only. Both questions must start with How, What or Which and end in a question mark.',
    'Keep each question under twenty words. No units, numbers, calculations, answers, links, invented equipment, factual claims, real-world activities or rewards.',
    'Return title, question and hint only. The application displays measurements and completion criteria.',
    JSON.stringify({ role, task: c ? fieldTasks[role] : tasks[role], ...(c ? {} : { supplyKW: produced, demandKW: used, modules }), completed, recent })
  ].join('\n');
  let timer;
  let outcome = 'unavailable';
  let attempts = 0;
  let inputChars = 0;
  let outputChars = 0;
  let model = context.model;
  try {
    // Both attempts share one deadline. Never send rejected text back to
    // Gemini, or retry a provider block, error or timeout.
    const deadline = new Promise(resolve => {
      timer = setTimeout(() => { outcome = 'timeout'; resolve(null); }, timeout);
    });
    for (let attempt = 0; attempt < 2; attempt++) {
      const request = attempt === 0 ? prompt : prompt +
        '\nTry a shorter version. Copy the required phrase or module name exactly. Use only letters and spaces before each question mark.';
      attempts++;
      inputChars += request.length;
      const result = await Promise.race([generateText(request, responseSchema), deadline]);
      if (!result) return null;
      if (typeof result.model === 'string') model = result.model;
      outcome = 'invalid';
      if (typeof result.text !== 'string' || result.text.length > 800) return null;
      outputChars += result.text.length;
      let choice;
      try { choice = JSON.parse(result.text); } catch { continue; }
      if (choice && typeof choice === 'object') {
        for (const field of ['question', 'hint']) {
          if (typeof choice[field] === 'string') choice[field] = removeRoleGreeting(choice[field], role);
        }
      }
      if (!accepts(choice, context)) continue;
      outcome = 'accepted';
      return { ...choice, model };
    }
  } catch (error) {
    if (Number.isInteger(error?.status)) outcome = 'provider-' + error.status;
  } finally {
    clearTimeout(timer);
    console.info('living-proposal', { correlation: context.eventId, model,
      promptVersion: 6, outcome, latencyMs: Date.now() - start, attempts, inputChars, outputChars });
  }
  return null;
}

export function investigation(context, choice = null) {
  const role = CREW_ROLES.find(r => r.id === context.role);
  const { produced, used } = context;
  const c = context.condition;
  const planet = nameOf(context.planetId);
  const title = choice?.title || c?.label || 'Compare two layouts';
  const result = validateGeneratedMission({
    missionType: 'environmental_engineering', planetCondition: c?.label || 'shortfall',
    title: title.toLowerCase().includes(planet.toLowerCase()) ? title : planet + ' • ' + title,
    challenge: c ? role.name + ' — ' + fieldTasks[role.id] + ' ' + (choice?.question || c.rule) +
      ' Original ' + c.label + ': ' + c.reading + ' of ' + c.target + ' ' + c.unit +
      '. Find the missing amount (zero if met). Power the base and meet the target.' :
      role.name + ' — ' + tasks[role.id] + ' ' + (choice?.question || '') + ' Your connected base supplied ' + produced +
      ' kW and needed ' + used + ' kW. Calculate the original gap. Power a connected consumer and explain your change.',
    difficulty: context.completed ? 'intermediate' : 'beginner',
    learningObjectives: c ? ['measurement', 'engineering_design'] : ['energy_systems'], requiredMaterials: ['build_bay'],
    completionRequirements: [...(c ? ['meet_target'] : []), 'measure_gap', 'restore_power', 'explain', 'reflect'], potentialRewards: ['credits_60']
  });
  if (!result.ok) {
    if (choice) return investigation(context);
    throw new Error('Invalid investigation template');
  }
  return { ...result.value, role: role.id, hint: choice?.hint || c?.rule || 'List each connected consumer. Which one could you move during a test?',
    planetId: context.planetId || 'thalassa', living: true, trigger: context.eventId, gap: c ? Math.max(0, c.target - c.reading) : used - produced,
    ...(choice ? { source: 'gemini', model: choice.model, promptVersion: 6 } : { source: 'reviewed' }) };
}
