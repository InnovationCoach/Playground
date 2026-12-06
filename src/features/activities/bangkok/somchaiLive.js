/**
 * Optional live voice for Somchai through the existing /api/roleplay endpoint
 * (server-side key, safety settings and safeguarding log).
 *
 * The live reply only changes the words Somchai says. Trust and the concerns
 * checklist always come from the local engine in bangkokModel.js, so scoring
 * is the same whether the server is reachable or not, and a model cannot be
 * talked into handing out trust.
 *
 * `history` is sent so the server can give Somchai a memory of the
 * conversation. The server ignores it today; see
 * docs/SOMCHAI-ROLEPLAY-HISTORY-CONTRACT-FOR-GEMINI.md.
 */
import { auth } from '../../../firebase.js';
import { API_BASE } from '../../../services/apiBase.js';
import { cleanReply } from './bangkokModel.js';

const TIMEOUT_MS = 12000;

export function liveAvailable() {
  return Boolean(auth?.currentUser);
}

export async function askLiveSomchai(message, history = []) {
  const user = auth?.currentUser;
  if (!user) return null;
  const token = await user.getIdToken?.().catch(() => null);
  if (!token) return null;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => ctrl?.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE}/api/roleplay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        personaId: 'somchai',
        message,
        history: history.slice(-8).map((m) => ({ role: m.from === 'me' ? 'student' : 'character', text: String(m.text || '').slice(0, 500) })),
        ageBand: (typeof localStorage !== 'undefined' && localStorage.getItem('ageBand')) || '13-15'
      }),
      signal: ctrl?.signal
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || data.blocked || !data.reply) return null;
    const reply = cleanReply(data.reply);
    return reply || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
