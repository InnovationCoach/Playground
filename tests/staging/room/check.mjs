import puppeteer from 'puppeteer-core';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const url='https://welearn-spark-stg-jan7-2027--review-vcxsf002.web.app/room/'+(process.argv.includes('--hex')?'?hex=1':'');
const browser=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
let active;
const marker='Canopy '+Date.now();
const credentials=JSON.parse(readFileSync('/tmp/stg-auth/qa.json'));
async function login(role){
 const p=active=await (await browser.createBrowserContext()).newPage();
 p.setDefaultTimeout(14000);
 await p.setViewport({width:1360,height:930});
 p.on('pageerror',e=>console.log('error',e.message.slice(0,120)));
 p.on('response',r=>{if(r.status()>=400)console.log(r.status(),new URL(r.url()).pathname.split('/').slice(0,3).join('/'))});
 await p.goto(url);
 await p.waitForSelector('[name=email]');
 assert.equal(p.url(),url);
 await p.type('[name=email]',credentials[role].email);
 await p.type('[name=password]',credentials[role].password);
 await p.click('.sign button');
 await p.waitForSelector('.room');
 console.log(role,'signed in');
 return p;
}
async function click(p,s){
 active=p;
 await p.waitForSelector(s+':enabled');
 await p.focus(s);await p.keyboard.press('Enter');
}
async function see(p,t){
 active=p;await p.waitForFunction(t=>document.body.innerText.includes(t),{},t);
}
try{
 const s=await login('student');
 await click(s,'#mc-tab-4');
 await s.type('textarea[placeholder^="What did"]',marker+' predicted cooler roots');
 await click(s,'[aria-labelledby="mc-tab-4"] form button[type=submit]');
 await see(s,'Coach received');
 console.log('submitted');
 const c=await login('coach');
 await see(c,marker);
 await c.type('.cp-eval-feedback-input','Compare temperatures '+marker);
 await click(c,'.cp-eval-card .cp-btn-revision');
 await see(c,'Waiting for the learner');
 console.log('revision sent');
 await s.reload();await click(s,'#mc-tab-4');await see(s,'Compare temperatures '+marker);
 await s.type('input[placeholder^="Describe what"]',marker+' measured 35 C and 23.3 C');
 await click(s,'[aria-labelledby="mc-tab-4"] input[placeholder^="Describe what"] + button');
 await see(s,marker+' measured');
 await c.reload();await see(c,marker+' measured');
 await click(c,'.cp-eval-card .cp-btn-approve');
 await c.waitForFunction(t=>Array.from(document.querySelectorAll('.cp-eval-card.approved')).some(e=>e.innerText.includes(t)),{},marker);
 await s.reload();await click(s,'#mc-tab-4');await see(s,'Approved ✓');
 await see(s,marker+' measured');
 console.log('revision and approval confirmed');
 for(const p of [s,c]){
 await p.click('.room button:last-child');await p.waitForSelector('.sign');
 }
 console.log('signed out');
}catch(e){console.log(e.message.slice(0,110),await active.evaluate(()=>document.body.innerText.slice(-420)));process.exitCode=1}
finally{await browser.close()}
