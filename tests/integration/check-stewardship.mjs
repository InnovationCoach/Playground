// Run with a fresh seed-stewardship fixture, a local Vite build and a
// live test key injected into this process. Never pass the key to Chrome.
import { readFileSync } from 'node:fs';
import { preview } from 'vite';
import puppeteer from 'puppeteer-core';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getApp, deleteApp } from 'firebase-admin/app';
import assert from 'node:assert/strict';
const id=process.argv[2];
assert.match(id,/^\d+$/);
const uid='living-student-'+id, orgId='living-school-'+id;
Object.assign(process.env,{FRONTEND_URL:'http://127.0.0.1:4284',GCLOUD_PROJECT:'demo-hearisland-local',GOOGLE_CLOUD_PROJECT:'demo-hearisland-local',
 FIRESTORE_EMULATOR_HOST:'127.0.0.1:8088',FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9099',
 FIREBASE_STORAGE_EMULATOR_HOST:'127.0.0.1:9199',FUNCTION_TARGET:'api'});
let secret=process.env.SCHOOL_GEMINI_API_KEY;
delete process.env.SCHOOL_GEMINI_API_KEY;
assert.ok(secret, 'A Gemini test key is required');
const {createApp}=await import('../../server/app.js');
const {initAdmin}=await import('../../server/auth.js');
initAdmin();
const org=getFirestore().collection('orgs').doc(orgId);
const pg=org.collection('universePlayground').doc(uid);
assert.equal((await org.get()).data().synthetic,true);
assert.equal((await pg.collection('living').doc('thalassa').get()).exists,false);
const before=(await pg.get()).data();
const prior=org.collection('universeMissions').doc('prior-mission');
const oldMission=(await prior.get()).data();
assert.equal(before.buildLayouts.thalassa.items.length,51);
assert.equal((await org.collection('universeWorlds').doc('thalassa').get()).exists,false);
const app=createApp({geminiApiKey:secret});
secret=undefined;
const paths=['/api/universe/playground/living/stewardship','/api/universe/playground','/api/universe/playground/living','/api/universe/playground/living/build','/api/universe/playground/classmates'];
const server=createServer(async(req,res)=>{
 if(!paths.includes(req.url.split('?')[0]))return res.writeHead(404).end();
 try{
   const token=await getAuth().verifyIdToken((req.headers.authorization||'').slice(7));
   if(token.uid===uid && token.orgId===orgId) return app(req,res);
 } catch {}
 res.writeHead(403).end();
});
const host='127.0.0.1';
server.listen(0,host);
await once(server,'listening');
let vite, browser;
const email=uid+'@universe.example';
async function signIn() {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width: 1580, height: 960 });
  await page.setRequestInterception(true);
  page.on('request', req => {
    const url = new URL(req.url());
    const sdk = url.pathname.match(/^\/firebasejs\/[\d.]+\/(firebase-[a-z-]+-compat\.js)$/);
    if (url.hostname === 'www.gstatic.com' && sdk) {
      return req.respond({ contentType:'application/javascript', body:readFileSync('node_modules/firebase/' + sdk[1]) });
    }
    if (['localhost',host].includes(url.hostname) || ['data:','blob:'].includes(url.protocol)) return req.continue();
    return req.abort();
  });
  const url = 'http://' + host + ':' + vite.httpServer.address().port + '/?emulators=1#/dashboard/universe';
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__hearIslandUseEmulators && window.firebase?.app().options.projectId === 'demo-hearisland-local');
  const click = async text => {
    await page.waitForFunction(t=>Array.from(document.querySelectorAll('button,a')).some(b=>!b.disabled && b.innerText?.includes(t)),{},text);
    await page.evaluate(t=>Array.from(document.querySelectorAll('button,a')).find(b=>!b.disabled && b.innerText?.includes(t)).click(),text);
  };
  await click('Sign in to SPARK');
  await page.waitForSelector('#li-email');
  await page.type('#li-email',email);
  await page.type('#li-password','Synthetic-Pilot-Only-2026!');
  await page.click('.gh-auth-form button[type=submit]');
  await page.waitForFunction(()=>window.firebase.auth().currentUser);
  await page.goto(url);
  await page.waitForSelector('.spark-onboarding-footer, .uv-enter, .ls-universe-hero');
  if (await page.$('.spark-onboarding-footer')) await click('explore on my own');
  await click('Enter My Universe');
  await click('3D Build Bay');
  await page.waitForSelector('.bb-overlay');
  await page.waitForSelector('[aria-label^="Row 5, column 4: Field Lab"]',{timeout:4500});
  await page.waitForSelector('.bb-living');
  return {page,click};
}

try {
  const port=server.address().port;
  vite = await preview({preview:{host,port:4284,strictPort:true,proxy:{'/api':'http://'+host+':'+port}}});

  browser = await puppeteer.launch({ executablePath:process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless:true,args:['--enable-unsafe-swiftshader'] });
  const {page, click} = await signIn();
  assert.deepEqual((await pg.get()).data(),before);
  assert.equal((await pg.collection('living').doc('thalassa').get()).exists,false);
  const build=()=>page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/living/build') && r.status()===200,{timeout:30000}).then(r=>r.json());
  const initial=build();
  await click('Save base');
  const {mission,grid,items}=await initial;
  assert.equal(items.length,51);
  assert.equal(grid.balance,-15);
  assert.equal(mission.source,'gemini');
  assert.match(mission.model,/^gemini-/);
  await page.waitForFunction(t=>document.querySelector('.bb-living')?.innerText.includes(t),{},mission.title);
  await page.click('.bb-living article summary');
  assert.ok(await page.evaluate(h=>document.querySelector('.bb-living').innerText.includes(h),mission.hint));
  console.log(mission.title,mission.challenge,mission.hint);
  await click('Corridor');
  const cell='[aria-label^="Row 5, column 9:"]';
  await page.click(cell);
  await page.click(cell);
  const second=build();
  await click('Save base');
  const edited=await second;
  assert.equal(edited.items.length,52);
  assert.equal(edited.mission.id,mission.id);
  await new Promise(resolve=>setTimeout(resolve,10000));
  await page.reload({waitUntil:'domcontentloaded'});
  await click('Enter My Universe');
  await click('3D Build Bay');
  await page.waitForSelector('.bb-overlay');
  await page.waitForSelector('[aria-label^="Row 5, column 9: Corridor"]');
  await page.waitForFunction(t=>document.querySelector('.bb-living')?.innerText.includes(t),{},mission.title);
  console.log('PASS Check 4: corridor and same mission after ten seconds and reload');
  const after=(await pg.get()).data();
  const world=(await pg.collection('living').doc('thalassa').get()).data();
  const saved=(await org.collection('universeMissions').doc(world.mission.id).get()).data();
  assert.equal(saved.source,'gemini');
  assert.equal(saved.gap,15);
  assert.equal(after.credits,250);
  assert.deepEqual(after.completedMissionIds,before.completedMissionIds);
  assert.deepEqual((await prior.get()).data(),oldMission);
  assert.deepEqual(world.items.slice(0,51),before.buildLayouts.thalassa.items);
  assert.deepEqual(world.items,after.buildLayouts.thalassa.items);
  assert.equal(world.items.length,52);
  assert.equal((await org.collection('universeMissions').get()).size,2);
  assert.deepEqual((await org.collection('universeWorlds').doc('thalassa').get()).data().stewardUids,[uid]);
  console.log('Verified one assignment, prior mission unchanged, all 51 original parts plus one corridor, 250 credits, one new Gemini mission.');
} finally {
  await browser?.close();
  vite?.httpServer.close();
  server.close();server.closeAllConnections();
  await deleteApp(getApp());
}
