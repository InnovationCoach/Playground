import { useEffect, useRef, useState } from 'react';
import { Target, X, CircleCheck, Circle, ArrowRight, AlertTriangle, Clock } from 'lucide-react';
import { hasPlan, todayItems, checkedToday, toggleToday, dayKey, computeGoalDashboardMetrics, DEFAULT_NOTIFICATION_PREFS } from './goalPlan.js';
import { isReminderSnoozed } from './goalNotifications.js';
import { useGoalPlan } from './useGoalPlan.js';
import { hrefFor } from '../../app/routes.js';
import '../admin/admin.css';
import './goals.css';

/**
 * Today's goals: a small button in the top bar ("0/2 today") that opens the
 * day's checklist (tickable in place) or, with no plan yet, an invitation to
 * set goals. It never opens by itself, so it can't cover the learner's work.
 * "Hide for today" is remembered per learner and day on this device.
 *
 * Connected to the redesigned goal-management system:
 *   - Distinguishes Academic vs PBL vs Habit actions
 *   - Highlights approaching deadlines and overdue tasks
 *   - Excludes completed goals and completed tasks
 *   - Respects notification preferences (`plan.notificationPrefs` & snooze)
 */
export const noticeStorageKey = (uid) => `goalNudge_${uid || 'signed-out'}`;

export function DailyGoalsNotice({ uid }) {
  const { plan, update, loaded } = useGoalPlan(uid);
  const today = dayKey();
  const [hidden, setHidden] = useState(() => {
    try { return localStorage.getItem(noticeStorageKey(uid)) === today; } catch { return false; }
  });
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => { if (!wrap.current?.contains(event.target)) setOpen(false); };
    const onKey = (event) => { if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    const onLeave = () => setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', onLeave);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('hashchange', onLeave);
    };
  }, [open]);

  function hideForToday() {
    try { localStorage.setItem(noticeStorageKey(uid), today); } catch { /* private mode: hide for this visit */ }
    setHidden(true);
  }

  const prefs = { ...DEFAULT_NOTIFICATION_PREFS, ...(plan?.notificationPrefs || {}) };
  if (!uid || hidden || !loaded || !prefs.dailyReminder || isReminderSnoozed(uid)) return null;

  const allItems = todayItems(plan, today).filter((it) => {
    if (it.category === 'academic' && !prefs.academicAlerts) return false;
    if (it.category === 'pbl' && !prefs.pblAlerts) return false;
    return true;
  });
  const checked = checkedToday(plan, today);
  // Exclude already completed tasks from the active reminder list unless just ticked
  const done = allItems.filter((i) => checked.has(i.id)).length;
  const setUp = hasPlan(plan);
  const metrics = computeGoalDashboardMetrics(plan, today);
  const overdueCount = prefs.deadlineAlerts ? metrics.overdueGoals.length : 0;
  const approachingCount = prefs.deadlineAlerts ? metrics.approachingGoals.length : 0;

  return (
    <div className="gl-notice-host" ref={wrap}>
      <button type="button" className="gl-pill" ref={trigger} aria-expanded={open} aria-controls="gl-notice"
        aria-label={!setUp ? 'Set your goals' : allItems.length ? `Today's goals: ${done} of ${allItems.length} done` : 'Your goals'}
        data-done={(allItems.length > 0 && done === allItems.length) || undefined} data-alert={overdueCount > 0 || undefined}
        onClick={() => setOpen((value) => !value)}>
        <Target size={15} aria-hidden="true" />
        {setUp && allItems.length ? <><strong>{done}/{allItems.length}</strong><span className="gl-pill-word">today</span></> : <span className="gl-pill-word">{setUp ? 'Goals' : 'Set goals'}</span>}
      </button>
      {open && <div className="gh-app gl-notice-pop"><section className="gl-notice" id="gl-notice" aria-labelledby="gl-notice-title">
        <div className="gl-notice-head">
          <span className="gl-notice-icon"><Target size={16} aria-hidden="true" /></span>
          <strong id="gl-notice-title">
            {!setUp
              ? 'Set your goals for this term'
              : allItems.length
              ? `Today's goals · ${done} of ${allItems.length} done`
              : 'Your goals'}
          </strong>
          <button type="button" className="gl-icon-btn" onClick={() => { setOpen(false); trigger.current?.focus(); }} aria-label="Close today's goals">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {setUp && (overdueCount > 0 || approachingCount > 0) && (
          <div className="gl-notice-alerts">
            {overdueCount > 0 && (
              <div className="gl-notice-alert gl-notice-alert-overdue">
                <AlertTriangle size={14} aria-hidden="true" />
                <span>{overdueCount} goal{overdueCount === 1 ? '' : 's'} overdue: {metrics.overdueGoals[0].explore}</span>
              </div>
            )}
            {overdueCount === 0 && approachingCount > 0 && (
              <div className="gl-notice-alert gl-notice-alert-soon">
                <Clock size={14} aria-hidden="true" />
                <span>Upcoming deadline: {metrics.approachingGoals[0].explore}</span>
              </div>
            )}
          </div>
        )}

        {!setUp ? (
          <p className="gl-notice-body">Start from what you love: pick your Academic &amp; PBL goals, your strengths, and one small daily habit.</p>
        ) : allItems.length ? (
          <ul className="gl-notice-list">
            {allItems.slice(0, 4).map((it) => {
              const on = checked.has(it.id);
              const badgeLabel = it.category === 'pbl'
                ? 'PBL'
                : it.category === 'academic'
                ? 'Academic'
                : it.kind === 'habit'
                ? 'Habit'
                : it.kind === 'recharge'
                ? 'Break'
                : 'Goal';
              return (
                <li key={it.id}>
                  <button type="button" className="gl-check gl-check-sm" aria-pressed={on} onClick={() => update((p) => toggleToday(p, it))}>
                    {on ? <CircleCheck size={17} aria-hidden="true" /> : <Circle size={17} aria-hidden="true" />}
                    <span className={`gl-notice-cat gl-notice-cat-${it.category || it.kind || 'goal'}`}>
                      {badgeLabel}
                    </span>
                    <span className="gl-check-text">{it.text}</span>
                  </button>
                </li>
              );
            })}
            {allItems.length > 4 && <li className="gl-notice-more">and {allItems.length - 4} more</li>}
          </ul>
        ) : (
          <p className="gl-notice-body">Add a small step or a daily habit to get a checklist here each day.</p>
        )}

        <div className="gl-notice-actions">
          <a className="gh-btn gh-btn-sm gh-btn-accent" href={hrefFor.goals()} onClick={() => setOpen(false)}>
            {setUp ? 'Open my goals' : 'Set my goals'}<ArrowRight size={14} aria-hidden="true" />
          </a>
          <button type="button" className="gh-btn gh-btn-sm gh-btn-ghost" onClick={hideForToday}>
            Hide for today
          </button>
        </div>
      </section></div>}
    </div>
  );
}
