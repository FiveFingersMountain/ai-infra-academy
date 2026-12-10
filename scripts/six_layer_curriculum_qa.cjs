const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const ts=require('../web/node_modules/typescript');
const {chromium}=require('../web/node_modules/playwright');
const root=path.resolve(__dirname,'..'),web=path.join(root,'web'),cache=new Map();
function load(name){
 const file=path.resolve(name);if(file.endsWith('.json'))return JSON.parse(fs.readFileSync(file,'utf8'));
 if(cache.has(file))return cache.get(file).exports;
 const m={exports:{}};cache.set(file,m);
 const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
 const req=id=>{let target=id.startsWith('@/')?path.join(web,id.slice(2)):id.startsWith('.')?path.resolve(path.dirname(file),id):null;if(!target)return require(id);if(!path.extname(target))target+='.ts';return load(target);};
 new Function('require','module','exports',js)(req,m,m.exports);return m.exports;
}
(async()=>{
 const a=load(path.join(web,'lib/architecture.ts')),academy=load(path.join(web,'lib/academy.ts'));
 const raw=JSON.parse(fs.readFileSync(path.join(web,'content/academy.json'),'utf8'));
 assert.equal(a.architectureLayers.length,6);
 assert.deepEqual(a.architectureLayers.map(l=>l.title),['底层硬件','算子','推理框架','训练框架','Agent 平台','应用']);
 const owned=[...a.architectureLayers.flatMap(l=>l.courses),...a.preparationSkus,...a.resourceSkus];
 assert.equal(owned.length,13);assert.equal(new Set(owned).size,13);
 let refs=0;for(const l of a.architectureLayers)for(const ref of l.lessons){a.resolveLesson(ref);refs++;}
 for(const p of academy.programs){const before=raw.courses.find(c=>c.sku===p.sku);assert.equal(p.slug,before.slug);assert.equal(p.priceCents,before.priceCents);assert.deepEqual(p.modules,before.modules);}
 assert.equal(new Set(academy.programs.map(p=>p.title)).size,13);
 const dest=path.join(root,'_internal/qa/architecture');fs.mkdirSync(dest,{recursive:true});
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const result={lessonRefs:refs,courses:13,filters:[],layouts:[],routes:[],errors:[]};
 try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});page.on('pageerror',e=>result.errors.push(String(e)));
 const base=process.env.ARCHITECTURE_QA_BASE||'http://127.0.0.1:3000';
 for(const route of ['/','/curriculum','/courses']){const response=await page.goto(base+route,{waitUntil:'load',timeout:90000});assert.equal(response.status(),200,route);await page.locator('.ax-page').waitFor();result.routes.push(route);await page.screenshot({path:path.join(dest,route==='/'?'home.png':route.slice(1)+'.png'),fullPage:true});}
 assert.equal(await page.locator('[data-course-sku]').count(),13);
 for(const layer of a.architectureLayers){await page.getByRole('button',{name:layer.title,exact:true}).click();const displayed=await page.locator('[data-course-sku]').evaluateAll(es=>es.map(e=>e.dataset.courseSku));const expected=[...new Set([...layer.courses,...layer.lessons.map(r=>r.sku)])];assert.deepEqual([...displayed].sort(),expected.sort());result.filters.push({layer:layer.id,count:displayed.length});}
 await page.getByRole('button',{name:'全部',exact:true}).click();await page.getByRole('textbox',{name:'搜索课程或技术'}).fill('RAG');assert.ok(await page.locator('[data-course-sku="rag"]').count());
 await page.getByRole('textbox',{name:'搜索课程或技术'}).fill('no-such-course-123');assert.equal(await page.locator('[data-course-sku]').count(),0);await page.getByRole('button',{name:'清除筛选'}).click();assert.equal(await page.locator('[data-course-sku]').count(),13);
 await page.goto(base+'/curriculum');assert.equal(await page.locator('.ax-layer').count(),6);
 for(const link of await page.locator('.ax-lesson-list a').evaluateAll(es=>es.map(e=>e.getAttribute('href')))){const response=await page.request.get(base+link);assert.equal(response.status(),200,link);}
 const p=academy.programs.find(p=>p.sku==='p1');await page.goto(base+'/courses/'+p.slug,{waitUntil:'load'});await page.getByRole('heading',{name:p.title,exact:true}).first().waitFor();assert.match(await page.locator('.cm-course-position').innerText(),/六层架构/);
 await page.goto(base+'/learn/'+p.slug+'?unit=revised-p1-step-02',{waitUntil:'load'});await page.getByRole('heading',{name:p.title,exact:true}).waitFor({timeout:30000});
 for(const width of [390,820,1440]){await page.setViewportSize({width,height:900});for(const route of ['/','/curriculum','/courses']){await page.goto(base+route,{waitUntil:'load'});const sizes=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));assert.ok(sizes.scroll<=sizes.width+1,`${route} overflows at ${width}: ${JSON.stringify(sizes)}`);result.layouts.push({route,width});if(width===390)await page.screenshot({path:path.join(dest,(route==='/'?'home':route.slice(1))+'-mobile.png'),fullPage:true});}}
 assert.deepEqual(result.errors,[]);fs.writeFileSync(path.join(dest,'results.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});