import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import './assistantButton.css';

const available = () => Boolean(window.senIntegration?.chatbot);

/**
 * The one button that opens the Spark AI Assistant. It sits in the top bar, so
 * it covers nothing, and it disappears for a learner whose assistant is off.
 */
export function AssistantButton({ label = null }) {
  const { t } = useLocale();
  const [ready, setReady] = useState(available);
  useEffect(() => {
    const update = () => setReady(available());
    update();
    window.addEventListener('spark:assistant-ready', update);
    return () => window.removeEventListener('spark:assistant-ready', update);
  }, []);
  if (!ready) return null;
  return <button type="button" className="spark-assistant-btn" aria-label={label || t('assistant.open')} title={label || t('assistant.open')}
    onClick={() => window.senIntegration?.manualHelpTrigger()}>
    <Sparkles size={18} aria-hidden="true" /><span>Spark AI</span>
  </button>;
}
