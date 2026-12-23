import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try {
  for(const account of ['practice','coach']){
    const page=await browser.newPage();
    const calls=[];
    page.on('request',req=>calls.push(new URL(req.url()).pathname));
    await page.setViewport({width:1360,height:900});
    await page.goto('http://127.0.0.1:5796/?full&'+account+'#/edmentum');
    const student=account==='practice';
    await page.waitForFunction(title=>document.body.innerText.includes(title),{timeout:15000},student?'Academic Courseware Tracker':'Edmentum setup');
    await page.evaluate(()=>{
      Array.from(document.querySelectorAll('button')).find(e=>/explore on my own/i.test(e.innerText))?.click();
      document.querySelector('.gl-notice-actions button')?.click();
    });
    if(student){
      await page.waitForFunction(()=>document.body.innerText.includes('Not connected'),{timeout:15000});
      assert.doesNotMatch(await page.evaluate(()=>document.body.innerText),/Edmentum setup|signing self-test|Open in Edmentum|Save Study Progress/);
      assert(!calls.includes('/api/lti/config'));
    }
    await page.screenshot({path:'/tmp/courses-'+account+'.png'});
    console.log(account,'passed');
    await page.close();
  }
}finally{await browser.close()}
