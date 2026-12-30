import React from 'react';
import { createRoot } from 'react-dom/client';
import { LocaleProvider } from '../../src/app/i18n/LocaleProvider.jsx';
import { ACTIVITY_NAV } from '../../src/features/activities/activityHost.js';
import { buildCatalog, countBySource } from '../../src/features/courses/catalog.js';
import { ProjectsPage } from '../../src/features/skyline/ProjectsPage.jsx';
import { SkylineShell } from '../../src/features/skyline/SkylineShell.jsx';
import { classIds, courses, mode, profile, programs, uid } from './records.js';

localStorage.removeItem(`goalPlan_${uid}`);
const catalog = buildCatalog({ activities: ACTIVITY_NAV, programs }), none = () => {};
const continuing = courses.map((c) => c.program);
createRoot(document.getElementById('root')).render(<LocaleProvider>
  <div className="lsp-bar" data-testid="fixture-label">OFFLINE FIXTURE PREVIEW · synthetic people and records · no live services</div>
  {mode('view') === 'projects'
    ? <ProjectsPage uid={uid} classIds={classIds} q="" setQ={none} source="all" setSource={none} searching={false} results={[]} counts={countBySource(catalog, '')} catalog={catalog} programs={programs} continuing={continuing}
      summaries={Object.fromEntries(courses.map((c) => [c.program.id, c.summary]))} byProgram={{}} stats={{ started: continuing.length, sessions: courses.reduce((sum, c) => sum + (c.summary?.done || 0), 0) }} saved={[]} path={[]} onToggleSave={none} onOpenActivity={none}
      edmentum={{ data: { providerStatus: 'not_connected' } }} edStatus={{ state: 'access_pending', label: 'Access pending', detail: '' }} onRetryEdmentum={none} />
    : <SkylineShell uid={uid} profile={profile} classIds={classIds} isPrimary={mode('account') === 'primary'} onOpenActivity={none} onJoined={none} onSignOut={none} />}
</LocaleProvider>);
