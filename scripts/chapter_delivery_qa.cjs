// Check the actual learning UI, private downloads, and offline reader.
const {chromium}=require('../web/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const read=name=>JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));
const base=process.env.LESSON_QA_BASE||'http://127.0.0.1:3000';
const api=process.env.LESSON_QA_API||'http://127.0.0.1:8100';
const dest=path.join(root,'_internal/qa/commercial');
const allRecords=read('web/content/chapter-delivery.json').chapters;
const selected=(process.env.CHAPTER_QA_UNITS||'').split(',').filter(Boolean);
const records=allRecords.filter(r=>!selected.length||selected.includes(r.uid));
const proof=new Map(read('courses/commercial/private-kit-index.json').chapters.map(r=>[r.uid,r]));
async function downloadDigest(url){
 for(let attempt=0;attempt<3;attempt++){
  try{
   const response=await fetch(url,{signal:AbortSignal.timeout(60000)});
   assert.equal(response.status,200,url);
   const hash=crypto.createHash('sha256');let bytes=0;
   for await(const chunk of response.body){hash.update(chunk);bytes+=chunk.length;}
   return {sha256:hash.digest('hex'),bytes,cache:response.headers.get('cache-control')};
  }catch(error){
   if(attempt===2||!['ECONNRESET','ECONNREFUSED','UND_ERR_SOCKET'].includes(error.cause?.code))throw error;
   console.log('Retrying interrupted local download: '+url);await new Promise(resolve=>setTimeout(resolve,250*(attempt+1)));
  }
 }
}
(async()=>{
 fs.mkdirSync(dest,{recursive:true});
 assert.equal((await (await fetch(api+'/learning/local-preview/status')).json()).enabled,true);
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const previous=selected.length&&fs.existsSync(path.join(dest,'browser-results.json'))?read('_internal/qa/commercial/browser-results.json'):null;
 const errors=[],chapters=previous?previous.chapters.filter(r=>!selected.includes(r.uid)):[],libraries=[],layouts=[],offline=[];
 const persist=()=>fs.writeFileSync(path.join(dest,'browser-results.json'),JSON.stringify({checked_at:new Date().toISOString(),base,api,chapters,libraries,layouts,offline,errors},null,2));
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  page.on('pageerror',e=>errors.push({url:page.url(),error:String(e)}));
  let checked=0;
  for(const item of records){
   assert.equal(item.starterVerified,true,item.uid+' starter flag');
   assert.equal(item.fullKit,true,item.uid+' full delivery flag');
   const slug=item.courses[0].slug,route=`/learn/${slug}?unit=${item.uid}`;
   const response=await page.goto(base+route,{waitUntil:'load'});assert.equal(response.status(),200);
   const delivery=page.locator('.lesson-article .cc-delivery').first();await delivery.waitFor();
   assert.doesNotMatch(await page.locator('.lesson-article').innerText(),/<!-- commercial-depth:(?:start|end) -->/,item.uid+' exposed authoring markers');
   assert.equal(await delivery.locator('figure img').getAttribute('src'),item.image,item.uid+' current diagram');
   await delivery.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(img=>{img.loading='eager';return img.decode()})));
   const starter=await downloadDigest(base+item.kit);
   assert.equal(starter.sha256,read('courses/commercial/lab-verification.json').chapters.find(r=>r.uid===item.uid).kit_sha256,item.uid+' starter bytes');
   const full=await downloadDigest(`${api}/learning/local-preview/${slug}/chapter/${item.uid}`);
   assert.equal(full.sha256,proof.get(item.uid).zip_sha256,item.uid+' full bytes');
   assert.equal(full.cache,'private, no-store');
   assert.equal(await delivery.getByRole('button',{name:'下载本章完整交付包 ↓',exact:true}).count(),1);
   const source=fs.readFileSync(path.join(root,'server/content/lessons',item.uid+'.md'),'utf8');
   const match=source.match(/```course-quiz\s*([\s\S]*?)```/);
   if(match){
    const questions=JSON.parse(match[1]),quiz=page.locator('.cm-quiz').last();
    assert.equal(await quiz.locator('fieldset').count(),questions.length);
    for(let i=0;i<questions.length;i++){
     const question=questions[i],field=quiz.locator('fieldset').nth(i);
     for(const id of question.answers){const option=question.options.findIndex(o=>o.id===id);await field.locator('input').nth(option).check();}
     if(question.answers.length>1)await field.getByRole('button',{name:'确认本题选择',exact:true}).click();
     await field.locator('.cm-quiz-feedback').waitFor();assert.match(await field.innerText(),/回答正确/);
    }
   }
   if(['revised-p1-step-03','revised-rag-step-03','standard-b1-project'].includes(item.uid)){
    const event=page.waitForEvent('download');await delivery.getByRole('button',{name:'下载本章完整交付包 ↓',exact:true}).click();
    const download=await event;assert.equal(download.suggestedFilename(),item.uid+'-full.zip');
    await download.saveAs(path.join(dest,item.uid+'-download.zip'));
    const bytes=fs.readFileSync(path.join(dest,item.uid+'-download.zip'));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),proof.get(item.uid).zip_sha256);
    await page.screenshot({path:path.join(dest,item.uid+'-learning.png'),fullPage:false});
   }
   chapters.push({uid:item.uid,slug,source_sha256:proof.get(item.uid).source_sha256,image:item.image,starter_sha256:starter.sha256,full_sha256:full.sha256,quiz:match?JSON.parse(match[1]).length:0,status:'passed'});
   checked++;if(checked%10===0||checked===records.length){persist();console.log('Chapters checked: '+checked+'/'+records.length);}
  }
  for(const course of read('web/content/course-standard.json').courses){
   await page.goto(base+`/courses/${course.slug}/practice`,{waitUntil:'load'});
   const library=page.locator('.cc-library');await library.waitFor();
   const entries=allRecords.filter(r=>r.courses.some(c=>c.slug===course.slug));
   for(const [index,roles] of [['main'],['topic'],['overview','project','review'],['handbook']].entries()){
    await library.locator('[role="group"] button').nth(index).click();
    assert.equal(await library.locator('.cc-library-card').count(),entries.filter(r=>roles.includes(r.role)).length);
   }
   await library.getByRole('searchbox').fill('no-matching-chapter-expected');assert.equal(await library.locator('.cc-library-card').count(),0);
   await library.getByRole('searchbox').fill('');libraries.push({slug:course.slug,entries:entries.length,tabs:4,search:true});
  }
  for(const width of [390,820]){
   await page.setViewportSize({width,height:900});
   for(const route of ['/courses/rag-production/practice','/learn/p1-inference-specialty?unit=revised-p1-step-03','/learn/u2-foundation-camp?unit=source-u2-handbook','/learn/b1-enterprise?unit=revised-b1-review']){
    await page.goto(base+route,{waitUntil:'load'});await page.locator(route.includes('/practice')?'.cc-library':'.cc-delivery').first().waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),route+' horizontal overflow '+width);
    layouts.push({width,route,status:'passed'});
   }
   await page.screenshot({path:path.join(dest,'mobile-'+width+'.png'),fullPage:false});
  }
  const reader=await browser.newPage({viewport:{width:1440,height:1000}});let networkRequests=0;
  reader.on('pageerror',e=>errors.push({url:reader.url(),error:String(e)}));
  await reader.route(/^https?:\/\//,route=>{networkRequests++;return route.abort()});
  for(const uid of ['revised-p1-step-03','revised-rag-step-03','revised-b1-review','source-p1-handbook','standard-u2-project']){
   const entry=path.join(dest,'offline',uid,'lesson.html');assert.ok(fs.existsSync(entry));
   await reader.goto(pathToFileURL(entry).href,{waitUntil:'load'});
   const images=await reader.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(async img=>{await img.decode();return img.naturalWidth>0})));
   assert.ok(images.length>0&&images.every(Boolean),uid+' offline diagrams');
   const details=reader.locator('details');if(await details.count()){await details.first().locator('summary').click();assert.equal(await details.first().getAttribute('open'),'');}
   assert.equal(await reader.locator('script,link[rel="stylesheet"]').count(),0);
   offline.push({uid,images:images.length,status:'passed-with-network-blocked'});
  }
  await reader.screenshot({path:path.join(dest,'offline-reader.png'),fullPage:false});
  assert.equal(networkRequests,0,'offline reader requested network resources');
  assert.deepEqual(errors,[]);persist();
  console.log(JSON.stringify({chapters:chapters.length,libraries:libraries.length,layouts:layouts.length,offline:offline.length,errors}));
 }finally{persist();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
