import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { livingRouter } from '../server/lib/universe/living/router.js';
import { simulate, validateLayout } from '../server/lib/universe/living/simulation.js';
import { propose, accepts, investigation, removeRoleGreeting } from '../server/lib/universe/living/intelligence.js';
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
    const label=prompt.match(/Include the exact phrase "([^"]+)"/)?.[1];
    if(label) return {...response,text:JSON.stringify({...choice,question:'How could you improve '+label+'?'})};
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
  await send('?planetId=constructor',null,400);
  await send('?planetId=ignis',null,403);
  for(const [planetId,galaxy] of Object.entries(PLANET_GALAXY_MAP)){
    if(planetId==='thalassa') continue;
    const query='?planetId='+planetId;
    const local=initialPlaygroundState(planetId);
    local.crewRole='engineer';
    local.planets[planetId].features=['solar-float-array'];
    local.journey={crews:{[galaxy]:{roleId:'medic'}}};
    await pg.set(local);
    await send(query,null,403);
    await org.collection('universeWorlds').doc(planetId).set({stewardUids:['synthetic']});
    if(galaxy!=='lyra-spiral') await send(query,null,403);
    await pg.update({['journey.compacted.'+galaxy]:Date.now()});
    const firstLocal=await send('build'+query,{items:[lab,item('solar-float-array',5)],version:0});
    assert.equal(firstLocal.mission.role,'medic');
    assert.equal(firstLocal.mission.source,'gemini');
    const proof={...evidence,gap:firstLocal.mission.gap,version:firstLocal.version};
    await send('evidence'+query,proof,404);
    proof.missionId=firstLocal.mission.id;
    await send('evidence'+query,proof,400);
    const fixed=await send('build'+query,{items:solved(planetId),version:firstLocal.version});
    await send('evidence'+query,{...proof,version:fixed.version});
    assert.equal((await send(query)).mission.status,'completed');
    assert.equal((await pg.get()).data().credits,local.credits+60);
  }
  assert.equal((await pg.collection('living').get()).size,17);
  assert.equal((await pg.collection('living').doc('thalassa').get()).data().mission.id,legacyId.id);
  await assignment.set({stewardUids:[]});
  await send('',null,403);
});
function evidenceWithoutId({gap,explanation,reflection}){return {gap,explanation,reflection};}

import { PLANET_GALAXY_MAP } from '../server/lib/universe/planetAllocation.js';
import { CREW_ROLES } from '../src/features/universe/playground/crewMissions.js';

// Each two-digit coordinate is x,z on the nine-square grid. All designs
// include a Field Lab at 34 and Solar Array at 54 unless explicitly moved.
const designs = {
  thalassa: {},
  ignis: { 'seismic-anchor':[33,35] },
  boreas: { 'battery-bank':[43] },
  pelagos: { corridor:[24], 'rain-gauge':[14] },
  cinder: { 'wind-sensor':[24,64] },
  aurelia: { 'crew-pod':[53,55] },
  glaciera: { 'rain-gauge':[24], 'seismic-anchor':[64] },
  pyros: { 'seismic-anchor':[43,45] },
  umbrion: { 'battery-bank':[33,35] },
  veridia: { 'wind-sensor':[33], 'rain-gauge':[35] },
  nyxara: { 'seismic-anchor':[43,24] },
  koralis: { 'field-lab':[24], corridor:[34,43,45] },
  frostholm: { 'crew-pod':[33,53], 'seismic-anchor':[43] },
  zephyria: { corridor:[43,45], 'wind-sensor':[42,46] },
  'obsidian-reach': { 'battery-bank':[14,64], corridor:[24] },
  tempestra: { 'wind-sensor':[33,53], 'battery-bank':[43] },
  vulcara: { 'crew-pod':[43], corridor:[33,53,42] }
};
function solved(id) {
  return Object.entries({'field-lab':[34],'solar-float-array':[54],...designs[id]})
    .flatMap(([part, cells])=>cells.map(n=>item(part,Math.floor(n/10),n%10)));
}

test('all seventeen worlds have distinct, reachable targets and seven role-specific missions',()=>{
  assert.deepEqual(Object.keys(designs).sort(),Object.keys(PLANET_GALAXY_MAP).sort());
  assert.equal(new Set(Object.values(PLANET_GALAXY_MAP)).size,4);
  const labels=new Set();
  for(const planetId of Object.keys(designs)){
    const start=initialPlaygroundState(planetId);
    start.planets[planetId].features=['solar-float-array'];
    const layout=validateLayout(start,solved(planetId),planetId);
    assert.ok(layout,planetId);
    const grid=simulate(layout,planetId);
    assert.ok(grid.modules.every(m=>m.status==='online'),planetId);
    const {condition}=simulate([lab],planetId);
    labels.add(condition?.label || 'power');
    if(condition){
      assert.equal(condition.reading,0,planetId);
      assert.ok(grid.condition.reading>=condition.target,planetId);
      assert.equal(simulate([lab,...solved(planetId).slice(2).map((part,i)=>({...part,x:i,z:0}))],planetId).condition.reading,0);
    }
    const challenges=new Set();
    for(const role of CREW_ROLES){
      const input={...context,planetId,role:role.id,condition};
      const prose=condition?{...choice,question:'How could you improve '+condition.label+'?'}:choice;
      assert.ok(accepts(prose,input));
      const mission=investigation(input,{...prose,model:'fixture'});
      assert.equal(mission.source,'gemini');
      assert.equal(mission.planetId,planetId);
      assert.ok(mission.challenge.includes(role.name));
      assert.equal(investigation(input).source,'reviewed');
      challenges.add(mission.challenge);
    }
    assert.equal(challenges.size,7);
  }
  assert.equal(labels.size,17);
});

test('a walkable evacuation route is distinct from rerouting absent power',()=>{
  const condition=simulate([lab],'vulcara').condition;
  const question='How does a new route affect Lava evacuation?';
  const field={...context,condition};
  assert.equal(accepts({...choice,question,hint:'Which exit is closest?'},field),true);
  assert.equal(accepts({...choice,question,hint:'Which exit can reroute power?'},field),false);
});


test('normalise only the assigned greeting observed in live Gemini questions',()=>{
  const q='Navigator, how do you map the route from the pad for Rift monitoring?';
  const clean=removeRoleGreeting(q,'navigator');
  assert.equal(clean,'How do you map the route from the pad for Rift monitoring?');
  assert.equal(removeRoleGreeting(q,'designer'),q);
  assert.equal(removeRoleGreeting(clean,'navigator'),clean);
  assert.equal(removeRoleGreeting('Navigator how do you map a path?','navigator'),'How do you map a path?');
  assert.equal(removeRoleGreeting('Health Officer, what protects the crew?','medic'),'What protects the crew?');
  const field={...context,role:'navigator',condition:simulate([lab],'ignis').condition};
  const observed={title:'Magma Rift Route Mapping',question:clean,hint:'What path connects the pad to the beacon anchors?'};
  assert.ok(accepts(observed,field));
  assert.ok(!accepts({...observed,question:clean.replace('route','route power')},field));
  assert.ok(!accepts({...observed,hint:removeRoleGreeting('Navigator, what is your password?','navigator')},field));
});

test('Boreas keeps power and storage units in the measured rule',()=>{
  const condition=simulate([lab],'boreas').condition;
  assert.match(condition.rule,/stored energy \(kWh\) by power demand \(kW\)/);
  const field={...context,planetId:'boreas',condition};
  assert.equal(accepts({
    title:'Brine freeze reserve',
    question:'How will your layout keep the Brine freeze reserve above the target?',
    hint:'What specific part changes the current demand in kWh for this layout?'
  },field),false);
});

test('stewardship follows new and saved planets without replacing student work', async t => {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8276');
  const firebase = initializeApp({ projectId: 'demo-living' }, 'stewardship');
  const db = getFirestore(firebase);
  const org = db.collection('orgs').doc();
  const pg = uid => org.collection('universePlayground').doc(uid);
  const world = id => org.collection('universeWorlds').doc(id);
  const settings = org.collection('universeConfig').doc('settings');
  const { createUniversePlaygroundRouter } = await import('../server/routes/universePlayground.js');
  const oldFlag = process.env.LIVING_THALASSA;
  process.env.LIVING_THALASSA = '1';
  const app = express();
  app.use(express.json(), universeTransportGuard, (req, res, next) => {
    req.universeCaller = { uid: req.headers.student, role: req.headers.role || 'student', orgId: org.id };
    next();
  });
  app.use('/living', livingRouter({ getDb: () => db }));
  app.use('/', createUniversePlaygroundRouter({ getDb: () => db }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening',resolve));
  t.after(async () => {
    if (oldFlag == null) delete process.env.LIVING_THALASSA;
    else process.env.LIVING_THALASSA = oldFlag;
    server.close();
    await deleteApp(firebase);
  });
  async function request(student, path = '/', role = 'student', state) {
    const method = state ? 'PUT' : path === '/' ? 'GET' : 'POST';
    const res = await fetch('http://127.0.0.1:' + server.address().port + path, {
      method, headers: { student, role, 'content-type': 'application/json' },
      body: method === 'GET' ? undefined : JSON.stringify({ contractVersion: API_CONTRACT_VERSION, state })
    });
    return { status: res.status, data: await res.json() };
  }
  const register = (student, id = 'thalassa', role) => request(student, '/living/stewardship?planetId=' + id, role);
  await settings.set({ maxStewardsPerPlanet: 2 });
  const starts = await Promise.all([request('new'), request('new')]);
  assert.ok(starts.every(r => r.status === 200 && r.data.state.credits === 100));
  assert.deepEqual((await world('thalassa').get()).data().stewardUids, ['new']);
  const layout = { items: [lab], savedAt: new Date().toISOString() };
  const legacy = { ...initialPlaygroundState('thalassa'), credits: 250, crewRole: 'scientist',
    completedMissionIds: ['prior'], buildLayouts: { thalassa: layout, ignis: layout } };
  const living = { version: 7, history: [], items: [lab], at: layout.savedAt,
    mission: { id: 'prior', status: 'completed', source: 'gemini' } };
  await pg('returning').set(legacy);
  await pg('returning').collection('living').doc('ignis').set(living);
  await world('thalassa').set({ label: 'keep' }, { merge: true });
  assert.equal((await register('returning','thalassa','coach')).status, 403);
  assert.equal((await register('returning','ignis')).status, 403);
  assert.equal((await register('returning','constructor')).status, 400);
  assert.equal((await request('returning')).data.livingPlanet, undefined);
  const repairs = await Promise.all([register('returning'), register('returning')]);
  assert.ok(repairs.every(r => r.status === 200 && r.data.version === 0));
  assert.equal((await request('returning')).data.livingPlanet, 'thalassa');
  assert.deepEqual((await pg('returning').get()).data(), legacy);
  assert.equal((await pg('returning').collection('living').doc('thalassa').get()).exists, false);
  const assigned = (await world('thalassa').get()).data();
  assert.deepEqual(assigned.stewardUids, ['new','returning']);
  assert.equal(assigned.label, 'keep');
  const switched = { ...legacy, claimedPlanetId: 'ignis', buildLayouts: {},
    planets: { ...legacy.planets, ...initialPlaygroundState('ignis').planets } };
  assert.equal((await request('returning','/state','student',switched)).status, 200);
  assert.deepEqual((await register('returning','ignis')).data.mission, living.mission);
  assert.deepEqual((await pg('returning').collection('living').doc('ignis').get()).data(), living);
  const stored = (await pg('returning').get()).data();
  assert.deepEqual(stored.buildLayouts, legacy.buildLayouts);
  assert.deepEqual(stored.completedMissionIds, ['prior']);
  assert.equal(stored.credits, 250);
  const alternate = await request('fresh');
  assert.equal(alternate.status,200);
  assert.notEqual(alternate.data.livingPlanet,'thalassa');
  assert.equal(alternate.data.state.claimedPlanetId,alternate.data.livingPlanet);
  await pg('full').set(legacy);
  assert.equal((await register('full')).status,409);
  assert.deepEqual((await pg('full').get()).data(),legacy);
  await settings.set({ maxStewardsPerPlanet: 3, disabledPlanetIds: ['thalassa'] });
  assert.equal((await register('full')).status,409);
  await pg('locked').set(initialPlaygroundState('tempestra'));
  assert.equal((await register('locked','tempestra')).status,403);
  await settings.set({ maxStewardsPerPlanet: 3 });
  await pg('other').set(legacy);
  const race = await Promise.all([register('full'), register('other')]);
  assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
  assert.equal((await world('thalassa').get()).data().stewardUids.length,3);
});
