const {chromium,request}=require('../web/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const courses=require('../web/content/course-standard.json').courses;
const base=process.env.QA_WEB_ORIGIN||'http://127.0.0.1:3100';
(async()=>{
 const api=await request.newContext({baseURL:'http://127.0.0.1:8100'});assert.equal((await(await api.get('/learning/local-preview/status')).json()).enabled,true);
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(base+'/practice',{waitUntil:'load'});assert.equal(await page.locator('.cs-index article').count(),13);
 let cases=0,downloads=0;
 for(const c of courses){
  assert.equal((await page.goto(base+c.practice,{waitUntil:'load'})).status(),200);
  await page.locator('.cs-system-figure img').evaluate(img=>img.decode());
  assert.equal(await page.locator('.cs-task-list>details').count(),c.steps.length);
  assert.match(await page.locator('.cs-ladder').innerText(),/解压包与本机任务已验证/);
  for(let i=0;i<3;i++){const d=c.diagnostics[i];await page.locator('.cs-case-tabs button').nth(i).click();const index=d.choices.findIndex(o=>o.id===d.best);await page.locator('.cs-case-options button').nth(index).click();assert.equal(await page.locator('.cs-case-feedback').getAttribute('data-correct'),'true');if(!await page.locator('.cs-diagnostics details').evaluate(el=>el.open))await page.locator('.cs-diagnostics details summary').click();assert.ok((await page.locator('.cs-diagnostics details').innerText()).includes(d.counterfactual));cases++}
  const kit=await page.request.get(base+c.kit);assert.equal(kit.status(),200);assert.equal((await kit.body()).subarray(0,2).toString(),'PK');downloads++;
  const book=await api.get('/learning/local-preview/'+c.slug+'/workbook');assert.equal(book.status(),200);assert.equal((await book.body()).subarray(0,4).toString(),'%PDF');downloads++;
  if(c.workbookPublic){const publicBook=await page.request.get(base+'/labs/standard/'+c.slug+'-workbook.pdf');assert.equal(publicBook.status(),200)}
  else assert.equal((await page.request.get(base+'/labs/standard/'+c.slug+'-workbook.pdf')).status(),404);
  await page.goto(base+'/courses/'+c.slug,{waitUntil:'load'});assert.equal(await page.locator('.cs-course-card').count(),1);
  await page.goto(base+'/courses/'+c.slug+'/code',{waitUntil:'load'});assert.equal(await page.locator('.cs-course-card').count(),1);
 }
 await page.goto(base+'/courses/rag-production/practice',{waitUntil:'load'});await page.screenshot({path:path.resolve(__dirname,'../_internal/qa/screenshots/standard-rag-desktop.png'),fullPage:true});
 const downloadEvent=page.waitForEvent('download');await page.locator('.cs-workbook button').click();const download=await downloadEvent;assert.match(download.suggestedFilename(),/workbook.pdf$/);await download.cancel();
 for(const sku of ['rag','p4','u1']){const c=courses.find(c=>c.sku===sku);await page.setViewportSize({width:390,height:844});await page.goto(base+c.practice,{waitUntil:'load'});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),c.sku+' mobile overflow');await page.screenshot({path:path.resolve(__dirname,'../_internal/qa/screenshots/standard-'+c.sku+'-mobile.png'),fullPage:true})}
 assert.deepEqual(errors,[]);const result={courses:courses.length,diagnosticInteractions:cases,artifactDownloads:downloads,errors};fs.writeFileSync(path.resolve(__dirname,'../_internal/qa/standard-browser-results.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));await browser.close();await api.dispose();
})().catch(e=>{console.error(e);process.exit(1)});
