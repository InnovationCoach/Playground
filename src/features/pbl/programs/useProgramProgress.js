/**
 * Load and save a learner's progress in one program.
 *
 * Same two-layer save as usePblProject: localStorage at once, Firestore a few
 * seconds later, and a failed cloud save degrades to "saved on this device".
 * The newer copy (by updatedAt) wins on load. Leaving the page sends a waiting
 * save at once, so work is not left behind on one device.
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
  const waiting = useRef(null); // the save the timer will send: { path, programId, progress }
  const inCloud = useRef(null); // updatedAt of the copy the cloud already has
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
        inCloud.current = remote.updatedAt;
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

  const shownPath = useRef(primaryDocPath);
  shownPath.current = primaryDocPath;
  const send = useCallback(async () => {
    const job = waiting.current;
    if (!job) return;
    waiting.current = null;
    clearTimeout(cloudTimer.current);
    // A save sent on the way out must not change the status of the next program.
    const show = (state) => { if (shownPath.current === job.path) setSyncState(state); };
    show('saving');
    try {
      await setDoc(doc(db, 'users', job.path), { ...job.progress, activityId: progressDocId(job.programId) });
      if (shownPath.current === job.path) inCloud.current = job.progress.updatedAt;
      show('saved');
      clearTimeout(fadeTimer.current);
      fadeTimer.current = setTimeout(() => show('idle'), 2200);
    } catch (err) {
      console.warn('[PBL] Cloud save failed, keeping local copy:', err?.message);
      show('local-only');
    }
  }, []);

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
    waiting.current = { path: primaryDocPath, programId, progress };
    cloudTimer.current = setTimeout(send, CLOUD_DEBOUNCE_MS);

    return () => {
      clearTimeout(cloudTimer.current);
      clearTimeout(fadeTimer.current);
    };
  }, [progress, uid, programId, primaryDocPath, settled, send]);

  // Going to another page or program, switching tab or closing it: don't wait for the timer.
  // Only looking at a project sends nothing.
  useEffect(() => {
    inCloud.current = null;
    const sendEdits = () => {
      const job = waiting.current;
      if (job?.path === primaryDocPath && job.progress.updatedAt !== inCloud.current) send();
    };
    const onHide = () => { if (document.visibilityState === 'hidden') sendEdits(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', sendEdits);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', sendEdits);
      sendEdits();
      waiting.current = null;
    };
  }, [primaryDocPath, send]);

  /** Apply a pure update: `fn(progress) => progress`. */
  const apply = useCallback((fn) => setProgress((p) => fn(p)), []);

  return { progress, apply, syncState, loading: !settled };
}
