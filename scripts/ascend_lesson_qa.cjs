const {chromium}=require('../web/node_modules/playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const base=process.env.LESSON_QA_BASE||'http://127.0.0.1:3100';

(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1050}}),errors=[];
  page.on('pageerror',e=>errors.push(page.url()+' '+e));
  await page.goto(base+'/courses/p1-inference-specialty/lab',{waitUntil:'load'});
  assert.equal(await page.locator('.al-track-buttons button').count(),3);
  for(const [i,command] of [[0,'python run_lab.py'],[1,'profiles/ascend-a2.json'],[2,'profiles/compatible-service.json']]){
   await page.locator('.al-track-buttons button').nth(i).click();
   assert.ok((await page.locator('.al-track-detail pre').innerText()).includes(command));
   assert.match(await page.locator('.al-track-detail aside').innerText(),/待|实际/);
  }
  await page.locator('.al-track-buttons button').nth(1).click();
  await page.locator('.al-workbench').screenshot({path:path.resolve('_internal/qa/screenshots/ascend-environment.png')});
  await page.goto(base+'/preview/p1-inference-specialty/p1-lab-01',{waitUntil:'load'});
  assert.equal(await page.locator('.al-track-buttons button').count(),3);
  await page.goto(base+'/learn/p1-inference-specialty?unit=p1-lab-06',{waitUntil:'load'});
  await page.locator('.al-diagnostic').waitFor();
  for(const [i,best] of [[0,1],[1,0],[2,1]]){
   await page.locator('.al-case-buttons button').nth(i).click();
   assert.equal(await page.locator('.al-evidence li').count(),4);
   await page.locator('.al-choices button').nth(best).click();
   assert.equal(await page.locator('.al-feedback').getAttribute('data-correct'),'true');
   const answer=page.locator('.al-diagnostic details');
   await answer.locator('summary').click();assert.ok((await answer.innerText()).includes('反证'));
   await answer.locator('summary').click();
  }
  await page.locator('.al-case-buttons button').nth(0).click();
  await page.locator('.al-choices button').nth(0).click();assert.equal(await page.locator('.al-feedback').getAttribute('data-correct'),'false');
  await page.locator('.al-diagnostic').screenshot({path:path.resolve('_internal/qa/screenshots/ascend-diagnostic.png')});
  for(const width of [390,820]){
   await page.setViewportSize({width,height:900});
   for(const route of ['/courses/p1-inference-specialty/lab','/preview/p1-inference-specialty/p1-lab-01','/learn/p1-inference-specialty?unit=p1-lab-06']){
    await page.goto(base+route,{waitUntil:'load'});if(route.startsWith('/learn'))await page.locator('.al-diagnostic').waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),route+' overflow '+width);
   }
   await page.locator('.al-diagnostic').screenshot({path:path.resolve('_internal/qa/screenshots/ascend-mobile-'+width+'.png')});
  }
  assert.deepEqual(errors,[]);
  const result={checks:['three learning tracks and replaceable environment references','environment workbench in free chapter','all three diagnostic cases, choice feedback and counterfactual answers','390/820px layouts'],errors};
  fs.writeFileSync('_internal/qa/ascend-browser-results.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
