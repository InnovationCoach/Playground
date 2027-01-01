/**
 * The AI coach for the moving floor. It uses SPARK's own tutor service, so no key is in the browser.
 * It sends the stage, the screen, the answer and the test numbers: no name, account or class.
 * Everything here still works when the service is down.
 */
import { apiRequest } from '../../../../services/api/apiClient.js';
import { HINTS } from './content.js';

const WAIT_MS = 12000;
const NOTES_MAX = 800; // the service reads no more than this, so the rules come first and the readings last
const EMERGENCY = /\b(burn(t|ing|s)?|smok(e|ing)|shock(ed)?|mains|wall socket|plug socket|220 ?v|hurt|bleeding)\b/i;
const DANGER = /\b(hot|burn(t|ing|s)?|smok(e|ing)|spark(s|ing)|shock(ed)?|mains|wall socket|plug socket|220|solder(ing)?|wir(e|es|ing)|short circuit|batter(y|ies)|blood|hurt|cut my)\b/i;
export const STOP_MESSAGE = 'Stop and do not touch the build. Ask the coach in the room now. They can look at it with you.';
/** Wiring and heat words stop the build. On other screens "hot side" is normal science, so only emergencies do. */
export const needsAdult = (text, screen = 'build') => (screen === 'build' ? DANGER : EMERGENCY).test(String(text || ''));

const words = (text) => String(text || '').trim().split(/\s+/).filter(Boolean);
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Takes out emails, links, phone numbers and the learner's own name before anything leaves the page. */
export function withoutPersonalData(text, displayName = '') {
  let out = String(text || '').replace(/\S+@\S+/g, '[removed]').replace(/https?:\/\/\S+/g, '[removed]').replace(/(?:\+?\d[\s-]?){9,}/g, '[removed]');
  for (const part of words(displayName).filter((w) => w.length > 2)) out = out.replace(new RegExp(`(^|[^\\p{L}])${escape(part)}(?=$|[^\\p{L}])`, 'giu'), '$1[name]');
  return out.slice(0, 600);
}

/** SPARK's own rubric. The AI can add better words, but it cannot turn a "not yet" into a "ready". */
export function rubric({ claim, evidence, reason }, starters = {}) {
  const own = (k, v) => String(v || '').replace(String(starters[k]?.start || '').trim(), '').trim();
  const c = own('claim', claim), e = own('evidence', evidence), r = own('reason', reason);
  const checks = {
    claim: /induction|magnet|motor|generator|coil/i.test(c),
    evidence: /\d/.test(e) && /\b(m?J|joules?|millijoules?|V|volts?|%|percent|seconds?)\b|\d\s?(m?J|V|%)/i.test(e),
    reason: words(r).length >= 4 && /mov|spin|turn|magnet|coil/i.test(r)
  };
  const strength = checks.evidence ? 'You used a number from your tests.' : checks.reason ? 'You explained how it works.' : checks.claim ? 'You gave a clear answer.' : 'You made a start.';
  const next = !checks.claim ? 'Name the method that stored the most energy.'
    : !checks.evidence ? 'Add one number with its unit, like mJ or V.'
      : !checks.reason ? 'Say what moves, and what that does to the motor.' : 'Read it aloud to a friend. Can they explain it back to you?';
  return { strength, next, ready: checks.claim && checks.evidence && checks.reason, source: 'spark' };
}

const short = (v) => (typeof v === 'string' ? v.replace(/[*_#`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 240) : '');

/** Reads the coach's reply whether it comes back as JSON or as labelled lines. Anything else is refused. */
export function readFeedback(reply) {
  const text = String(reply || '');
  let data = null;
  try { data = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch { /* try lines */ }
  if (!data || typeof data !== 'object') {
    const line = (name) => text.match(new RegExp(`${name}[^:\\n]*:\\s*(.+)`, 'i'))?.[1];
    data = { strength: line('strength'), next: line('next'), ready: /ready[^:\n]*:\s*\W*yes/i.test(text) };
  }
  const strength = short(data.strength), next = short(data.next);
  return strength && next ? { strength, next, ready: data.ready === true || /^yes$/i.test(String(data.ready)) } : null;
}

async function ask(message, notes, request) {
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('The coach took too long')), WAIT_MS); });
  try {
    const res = await Promise.race([request('POST', '/api/tutor', { body: { message, activityContext: notes, action: 'custom_question' } }), late]);
    const text = res?.reply || res?.response || res?.text || '';
    // A safety or safeguarding reply is shown exactly as the service wrote it, never replaced by a hint.
    return { text, blocked: Boolean(text) && (res?.blocked === true || res?.intent === 'safeguarding') };
  } finally { clearTimeout(timer); }
}

const RULES = 'The learner is 14 and is learning English. Use short, simple sentences. Never write the answer for them. Never approve wiring, safety or badges.';

export async function checkExplanation({ answer, readings, starters, displayName, request = apiRequest }) {
  const own = rubric(answer, starters);
  const clean = (k) => withoutPersonalData(answer[k], displayName);
  if (!words(answer.claim).length && !words(answer.evidence).length && !words(answer.reason).length) return own;
  try {
    const reply = await ask(
      `Check my explanation. Claim: ${clean('claim')} Evidence: ${clean('evidence')} Reason: ${clean('reason')}`,
      `Stage 1, screen Explain: how can a moving floor make electricity? ${RULES} Rubric: the claim names a method, the evidence has a number with a unit from the tests, the reason says what moves. Reply only with JSON: {"strength":"one thing done well","next":"one next step, as a question or clue","ready":true or false} Simulated test results: ${readings}`.slice(0, NOTES_MAX),
      request
    );
    if (reply.blocked) return { message: reply.text, ready: false, source: 'safety' };
    const ai = readFeedback(reply.text);
    return ai ? { ...ai, ready: own.ready && ai.ready, source: 'ai' } : own;
  } catch { return own; }
}

/** Level 0 is a question, 1 a clue, 2 a worked example. The example is always ours, because its sums are checked. */
export async function getHint({ stage = 1, question = 'how can a moving floor make electricity?', screen, hints = HINTS[screen] || HINTS.test, level, answer = '', readings = '', displayName, request = apiRequest }) {
  const ready = { text: hints[Math.min(2, level)], source: 'spark' };
  if (level >= 2) return ready;
  try {
    const res = await ask(
      answer ? `My work so far: ${withoutPersonalData(answer, displayName)} Please give me a hint.` : 'Please give me a hint.',
      `Stage ${stage}, screen ${screen}: ${question} ${RULES} Give exactly one ${level === 0 ? 'question that helps them look again' : 'clue'}, under 25 words. No answer. Idea to build on: ${ready.text} Test results: ${readings || 'none yet'}`.slice(0, NOTES_MAX),
      request
    );
    if (res.blocked) return { text: res.text, source: 'safety' };
    const reply = short(res.text);
    return reply ? { text: reply, source: 'ai' } : ready;
  } catch { return ready; }
}
