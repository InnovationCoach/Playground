import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import { hrefFor } from '../../app/routes.js';
import { onConversationsChanged } from './messagesAPI.js';
import { conversationTitle } from './messageModel.js';
import './coachHelp.css';

/**
 * The learner's own chat with a coach: `null` while it is being checked, then
 * { chat } where `chat` is the direct chat, else the class chat, else undefined.
 * Uses the same read as Messages. Only a coach can start a chat (firestore.rules).
 */
export function useCoachChat(uid) {
  const [state, setState] = useState(null);
  useEffect(() => {
    if (!uid) return undefined;
    let stop;
    try {
      stop = onConversationsChanged(uid,
        (list) => setState({ uid, chat: list.find((c) => c.type !== 'class') || list[0] }),
        () => setState({ uid, failed: true }));
    } catch { setState({ uid, failed: true }); }
    return () => stop?.();
  }, [uid]);
  return state?.uid === uid ? state : null;
}

/**
 * One way to reach a person. It says plainly what the learner can do now: write
 * in the chat a coach opened or, when there isn't one, how to ask for it.
 */
export function CoachHelp({ uid, linkClass = 'ch-link', inMessages = false }) {
  const { t } = useLocale();
  const state = useCoachChat(uid);
  if (state?.chat) return <div className="ch">
    <p>{t('help.chatOpen', { name: conversationTitle(state.chat, uid) })}</p>
    <a className={linkClass} href={hrefFor.messages(state.chat.id)}><MessageCircle size={18} aria-hidden="true" />{t('help.write')}</a>
  </div>;
  return <div className="ch">
    <p>{t(!state ? 'help.checking' : state.failed ? 'help.failed' : 'help.noChat')}</p>
    {state && <ul>
      <li>{t('help.inClass')}</li>
      <li><a href={hrefFor.goals()}>{t('help.viaGoals')}</a></li>
    </ul>}
    {!inMessages && <a className={linkClass} href={hrefFor.messages()}><MessageCircle size={18} aria-hidden="true" />{t('help.openMessages')}</a>}
    <p className="ch-note">{t('help.urgent')}</p>
  </div>;
}
