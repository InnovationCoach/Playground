import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const student=await browser.newPage(),coachPage=await (await browser.createBrowserContext()).newPage();let p=student;
p.on('pageerror',e=>console.log('runtime',e.message));p.setDefaultTimeout(16000);
const see=t=>p.waitForFunction(t=>document.body.innerText.includes(t),{timeout:30000},t);
const open=async coach=>{p=coach?coachPage:student;await p.goto('http://127.0.0.1:5796/?solar'+(coach?'&coach':''));await see('4 · Design')};
const send=async (note,id='#submit')=>{await p.waitForSelector('textarea');await p.type('textarea',note);await p.waitForSelector(id+':enabled');console.log('sending',note);await p.focus(id);await p.keyboard.press('Enter');await p.waitForFunction(()=>document.querySelector('section [role=status]')?.innerText==='Saved',{timeout:35000})};
try{
await open(false);await send('Model A: draft drawing');
await open(true);await send('Label dimensions','#revise');
await open(false);await see('Label dimensions');await send('Model B: dimensioned drawing');
await open(true);await see('Model B');await send('Drawing reviewed');
await open(false);await see('4 · Design — Approved');await send('Model B: inspection checklist');
await open(true);await see('Model B: inspection');await send('Checklist reviewed');
await open(false);await see('6 · Safety — Approved');
await (await p.$('section')).screenshot({path:'/tmp/solar-rehearsal.png'});console.log('PASS revision, two decisions and learner read-back');
}catch(e){console.log(e.message,await p.evaluate(()=>document.body.innerText.slice(-400)));process.exitCode=1}finally{await browser.close()}
