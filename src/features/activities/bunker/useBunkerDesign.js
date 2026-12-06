/**
 * Saved state for Bunker Survival, the same two layers as the Urban Heat designer:
 *   localStorage - every change, so a refresh never loses a build.
 *   Firestore    - users/{uid}/activityProgress/bunker, debounced. That path is
 *                  owner-writable and coach-readable under the existing rules,
 *                  so no rules change is needed.
 *
 * Opening the activity never writes: only a learner's change does.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { db, doc, getDoc, setDoc } from '../../../firebase.js';
import { HAZARDS, HULLS, emptyGrid, isValidGrid } from './bunkerModel.js';

export const DOC_ID = 'bunker';
const STAGES = ['mission', 'build', 'simulate', 'debrief'];
const localKey = (uid) => `hearisland.bunker.v1:${uid || 'signed-out'}`;
const CLOUD_DEBOUNCE_MS = 2500;
const LOCAL_DEBOUNCE_MS = 400;

export function emptyState() {
  return { version: 1, stage: 'mission', hazardId: '', hullId: '', grid: emptyGrid(), bunkerName: '', runs: [], updatedAt: null };
}

export function hydrate(stored) {
  const base = emptyState();
  if (!stored || typeof stored !== 'object') return base;
  return {
    ...base,
    stage: STAGES.includes(stored.stage) ? stored.stage : base.stage,
    hazardId: HAZARDS[stored.hazardId] ? stored.hazardId : '',
    hullId: HULLS[stored.hullId] ? stored.hullId : '',
    grid: isValidGrid(stored.grid) ? stored.grid : base.grid,
    bunkerName: typeof stored.bunkerName === 'string' ? stored.bunkerName.slice(0, 40) : '',
    runs: Array.isArray(stored.runs) ? stored.runs.filter((r) => r && typeof r === 'object').slice(-10) : [],
    updatedAt: stored.updatedAt || null
  };
}

function readLocal(uid) {
  try {
    const raw = localStorage.getItem(localKey(uid));
    return raw ? hydrate(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function writeLocal(uid, state) {
  try { localStorage.setItem(localKey(uid), JSON.stringify(state)); } catch { /* quota or private mode */ }
}

export function useBunkerDesign(uid) {
  const [state, setState] = useState(() => readLocal(uid) || emptyState());
  const [syncState, setSyncState] = useState('idle');
  const localTimer = useRef(null);
  const cloudTimer = useRef(null);
  const loadedFor = useRef(null);
  const dirty = useRef(false);

  useEffect(() => {
    if (!uid || loadedFor.current === uid) return undefined;
    loadedFor.current = uid;
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'users', `${uid}/activityProgress/${DOC_ID}`));
        const exists = typeof snap?.exists === 'function' ? snap.exists() : snap?.exists;
        if (cancelled || !exists) return;
        const remote = hydrate(snap.data());
        const local = readLocal(uid);
        if (!local || (remote.updatedAt || 0) > (local.updatedAt || 0)) {
          setState(remote);
          writeLocal(uid, remote);
        }
      } catch (err) {
        console.warn('[Bunker] Could not load saved design:', err?.message);
        setSyncState('local-only');
      }
    })();
    return () => { cancelled = true; };
  }, [uid]);

  useEffect(() => {
    if (!dirty.current) return undefined;
    clearTimeout(localTimer.current);
    localTimer.current = setTimeout(() => writeLocal(uid, state), LOCAL_DEBOUNCE_MS);
    if (!uid) return () => clearTimeout(localTimer.current);
    clearTimeout(cloudTimer.current);
    cloudTimer.current = setTimeout(async () => {
      setSyncState('saving');
      try {
        await setDoc(doc(db, 'users', `${uid}/activityProgress/${DOC_ID}`), { ...state, activityId: DOC_ID, updatedAt: Date.now() }, { merge: true });
        setSyncState('saved');
      } catch (err) {
        console.warn('[Bunker] Cloud save failed, keeping local copy:', err?.message);
        setSyncState('local-only');
      }
    }, CLOUD_DEBOUNCE_MS);
    return () => { clearTimeout(localTimer.current); clearTimeout(cloudTimer.current); };
  }, [state, uid]);

  const update = useCallback((fn) => {
    dirty.current = true;
    setState((s) => ({ ...fn(s), updatedAt: Date.now() }));
  }, []);

  const set = useCallback((changes) => update((s) => ({ ...s, ...changes })), [update]);
  const setCell = useCallback((index, moduleId) => update((s) => {
    const grid = [...s.grid];
    grid[index] = moduleId;
    return { ...s, grid };
  }), [update]);

  return { state, set, setCell, update, syncState };
}
