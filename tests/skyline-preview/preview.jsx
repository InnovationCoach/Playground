import React from 'react';
import { createRoot } from 'react-dom/client';
import { LocaleProvider } from '../../src/app/i18n/LocaleProvider.jsx';
import { SkylineShell } from '../../src/features/skyline/SkylineShell.jsx';
import { classIds, profile, uid } from './records.js';

localStorage.removeItem(`goalPlan_${uid}`);
createRoot(document.getElementById('root')).render(<LocaleProvider>
  <div className="lsp-bar" data-testid="fixture-label">OFFLINE FIXTURE PREVIEW · synthetic people and records · no live services</div>
  <SkylineShell uid={uid} profile={profile} classIds={classIds} onJoined={() => {}} onSignOut={() => {}} />
</LocaleProvider>);
