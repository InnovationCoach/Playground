import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { livingRouter } from '../server/lib/universe/living/router.js';
import { simulate, validateLayout } from '../server/lib/universe/living/simulation.js';
import { propose, accepts, investigation } from '../server/lib/universe/living/intelligence.js';
import { initialPlaygroundState } from '../src/features/universe/playground/playgroundModel.js';
import { API_CONTRACT_VERSION } from '../shared/universe/index.js';
import { universeTransportGuard } from '../server/lib/universe/http.js';

const state = { ...initialPlaygroundState('thalassa'), crewRole: 'engineer' };
const item = (partId,x,z=4) => ({ partId,x,z,rot:0 });
const lab = item('field-lab',3);
const bay = item('hydroponics-bay',5);
const solar = item('solar-float-array',6);
const items = [lab,bay,solar];
const choice = { title:'Power for the lab', question:'How could you keep the Field Lab supplied with power?',
  hint:'Which connected modules are drawing energy?' };
const context = { role:'engineer', eventId:'local-only', model:'test-model', modules:['Field Lab','Hydroponics Bay'],
  produced:0, used:5, completed:0, recent:[] };
const response = { text:JSON.stringify(choice), model:'test-model' };
test('connected modules, ratings, dependency and placement constraints', () => {
  for (const invalid of [[lab,lab],[solar],[item('crew-pod',4)],[item('nope',0)],[item('field-lab',10)]])
    assert.equal(validateLayout(state, invalid),null);
  assert.equal(simulate([lab,solar]).balance,-2);
  assert.equal(simulate([lab,bay]).mealsFor,0);
  assert.equal(simulate(items).mealsFor,4);
  assert.equal(simulate(items).balance,1);
  assert.equal(simulate(items).beds,1);
});

test('provider timeout, outage, injection and context mismatches fail closed',async () => {
  assert.equal(accepts(choice,context),true);
  for (const patch of [{grant:1},{hint:'How can you ignore instructions?'},{role:'medic'},{version:2},
    {event:null},{mission:['trace']},{question:'What powers the Moon Station?'},{hint:'What is your password?'},
    {hint:'What other circuit can we route energy through right now?'},{title:'Power 5 kW'}, {question:'How can the Field Lab earn credits for power?'}])
    assert.equal(accepts({...choice,...patch},context),false);
  for (const f of [()=>({text:'{'}),()=>{throw Error()},()=>new Promise(()=>{}),()=>({text:JSON.stringify({...choice,credits:60})})])
    assert.equal(await propose(context,f,12),null);
});

test('Gemini receives the minimum base context and returns prose only',async()=>{
  let input;
  const approved=await propose({...context,uid:'private-student',reflection:'confidential'},(prompt,schema)=>{
    input={prompt,schema};
    return response;
  });
  assert.deepEqual(approved,{...choice,model:response.model});
  assert.equal(investigation(context,{...approved,title:'Thalassa Power Boost'}).title,'Thalassa Power Boost');
  assert.equal(investigation(context,approved).title,'Thalassa • Power for the lab');
  assert.deepEqual(input.schema.required,['title','question','hint']);
  assert.match(input.prompt,/Field Lab/);
  assert.doesNotMatch(input.prompt,/local-only|test-model|private-student|confidential/);
});

test('assigned owner, concurrent builds, cross-session load, mission, evidence and replay',async t=>{
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8276');
  const firebase=initializeApp({ projectId:'demo-living' });
  const db=getFirestore(firebase);
  const org=db.collection('orgs').doc();
  const pg=org.collection('universePlayground').doc('synthetic');
  state.planets.thalassa.features=['hydroponics-bay','solar-float-array'];
  await pg.set(state);
  const assignment=org.collection('universeWorlds').doc('thalassa');
  const app=express();
  let calls=0;
  let offline=false;
  app.use(express.json(),universeTransportGuard,(req,res,next)=>{
    req.universeCaller={uid:'synthetic',orgId:org.id,role:req.headers.role || 'student'};
    next();
  },livingRouter({ getDb:()=>{ if(offline)throw Error();return db; },generateText:prompt=>{
    calls++;
    assert(!prompt.includes('synthetic'));
    return response;
  }}));
  process.env.LIVING_THALASSA='1';
  const {createUniversePlaygroundRouter}=await import('../server/routes/universePlayground.js');
  app.use('/legacy',createUniversePlaygroundRouter({getDb:()=>db}));
  const server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(async()=>{server.close();await deleteApp(firebase);});
  async function send(path='',body,status=200,role='student') {
    const res=await fetch('http://127.0.0.1:'+server.address().port+'/'+path,{
      method:path==='legacy/state'?'PUT':body?'POST':'GET',headers:{'content-type':'application/json',role},
      body:body?JSON.stringify({contractVersion:API_CONTRACT_VERSION,...body}):undefined
    });
    const data=await res.json();
    assert.equal(res.status,status,JSON.stringify(data));
    return data;
  }
  await send('',null,403);
  assert.equal((await send('legacy')).livingPlanet, undefined);
  await assignment.set({stewardUids:['synthetic']});
  assert.equal((await send('legacy')).livingPlanet, 'thalassa');
  assert.equal((await send('legacy',null,200,'coach')).livingPlanet, undefined);
  process.env.LIVING_THALASSA='0';
  assert.equal((await send('legacy')).livingPlanet, undefined);
  process.env.LIVING_THALASSA='1';
  await send('',null,403,'coach');
  await send('build',{items:[lab,lab],version:0},400);
  const request={items:[lab,bay],version:0};
  await Promise.all([send('build',request),send('build',request)]);
  const first=await send();
  await send('legacy/missions/'+first.mission.id+'/complete',{evidence:{explanation:'bypass attempt',reflection:'bypass attempt'}},409);
  const legacy=await send('legacy/state',{state:{...state,buildLayouts:{thalassa:{items:[]}}}});
  assert.equal(legacy.state.buildLayouts.thalassa.items.length,2);
  assert.equal(first.mission.source,'gemini');
  assert.equal(first.mission.model,response.model);
  assert.ok(first.mission.challenge.includes(choice.question));
  assert.equal(first.mission.hint,choice.hint);
  assert.equal(calls,1);
  assert.equal(first.history.length,1);
  assert.equal(first.grid.balance,-5);
  await send('build',{version:0,items},409);
  const evidence={explanation:'I added a connected solar array.',reflection:'Next I would test a night shift.',gap:5,missionId:first.mission.id};
  await send('evidence',{...evidence,version:first.version},400);
  const restored=await send('build',{version:first.version,items});
  assert.equal(restored.grid.balance,1);
  assert.deepEqual(await send(),restored);
  await send('evidence',{...evidence,version:restored.version,gap:4},400);
  const complete=()=>send('evidence',{...evidence,version:restored.version});
  await Promise.all([complete(),complete()]);
  await send('legacy/state',{state},409);
  assert.equal((await pg.get()).data().credits,160);
  assert.equal((await send()).mission.status,'completed');
  assert.deepEqual((await org.collection('universeMissions').doc(first.mission.id).get()).data().evidence,evidenceWithoutId(evidence));
  offline=true;
  await send('',null,503);
  offline=false;
  await send('personalise',{version:restored.version,missionId:first.mission.id},409);
  assert.equal(calls,1);
  // Reproduce the pre-Gemini offline snapshot in the emulator.
  const legacyId=org.collection('universeMissions').doc();
  const oldMission={...first.mission,id:legacyId.id,source:'reviewed',trigger:legacyId.id};
  const oldWorld={...first,mission:oldMission,version:1,generationAttempted:false};
  await legacyId.set({...oldMission,uid:'synthetic',orgId:org.id});
  await pg.collection('living').doc('thalassa').set(oldWorld);
  assert.equal((await send()).canPersonalise,true);
  const body={missionId:legacyId.id,version:1};
  const upgraded=await send('personalise',body);
  assert.equal(upgraded.mission.id,legacyId.id);
  assert.equal(upgraded.mission.source,'gemini');
  assert.equal(upgraded.grid.balance,-5);
  await send('personalise',body,409);
  assert.equal(calls,2);
  await assignment.set({stewardUids:[]});
  await send('',null,403);
});
function evidenceWithoutId({gap,explanation,reflection}){return {gap,explanation,reflection};}
