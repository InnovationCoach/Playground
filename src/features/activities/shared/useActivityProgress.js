/**
 * Saved progress for a React activity, in two layers (the same as Bunker and
 * Urban Heat):
 *   localStorage - every change, so a refresh never loses work.
 *   Firestore    - users/{uid}/activityProgress/{docId}, debounced. That path
 *                  is owner-writable and coach-readable under the existing
 *                  rules, so no rules change is needed.
 *
 * Opening an activity never writes: only a learner's change does.
 *
 * `toStored(state)` picks what is saved, in both layers. Anything it leaves
 * out lives only on screen for the session.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { db, doc, getDoc, setDoc } from '../../../firebase.js';

const CLOUD_DEBOUNCE_MS = 2500;
const LOCAL_DEBOUNCE_MS = 400;

export function useActivityProgress(uid, { docId, version = 1, emptyState, hydrate, toStored = (s) => s, label = docId }) {
  const localKey = `hearisland.${docId}.v${version}:${uid || 'signed-out'}`;
  const readLocal = () => {
    try {
      const raw = localStorage.getItem(localKey);
      return raw ? hydrate(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  };
  const writeLocal = (s) => { try { localStorage.setItem(localKey, JSON.stringify(toStored(s))); } catch { /* quota or private mode */ } };

  const [state, setState] = useState(() => readLocal() || emptyState());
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
        const snap = await getDoc(doc(db, 'users', `${uid}/activityProgress/${docId}`));
        const exists = typeof snap?.exists === 'function' ? snap.exists() : snap?.exists;
        if (cancelled || !exists) return;
        const remote = hydrate(snap.data());
        const local = readLocal();
        if (!local || (remote.updatedAt || 0) > (local.updatedAt || 0)) {
          setState(remote);
          writeLocal(remote);
        }
      } catch (err) {
        console.warn(`[${label}] Could not load saved progress:`, err?.message);
        setSyncState('local-only');
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  useEffect(() => {
    if (!dirty.current) return undefined;
    clearTimeout(localTimer.current);
    localTimer.current = setTimeout(() => writeLocal(state), LOCAL_DEBOUNCE_MS);
    if (!uid) return () => clearTimeout(localTimer.current);
    clearTimeout(cloudTimer.current);
    cloudTimer.current = setTimeout(async () => {
      setSyncState('saving');
      try {
        await setDoc(doc(db, 'users', `${uid}/activityProgress/${docId}`), { ...toStored(state), activityId: docId, updatedAt: Date.now() }, { merge: true });
        setSyncState('saved');
      } catch (err) {
        console.warn(`[${label}] Cloud save failed, keeping local copy:`, err?.message);
        setSyncState('local-only');
      }
    }, CLOUD_DEBOUNCE_MS);
    return () => { clearTimeout(localTimer.current); clearTimeout(cloudTimer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, uid]);

  const update = useCallback((fn) => {
    dirty.current = true;
    setState((s) => ({ ...fn(s), updatedAt: Date.now() }));
  }, []);
  const set = useCallback((changes) => update((s) => ({ ...s, ...changes })), [update]);

  return { state, set, update, syncState };
}

export const SYNC_LABEL = { idle: '', saving: 'Saving…', saved: '✓ Saved to your account', 'local-only': 'Saved on this device' };
