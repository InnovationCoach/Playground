/**
 * Hash routes for the Growth Hub screens. Pure, so it can be unit-tested.
 *
 *   #/admin/staff | #/admin/students | #/admin/parents   account lists
 *   #/admin/users/<uid>                                  one account
 *   #/admin/new/<kind>                                   create
 *   #/admin/records                                      portfolio & transcript files coaches upload
 *   #/spark                                              SPARK Home: every role's landing page
 *   #/coach/dashboard                                    Coach Dashboard (teachers)
 *   #/settings   #/courses   #/parent  #/parent/:childUid[/:section]  everyone else
 *   #/primary-resources  #/worksheet/<id>  #/guide/<id>  printable primary material
 *   #/pbl  #/pbl/<tab>                                   PBL Studio (term project)
 *   #/pbl/programs/<programId>/<section>                 one program in the PBL library
 *   #/journey  #/journey/print                           design-thinking portfolio maker (+ PDF view)
 *   #/courses/discover                                   Course discovery (secondary learners)
 *   #/space  #/portfolio[/<uid>]                         My space, shareable portfolio
 *   #/programs                                           old link: the Programs tab of PBL Studio
 *   #/community                                          community posts
 *   #/messages  #/messages/<convId>                      private messages
 *   #/goals                                              goal setting (secondary learners)
 *   #/dashboard                                          My Dashboard (secondary learners)
 *   #/dashboard/learning|universe|portfolio              lower-secondary shell sections
 *   #/future-skills                                      Future Skills: AI in education + the 7 skills
 *   #/search  #/search/<query>                           course search (secondary learners)
 *                                                        (#/home is the live site's dashboard, so it is not reused.)
 *
 * Anything unrecognised returns null and the caller shows its default screen.
 * A route is a request to SEE a screen; whether the role may is decided by
 * App.jsx, and whether the data comes back is decided by the API.
 */
const KINDS = ['staff', 'students', 'parents'];
/** Sections of the parent's child dashboard a link may jump to. */
export const PARENT_SECTIONS = ['pbl', 'goals', 'competencies', 'edmentum'];
/** Sections of the lower-secondary shell. Every other layout shows My Dashboard for these addresses. */
const DASHBOARD_SECTIONS = ['learning', 'universe', 'portfolio', 'creative'];

export function parseRoute(hash) {
  if (String(hash).startsWith('#/spark?')) {
    const params = new URLSearchParams(hash.slice('#/spark?'.length));
    const learner = params.get('learner') || '';
    if (params.get('tab') === 'eval') return {screen:'spark', coachTab:'evaluation', learner};
    if (learner) return {screen:'spark', coachTab:'studio', learner};
    return {screen:'spark'};
  }
  const parts = String(hash || '').replace(/^#\/?/, '').split('/').filter(Boolean).map((p) => {
    try { return decodeURIComponent(p); } catch { return p; }
  });
  const [head, a, b, c] = parts;
  if (head === 'admin') {
    if (KINDS.includes(a)) return { screen: 'admin', page: 'list', kind: a };
    if (['staff-attendance', 'student-attendance', 'leave'].includes(a)) return { screen: 'admin', page: a };
    if (a === 'billing') return { screen: 'admin', page: 'billing' };
    if (a === 'materials') return { screen: 'admin', page: 'materials' };
    if (a === 'learning') return { screen: 'admin', page: 'learning' };
    if (a === 'records') return { screen: 'admin', page: 'records' };
    if (a === 'inventory') {
      if (b === 'new') return { screen: 'admin', page: 'inventory', subpage: 'new' };
      if (b) return { screen: 'admin', page: 'inventory', subpage: 'detail', assetId: b };
      return { screen: 'admin', page: 'inventory', subpage: 'list' };
    }
    if (a === 'users' && b) return { screen: 'admin', page: 'detail', uid: b };
    if (a === 'new' && KINDS.includes(b)) return { screen: 'admin', page: 'create', kind: b };
    return { screen: 'admin', page: 'pilot' };
  }
  if (head === 'portfolio') return { screen: 'portfolio', uid: a || null };
  if (head === 'tinker' || (head === 'space' && a === '3d')) return { screen: 'tinker' };
  if (head === 'space') return { screen: 'space' };
  if (head === 'journey') return { screen: 'journey', print: a === 'print' };
  if (head === 'settings') return { screen: 'settings' };
  if (head === 'primary-resources') return { screen: 'resources' };
  if (head === 'worksheet' && a) return { screen: 'worksheet', activityId: a };
  if (head === 'guide' && a) return { screen: 'guide', activityId: a };
  if (head === 'programs') return { screen: 'pbl', tab: 'programs' };
  if (head === 'courses' && a === 'discover') return { screen: 'courses', discover: true };
  if (head === 'courses') return { screen: 'courses' };
  if (head === 'pbl' && a === 'programs' && b) return { screen: 'pbl', tab: 'programs', programId: b, section: c || null };
  if (head === 'pbl') return { screen: 'pbl', tab: a || null };
  if (head === 'parent') return { screen: 'parent', childUid: a || null, section: (a && PARENT_SECTIONS.includes(b)) ? b : null };
  if (head === 'community') return { screen: 'community' };
  if (head === 'messages') return { screen: 'messages', conversationId: a || null };
  if (head === 'goals') return { screen: 'goals' };
  if (head === 'search') return { screen: 'homeSearch', q: a || '' };
  if (head === 'future-skills') return { screen: 'futureSkills' };
  if (head === 'dashboard') return DASHBOARD_SECTIONS.includes(a) ? { screen: 'dashboard', section: a } : { screen: 'dashboard' };
  if (head === 'spark') return { screen: 'spark' };
  if (head === 'coach') return a === 'studio' ? { screen: 'spark' } : { screen: 'coach' };
  if (head === 'canva') return { screen: 'canva' };
  if (head === 'landing' || head === 'about') return { screen: 'landing' };
  if (head === 'login' || head === 'signin') return { screen: 'login' };
  if (head === 'edmentum') return { screen: 'edmentum' };
  return null;
}

export const hrefFor = {
  landing: () => '#/landing',
  login: () => '#/login',
  edmentum: () => '#/edmentum',
  list: (kind) => `#/admin/${kind}`,
  billing: () => '#/admin/billing',
  materials: () => '#/admin/materials',
  inventory: (subpage, id) => {
    if (subpage === 'new') return '#/admin/inventory/new';
    if (subpage === 'detail' && id) return `#/admin/inventory/${encodeURIComponent(id)}`;
    return '#/admin/inventory';
  },
  staffAttendance: () => '#/admin/staff-attendance',
  studentAttendance: () => '#/admin/student-attendance',
  leave: () => '#/admin/leave',
  learnerRecords: () => '#/admin/records',
  detail: (uid) => `#/admin/users/${encodeURIComponent(uid)}`,
  create: (kind) => `#/admin/new/${kind}`,
  settings: () => '#/settings',
  courses: () => '#/courses',
  courseDiscovery: () => '#/courses/discover',
  programs: () => '#/pbl/programs',
  space: () => '#/space',
  journey: () => '#/journey',
  portfolio: () => '#/portfolio',
  parent: () => '#/parent',
  parentChild: (uid, section) => `#/parent/${encodeURIComponent(uid)}${section ? `/${section}` : ''}`,
  resources: () => '#/primary-resources',
  worksheet: (id) => `#/worksheet/${id}`,
  guide: (id) => `#/guide/${id}`,
  pbl: (tab) => (tab ? `#/pbl/${tab}` : '#/pbl'),
  program: (id, section) => `#/pbl/programs/${encodeURIComponent(id)}${section ? `/${section}` : ''}`,
  community: () => '#/community',
  messages: (convId) => (convId ? `#/messages/${convId}` : '#/messages'),
  goals: () => '#/goals',
  homeSearch: (q) => (q ? `#/search/${encodeURIComponent(q)}` : '#/search'),
  futureSkills: () => '#/future-skills',
  dashboard: () => '#/dashboard',
  creative: () => '#/dashboard/creative',
  spark: () => '#/spark',
  coach: () => '#/coach/dashboard',
  canva: () => '#/canva',
  tinker: () => '#/tinker'
};
