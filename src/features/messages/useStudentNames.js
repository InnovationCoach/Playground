import { useEffect, useState } from 'react';
import { loadStudentNames } from './messagesAPI.js';
import { needsStudentName } from './messageModel.js';

/**
 * Names for a coach's older chats that were saved without one: { studentId: name }.
 * They come from the coach's own class list and are only shown, never written back.
 */
export function useStudentNames(conversations, uid) {
  const [names, setNames] = useState({});
  const missing = Boolean(uid) && conversations.some((c) => needsStudentName(c, uid));
  useEffect(() => {
    if (!missing) return undefined;
    let live = true;
    loadStudentNames(uid).then((found) => { if (live) setNames(found); })
      .catch((err) => console.warn('[Messages] Student names could not be loaded:', err?.message));
    return () => { live = false; };
  }, [missing, uid]);
  return names;
}
