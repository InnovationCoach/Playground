import {useState} from 'react';
import {KitTool} from './tools/ToolHost.jsx';
import {TOOLS} from './tools/solarMotion.js';
import {SOLAR_MOTION_APPROVAL_GATES as gates} from './solarMotionProgram.js';
import './solarPractice.css';

export function SolarPractice({program}) {
  const [tool,setTool]=useState(TOOLS[0].id);
  const [data,setData]=useState({});
  const [role,setRole]=useState('Student');
  const [text,setText]=useState('');
  const [reviews,setReviews]=useState([]);
  const [stage,setStage]=useState(0);
  const row=reviews[stage] || {};
  const student=role==='Student';
  function save(id,value){
    setData(prev=>({...prev,[id]:value}));
    if(reviews.length){setReviews([]);setStage(0);setText('');}
  }
  function action(status){
    const note=text.trim();
    if(!note)return;
    const next=student?{evidence:note,status:'Submitted'}:{...row,feedback:note,status};
    setReviews([...reviews.slice(0,stage),next]);setText('');
  }
  return <div className="solar-practice">
    <header>
      <div><small>SPARK  /  SOLAR MOTION  •  PRACTICE ONLY</small>
      <h1>Race on sunlight</h1>
      <p>Design a model car. Change one variable and see how it affects performance.</p></div>
      <svg viewBox="0 0 300 140" aria-hidden="true">
        <circle cx="237" cy="45" r="40" fill="#ffda78"/>
        <path d="M0 114H300" stroke="#94ddd4" strokeWidth="3"/>
        <path d="M28 94L57 75L201 69L268 90L249 100H33Z" fill="#52e3bd"/>
        <path d="M90 74L113 47H163L186 72" fill="#97e8ff"/>
        <g transform="translate(49 36) rotate(-5)"><rect width="169" height="19" rx="3" fill="#24518a" stroke="#d2edff" strokeWidth="2"/>
        {[1,2,3,4,5,6].map(i=><path key={i} d={'M'+i*24+' 0v19'} stroke="#92caed"/>)}</g>
        {[75,215].map(x=><g key={x}><circle cx={x} cy="95" r="20" fill="#08182c" stroke="#fff" strokeWidth="3"/><circle cx={x} cy="95" r="8" fill="#ffcf65"/></g>)}
      </svg>
    </header>
    <p>Try both roles here. Everything resets when you leave. No assignment, grade or clearance to build or test a vehicle is created.</p>
    <nav aria-label="Solar tools">{TOOLS.map(t=><button key={t.id} aria-pressed={tool===t.id} onClick={()=>setTool(t.id)}>{t.title}</button>)}</nav>
    <section className="gh-card" aria-label="Practice review">
      <div className="solar-row">{['Student','Coach'].map(r=><button key={r} aria-pressed={r===role} onClick={()=>{setRole(r);setText('')}}>{r}</button>)}</div>
      <h2>{gates[stage].title}</h2><p>{gates[stage].requirement}</p>
      <strong role="status">Practice · {row.status || 'Awaiting evidence'}</strong>
      {row.evidence&&<p>Student · {row.evidence}</p>}
      {row.feedback&&<p>Coach · {row.feedback}</p>}
      {row.status==='Approved' ? (stage===0?<button onClick={()=>{setStage(1);setRole('Student')}}>Continue to inspection</button>:<p>Practice complete. A real inspection still requires a qualified adult.</p>) :
      (student ? row.status!=='Submitted' : row.status==='Submitted') ? <>
        <label>{student?'Describe the evidence you would show':'Explain the decision'}
          <textarea value={text} onChange={e=>setText(e.target.value)} maxLength={900} rows={2}/>
        </label>
        <button disabled={!text.trim()} onClick={()=>action('Approved')}>{student?'Submit for practice':'Approve in practice'}</button>
        {!student&&<button disabled={!text.trim()} onClick={()=>action('Changes requested')}>Request changes</button>}
      </> : <p>Switch to {student?'Coach':'Student'} to continue.</p>}
      <p><small>Editing a tool resets both reviews. Use sample data only.</small></p>
    </section>
    <KitTool key={tool} programId={program.id} id={tool} program={program} data={data[tool]} save={v=>save(tool,v)} peek={id=>data[id]} saveOther={save}/>
  </div>;
}
