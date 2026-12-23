import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try {
for(const [name,route] of Object.entries({eco:'student/?view=lab',coach:'coach/',mission:'student/',hex:'student/?view=lab&hex=1'})){
const p=await browser.newPage(),base='http://127.0.0.1:5793/';
await p.setRequestInterception(true);
p.on('request',r=>r.url().startsWith(base)||r.url().startsWith('data:')?r.continue():r.abort());
p.on('pageerror',e=>(process.exitCode=1,console.error('ERROR',e.message)));
await p.setViewport({width:1280,height:850});
await p.goto(base+route,{waitUntil:'networkidle2'});
const center=selector=>p.$eval(selector,e=>e.scrollIntoView({block:'center',behavior:'instant'}));
const click=async text=>{await p.evaluate(t=>[...document.querySelectorAll('button,summary')].find(b=>b.innerText.includes(t))?.click(),text);await new Promise(r=>setTimeout(r,400))};
try{
if(name==='eco'){
await p.select('.eco-trial select','mylar_canopy');
await p.select('.eco-trial label:nth-of-type(2) select','yes');
await click('Test my prediction');
console.log(await p.$eval('.eco-trial',e=>e.innerText));
assert.match(await p.$eval('.eco-trial',e=>e.innerText),/prediction matched/);
await center('.eco-trial');
}
if(name==='coach'){
await click('Studio Supervision');
assert.match(await p.evaluate(()=>document.body.innerText),/Submission Pending/);
await click('Today');
await center('.cw-roster');
console.log(await p.evaluate(()=>document.body.innerText.slice(-540)));
await p.click('[aria-label="Review Mia Chen"]');
await p.click('.cw-evidence summary');
await center('.cw-evidence');
assert.match(await p.$eval('.cw-evidence[open]',e=>e.innerText),/interviewed/);
}
if(name==='mission'){
await click('Add a challenge');await click('Explore all four');
await center('.spark-investigation');
assert.ok(await p.$('.spark-plan[open]'));
}
if(name==='hex'){
await click('Hands-On Lab');await new Promise(r=>setTimeout(r,1200));
await p.click('.hx-role');
await click('Save trial to review');
await click('Build & explore');

await p.focus('.hx-params input[type=range]');
await p.keyboard.press('End');
await new Promise(r=>setTimeout(r,450));
await click('Save trial to review');
await click('SPARK Quest Tools');
console.log('comparison',await p.evaluate(()=>document.body.innerText.includes('How did your city change?')));
await center('.mc-card table');
const values=await p.$eval('.mc-card table',e=>e.innerText);
console.log(values);
assert.ok(await p.$$eval('.mc-card table tbody tr',rows=>rows.some(row=>row.cells[1].innerText!==row.cells[2].innerText)));
await p.reload({waitUntil:'networkidle2'});
await click('SPARK Quest Tools');
assert.equal(await p.$eval('.mc-card table',e=>e.innerText),values);
await center('.mc-card table');
}
await p.screenshot({path:'/tmp/spark-'+name+'.png'});
await p.setViewport({width:390,height:844});
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);console.log(name,'passed');
await p.screenshot({path:'/tmp/spark-'+name+'-mobile.png'});
}catch(e){process.exitCode=1;console.error(name,e.message)}
}
}finally{await browser.close()}
