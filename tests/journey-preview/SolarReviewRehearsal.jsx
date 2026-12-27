import React, {useState,useEffect} from 'react';
import {db,auth,usingEmulators} from '../../src/firebase.js';
import {submitInspection,decideInspection,inspectionStatus} from '../../src/features/pbl/programs/solarReview.js';

export function SolarReviewRehearsal(){
  const [state,setState]=useState(null),[msg,setMsg]=useState(''),[note,setNote]=useState('');
  const learner='demo-student', coach=auth.currentUser.uid==='demo-coach';
  const safe=usingEmulators && db.app.options.projectId==='demo-spark-rehearsal';
  async function reload(){
    if(!safe) return;
    try{
      const status=await inspectionStatus(db,learner);
      const rows=await Promise.all(['stage-4-design-communicate','stage-6-inspect-test'].map(async id=>
        (await db.doc('enrolments/demo-student_solar-motion-solar-car-2026/phaseProgress/'+id).get()).data()));
      setState({...status,rows});
    }catch{setState(null);setMsg('Unable to verify this enrolment.');}
  }
  useEffect(()=>{reload()},[]);
  if(!safe) return null;
  const stage=state?.designApproved?6:4;
  const row=state?.rows[stage===4?0:1];
  async function act(approve){
    try{
      if(coach)await decideInspection(db,learner,stage,row.evidence.revision,approve,note);
      else await submitInspection(db,learner,stage,note);
      setNote('');await reload();setMsg('Saved');
    }catch{setMsg('Could not confirm. Reload and check the revision.');}
  }
  return <section style={{maxWidth:650,margin:'2rem auto',padding:28,background:'white',borderRadius:20,color:'#19344a'}}>
    <strong>☀ SOLAR MOTION · {coach?'COACH':'STUDENT'} · REHEARSAL</strong>
    <h2>Design and inspection</h2>
    <p>Fictional vehicle · No clearance for physical activities</p>
    {state && <>
      <p>4 · Design — {state.designApproved?'Approved':'Review required'}</p>
      <p>6 · Safety — {state.safetyApproved?'Approved':'Review required'}</p>
      {!state.safetyApproved && <>
        <p>{row?.evidence?.note}</p><p>{row?.coachFeedback?.note}</p>
        {(!coach||row?.status==='submitted') && <>
          <label>{coach?'Inspection notes':'Describe your evidence'}<textarea style={{display:'block',width:'100%',marginBlock:14}} value={note} onChange={e=>setNote(e.target.value)}/></label>
          <button id="submit" disabled={!note.trim()} onClick={()=>act(true)}>{coach?'Approve revision':'Request review'}</button>
          {coach&&<button id="revise" disabled={!note.trim()} onClick={()=>act(false)}>Request changes</button>}
        </>}
      </>}
    </>}
    <p role="status">{msg}</p>
  </section>
}
