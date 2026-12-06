import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/styles/tokens.css';
import '../../src/styles/steamActivities.css';
import { UrbanHeatDesigner } from '../../src/features/activities/urbanHeat/UrbanHeatDesigner.jsx';
import { BunkerSurvival } from '../../src/features/activities/bunker/BunkerSurvival.jsx';
import { MicrobitRobotLab } from '../../src/features/activities/microbit/MicrobitRobotLab.jsx';
import { BangkokCoastal } from '../../src/features/activities/bangkok/BangkokCoastal.jsx';
import { SolarCarChallenge } from '../../src/features/activities/solarCar/SolarCarChallenge.jsx';
import { So2SulfateSimulation } from '../../src/features/activities/so2Sulfate/So2SulfateSimulation.jsx';
import { PlantMicroscopeLab } from '../../src/features/activities/plantLab/PlantMicroscopeLab.jsx';
import { ProjectHexGrid } from '../../src/features/activities/hexGrid/ProjectHexGrid.jsx';
import { JuniorExplorers } from '../../src/features/primary/JuniorExplorers.jsx';
import { ACTIVITY_NAV, showActivity, hideAllActivities } from '../../src/features/activities/activityHost.js';

const REACT = {
  phase1: () => <UrbanHeatDesigner uid="gallery" />,
  bunker: () => <BunkerSurvival uid="gallery" />,
  coding: () => <MicrobitRobotLab uid="gallery" />,
  bangkok: () => <BangkokCoastal uid="gallery" />,
  solar: () => <SolarCarChallenge uid="gallery" />,
  so2: () => <So2SulfateSimulation uid="gallery" />,
  plants: () => <PlantMicroscopeLab uid="gallery" />,
  hexgrid: () => <ProjectHexGrid uid="gallery" />,
  junior: () => <JuniorExplorers uid="gallery" displayName="Alex" />
};

function Gallery() {
  const [id, setId] = useState(() => new URLSearchParams(location.search).get('a') || 'phase1');
  useEffect(() => {
    history.replaceState(null, '', `?a=${id}`);
    if (REACT[id]) hideAllActivities(); else showActivity(id);
    window.scrollTo(0, 0);
  }, [id]);
  const View = REACT[id];
  return (
    <>
      <nav style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: 8, background: '#0b1220', position: 'sticky', top: 0, zIndex: 50 }}>
        {ACTIVITY_NAV.map((a) => (
          <button key={a.id} data-gallery={a.id} onClick={() => setId(a.id)}
            style={{ padding: '4px 10px', borderRadius: 8, border: 0, cursor: 'pointer', background: a.id === id ? '#96D700' : '#1e293b', color: a.id === id ? '#003C69' : '#e2e8f0', fontSize: 12 }}>{a.label}</button>
        ))}
      </nav>
      {View && <div style={{ padding: 16 }}><View /></div>}
    </>
  );
}
createRoot(document.getElementById('react-root')).render(<Gallery />);
