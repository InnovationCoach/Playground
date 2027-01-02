/**
 * Robo-Buddy stage, offline: no Firebase and a pretend robot.
 * ?phase=prototype  ?theme=dark. Start with REAL_MICROBIT=1 to use a real micro:bit.
 */
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/styles/tokens.css';
import '../../src/features/admin/admin.css';
import '../../src/features/pbl/pbl.css';
import '../../src/features/pbl/programs/programs.css';
import { InteractiveStagePanel } from '../../src/features/pbl/programs/InteractiveStagePanel.jsx';
import { programById } from '../../src/features/pbl/programs/catalog.js';
import { toolkitFor } from '../../src/features/pbl/programs/tools/index.js';

const q = new URLSearchParams(location.search);
if (q.get('theme')) document.documentElement.dataset.theme = q.get('theme');
const program = programById('robo-buddy-companion-2026');
const phase = program.phases.find((p) => p.id === (q.get('phase') || 'prototype')) || program.phases[0];

function Preview() {
  const [tools, setTools] = useState({});
  const [said, setSaid] = useState('');
  window.previewTools = tools;
  return (
    <main className="gh-app pbl-studio" style={{ maxWidth: 1180, margin: '0 auto', padding: 16, display: 'block' }}>
      <p role="status">{said || 'Offline preview with a pretend robot. Nothing is saved.'}</p>
      <InteractiveStagePanel program={program} phase={phase} phases={program.phases} uid="preview" kit={toolkitFor(program.id)} say={setSaid}
        tools={{ data: (id) => tools[id], save: (id, d) => setTools((t) => ({ ...t, [id]: d })) }}
        onQuickSaveToPortfolio={async (e) => { (window.portfolio ||= []).push(e); }} />
    </main>
  );
}
createRoot(document.getElementById('root')).render(<Preview />);
