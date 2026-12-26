import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const p=await browser.newPage(), base='http://127.0.0.1:5796/';
await p.setViewport({width:1300,height:950});
p.setDefaultTimeout(12000);
p.on('pageerror',e=>console.log('runtime',e.message));
const dashboard=base+'?full&coach#/coach/dashboard';
async function open(action){
 await p.goto(dashboard);
 await p.waitForSelector('.cw-roster tbody tr');
 await p.evaluate(()=>Array.from(document.querySelectorAll('button')).find(b=>b.innerText==='Studio Supervision').click());
 await p.waitForSelector('.cp-learner-card');
 return p.evaluate(action=>{
   const card=document.querySelector('.cp-learner-card');
   const learner=card.querySelector('.cp-learner-name').textContent;
   Array.from(card.querySelectorAll('button')).find(b=>b.innerText.includes(action)).click();
   return learner;
 },action);
}
try{
 await open('Evaluate Work');
 await p.waitForFunction(()=>document.body.innerText.includes('Showing the selected learner only'));
 console.log('Scoped evaluation opened');
 const learner=await open('Open in Studio');
 await p.waitForSelector('.cp-target-select');
 assert(await p.evaluate(learner=>Array.from(document.querySelectorAll('.cp-target-select option:checked')).some(o=>o.textContent.includes(learner)),learner));
 console.log('Correct learner in studio');
} catch(e){console.error(e.message,await p.evaluate(()=>document.body.innerText.slice(0,480)));process.exitCode=1}
finally{await browser.close()}
