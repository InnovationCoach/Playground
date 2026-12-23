import {afterAll,afterEach,beforeAll,it,expect,vi} from 'vitest';
import {setupApiTestEnv} from './api-test-helper.js';
import {edmentumClient as vendor} from '../../server/lib/edmentumClient.js';
import {resolveMasteryCredit} from '../../server/lib/masteryCompetencyMap.js';
let env, token, coach;
beforeAll(async()=>{
  env=await setupApiTestEnv();
  const shared={orgId:'org-welearn',classIds:['jan-class'],schoolIds:['jan-school']};
  await env.db.doc('schools/jan-school').set({status:'active'});
  await env.db.doc('classes/jan-class').set({schoolId:'jan-school',coachIds:['jan-staff']});
  for (const [uid,role] of [['jan-pupil','student'],['jan-staff','teacher']]){
    const profile={...shared,role};
    await env.db.doc('users/'+uid).set({...profile,uid,status:'active',sisId:'S12',edmentumUserId:71});
    const t=await env.getIdToken(uid,profile);
    if(role==='student') token=t; else coach=t;
  }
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
