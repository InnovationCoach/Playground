/** Which menu item a page belongs to, in each new design. Pure, tested in tests/learner-nav.test.jsx. */
export const DESIGNS = Object.freeze({ EXPLORER: 'explorer', SKYLINE: 'skyline' });

const TABS = {
  explorer: { dashboard: 'dashboard', courses: 'learning', pbl: 'learning', activity: 'learning', portfolio: 'portfolio', journey: 'portfolio' },
  skyline: { dashboard: 'today', courses: 'projects', pbl: 'projects', activity: 'projects', portfolio: 'portfolio', journey: 'portfolio', futureSkills: 'future' }
};

/** `route` is null on an activity, which has no address of its own. Anything not on the bar is found under More. */
export function currentTab(design, route, isPrimary = false) {
  if (isPrimary && design === DESIGNS.SKYLINE && route?.section === 'universe') return 'universe';
  if (isPrimary && design === DESIGNS.SKYLINE && route?.screen === 'futureSkills') return 'more';
  if (route?.screen === 'dashboard' && route.section) return design === DESIGNS.EXPLORER ? route.section : 'more';
  if (route?.screen === 'pbl' && ['competencies', 'portfolio'].includes(route.tab)) return route.tab === 'portfolio' ? 'portfolio' : 'more';
  return TABS[design]?.[route?.screen || 'activity'] || 'more';
}
