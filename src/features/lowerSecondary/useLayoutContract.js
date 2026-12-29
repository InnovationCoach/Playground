/**
 * Asks the server once per sign-in which layout this learner gets.
 *
 * Returns { pending, contract }. The contract is Skyline's (12 to 18), Explorer's
 * (the rest of 11 to 14) or null for the existing layout. While pending, My Dashboard waits, so a learner
 * never sees one design replaced by the other. The wait has an end: after WAIT_MS,
 * or on any error, contract is null and the existing layout shows. An answer that
 * arrives later is used only once the learner has left the dashboard, never
 * while they are using it.
 */
import { useEffect, useRef, useState } from 'react';
import { schoolRequest } from '../../services/api/apiClient.js';
import { readSkylineContract } from '../skyline/skylineSwitch.js';
import { readLayoutContract } from './layoutSelector.js';

/* The server sleeps when idle and can take several seconds to wake. Giving up sooner
   kept verified learners on the old dashboard for that visit. */
export const WAIT_MS = 10000;
const ask = () => schoolRequest('GET', '/api/me');

export function useLayoutContract({ uid, isStudent, onDashboard, request = ask }) {
  const account = isStudent && uid ? uid : null;
  const [settled, setSettled] = useState(null); // { uid, contract }
  const late = useRef(null);
  const showing = useRef(onDashboard);
  showing.current = onDashboard;

  useEffect(() => {
    late.current = null;
    setSettled(null);
    if (!account) return undefined;
    let active = true, waiting = true;
    const settle = (contract) => { waiting = false; clearTimeout(timer); setSettled({ uid: account, contract }); };
    const timer = setTimeout(() => settle(null), WAIT_MS);
    (async () => request())().then((session) => readSkylineContract(session, account) || readLayoutContract(session, account)).catch(() => null).then((contract) => {
      if (!active) return;
      if (waiting || !showing.current) settle(contract);
      else late.current = { uid: account, contract };
    });
    return () => { active = false; clearTimeout(timer); };
  }, [account]);

  useEffect(() => {
    if (onDashboard || !late.current || late.current.uid !== account) return;
    setSettled(late.current);
    late.current = null;
  }, [onDashboard, account]);

  if (!account) return { pending: false, contract: null };
  // Another account's answer is never used, not even for one render.
  return settled?.uid === account ? { pending: false, contract: settled.contract } : { pending: true, contract: null };
}
