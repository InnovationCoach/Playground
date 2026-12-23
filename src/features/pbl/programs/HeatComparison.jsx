import { useState } from 'react';
import { evaluateHeatLab } from './tools/ecocool.js';

export function HeatComparison() {
  const [shade, setShade] = useState('none');
  const [prediction, predict] = useState('');
  const [tested, test] = useState(false);
  const run = (cover) => evaluateHeatLab({ ambientC: 38, surface: 'mulched_soil', shade: cover, canopyTiltDeg: 20, evapCooling: false });
  const baseline = run('none');
  const trial = run(shade);
  return <section className="eco-trial" aria-label="Canopy experiment">
    <svg viewBox="0 0 320 188" role="img" aria-label="Two garden beds with the same mulch in 38 degree air. Change the cover on the right.">
      <rect width="320" height="188" rx="15" fill="#143753"/>
      <circle cx="38" cy="38" r="18" fill="#ffcc62"/>
      <path d="M0 116Q65 50 188 97T320 76V138H0" fill="#236272"/>
      <text x="72" y="43" fill="white" fontSize="14">Bangkok · 38°C air</text>
      {[0,1].map(i => <g key={i} transform={'translate('+(i*152+16)+' 0)'}>
        <rect y="115" width="136" height="36" rx="6" fill="#995438"/>
        <path d="M0 117H136" stroke="#f8ba76" strokeWidth="7"/>
        {[28,68,108].map(x=><g key={x} transform={'translate('+x+' 113)'}>
          <path d="M0 0V-18M0 8l-8 13M0 8l8 17" stroke="#f9e4ad" fill="none" strokeWidth="2"/>
          <path d="M0-9Q-16-7-16-22Q-1-22 0-9Q0-28 17-28Q17-12 0-9" fill="#91ebac"/>
        </g>)}
        {i===1 && shade!=='none' && <g><path d="M7 113V76L129 61V113" fill="none" stroke="white" strokeWidth="3"/><path d="M0 76L136 59" stroke="#75daff" opacity={shade==='mylar_canopy'?1:0.6} strokeWidth="10"/></g>}
        <text x="68" y="174" textAnchor="middle" fontSize="13" fill="white">{i?'Your design':'No cover'}</text>
      </g>)}
    </svg>
    <div><strong>Can shade keep roots at 28°C or cooler?</strong>
      <p>Keep the soil and air temperature the same. Change one thing.</p>
      <label>Cover <select value={shade} onChange={e=>{setShade(e.target.value);test(false);predict('');}}>
        <option value="none">No cover</option><option value="cotton_30">Cotton</option>
        <option value="shade_mesh_50">Shade mesh</option><option value="mylar_canopy">Reflective canopy</option>
      </select></label>
      <label>My prediction <select value={prediction} onChange={e=>{predict(e.target.value);test(false);}}>
        <option value="">Choose a result</option><option value="yes">At or below 28°C</option><option value="no">Above 28°C</option>
      </select></label>
      <button type="button" className="gh-btn gh-btn-primary" disabled={!prediction} onClick={()=>test(true)}>Test my prediction</button>
      <div role="status">{tested && <p>Modelled root temperature · {baseline.rootZoneC}°C → {trial.rootZoneC}°C. {trial.meetsTarget === (prediction==='yes')?'Your prediction matched.':'The model surprised you.'} Which cover would you test next, and why?</p>}</div>
    </div>
  </section>;
}
