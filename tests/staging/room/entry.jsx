import React,{useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {signInWithEmailAndPassword,onAuthStateChanged,signOut} from 'firebase/auth';
import {session,createSubmission} from './store.js';
import {LocaleProvider} from '../../../src/app/i18n/LocaleProvider.jsx';
import {InteractiveStagePanel} from '../../../src/features/pbl/programs/InteractiveStagePanel.jsx';
import {programById} from '../../../src/features/pbl/programs/catalog.js';
import {toolkitFor} from '../../../src/features/pbl/programs/tools/index.js';
import {EvaluationDeskView} from '../../../src/features/coach/evaluation/EvaluationDeskView.jsx';
import '../../../src/features/coach/studio/coachStudio.css';
import '../../../src/features/admin/admin.css';
import '../../../src/features/pbl/pbl.css';
import '../../../src/features/pbl/programs/programs.css';
import '../../../src/features/pbl/programs/missionCockpit.css';
import './room.css';
function Login(){
 const [msg,set]=useState('');
 async function login(e){
  e.preventDefault();
  const form=new FormData(e.currentTarget);
  set('Signing in…');
  try{await signInWithEmailAndPassword(session,form.get('email').trim(),form.get('password'))}
  catch(err){set('Sign-in failed. Check your staging details. '+err.code)}
 }
 return <form className="sign" onSubmit={login}><strong>WELEARN SPARK · STAGING</strong><h1>Connected classroom</h1>
 <p>Sign in with your test account. Open a separate tab for the other role. Use fictional work only.</p>
 <label>Email<input name="email" type="email" autoComplete="username" required/></label>
 <label>Password<input name="password" type="password" autoComplete="current-password" required/></label>
 <button>Sign in</button><p role="status">{msg}</p><a href="/">Explore sample activities</a></form>
}
function Room({uid}){
 const coach=uid.endsWith('-coach');
 const program=programById(location.search.includes('hex=1')?'hex-city-thailand-2026':'ecocool-smart-garden-2026');
 const [stage,select]=useState('explore');
 const phase=program.phases.find(p=>p.id===stage)||program.phases[0];
 const [version,set]=useState(0);
 return <div className="gh-app" data-theme="light">
 <header className="room"><b>SPARK · {coach?'Coach Ploy':'Sam · Student'}</b>
 {!coach&&<><a href="./">EcoCool</a><a href="?hex=1">Hex-City</a></>}
 <button onClick={()=>set(version(n=>n+1))}>Refresh work</button>
 <button onClick={()=>signOut(session)}>Sign out</button></header>
 <main className="desk"><p>Staging · Fictional work only. {coach?'Refresh to see new submissions.':'Use step 4 to submit. Refresh after coach feedback.'} AI, external credit and course sync are off.</p>
 {coach?<div className="cp-studio"><EvaluationDeskView key={version} coachUser={{uid,displayName:'Coach Ploy',classIds:['garden','city']}}/></div>:
 <><h2>{program.title}</h2><InteractiveStagePanel key={stage+version} uid={uid} kit={toolkitFor(program.id)} program={program} phase={phase} phases={program.phases} onSelectPhase={select}
 onSaveArtifactToPortfolio={(item,artifact)=>createSubmission({programId:program.id,milestoneStage:phase.id,milestoneTitle:item.title,
 reflection:[item.body,item.link].filter(Boolean).join(' '),experiment:artifact?.metadata?.experiment?.summary||''})}/></>}
 </main></div>
}
function App(){
 const [uid,set]=useState(null);
 useEffect(()=>onAuthStateChanged(session,u=>set(u?.uid||'')),[]);
 return uid===null?'Opening classroom…':uid?<Room key={uid} uid={uid}/>:<Login/>;
}
createRoot(document.getElementById('root')).render(<LocaleProvider><App/></LocaleProvider>);
