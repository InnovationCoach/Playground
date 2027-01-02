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
  if (context.produced === 0 && /circuit|rout(e|ing)|redistribut|divert|redirect|transfer/i.test(p.question + ' ' + p.hint)) return false;
  return context.modules.some(name => p.question.toLowerCase().includes(name.toLowerCase())) &&
    /power|energy|supply|demand|load|electric|grid/i.test(p.question) && p.question !== p.hint;
}

export async function propose(context, generateText, timeout = 17000) {
  if (!generateText) return null;
  const start = Date.now();
  const { role, produced, used, modules, completed, recent } = context;
  const prompt = [
    'Create an original energy systems investigation in the fictional SPARK Thalassa Build Bay simulation.',
    'Adapt to the crew role and its task. The power grid is short of energy. Ask how to restore power while keeping a consumer connected.',
    'The question must mention power and one exact connected module name. The hint must be a different guiding question about the grid.',
    'There is only one grid. Never suggest switching circuits or rerouting power.',
    produced === 0 ? 'No energy is being generated. Ask which part could generate power for the base.' : 'Ask the learner to compare demand and supply.',
    'Use plain English letters and spaces only. Both questions must start with How, What or Which and end in a question mark.',
    'No numbers, calculations, answers, links, invented equipment, factual claims, real-world activities or rewards.',
    'Return title, question and hint only. The application displays measurements and completion criteria.',
    JSON.stringify({ role, task: tasks[role], supplyKW: produced, demandKW: used, modules, completed, recent })
  ].join('\n');
  let timer;
  let outcome = 'unavailable';
  let outputChars = 0;
  let model = context.model;
  try {
    const result = await Promise.race([generateText(prompt, schema), new Promise(resolve => {
      timer = setTimeout(() => { outcome = 'timeout'; resolve(null); }, timeout);
    })]);
    if (!result) return null;
    const raw = result.text;
    if (typeof result.model === 'string') model = result.model;
    outcome = 'invalid';
    if (typeof raw !== 'string' || raw.length > 800) return null;
    outputChars = raw.length;
    const choice = JSON.parse(raw);
    if (!accepts(choice, context)) return null;
    outcome = 'accepted';
    return { ...choice, model };
  } catch (error) {
    if (Number.isInteger(error?.status)) outcome = 'provider-' + error.status;
  } finally {
    clearTimeout(timer);
    console.info('living-proposal', { correlation: context.eventId, model,
      promptVersion: 3, outcome, latencyMs: Date.now() - start, inputChars: prompt.length, outputChars });
  }
  return null;
}

export function investigation(context, choice = null) {
  const role = CREW_ROLES.find(r => r.id === context.role);
  const { produced, used } = context;
  const title = choice?.title || 'Compare two layouts';
  const result = validateGeneratedMission({
    missionType: 'environmental_engineering', planetCondition: 'shortfall',
    title: /\bThalassa\b/i.test(title) ? title : 'Thalassa • ' + title,
    challenge: role.name + ' — ' + (choice?.question || tasks[role.id]) + ' Your connected base supplied ' + produced +
      ' kW and needed ' + used + ' kW. Calculate the original gap. Save a connected working base with at least one powered consumer, then explain what changed.',
    difficulty: context.completed ? 'intermediate' : 'beginner',
    learningObjectives: ['energy_systems'], requiredMaterials: ['build_bay'],
    completionRequirements: ['measure_gap', 'restore_power', 'explain', 'reflect'], potentialRewards: ['credits_60']
  });
  if (!result.ok) {
    if (choice) return investigation(context);
    throw new Error('Invalid investigation template');
  }
  return { ...result.value, role: role.id, hint: choice?.hint || 'List each connected consumer. Which one could you move during a test?',
    planetId: 'thalassa', living: true, trigger: context.eventId, gap: used - produced,
    ...(choice ? { source: 'gemini', model: choice.model, promptVersion: 3 } : { source: 'reviewed' }) };
}
