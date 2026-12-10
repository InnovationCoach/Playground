import { Check, ChevronRight, Target } from 'lucide-react';

/**
 * One-line objective pinned at the top centre while the Build Bay or a storm test is open.
 * Turns green with a "Back to planet" button the moment the goal is met.
 */
export function GoalPill({ goal, onBack }) {
  if (!goal) return null;
  return (
    <div className={`mx-goal-pill${goal.met ? ' is-met' : ''}`} role="status" aria-live="polite">
      {goal.met ? <Check size={15} aria-hidden="true" /> : <Target size={15} aria-hidden="true" />}
      <span>{goal.met ? 'Step complete!' : goal.text}</span>
      {goal.met && onBack && <button type="button" onClick={onBack}>Back to planet <ChevronRight size={14} aria-hidden="true" /></button>}
    </div>
  );
}
