import express from 'express';
import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
const projectId='demo-spark-rehearsal';
if(process.env.GCLOUD_PROJECT!==projectId||process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:18388'||process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:19399') throw Error('Local emulators required');
for(const key of Object.keys(process.env)) if(/MASTERY|EDMENTUM|GEMINI|GOOGLE_API_KEY|GOOGLE_APPLICATION_CREDENTIALS/.test(key)) delete process.env[key];
process.env.SPARK_AI_TUTOR_ENABLED='true';
initializeApp({projectId});
const {createApp}=await import('../../server/app.js');
const server=express(), auth=getAuth(), db=getFirestore();
await db.doc('schools/school-wls-pbl').set({status:'active',name:'Synthetic school'});
const shared={classIds:['garden','city'],schoolIds:['school-wls-pbl'],orgId:'org-welearn'};
for(const [id,programId] of [['garden','ecocool-smart-garden-2026'],['city','hex-city-thailand-2026']]){
 await db.doc('classes/'+id).set({programId,name:id,schoolId:shared.schoolIds[0],orgId:shared.orgId,coachIds:['demo-coach'],learnerIds:['demo-practice','demo-peer','demo-student']});
}
for(const [uid,displayName,role] of [['demo-student','Alex','student'],['demo-peer','Bee','student'],['demo-practice','Sam','student'],['demo-coach','Coach Ploy','coach']]){
 const claims={...shared,role};
 await auth.createUser({uid,email:uid+'@example.invalid',displayName});
 await auth.setCustomUserClaims(uid,claims);
 await db.doc('users/'+uid).set({...claims,uid,displayName,cohort:'Garden',status:'active',ageBand:'11-13'});
}
await db.doc('enrolments/demo-student_solar-motion-solar-car-2026').set({
 learnerId:'demo-student',programId:'solar-motion-solar-car-2026',status:'active'
});
server.use((req,res,next)=>{
 if(req.headers.host!=='127.0.0.1:5796'||(req.headers.origin && req.headers.origin!=='http://127.0.0.1:5796'))return res.sendStatus(403);
 res.set('Content-Security-Policy',"default-src 'self'; connect-src 'self' http://127.0.0.1:19399 http://127.0.0.1:18388; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:");
 next();
});
server.get('/local-session',async(req,res)=>{
 const uid='practice' in req.query?'demo-practice':'coach' in req.query?'demo-coach':'peer' in req.query?'demo-peer':'demo-student';
 res.set('Cache-Control','no-store').json({token:await auth.createCustomToken(uid),projectId,authPort:19399,dbPort:18388});
});
server.use(express.static('/tmp/spark-journey-ui'));
server.use(createApp());
server.listen(5796,'127.0.0.1',()=>console.log('Rehearsal ready'));
