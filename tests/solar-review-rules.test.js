import {readFileSync} from 'node:fs';
import {it,expect} from 'vitest';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {submitInspection,decideInspection,inspectionStatus} from '../src/features/pbl/programs/solarReview.js';

it('keeps sign-offs coach-only, durable, and bound to the inspected design',async()=>{
  const host=process.env.FIRESTORE_EMULATOR_HOST;
  if (!host?.startsWith('127.0.0.1:')) throw Error('Run with local Firestore');
  const env=await initializeTestEnvironment({projectId:'demo-solar-review',firestore:{
    host:'127.0.0.1',port:Number(host.split(':')[1]),rules:readFileSync('firestore.rules','utf8')
  }});
  const programId='solar-motion-solar-car-2026', learner='tester';
  const session=(uid,role,classIds)=>{
    const db=env.authenticatedContext(uid,{role,classIds}).firestore();
    return {doc:path=>db.doc(path),collection:name=>db.collection(name),runTransaction:f=>db.runTransaction(f),
      app:{auth:()=>({currentUser:{uid}})}};
  };
  try{
    await env.withSecurityRulesDisabled(async ctx=>{
      const db=ctx.firestore();
      await db.doc('users/tester').set({classIds:['solar']});
      await db.doc('enrolments/tester_'+programId).set({learnerId:learner,programId,status:'active'});
    });
    const student=session(learner,'student',['solar']),coach=session('coach','coach',['solar']);
    await expect(submitInspection(student,learner,6,'Car ready')).rejects.toThrow('Design approval');
    const first=await submitInspection(student,learner,4,'Drawing A');
    await assertFails(decideInspection(student,learner,4,first,true,'self'));
    await assertFails(decideInspection(session('other','coach',['elsewhere']),learner,4,first,true,'wrong class'));
    await decideInspection(coach,learner,4,first,true,'Checked A');
    const safety=await submitInspection(student,learner,6,'Inspection A');
    await decideInspection(coach,learner,6,safety,true,'Checked A');
    expect(await inspectionStatus(session(learner,'student',['solar']),learner)).toEqual({designApproved:true,safetyApproved:true});
    const second=await submitInspection(student,learner,4,'Drawing B');
    await expect(decideInspection(coach,learner,4,first,true,'Stale')).rejects.toThrow('changed');
    expect(await inspectionStatus(student,learner)).toEqual({designApproved:false,safetyApproved:false});
    await decideInspection(coach,learner,4,second,true,'Checked B');
    expect(await inspectionStatus(student,learner)).toEqual({designApproved:true,safetyApproved:false});
  } finally {await env.cleanup()}
},30000);
