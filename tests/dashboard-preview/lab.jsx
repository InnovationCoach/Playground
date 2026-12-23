import React from 'react';
import { InteractiveStagePanel } from '../../src/features/pbl/programs/InteractiveStagePanel.jsx';
import { programById } from '../../src/features/pbl/programs/catalog.js';
import { toolkitFor } from '../../src/features/pbl/programs/tools/index.js';
export function Lab() {
  const program = programById(location.search.includes('hex=1') ? 'hex-city-thailand-2026' : 'ecocool-smart-garden-2026');
  const [phase, select] = React.useState('explore');
  return <main className="gh-app" style={{maxWidth:1080,margin:'auto',padding:16}}>
    <p>Practice only · Coach delivery disabled</p>
    <InteractiveStagePanel key={phase} program={program} phase={program.phases.find(p=>p.id===phase) || program.phases[0]}
      uid="preview-student" kit={toolkitFor(program.id)} phases={program.phases} onSelectPhase={select} />
  </main>;
}
