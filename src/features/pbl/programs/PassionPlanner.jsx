import { useState } from 'react';

const prompts = [
  ['A skill I enjoy', 'drawing maps'],
  ['Who could use it?', 'students new to our school'],
  ['What could I make in 15 minutes?', 'a sketch of the route to the library'],
  ['How will I know it helps?', 'two classmates find the library without asking for directions']
];

export function PassionPlanner({ onReview }) {
  const [answers, setAnswers] = useState(['','','','']);
  const [skill, audience, prototype, test] = answers.map(a => a.trim());
  const count = answers.filter(a => a.trim()).length;
  const plan = 'My strength: ' + skill + '. Audience: ' + audience + '. First prototype: ' + prototype + '. Success test: ' + test;
  return <section className="mc-card" aria-label="Project planner">
    <div style={{background:'linear-gradient(112deg,#312466,#075d63)',color:'white',padding:'1.2rem',borderRadius:16}}>
      <strong style={{fontSize:'1.25rem'}}>Build your first project idea</strong>
      <p style={{color:'white'}}>Start with something you love. Pick one person to help and one small thing to try.</p>
      <div style={{display:'flex',gap:6}} aria-hidden="true">{answers.map((a,i)=>
        <span key={i} style={{flex:1,height:7,borderRadius:6,background:a.trim()?'#80f6cd':'#ffffff44'}} />)}</div>
      <small role="status">{count} of 4 ideas ready</small>
    </div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,16rem),1fr))',gap:16,marginBlock:18}}>
      {prompts.map(([label,hint],i)=><label key={label}><strong>{label}</strong>
        <textarea className="gh-input" style={{width:'100%',marginTop:6}} rows={3} maxLength={220}
          placeholder={'Example: '+hint} value={answers[i]}
          onChange={e=>setAnswers(answers.map((a,j)=>j===i?e.target.value:a))}/>
      </label>)}
    </div>
    <p>{count===4?plan:'Use a group or role instead of a real name. Short phrases are fine.'}</p>
    <button type="button" className="gh-btn gh-btn-primary" disabled={count!==4} onClick={()=>onReview(plan)}>Add plan to my reflection</button>
    <p>Review and edit in step 4. Only you decide when to send it to your coach.</p>
  </section>;
}
