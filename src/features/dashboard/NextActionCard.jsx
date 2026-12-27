import { useId } from 'react';
import { ArrowRight, Clock, Footprints, Lightbulb } from 'lucide-react';
import { useLocale } from '../../app/i18n/LocaleProvider.jsx';
import { hrefFor } from '../../app/routes.js';
import { fill, localiseNext, nextUi, planLength } from './nextActionText.js';
import './nextAction.css';

/** The interface language, or English where a screen is shown without a language setting. */
function useCardLocale() {
  try { return useLocale().locale || 'en'; } catch { return 'en'; }
}

/** The next action in the learner's interface language. */
export function useLocalNext(next) {
  return localiseNext(next, useCardLocale());
}

/**
 * On My Dashboard the class code box is already on the page, so go to it there
 * instead of linking to the page the learner is on.
 */
export function goToJoinPanel(event, next) {
  const input = next.id === 'joinClass' && document.querySelector('.join-panel input');
  if (!input) return;
  event.preventDefault();
  input.scrollIntoView?.({ block: 'center' });
  input.focus();
}

/** Why it matters, how long it is planned to take (only when recorded) and one small first step. */
export function NextActionDetails({ next }) {
  const locale = useCardLocale(), ui = nextUi(locale);
  if (next.loading) return null;
  const length = planLength(next.minutes, locale);
  return <>
    <dl className="na-details">
      {next.why && <div><dt><Lightbulb size={15} aria-hidden="true" />{ui.why}</dt><dd>{next.why}</dd></div>}
      {length && <div><dt><Clock size={15} aria-hidden="true" />{ui.time}</dt><dd>{length}. {ui.pause}</dd></div>}
      {next.firstStep && <div className="na-first"><dt><Footprints size={15} aria-hidden="true" />{ui.first}</dt><dd>{next.firstStep}</dd></div>}
    </dl>
    {next.alsoWaiting && <p className="na-also">{fill(ui.also, { work: next.alsoWaiting })}</p>}
  </>;
}

/** The whole card, for Home and Goals. */
export function NextActionCard({ next: raw, headingLevel = 2, onLocal = null }) {
  const next = useLocalNext(raw), ui = nextUi(useCardLocale());
  const id = useId(), Heading = `h${headingLevel}`;
  // On Goals, "Open my goal" would link to the page the learner is on.
  const local = onLocal && next.href === hrefFor.goals();
  return <section className="na-card" aria-labelledby={id} aria-busy={next.loading || undefined}>
    <Heading className="na-kicker" id={id}>{ui.heading}</Heading>
    <div role="status">
      <p className="na-title">{next.title}</p>
      <p className="na-body">{next.body}</p>
    </div>
    <NextActionDetails next={next} />
    {next.href && (local
      ? <button type="button" className="na-go" onClick={() => onLocal(next)}>{next.action} <ArrowRight size={16} aria-hidden="true" /></button>
      : <a className="na-go" href={next.href}>{next.action} <ArrowRight size={16} aria-hidden="true" /></a>)}
  </section>;
}
