// Only creates new, isolated synthetic records in the normal SPARK emulators.
import assert from 'node:assert/strict';
import { initialPlaygroundState } from '../../src/features/universe/playground/playgroundModel.js';
import { saveOriginComicProgress } from '../../src/features/universe/playground/story/originComic.js';
import { saveLayout } from '../../src/features/universe/playground/buildBay.js';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8088');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:9099');
assert.equal(process.env.GCLOUD_PROJECT,'demo-hearisland-local');
const { initializeApp, deleteApp } = await import('firebase-admin/app');
const { getAuth } = await import('firebase-admin/auth');
const { getFirestore } = await import('firebase-admin/firestore');
const app = initializeApp({ projectId: process.env.GCLOUD_PROJECT });
const db = getFirestore(app);
const auth = getAuth(app);
const id = process.argv[2] || '1';
assert.match(id,/^[0-9]{1,6}$/);
const uid = 'living-student-' + id;
const orgId = 'living-school-' + id;
const classId = 'living-class-' + id;
const email = uid + '@universe.example';
const displayName = 'Synthetic Explorer';
const claims = { role:'student', orgId, classIds:[classId], cohortId:'cohort-wls', cohortIds:['cohort-wls'], schoolIds:['sch-bkk'] };
try {
  await auth.createUser({uid,email,displayName,emailVerified:true,password:'Synthetic-Pilot-Only-2026!'});
  await auth.setCustomUserClaims(uid,claims);
  const batch = db.batch();
  const org = db.collection('orgs').doc(orgId);
  batch.create(org,{name:'Synthetic Universe School',synthetic:true});
  batch.create(db.collection('classes').doc(classId),{orgId, coachIds:[], learnerIds:[uid], status:'active', cohortId:'cohort-wls', name:'Synthetic classroom'});
  batch.create(db.collection('users').doc(uid),{...claims,uid,email,displayName,status:'active',synthetic:true,
    cohort:'lower-secondary',yearLevel:'Grade 7',ageBand:'13-15',gradeLevel:7});
  const state = saveOriginComicProgress(initialPlaygroundState('thalassa'),'scientist');
  state.credits = 250;
  state.completedMissionIds = ['prior-mission'];
  state.journey = {...state.journey,kits:{'crew-storm-shelter':true}};
  const kit = {'storm-frame':4,'rain-tank':1,'shelter-pod':4,'rain-gauge':1,
    'wind-sensor':2,'crew-pod':4,'battery-bank':4,'storm-alarm':1,corridor:29};
  const parts = Object.entries(kit).flatMap(([id,n])=>Array(n).fill(id));
  const items = [{partId:'field-lab',x:3,z:4,rot:0}];
  for (let z=1; z<=6; z++) for (let x=0; x<9; x++) {
    if ((z===4 && [3,4,8].includes(x)) || !parts.length) continue;
    items.push({partId:parts.shift(),x,z,rot:0});
  }
  assert.equal(items.length,51);
  batch.create(org.collection('universeMissions').doc('prior-mission'),{uid,status:'completed',planetId:'ignis'});
  batch.create(org.collection('universePlayground').doc(uid),saveLayout(state,'thalassa',items));
  await batch.commit();
  console.log('Created local learner',email);
} finally {
  await db.terminate();
  await deleteApp(app);
}
