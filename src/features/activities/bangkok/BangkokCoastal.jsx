/**
 * Activity 4: Bangkok Coastal Emergency.
 *
 * 1 Decode   - flip place-value bits to decode the satellite alert.
 * 2 Somchai  - persuade a sceptical fisherman to evacuate. A local engine
 *              scores trust and tracks his five worries; an optional live
 *              voice comes from /api/roleplay when signed in.
 * 3 Shelter  - raise the water on a live elevation map, then choose.
 * 4 Surge    - work out when the peak arrives, step by step, with a
 *              storm track to explore.
 * 5 Debrief  - score breakdown and the class leaderboard.
 *
 * The model is in bangkokModel.js (pure and tested); this file draws it.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { addDoc, collection, db, getDocs, serverTimestamp } from '../../../firebase.js';
import {
  AGREE_TRUST, BEST_SHELTER, BYTES, CONCERNS, FREEBOARD_M, HOUSE_FLOOR_M, LETTER_CODES, OPENING, PEAK_WATER_M, PHYSICS_STEPS,
  PLACE_VALUES, SECRET_WORD, SHELTERS, STORM, VILLAGE, VILLAGE_POP, checkLetter, checkStep, converse, letterFeedback, moodFor,
  newConversation, scoreRun, shelterStats, shelterVerdict, stormAt
} from './bangkokModel.js';
import { askLiveSomchai, liveAvailable } from './somchaiLive.js';
import { useActivityProgress, SYNC_LABEL } from '../shared/useActivityProgress.js';
import './bangkok.css';

export const DOC_ID = 'bangkok';
const STAGES = [
  { id: 'decode', icon: '🛰️', t: 'Decode the alert' },
  { id: 'somchai', icon: '🗣️', t: 'Convince Somchai' },
  { id: 'shelter', icon: '🗺️', t: 'Choose a shelter' },
  { id: 'surge', icon: '⏱️', t: 'Time the surge' },
  { id: 'debrief', icon: '🏆', t: 'Debrief' }
];

export function emptyBangkok() {
  return {
    version: 1, stage: 'decode', startedAt: null, finishedAt: null,
    binary: { letters: ['', '', '', '', ''], wrong: 0, solved: false },
    chat: { memory: newConversation(), messages: [{ from: 'somchai', text: OPENING }] },
    shelter: { choice: null, confirmed: false },
    physics: { values: {}, ok: {}, wrong: 0, solved: false },
    score: 0, completed: false, submitted: false, updatedAt: null
  };
}

export function hydrateBangkok(stored) {
  const base = emptyBangkok();
  if (!stored || typeof stored !== 'object') return base;
  const b = stored.binary || {};
  const c = stored.chat || {};
  const m = c.memory || {};
  const p = stored.physics || {};
  const sh = stored.shelter || {};
  return {
    ...base,
    stage: STAGES.some((s) => s.id === stored.stage) ? stored.stage : base.stage,
    startedAt: Number(stored.startedAt) || null,
    finishedAt: Number(stored.finishedAt) || null,
    binary: {
      letters: Array.isArray(b.letters) && b.letters.length === 5 ? b.letters.map((x) => String(x || '').slice(0, 1)) : base.binary.letters,
      wrong: Number(b.wrong) || 0,
      solved: Boolean(b.solved)
    },
    chat: {
      memory: {
        ...base.chat.memory,
        trust: Number.isFinite(m.trust) ? Math.max(0, Math.min(100, m.trust)) : base.chat.memory.trust,
        concerns: Array.isArray(m.concerns) ? m.concerns.filter((id) => CONCERNS.some((k) => k.id === id)) : [],
        turn: Number(m.turn) || 0,
        listenBonus: Number(m.listenBonus) || 0,
        agreed: Boolean(m.agreed)
      },
      // Chat text is never restored (it is no longer saved; see toStoredBangkok).
      messages: base.chat.messages
    },
    // An earlier version saved the chat: flag it so the activity re-saves
    // straight away and the stored copy is overwritten with an empty list.
    hadSavedChat: Array.isArray(c.messages) && c.messages.some((x) => x && x.from === 'me'),
    shelter: { choice: SHELTERS.some((s) => s.id === sh.choice) ? sh.choice : null, confirmed: Boolean(sh.confirmed) },
    physics: {
      values: p.values && typeof p.values === 'object' ? p.values : {},
      ok: p.ok && typeof p.ok === 'object' ? p.ok : {},
      wrong: Number(p.wrong) || 0,
      solved: Boolean(p.solved)
    },
    score: Number(stored.score) || 0,
    completed: Boolean(stored.completed),
    submitted: Boolean(stored.submitted),
    updatedAt: stored.updatedAt || null
  };
}

/**
 * What is saved, locally and to Firestore. The learner's chat with Somchai is
 * left out (privacy: activityProgress is readable more widely on live than we
 * want). Saving `messages: []` also overwrites any chat stored by an earlier
 * version, because a merge write replaces arrays. Trust and the worries
 * checklist are kept, so Somchai still "remembers" what was covered.
 */
export function toStoredBangkok(state) {
  const { hadSavedChat, ...rest } = state; // eslint-disable-line no-unused-vars
  return { ...rest, chat: { memory: state.chat.memory, messages: [] } };
}

const stageDone = (s) => ({
  decode: s.binary.solved,
  somchai: s.chat.memory.agreed,
  shelter: s.shelter.confirmed,
  surge: s.physics.solved,
  debrief: s.submitted
});

const mmss = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

// ---------------------------------------------------------------------------
// Stage 1: decode
// ---------------------------------------------------------------------------
function DecodeStage({ state, update, onNext }) {
  const [sel, setSel] = useState(0);
  const [lit, setLit] = useState(() => BYTES.map(() => Array(8).fill(false)));
  const [feedback, setFeedback] = useState({});
  const seenWrong = useRef(new Set());
  const { letters, solved } = state.binary;
  const sum = lit[sel].reduce((s, on, k) => s + (on ? PLACE_VALUES[k] : 0), 0);

  const toggle = (k) => setLit((all) => all.map((row, r) => (r === sel ? row.map((v, c) => (c === k ? !v : v)) : row)));

  const setLetter = (i, v) => {
    const ch = v.slice(-1).toUpperCase();
    const ok = checkLetter(i, ch);
    const fb = ok ? null : letterFeedback(i, ch);
    setFeedback((f) => ({ ...f, [i]: fb }));
    const key = `${i}:${ch}`;
    const wrongNow = ch && !ok && !seenWrong.current.has(key);
    if (wrongNow) seenWrong.current.add(key);
    update((s) => {
      const next = [...s.binary.letters];
      next[i] = ch;
      const all = next.every((l, k) => checkLetter(k, l));
      return { ...s, startedAt: s.startedAt || Date.now(), binary: { letters: next, wrong: s.binary.wrong + (wrongNow ? 1 : 0), solved: s.binary.solved || all } };
    });
    if (ok && i < 4) setSel(i + 1);
  };

  return (
    <div className="bkk-two">
      <section className="bkk-card">
        <h3>🛰️ Sentinel-9 alert, 40 bits</h3>
        <p className="bkk-muted">Each group of 8 bits is one letter in ASCII. Pick a byte, light up its 1 bits on the workbench to add the place values, then look the number up in the code table.</p>
        <div className="bkk-bytes" role="tablist" aria-label="Bytes">
          {BYTES.map((b, i) => (
            <button key={i} type="button" role="tab" aria-selected={sel === i}
              className={`bkk-byte${sel === i ? ' is-sel' : ''}${checkLetter(i, letters[i]) ? ' is-ok' : ''}`} onClick={() => setSel(i)}>
              <code>{b}</code>
              <span className="bkk-byte-letter">{checkLetter(i, letters[i]) ? letters[i] : '?'}</span>
            </button>
          ))}
        </div>

        <div className="bkk-bench" aria-label={`Workbench for byte ${sel + 1}`}>
          <div className="bkk-bits">
            {BYTES[sel].split('').map((bit, k) => (
              <button key={k} type="button" className={`bkk-bit${lit[sel][k] ? ' is-lit' : ''}`} onClick={() => toggle(k)} aria-pressed={lit[sel][k]}
                aria-label={`Bit ${bit}, place value ${PLACE_VALUES[k]}`}>
                <span className="bkk-bit-v">{bit}</span>
                <span className="bkk-bit-p">{PLACE_VALUES[k]}</span>
              </button>
            ))}
          </div>
          <div className="bkk-sum">Sum of lit place values: <strong>{sum}</strong></div>
        </div>

        <label className="bkk-letter-in">
          Letter for byte {sel + 1}
          <input type="text" maxLength={2} value={letters[sel]} onChange={(e) => setLetter(sel, e.target.value)} aria-label={`Letter for byte ${sel + 1}`} />
        </label>
        {feedback[sel] && <p className="bkk-warn" role="status">{feedback[sel]}</p>}
        {solved && (
          <div className="bkk-ok-banner" role="status">
            <strong>Decoded: {SECRET_WORD}</strong>
            <span>A storm alert. Somchai's village is on the coast, and he will not leave easily.</span>
            <button type="button" className="bkk-btn" onClick={onNext}>Go to Somchai →</button>
          </div>
        )}
      </section>
      <section className="bkk-card">
        <h3>🔤 Code table</h3>
        <p className="bkk-muted bkk-small">Capital letters in ASCII start at 65.</p>
        <div className="bkk-codes">
          {LETTER_CODES.map((c) => <span key={c.letter}><b>{c.letter}</b>{c.code}</span>)}
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stage 2: Somchai
// ---------------------------------------------------------------------------
const STARTERS = ['I understand that…', 'The satellite shows…', 'Your house is…', 'There is a shelter…', 'For your boat…', 'What worries you most?'];

function SomchaiStage({ state, update, onNext }) {
  const { memory, messages } = state.chat;
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState(null);
  const logRef = useRef(null);
  const inputRef = useRef(null);
  const mood = moodFor(memory.trust);
  const live = liveAvailable();

  useEffect(() => { const el = logRef.current; if (el) el.scrollTop = el.scrollHeight; }, [messages.length, busy]);

  const send = async (e) => {
    e?.preventDefault();
    const msg = text.trim();
    if (!msg || busy) return;
    setText('');
    const result = converse(memory, msg);
    const history = [...messages, { from: 'me', text: msg }];
    update((s) => ({ ...s, startedAt: s.startedAt || Date.now(), chat: { memory: result.memory, messages: history.slice(-40) } }));
    setBusy(true);
    let reply = result.reply;
    let isLive = false;
    if (live && !result.justAgreed) {
      const lr = await askLiveSomchai(msg, history);
      if (lr) { reply = lr; isLive = true; }
    }
    setBusy(false);
    setLast(result.assessment);
    update((s) => ({ ...s, chat: { ...s.chat, messages: [...s.chat.messages, { from: 'somchai', text: reply, live: isLive }].slice(-40) } }));
  };

  const delta = last ? last.delta : 0;

  return (
    <div className="bkk-two bkk-chat-layout">
      <section className="bkk-card bkk-chat">
        <div className="bkk-bulletin">📡 <strong>LIVE:</strong> Storm Nai is {STORM.distanceKm} km away at {STORM.speedKmh} km/h. Surge {STORM.surgeM} m + tide {STORM.tideM} m = {PEAK_WATER_M} m rise. Alert issued {STORM.elapsedH} h ago.</div>
        <div className="bkk-somchai">
          <div className={`bkk-face mood-${mood.id}`} aria-hidden="true">{mood.face}</div>
          <div className="bkk-somchai-meta">
            <strong>Somchai Seenoi</strong>
            <span className="bkk-muted bkk-small">58, fisherman, Samut Sakhon · {mood.label}{live ? ' · live voice' : ''}</span>
            <div className="bkk-trust" aria-label={`Trust ${memory.trust} of 100`}>
              <span className="bkk-trust-fill" style={{ width: `${memory.trust}%` }} />
              <span className="bkk-trust-goal" style={{ left: `${AGREE_TRUST}%` }} title="He agrees at 70 trust" />
            </div>
            <span className="bkk-small">Trust {memory.trust}/100{last && delta !== 0 ? <b className={delta > 0 ? 'up' : 'down'}> {delta > 0 ? `+${delta}` : delta}</b> : null}</span>
          </div>
        </div>
        <p className="bkk-muted bkk-small bkk-privacy">🔒 This chat is not saved. {memory.turn > 0 && messages.length <= 1 ? 'Your earlier messages are gone, but Somchai remembers what you covered.' : 'If you leave, Somchai still remembers what you covered.'}</p>
        <div className="bkk-log" ref={logRef} aria-live="polite">
          {messages.map((m, k) => (
            <div key={k} className={`bkk-msg ${m.from}`}>
              {m.from === 'somchai' && <span className="bkk-msg-who">Somchai</span>}
              <p>{m.text}</p>
            </div>
          ))}
          {busy && <div className="bkk-msg somchai is-typing"><span className="bkk-msg-who">Somchai</span><p><span className="bkk-dots"><i /><i /><i /></span></p></div>}
        </div>
        {!memory.agreed && (
          <div className="bkk-starters" aria-label="Sentence starters">
            {STARTERS.map((st) => <button key={st} type="button" onClick={() => { setText((t) => (t ? `${t} ${st}` : st).replace('…', ' ')); inputRef.current?.focus(); }}>{st}</button>)}
          </div>
        )}
        <form className="bkk-send" onSubmit={send}>
          <input ref={inputRef} type="text" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder="Talk to Somchai in your own words…" aria-label="Message to Somchai" disabled={busy} />
          <button type="submit" className="bkk-btn" disabled={!text.trim() || busy}>Send</button>
        </form>
        {last && (last.flags.rude || last.flags.wrongFacts.length > 0 || last.flags.short) && (
          <p className="bkk-warn bkk-small" role="status">
            {last.flags.rude ? 'Ordering or insulting him lowers his trust. Try respect and evidence.'
              : last.flags.wrongFacts.length ? `Check your numbers: ${last.flags.wrongFacts.join(', ')} is not in the storm data.`
                : 'Short replies do not convince him. Give him a reason.'}
          </p>
        )}
      </section>

      <section className="bkk-card">
        <h3>🎯 What Somchai needs to hear</h3>
        <p className="bkk-muted bkk-small">He agrees to go when trust reaches {AGREE_TRUST} and you have covered at least 4 of his worries, including a safe shelter. Saying the same thing twice does not help.</p>
        <ul className="bkk-concerns">
          {CONCERNS.map((c) => {
            const done = memory.concerns.includes(c.id);
            return <li key={c.id} className={done ? 'is-done' : ''}><span aria-hidden="true">{done ? '✅' : c.icon}</span>{c.label}</li>;
          })}
        </ul>
        <details className="bkk-tips">
          <summary>Need help with the facts?</summary>
          <ul className="bkk-small">
            <li>Storm: {STORM.distanceKm} km away, {STORM.speedKmh} km/h, about 4 hours to the peak.</li>
            <li>Water: {STORM.surgeM} m surge + {STORM.tideM} m tide = {PEAK_WATER_M} m. His floor is at {HOUSE_FLOOR_M} m.</li>
            <li>Shelter: Bangkhunthian, refuge floor 3.2 m up on 2.0 m ground.</li>
          </ul>
        </details>
        {memory.agreed && (
          <div className="bkk-ok-banner" role="status">
            <strong>Somchai agreed to evacuate</strong>
            <span>Trust {memory.trust}. Now pick the shelter that really keeps the village dry.</span>
            <button type="button" className="bkk-btn" onClick={onNext}>Open the flood map →</button>
          </div>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stage 3: shelter map
// ---------------------------------------------------------------------------
const MAP_W = 820; const MAP_H = 400; const COAST_Y = 360; const TOP_M = 6;
const yForM = (m) => COAST_Y - (m / TOP_M) * (COAST_Y - 30);
const wave = (y, amp = 8, phase = 0) => {
  let d = `M0 ${y}`;
  for (let x = 0; x <= MAP_W; x += 41) d += ` Q${x + 20} ${y + Math.sin((x + phase) / 70) * amp} ${x + 41} ${y + Math.sin((x + 41 + phase) / 90) * amp * 0.6}`;
  return d;
};

function ShelterStage({ state, update, onNext }) {
  const [level, setLevel] = useState(0);
  const [playing, setPlaying] = useState(false);
  const { choice, confirmed } = state.shelter;
  const sel = SHELTERS.find((s) => s.id === choice) || null;
  const raf = useRef(0);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const play = () => {
    cancelAnimationFrame(raf.current);
    setPlaying(true);
    const start = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - start) / 4500);
      setLevel(+(PEAK_WATER_M * (1 - Math.pow(1 - k, 2))).toFixed(2));
      if (k < 1) raf.current = requestAnimationFrame(step); else setPlaying(false);
    };
    raf.current = requestAnimationFrame(step);
  };

  const pick = (id) => { if (!confirmed) update((s) => ({ ...s, startedAt: s.startedAt || Date.now(), shelter: { ...s.shelter, choice: id } })); };
  const confirm = () => { if (sel) update((s) => ({ ...s, shelter: { ...s.shelter, confirmed: true } })); };
  const waterY = yForM(level);
  const verdict = sel ? shelterVerdict(sel) : null;

  return (
    <div className="bkk-map-layout">
      <section className="bkk-card bkk-map-card">
        <div className="bkk-map-head">
          <h3>🗺️ Flood map: Samut Sakhon coast</h3>
          <div className="bkk-level">
            <label htmlFor="bkk-water">Water level <strong>{level.toFixed(1)} m</strong></label>
            <input id="bkk-water" type="range" min="0" max="5" step="0.1" value={level} onChange={(e) => { cancelAnimationFrame(raf.current); setPlaying(false); setLevel(Number(e.target.value)); }} />
            <button type="button" className="bkk-btn ghost" onClick={play} disabled={playing}>🌊 Play the surge</button>
          </div>
        </div>
        <svg className="bkk-map" viewBox={`0 0 ${MAP_W} ${MAP_H}`} role="img" aria-label={`Elevation map with water at ${level.toFixed(1)} metres`}>
          <defs>
            <linearGradient id="bkk-land" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#4d7c4f" /><stop offset="0.55" stopColor="#7c8f4a" /><stop offset="1" stopColor="#c2b280" />
            </linearGradient>
            <linearGradient id="bkk-sea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#38bdf8" stopOpacity="0.85" /><stop offset="1" stopColor="#0c4a6e" stopOpacity="0.95" />
            </linearGradient>
          </defs>
          <rect width={MAP_W} height={MAP_H} fill="url(#bkk-land)" />
          {[1, 2, 3, 4, 5].map((m) => (
            <g key={m}>
              <path d={wave(yForM(m), 6, m * 40)} fill="none" stroke="rgba(15,23,42,0.35)" strokeDasharray="4 4" />
              <text x="8" y={yForM(m) - 4} fontSize="11" fill="#0f172a" opacity="0.7">{m} m</text>
            </g>
          ))}
          {/* Tha Chin river */}
          <path d="M600 0 C 620 90, 590 160, 640 230 S 650 330, 630 400" fill="none" stroke="#38bdf8" strokeWidth="10" opacity="0.8" />
          {/* roads from the village */}
          {SHELTERS.map((s) => (
            <path key={s.id} d={`M${VILLAGE.x} ${VILLAGE.y} Q ${(VILLAGE.x + s.x) / 2} ${(VILLAGE.y + yForM(s.groundM)) / 2 - 30} ${s.x} ${yForM(s.groundM)}`}
              fill="none" stroke={choice === s.id ? '#fde047' : 'rgba(30,41,59,0.55)'} strokeWidth={choice === s.id ? 4 : 2} strokeDasharray={s.access <= 2 ? '6 5' : 'none'} />
          ))}
          {/* the water */}
          <path d={`${wave(waterY, 5, level * 90)} L${MAP_W} ${MAP_H} L0 ${MAP_H} Z`} fill="url(#bkk-sea)" opacity={level > 0 ? 0.88 : 0} />
          <path d={`${wave(COAST_Y, 4)} L${MAP_W} ${MAP_H} L0 ${MAP_H} Z`} fill="#0c4a6e" />
          <text x={MAP_W - 150} y={MAP_H - 12} fontSize="13" fill="#bae6fd">Gulf of Thailand</text>
          {/* village */}
          <g transform={`translate(${VILLAGE.x} ${VILLAGE.y})`}>
            <rect x="-14" y="-14" width="28" height="18" fill={level > HOUSE_FLOOR_M ? '#ef4444' : '#f59e0b'} stroke="#0f172a" />
            <path d="M-17 -14 L0 -27 L17 -14 Z" fill="#7c2d12" stroke="#0f172a" />
            <text y="20" textAnchor="middle" fontSize="11" fill="#0f172a" fontWeight="700">{VILLAGE.label}</text>
          </g>
          {/* shelters with their refuge height drawn as a tower */}
          {SHELTERS.map((s) => {
            const st = shelterStats(s, level);
            const gy = yForM(s.groundM); const ry = yForM(s.groundM + s.floorM);
            return (
              <g key={s.id} className="bkk-pin" transform={`translate(${s.x} 0)`} onClick={() => pick(s.id)} role="button" tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(s.id); } }}
                aria-label={`${s.name}: ${st.wet ? 'flooded' : 'dry'} at ${level.toFixed(1)} m`} aria-pressed={choice === s.id}>
                <rect x="-6" y={ry} width="12" height={Math.max(2, gy - ry)} fill="rgba(15,23,42,0.55)" />
                <circle cx="0" cy={ry} r={choice === s.id ? 17 : 14} fill={st.wet ? '#ef4444' : '#22c55e'} stroke={choice === s.id ? '#fde047' : '#0f172a'} strokeWidth="3" />
                <text x="0" y={ry + 5} textAnchor="middle" fontSize="14" fontWeight="900" fill="#0f172a">{s.id}</text>
              </g>
            );
          })}
        </svg>
        <p className="bkk-small bkk-muted">Dots sit at each shelter's refuge floor: ground height plus the raised floor. Red means flooded at this water level. Dashed roads are slow. Peak water: {PEAK_WATER_M} m. Safety margin wanted: {FREEBOARD_M} m.</p>
      </section>

      <section className="bkk-card">
        <h3>🛡️ Shelters</h3>
        <div className="bkk-shelters">
          {SHELTERS.map((s) => (
            <button key={s.id} type="button" className={`bkk-shelter${choice === s.id ? ' is-sel' : ''}`} onClick={() => pick(s.id)} disabled={confirmed && choice !== s.id}>
              <b>{s.id}</b>
              <span><strong>{s.name}</strong><small>Ground {s.groundM} m · floor +{s.floorM} m · {s.km} km · {s.capacity} people · road {'★'.repeat(s.access)}</small></span>
            </button>
          ))}
        </div>
        {sel && !confirmed && (
          <div className="bkk-pick">
            <p className="bkk-small">{sel.note} The village has {VILLAGE_POP} people. Test it with the water slider before you commit.</p>
            <button type="button" className="bkk-btn" onClick={confirm}>Confirm {sel.name}</button>
          </div>
        )}
        {confirmed && verdict && (
          <div className={`bkk-verdict ${verdict.wet ? 'bad' : verdict.safe && verdict.fits ? 'good' : 'meh'}`} role="status">
            <strong>{sel.name}: {verdict.score}/100</strong>
            <ul>{verdict.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            {sel.id !== BEST_SHELTER.id && <p className="bkk-small">The strongest choice was {BEST_SHELTER.id}, {BEST_SHELTER.name}: dry with a margin, room for everyone and a quick road.</p>}
            <button type="button" className="bkk-btn" onClick={onNext}>Time the surge →</button>
          </div>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stage 4: surge timeline
// ---------------------------------------------------------------------------
function SurgeStage({ state, update, onNext }) {
  const [hours, setHours] = useState(STORM.elapsedH);
  const [fb, setFb] = useState({});
  const { values, ok, solved } = state.physics;
  const st = stormAt(hours);
  const total = STORM.distanceKm / STORM.speedKmh;

  const check = (id) => {
    const r = checkStep(id, values[id], values);
    setFb((f) => ({ ...f, [id]: r.feedback }));
    update((s) => {
      const okNext = { ...s.physics.ok, [id]: r.ok };
      const all = PHYSICS_STEPS.every((p) => okNext[p.id]);
      return {
        ...s, startedAt: s.startedAt || Date.now(),
        physics: { ...s.physics, ok: okNext, wrong: s.physics.wrong + (r.ok ? 0 : 1), solved: s.physics.solved || all },
        finishedAt: s.finishedAt || (all ? Date.now() : null)
      };
    });
  };
  const setVal = (id, v) => update((s) => ({ ...s, physics: { ...s.physics, values: { ...s.physics.values, [id]: v } } }));
  const firstOpen = PHYSICS_STEPS.findIndex((p) => !ok[p.id]);

  return (
    <div className="bkk-two">
      <section className="bkk-card">
        <h3>🌀 Storm track</h3>
        <p className="bkk-muted bkk-small">Drag the clock to see where Storm Nai is and how high the water gets. The alert went out at hour 0; now is hour {STORM.elapsedH}.</p>
        <div className="bkk-track" aria-hidden="true">
          <span className="bkk-coast">🏘️ Coast</span>
          <span className="bkk-storm" style={{ left: `${8 + (st.km / STORM.distanceKm) * 84}%` }}>🌀</span>
          <span className="bkk-track-km">{Math.round(st.km)} km</span>
        </div>
        <div className="bkk-gauge-row">
          <div className="bkk-gauge" aria-label={`Water ${st.water} metres`}>
            <span className="bkk-gauge-fill" style={{ height: `${(st.water / 5) * 100}%` }} />
            <span className="bkk-gauge-house" style={{ bottom: `${(HOUSE_FLOOR_M / 5) * 100}%` }}>🏠 {HOUSE_FLOOR_M} m</span>
          </div>
          <div className="bkk-clock">
            <label htmlFor="bkk-hours">Hours after the alert: <strong>{hours.toFixed(1)} h</strong>{Math.abs(hours - STORM.elapsedH) < 0.05 ? ' (now)' : ''}</label>
            <input id="bkk-hours" type="range" min="0" max={total} step="0.1" value={hours} onChange={(e) => setHours(Number(e.target.value))} />
            <p className="bkk-small">Water rise: <strong>{st.water} m</strong> · storm {Math.round(st.km)} km away</p>
            {solved && <p className="bkk-small bkk-good">Peak at hour {st.peakH}: {(st.peakH - STORM.elapsedH) * 60} minutes from now.</p>}
          </div>
        </div>
      </section>

      <section className="bkk-card">
        <h3>🧮 When does the peak hit?</h3>
        <p className="bkk-muted bkk-small">Emergency Operations needs minutes, not guesses. Each step is checked on its own, so you know exactly where a slip happened.</p>
        <ol className="bkk-steps">
          {PHYSICS_STEPS.map((p, k) => {
            const open = k <= (firstOpen < 0 ? PHYSICS_STEPS.length : firstOpen);
            return (
              <li key={p.id} className={ok[p.id] ? 'is-ok' : open ? '' : 'is-locked'}>
                <label htmlFor={`bkk-step-${p.id}`}>{p.label}</label>
                <div className="bkk-step-row">
                  <input id={`bkk-step-${p.id}`} type="number" inputMode="decimal" value={values[p.id] ?? ''} disabled={!open || ok[p.id]}
                    onChange={(e) => setVal(p.id, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') check(p.id); }} />
                  <span className="bkk-small">{p.unit}</span>
                  {!ok[p.id] && open && <button type="button" className="bkk-btn ghost" onClick={() => check(p.id)}>Check</button>}
                  {ok[p.id] && <span className="bkk-good">✓</span>}
                </div>
                {fb[p.id] && !ok[p.id] && <p className="bkk-warn bkk-small">{fb[p.id]}</p>}
              </li>
            );
          })}
        </ol>
        {solved && (
          <div className="bkk-ok-banner" role="status">
            <strong>Peak surge in {PHYSICS_STEPS[3].answer} minutes</strong>
            <span>Somchai and the village are on the road with time to spare.</span>
            <button type="button" className="bkk-btn" onClick={onNext}>See your debrief →</button>
          </div>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stage 5: debrief and leaderboard
// ---------------------------------------------------------------------------
function Debrief({ uid, state, update, score, seconds }) {
  const [rows, setRows] = useState(null);
  const [name, setName] = useState('');
  const [status, setStatus] = useState('');
  const load = async () => {
    try {
      const snap = await getDocs(collection(db, 'bangkok_bunker_leaderboard'));
      const list = [];
      snap.forEach?.((d) => list.push({ id: d.id, ...d.data() }));
      setRows(list.sort((a, b) => (b.totalScore || 0) - (a.totalScore || 0) || (a.timeTakenSeconds || 0) - (b.timeTakenSeconds || 0)).slice(0, 10));
    } catch {
      setRows([]);
    }
  };
  useEffect(() => { load(); }, []);

  const publish = async () => {
    if (!uid || !name.trim()) { setStatus('Add your activist name first.'); return; }
    setStatus('Publishing…');
    try {
      await addDoc(collection(db, 'bangkok_bunker_leaderboard'), {
        userId: uid,
        studentName: name.trim().slice(0, 30),
        difficulty: 'standard',
        totalScore: score.total,
        bunkerChoice: state.shelter.choice || '',
        somchaiTrust: state.chat.memory.trust,
        stage4Score: score.physics,
        timeTakenSeconds: Math.round(seconds),
        timeFormatted: mmss(seconds),
        createdAt: serverTimestamp()
      });
      update((s) => ({ ...s, submitted: true }));
      setStatus('Published! 🏆');
      load();
    } catch (err) {
      setStatus(`Could not publish: ${err?.message || 'try again'}`);
    }
  };

  const parts = [
    ['🛰️ Decode', score.binary, 50], ['🗣️ Somchai', score.chat, 150], ['🗺️ Shelter', score.shelter, 150],
    ['⏱️ Surge maths', score.physics, 150], ['⚡ Speed bonus', score.speed, 50]
  ];
  return (
    <div className="bkk-two">
      <section className="bkk-card">
        <h3>🏆 Mission debrief</h3>
        <div className="bkk-total"><strong>{score.total}</strong><span>/ {score.max}</span></div>
        <div className="bkk-parts">
          {parts.map(([label, v, max]) => (
            <div key={label} className="bkk-part">
              <span>{label}</span>
              <span className="bkk-part-bar"><span style={{ width: `${(v / max) * 100}%` }} /></span>
              <b>{v}</b>
            </div>
          ))}
        </div>
        <p className="bkk-small bkk-muted">Time: {mmss(seconds)} · Somchai's trust: {state.chat.memory.trust} · Shelter: {state.shelter.choice || '–'}</p>
        <div className="bkk-publish">
          <input type="text" maxLength={30} placeholder="Activist name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Activist name" disabled={state.submitted} />
          <button type="button" className="bkk-btn" onClick={publish} disabled={state.submitted}>{state.submitted ? 'Published' : 'Publish score'}</button>
        </div>
        {status && <p className="bkk-small" role="status">{status}</p>}
      </section>
      <section className="bkk-card">
        <h3>📋 Coastal leaderboard</h3>
        {rows === null ? <p className="bkk-muted">Loading…</p> : rows.length === 0 ? <p className="bkk-muted">No scores yet. Be the first.</p> : (
          <table className="bkk-table">
            <thead><tr><th>#</th><th>Name</th><th>Score</th><th>Shelter</th><th>Time</th></tr></thead>
            <tbody>
              {rows.map((r, k) => (
                <tr key={r.id}>
                  <td>{['🥇', '🥈', '🥉'][k] || k + 1}</td>
                  <td>{String(r.studentName || 'Anonymous').slice(0, 30)}</td>
                  <td>{r.totalScore || 0}</td>
                  <td>{String(r.bunkerChoice || '–').slice(0, 2)}</td>
                  <td>{r.timeFormatted || '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
export function BangkokCoastal({ uid }) {
  const { state, update, syncState } = useActivityProgress(uid, { docId: DOC_ID, emptyState: emptyBangkok, hydrate: hydrateBangkok, toStored: toStoredBangkok, label: 'Bangkok' });
  const [now, setNow] = useState(() => Date.now());
  const done = stageDone(state);
  const idx = STAGES.findIndex((s) => s.id === state.stage);
  const running = state.startedAt && !state.finishedAt;
  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);
  const seconds = state.startedAt ? Math.max(0, ((state.finishedAt || now) - state.startedAt) / 1000) : 0;

  const score = useMemo(() => scoreRun({
    binaryWrong: state.binary.wrong,
    trust: state.chat.memory.trust,
    concerns: state.chat.memory.concerns,
    shelterId: state.shelter.confirmed ? state.shelter.choice : null,
    physicsWrong: state.physics.wrong,
    physicsDone: state.physics.solved,
    seconds: state.finishedAt ? seconds : null
  }), [state, seconds]);

  // Clear a chat saved by an earlier version (privacy), on the first visit.
  useEffect(() => {
    if (state.hadSavedChat) update((s) => ({ ...s, hadSavedChat: false }));
  }, [state.hadSavedChat]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the score and completion on the saved record so coaches can see them.
  useEffect(() => {
    const completed = done.decode && done.somchai && done.shelter && done.surge;
    if (completed && (state.score !== score.total || !state.completed)) update((s) => ({ ...s, score: score.total, completed: true }));
  }, [done.decode, done.somchai, done.shelter, done.surge, score.total]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (id) => update((s) => ({ ...s, stage: id }));
  const next = () => go(STAGES[Math.min(STAGES.length - 1, idx + 1)].id);
  const unlocked = (k) => k === 0 || STAGES.slice(0, k).every((s) => done[s.id]);

  return (
    <div className="bkk container">
      <div className="bkk-hero">
        <div>
          <p className="bkk-kicker">Activity 4 · Maths + science + people skills</p>
          <h2>Bangkok Coastal Emergency</h2>
          <p>Storm Nai is coming. Decode the alert, win a fisherman's trust, find a shelter that stays dry and time the surge, before the water does.</p>
        </div>
        <div className="bkk-clockface" aria-label={`Time ${mmss(seconds)}`}>
          <strong>{mmss(seconds)}</strong>
          <small>{state.startedAt ? (state.finishedAt ? 'finished' : 'under 15:00 = speed bonus') : 'clock starts on your first answer'}</small>
          {SYNC_LABEL[syncState] && <small className="bkk-sync">{SYNC_LABEL[syncState]}</small>}
        </div>
      </div>

      <nav className="bkk-stages" aria-label="Stages">
        {STAGES.map((s, k) => (
          <button key={s.id} type="button" className={`bkk-stage${s.id === state.stage ? ' is-active' : ''}${done[s.id] ? ' is-done' : ''}`}
            disabled={!unlocked(k)} aria-current={s.id === state.stage ? 'step' : undefined} onClick={() => go(s.id)}>
            <span className="bkk-stage-n">{done[s.id] ? '✓ ' : unlocked(k) ? '' : '🔒 '}Step {k + 1}</span>
            <span className="bkk-stage-t">{s.icon} {s.t}</span>
          </button>
        ))}
      </nav>

      {state.stage === 'decode' && <DecodeStage state={state} update={update} onNext={next} />}
      {state.stage === 'somchai' && <SomchaiStage state={state} update={update} onNext={next} />}
      {state.stage === 'shelter' && <ShelterStage state={state} update={update} onNext={next} />}
      {state.stage === 'surge' && <SurgeStage state={state} update={update} onNext={next} />}
      {state.stage === 'debrief' && <Debrief uid={uid} state={state} update={update} score={score} seconds={seconds} />}
    </div>
  );
}

export default BangkokCoastal;
