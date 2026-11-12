const {chromium}=require('../web/node_modules/playwright');
const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader']});const results=[];
 for(const origin of ['http://127.0.0.1:3000','http://localhost:3000','http://127.0.0.1:3100','http://localhost:3100']){
  const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[],bad=[];page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400&&r.url().includes('/_next/static/'))bad.push(r.url())});
  await page.goto(origin,{waitUntil:'networkidle'});await page.locator('.cx-layer-nav button').nth(1).click();await page.locator('.cx-layer-nav button:nth-child(2)[aria-pressed="true"]').waitFor();assert.match(await page.locator('.cx-domain-card').innerText(),/MODELS & DATA/);
  await page.getByRole('button',{name:/播放 60 秒体系导览/}).click();await page.getByRole('button',{name:/暂停体系导览/}).waitFor();await page.locator('.cx-webgl-ready canvas').waitFor({timeout:30000});await page.getByRole('button',{name:/暂停体系导览/}).click();
  await page.locator('.cx-layer-nav button').nth(3).click();await page.locator('.cx-layer-nav button:nth-child(4)[aria-pressed="true"]').waitFor();await page.locator('.cx-domain-card-bottom a').click();await page.waitForURL('**/preview/p1-inference-specialty/inference-lifecycle');await page.locator('.lesson-article').waitFor();assert.equal(await page.locator('nextjs-portal').evaluateAll(nodes=>nodes.filter(n=>n.shadowRoot?.textContent?.includes('Next.js encountered URL data')).length),0);
  await page.goto(origin,{waitUntil:'networkidle'});await page.getByRole('link',{name:'选择我的进阶路径 ↗',exact:true}).click();await page.waitForURL('**/courses');await page.locator('.ac-program-card').first().waitFor();
  const apiHealth=await page.evaluate(async()=>{const res=await fetch('http://localhost:8100/healthz');return res.json()});assert.equal(apiHealth.ok,true);assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);results.push({origin,checks:['hydrated domain buttons','tour opens interactive 3D and pauses','sample link opens lesson','course CTA navigates','API allows origin','static resources load']});await page.close();
 }
 fs.writeFileSync(path.resolve(__dirname,'../_internal/qa/interaction-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
