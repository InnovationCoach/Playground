// Full SPARK UI, Firebase Auth and Firestore emulators. No live provider by default.
// Supply a fresh numeric ID created with seed-living-thalassa.mjs.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';

const id = process.argv[2];
assert.match(id, /^\d{1,6}$/);
const email = 'living-student-' + id + '@universe.example';
const live = process.argv.includes('--verify-live');
const boreas = process.argv.includes('--boreas');
const host = '127.0.0.1';
let backend, vite, browser, modelCalls = 0;
const sample = boreas ? {
  title:'Brine freeze reserve', question:'How can you increase the Brine freeze reserve?',
  hint:'What happens when you add another Battery Bank?'
} : {
  title: 'Keep the lab running', question: 'How could you restore power to the Field Lab?',
  hint: 'Which modules draw power from the grid?'
};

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
  await page.waitForSelector('.bb-living');
  return { page, click, context };
}

try {
  let port = 4281;
  if (!live) {
    Object.assign(process.env, {
      GCLOUD_PROJECT:'demo-hearisland-local', GOOGLE_CLOUD_PROJECT:'demo-hearisland-local',
      FIRESTORE_EMULATOR_HOST:'127.0.0.1:8088', FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9099',
      FIREBASE_STORAGE_EMULATOR_HOST:'127.0.0.1:9199', LIVING_THALASSA:'1'
    });
    const { createApp } = await import('../../server/app.js');
    const app = createApp({ geminiApiKey:'', modelAdapter: async input => {
      modelCalls++;
      assert.equal(input.generationConfig.responseMimeType, 'application/json');
      assert.deepEqual(input.generationConfig.responseSchema.required,['title','question','hint']);
      assert.ok(!JSON.stringify(input).includes(email));
      return { response:{ modelVersion:'fixture', text:()=>JSON.stringify(sample) } };
    } });
    backend = app.listen(0,host);
    await once(backend,'listening');
    port = backend.address().port;
  }
  vite = await createServer({server:{host,port:4282,strictPort:true,proxy:{'/api':'http://'+host+':'+port}}});
  await vite.listen();
  browser = await puppeteer.launch({ executablePath:process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless:true,args:['--enable-unsafe-swiftshader'] });
  const {page, click, context} = await signIn();
  const response = (p,path) => p.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/playground/living'+path) && r.status()===200,{timeout:30000}).then(r=>r.json());
  const first = response(page,'/build');
  await click('Save base');
  const {mission,grid} = await first;
  console.log({source:mission.source,model:mission.model,title:mission.title});
  assert.equal(mission.source,'gemini');
  assert.equal(grid.balance,-5);
  if (live) assert.match(mission.model,/^gemini-/);
  else assert.equal(mission.model,'fixture');
  await page.waitForFunction(t=>document.querySelector('.bb-living')?.innerText.includes(t),{},mission.title);
  await page.click('.bb-living article summary');
  assert.ok(await page.evaluate(h=>document.querySelector('.bb-living').innerText.includes(h),mission.hint));
  if (live) await page.screenshot({path:'docs/living-universe/' + (boreas ? 'boreas-' : '') + 'gemini-mission.png'});
  if (boreas) {
    assert.equal(mission.planetId,'boreas');
    assert.equal(mission.role,'scientist');
    assert.equal(grid.condition.reading,4);
    await click('Battery Bank');
    const backup='[aria-label^="Row 6, column 5:"]';
    await page.click(backup);
    await page.click(backup);
  }
  await click('Solar Array');
  const cell='[aria-label^="Row 5, column 7:"]';
  await page.click(cell);
  await page.click(cell);
  const repaired = response(page,'/build');
  await click('Save base');
  assert.equal((await repaired).grid.balance,1);
  await page.waitForSelector('[name=gap]');
  await page.type('[name=gap]',boreas ? '4' : '5');
  await page.type('[name=explanation]',boreas ? 'Two banks provide eight hours of backup at this load.' : 'The array supplies six kW for a five kW load.');
  await page.type('[name=reflection]','Next I would test battery capacity after dark.');
  const evidence = response(page,'/evidence');
  await click('Submit evidence');
  assert.equal((await evidence).mission.status,'completed');
  await context.close();
  const again = await signIn();
  await again.page.waitForFunction(()=>document.querySelector('.bb-living')?.innerText.includes('Investigation complete'));
  await again.page.click('.bb-living summary');
  const summary = await again.page.$eval('.bb-living',el=>el.innerText);
  assert.ok(summary.includes(mission.title) && summary.includes('Evidence recorded') && summary.includes('6 kW in − 5 kW used = 1 kW'));
  if (!live) assert.equal(modelCalls,1);
  if (live) await again.page.screenshot({path:'docs/living-universe/' + (boreas ? 'boreas-' : '') + 'gemini-return.png'});
  console.log('PASS',live?'live Gemini':'controlled adapter','sign-in, mission, hint, repair, evidence and new session');
} finally {
  await browser?.close();
  await vite?.close();
  backend?.close();
  if (backend) {
    const {getApps,deleteApp}=await import('firebase-admin/app');
    await Promise.all(getApps().map(deleteApp));
  }
}
