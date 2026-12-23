import {afterAll,afterEach,beforeAll,it,expect,vi} from 'vitest';
import {setupApiTestEnv} from './api-test-helper.js';
import {edmentumClient as vendor} from '../../server/lib/edmentumClient.js';
import {resolveMasteryCredit} from '../../server/lib/masteryCompetencyMap.js';
let env, token, coach, unrelatedCoach;
beforeAll(async()=>{
  env=await setupApiTestEnv();
  const shared={orgId:'org-welearn',classIds:['jan-class'],schoolIds:['jan-school']};
  await env.db.doc('schools/jan-school').set({status:'active'});
  await env.db.doc('classes/jan-class').set({schoolId:'jan-school',coachIds:['jan-staff']});
  await env.db.doc('classes/other-class').set({schoolId:'jan-school',coachIds:['other-staff']});
  for (const [uid,role] of [['jan-pupil','student'],['jan-staff','teacher']]){
    const profile={...shared,role};
    await env.db.doc('users/'+uid).set({...profile,uid,status:'active',sisId:'S12',edmentumUserId:71});
    const t=await env.getIdToken(uid,profile);
    if(role==='student') token=t; else coach=t;
  }
  const otherProfile={orgId:'org-welearn',classIds:['other-class'],schoolIds:['jan-school'],role:'teacher'};
  await env.db.doc('users/other-staff').set({...otherProfile,uid:'other-staff',status:'active'});
  unrelatedCoach=await env.getIdToken('other-staff',otherProfile);
});
afterAll(()=>env.teardown());
afterEach(()=>vi.restoreAllMocks());
it('maps the school curiosity ID by code and title',()=>expect(resolveMasteryCredit('sdl-05')?.id).toBe(1440));
it.each(['I am scared to go home','กลัวกลับบ้าน'])('routes urgent project messages to assigned staff without quoting them',async message=>{
 const r=await env.request('POST','/api/tutor',{token,body:{message}});
 expect(r.body).toMatchObject({intent:'safeguarding',coachAlerted:true});
 const s=await env.request('GET','/api/spark-tutor/coach/summaries',{token:coach});
 const alert=s.body.items.find(x=>x.learnerUid==='jan-pupil').supportDetails;
 expect(alert.priority).toBe('urgent');
 expect(alert.question).not.toContain(message);
});
const user={SisId:'S12',UserId:71};
it.each([
 ['unique',[user],[71],1],['duplicate',[user,user],[71],0],['other SIS',[{...user,SisId:'S13'}],[71],0],
 ['wrong mapping',[{...user,UserId:72}],[72],0],['missing roster',[user],[],0],['unassigned',[user],[99],0]
])('Edmentum dashboard and project agree on %s',async(_,users,roster,count)=>{
 vi.spyOn(vendor,'getConfigStatus').mockReturnValue({configured:true});
 vi.spyOn(vendor,'getUsers').mockResolvedValue(users);
 vi.spyOn(vendor,'getPrograms').mockResolvedValue([{ProgramId:1,Application:3}]);
 vi.spyOn(vendor,'getProgramClassDetails').mockResolvedValue([{ClassId:7,ClassName:'Science',Learners:roster}]);
 for(const method of ['getClassProgress','getClassGrades','getClassActivities','getClassActivityScores','getClassTimeOnTask'])vi.spyOn(vendor,method).mockResolvedValue([]);
 const links=await env.request('GET','/api/edmentum/pbl-links',{token});
 const dash=await env.request('GET','/api/edmentum/student/dashboard',{token});
 expect(links.body.enrolledCourses).toHaveLength(count);
 expect(dash.body.enrolledClasses).toHaveLength(count);
 expect(vendor.getClassGrades).toHaveBeenCalledTimes(count);
});
it('keeps unmapped coach classes unavailable',async()=>{
 vi.spyOn(vendor,'getConfigStatus').mockReturnValue({configured:true});
 const progress=vi.spyOn(vendor,'getClassProgress').mockResolvedValue([]);
 const r=await env.request('GET','/api/edmentum/classes/777/gradetracker',{token:coach});
 expect(r.status).toBe(403);
 expect(progress).not.toHaveBeenCalled();
});
it('rejects approval of a version the coach has not seen',async()=>{
 await env.db.doc('submissions/jan-stale').set({studentId:'jan-pupil',classId:'jan-class',schoolId:'jan-school',orgId:'org-welearn',status:'pending',updatedAt:11});
 const r=await env.request('POST','/api/submissions/jan-stale/evaluate',{token:coach,body:{decision:'approved',expectedUpdatedAt:10}});
 expect(r.status).toBe(409);
 expect(r.body.error.code).toBe('WORK_CHANGED');
});

it.each(['roleplay','goals/suggest','design-review','hint','explain','feedback','recommendation','challenge-brief'])('screens %s before academic processing',async endpoint=>{
 const body=endpoint==='goals/suggest'?{explore:'กลัวกลับบ้าน'}:{message:'I am in danger'};
 const r=await env.request('POST','/api/'+endpoint,{token,body});
 expect(r.body).toMatchObject({intent:'safeguarding',blocked:true,coachAlerted:true});
});

it('escalates and acknowledges safeguarding alerts even when SPARK_AI_TUTOR_ENABLED is false',async()=>{
 const prevTutor=process.env.SPARK_AI_TUTOR_ENABLED;
 try{
  process.env.SPARK_AI_TUTOR_ENABLED='false';
  const msg='กลัวกลับบ้าน';
  const r=await env.request('POST','/api/tutor',{token,body:{message:msg}});
  expect(r.body).toMatchObject({intent:'safeguarding',blocked:true,coachAlerted:true});

  // Normal tutoring endpoints remain disabled
  const ses=await env.request('POST','/api/spark-tutor/session',{token,body:{mode:'pbl_mentor'}});
  expect(ses.status).toBe(503);

  // Assigned coach sees safeguarding alert without quoting raw text
  const s=await env.request('GET','/api/spark-tutor/coach/summaries',{token:coach});
  expect(s.status).toBe(200);
  expect(s.body.safeguardingAlertsOnly).toBe(true);
  const alertItem=s.body.items.find(x=>x.learnerUid==='jan-pupil' && x.supportDetails?.status==='pending');
  expect(alertItem).toBeTruthy();
  const alertId=alertItem.supportDetails.id;
  expect(alertItem.supportDetails.question).not.toContain(msg);

  // Unrelated coach cannot see or acknowledge the alert
  const otherSum=await env.request('GET','/api/spark-tutor/coach/summaries',{token:unrelatedCoach});
  expect(otherSum.status).toBe(200);
  expect(otherSum.body.items.some(x=>x.supportDetails?.id===alertId)).toBe(false);
  const deniedAck=await env.request('POST','/api/spark-tutor/coach/actions/acknowledge',{token:unrelatedCoach,body:{requestId:alertId}});
  expect(deniedAck.status).toBe(403);

  // Assigned coach acknowledges cleanly and records reviewer + timestamp
  const ack=await env.request('POST','/api/spark-tutor/coach/actions/acknowledge',{token:coach,body:{requestId:alertId}});
  expect(ack.status).toBe(200);
  expect(ack.body).toMatchObject({ok:true,requestId:alertId,status:'acknowledged'});
  const stored=(await env.db.doc('schools/jan-school/supportRequests/'+alertId).get()).data();
  expect(stored.status).toBe('acknowledged');
  expect(stored.reviewedBy).toBe('jan-staff');
  expect(stored.reviewedAt).toBeTruthy();
 }finally{
  if(prevTutor===undefined) delete process.env.SPARK_AI_TUTOR_ENABLED;
  else process.env.SPARK_AI_TUTOR_ENABLED=prevTutor;
 }
});

it('keeps Mastery recording and Edmentum LTI disabled by default while ordinary approval succeeds',async()=>{
 const prevMastery=process.env.MASTERY_RECORDING_ENABLED;
 const prevLti=process.env.EDMENTUM_LTI_ENABLED;
 try{
  delete process.env.MASTERY_RECORDING_ENABLED;
  delete process.env.EDMENTUM_LTI_ENABLED;

  const ltiRes=await env.request('GET','/api/lti/config');
  expect(ltiRes.status).toBe(503);
  expect(ltiRes.body.error.code).toBe('PILOT_EXCLUDED');

  const unauthEdm=await env.request('GET','/api/edmentum/status');
  expect(unauthEdm.status).toBe(401);

  const checkRes=await env.request('GET','/api/mastery/check-competency?competency=sdl-05',{token:coach});
  expect(checkRes.status).toBe(200);
  expect(checkRes.body).toMatchObject({canRecord:false,code:'MASTERY_RECORDING_DISABLED',ordinaryApprovalAvailable:true});

  const subRef=env.db.doc('submissions/jan-ordinary-approve');
  await subRef.set({studentId:'jan-pupil',classId:'jan-class',schoolId:'jan-school',orgId:'org-welearn',status:'pending',competencies:['sdl-05'],updatedAt:5});
  const approveRes=await env.request('POST','/api/submissions/jan-ordinary-approve/evaluate',{token:coach,body:{decision:'approved',feedback:'Strong evidence',expectedUpdatedAt:5}});
  expect(approveRes.status).toBe(200);
  const recRes=await env.request('POST','/api/mastery/evaluations/jan-ordinary-approve/record',{token:coach,body:{competency:'sdl-05',feedback:'Strong evidence'}});
  expect(recRes.status).toBe(503);
  expect(recRes.body.code).toBe('MASTERY_RECORDING_DISABLED');
 }finally{
  if(prevMastery===undefined) delete process.env.MASTERY_RECORDING_ENABLED;
  else process.env.MASTERY_RECORDING_ENABLED=prevMastery;
  if(prevLti===undefined) delete process.env.EDMENTUM_LTI_ENABLED;
  else process.env.EDMENTUM_LTI_ENABLED=prevLti;
 }
});
