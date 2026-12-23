import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {initializeApp} from 'firebase/app';
import {getAuth,signInWithEmailAndPassword,signOut} from 'firebase/auth';
import {getFirestore,getDocs,collection} from 'firebase/firestore/lite';
const read=name=>JSON.parse(readFileSync('/tmp/stg-auth/'+name+'.json'));
const cfg=read('sdk').result.sdkConfig;
assert.equal(cfg.projectId,'welearn-spark-stg-jan7-2027');
const app=initializeApp(cfg), auth=getAuth(app), db=getFirestore(app);
const work=room=>getDocs(collection(db,'rooms',room,'work'));
const denied=fn=>assert.rejects(fn,e=>e.code==='permission-denied');
await denied(()=>work('qa'));
for(const pair of ['qa','review']){
 for(const account of Object.values(read(pair))){
  await signInWithEmailAndPassword(auth,account.email,account.password);
  await denied(()=>work(pair==='qa'?'review':'qa'));
  const docs=await work(pair);
  console.log(account.localId,'isolated',docs.size,docs.docs.map(d=>d.data().status).slice(0,3));
  await signOut(auth);
 }
}
