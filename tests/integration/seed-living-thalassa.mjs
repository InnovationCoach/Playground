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
const boreas = process.argv.includes('--boreas');
const planetId = boreas ? 'boreas' : 'thalassa';
const displayName = boreas ? 'Boreas Explorer' : 'Thalassa Explorer';
const claims = { role:'student', orgId, classIds:[classId], cohortId:'cohort-wls', cohortIds:['cohort-wls'], schoolIds:['sch-bkk'] };
try {
  await auth.createUser({uid,email,displayName,emailVerified:true,password:'Synthetic-Pilot-Only-2026!'});
  await auth.setCustomUserClaims(uid,claims);
  const batch = db.batch();
  const org = db.collection('orgs').doc(orgId);
  batch.create(org,{name:'Synthetic Universe School',synthetic:true});
  batch.create(db.collection('classes').doc(classId),{orgId, coachIds:[], learnerIds:[uid], status:'active', cohortId:'cohort-wls', name:displayName + ' classroom'});
  batch.create(db.collection('universeMemberships').doc(uid),{...claims,status:'active',synthetic:true});
  batch.create(db.collection('users').doc(uid),{...claims,uid,email,displayName,status:'active',synthetic:true,
    cohort:'lower-secondary',yearLevel:'Grade 7',ageBand:'13-15',gradeLevel:7});
  batch.create(org.collection('universeWorlds').doc(planetId),{planetId,galaxyId:'lyra-spiral',stewardUids:[uid]});
  const state = saveOriginComicProgress(initialPlaygroundState(planetId),boreas ? 'scientist' : 'engineer');
  state.planets[planetId].features = ['hydroponics-bay','solar-float-array'];
  batch.create(org.collection('universePlayground').doc(uid),saveLayout(state,planetId,[
    ...(boreas ? [{partId:'battery-bank',x:4,z:3,rot:0}] : []),
    {partId:'field-lab',x:3,z:4,rot:0},{partId:'hydroponics-bay',x:5,z:4,rot:0}
  ]));
  await batch.commit();
  console.log('Created local learner',email);
} finally {
  await db.terminate();
  await deleteApp(app);
}
