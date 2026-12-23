import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const versions='select[aria-label="Open saved model version"]';
const count='.tks-hud-sep + .tks-hud-item.tks-num';
async function studio(){
  const context=await browser.createBrowserContext();
  const page=await context.newPage();
  page.setDefaultTimeout(15000);
  await page.setViewport({width:1360,height:900});
  await page.goto('http://127.0.0.1:5796/?full&practice#/tinker');
  await page.waitForSelector('.tks-rail-btn');
  await page.evaluate(()=>document.querySelector('.gl-notice-actions button')?.click());
  return page;
}
try {
  const first=await studio();
  await first.click('.tks-rail-btn');
  const objects=await first.$eval(count,e=>e.textContent);
  console.log('Saving',objects);
  await first.click('button[title="Save to your Creative Space"]');
  await first.waitForFunction(()=>document.body.innerText.includes('Model saved across devices'));
  await first.browserContext().close();
  const second=await studio();
  await second.waitForSelector(versions);
  assert.notEqual(await second.$eval(count,e=>e.textContent),objects);
  await second.select(versions,'0');
  await second.waitForFunction((selector,n)=>document.querySelector(selector)?.textContent===n,{},count,objects);
  console.log('Reopened',objects,'in a clean browser profile');
}finally{await browser.close()}
