/**
 * Load and save a learner's progress in one program.
 *
 * Same two-layer save as usePblProject: localStorage at once, Firestore a few
 * seconds later, and a failed cloud save degrades to "saved on this device".
 * The newer copy (by updatedAt) wins on load.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { db, doc, getDoc, setDoc } from '../../../firebase.js';
import { hydrateProgress, progressDocId } from './progress.js';

const CLOUD_DEBOUNCE_MS = 2500;
const LOCAL_DEBOUNCE_MS = 300;
const localKey = (uid, programId) => `hearisland.pblProgram.v1:${uid || 'signed-out'}:${programId}`;

export function readLocalProgress(uid, program) {
  try {
    const raw = localStorage.getItem(localKey(uid, program.id));
    return raw ? hydrateProgress(JSON.parse(raw), program) : null;
  } catch {
    return null;
  }
}

export function useProgramProgress(uid, program) {
  const programId = program.id;
  const [progress, setProgress] = useState(() => readLocalProgress(uid, program) || hydrateProgress(null, program));
  const [syncState, setSyncState] = useState('idle');
  // Until the cloud copy has answered, a count of 0 may be wrong, and saving could replace newer work.
  const [settledFor, setSettledFor] = useState(null);
  const settled = !uid || settledFor === `${uid}/${programId}`;
  const cloudTimer = useRef(null);
  const fadeTimer = useRef(null);
  const primaryDocPath = `${uid}/programProgress/${programId}`;
  const legacyDocPath = `${uid}/activityProgress/${progressDocId(programId)}`;

  // Switching programs must not show the previous program's progress.
  useEffect(() => {
    setProgress(readLocalProgress(uid, program) || hydrateProgress(null, program));
    setSyncState('idle');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, programId]);

  useEffect(() => {
    if (!uid) return undefined;
    let cancelled = false;
    (async () => {
      try {
        let snap = await getDoc(doc(db, 'users', primaryDocPath));
        let exists = typeof snap.exists === 'function' ? snap.exists() : snap.exists;
        if (!exists) {
          snap = await getDoc(doc(db, 'users', legacyDocPath));
          exists = typeof snap.exists === 'function' ? snap.exists() : snap.exists;
        }
        if (cancelled || !exists) return;
        const remote = hydrateProgress(snap.data(), program);
        const local = readLocalProgress(uid, program);
        const remoteHasSessions = Object.keys(remote?.sessions || {}).length > 0;
        const localHasSessions = Object.keys(local?.sessions || {}).length > 0;

        if (!local || (remote.updatedAt || 0) >= (local.updatedAt || 0) || (remoteHasSessions && !localHasSessions)) {
          setProgress(remote);
          try { localStorage.setItem(localKey(uid, programId), JSON.stringify(remote)); } catch { /* quota */ }
        }
      } catch (err) {
        console.warn('[PBL] Could not load program progress:', err?.message);
        if (!cancelled) setSyncState('local-only');
      } finally {
        if (!cancelled) setSettledFor(`${uid}/${programId}`);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, primaryDocPath, legacyDocPath]);

  useEffect(() => {
    if (!progress.updatedAt || progress.programId !== programId) return undefined;

    // Save to localStorage immediately without debounce so navigating away or back never loses work.
    try {
      localStorage.setItem(localKey(uid, programId), JSON.stringify(progress));
    } catch {
      /* quota */
    }

    if (!uid || !settled) return undefined;

    clearTimeout(cloudTimer.current);
    cloudTimer.current = setTimeout(async () => {
      setSyncState('saving');
      try {
        await setDoc(doc(db, 'users', primaryDocPath), { ...progress, activityId: progressDocId(programId) });
        setSyncState('saved');
        clearTimeout(fadeTimer.current);
        fadeTimer.current = setTimeout(() => {
          setSyncState('idle');
        }, 2200);
      } catch (err) {
        console.warn('[PBL] Cloud save failed, keeping local copy:', err?.message);
        setSyncState('local-only');
      }
    }, CLOUD_DEBOUNCE_MS);

    return () => {
      clearTimeout(cloudTimer.current);
      clearTimeout(fadeTimer.current);
    };
  }, [progress, uid, programId, primaryDocPath, settled]);

  /** Apply a pure update: `fn(progress) => progress`. */
  const apply = useCallback((fn) => setProgress((p) => fn(p)), []);

  return { progress, apply, syncState, loading: !settled };
}
