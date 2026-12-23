import {initializeApp} from 'firebase/app';
import {initializeAuth,browserSessionPersistence} from 'firebase/auth';
import {getFirestore,collection,getDocs,addDoc,doc,runTransaction,serverTimestamp} from 'firebase/firestore/lite';
const app=initializeApp(__STAGING__);
export const session=initializeAuth(app,{persistence:browserSessionPersistence});
const db=getFirestore(app);
export const STUDENT_SUBMISSIONS_CONNECTED=true;
function work(){
 const uid=session.currentUser?.uid;
 if(!/^(qa|review)-(student|coach)$/.test(uid)) throw Error('Sign in first');
 return collection(db,'rooms',uid.split('-')[0],'work');
}
export async function fetchSubmissions(){
 const result=await getDocs(work());
 return result.docs.map(d=>{
  const v=d.data();
  return {...v,id:d.id,sourceKey:'revision/'+d.id,updatedAt:v.updatedAt.toMillis(),studentName:'Sam',avatar:'S',sessionNumber:1,
   projectTitle:v.programId.startsWith('hex')?'Hex-City Thailand':'EcoCool',xpAwarded:v.status==='approved'?100:0,
   submissions:{reflection:v.reflection,experiment:v.experiment?{summary:v.experiment}:null,files:[]}};
 }).sort((a,b)=>b.updatedAt-a.updatedAt);
}
export async function fetchMySubmissions({programId}){
 return (await fetchSubmissions()).filter(s=>s.programId===programId);
}
export async function createSubmission(data){
 if(data.sourceKey?.startsWith('revision/')){
  const id=data.sourceKey.slice(9);
  await change(id,{reflection:data.reflection,status:'pending'},data.expectedUpdatedAt);
  return {id};
 }
 if(!data.programId)throw Error('Only project work can be submitted');
 const ref=await addDoc(work(),{programId:data.programId,milestoneStage:data.milestoneStage,
 milestoneTitle:data.milestoneTitle,reflection:data.reflection||'',experiment:data.experiment||'',
 coachFeedback:'',status:'pending',updatedAt:serverTimestamp()});
 return {id:ref.id};
}
async function change(id,updates,expected){
 const ref=doc(work(),id);
 await runTransaction(db,async tx=>{
  const current=(await tx.get(ref)).data();
  if(expected!==undefined && current.updatedAt.toMillis()!==expected)throw Error('Refresh the page');
  tx.update(ref,{...updates,updatedAt:serverTimestamp()});
 });
}
export const approveSubmission=(id,v)=>change(id,{status:'approved',coachFeedback:v.feedback},v.expectedUpdatedAt);
export const requestRevisionSubmission=(id,v)=>change(id,{status:'revision_requested',coachFeedback:v.guidance},v.expectedUpdatedAt);
