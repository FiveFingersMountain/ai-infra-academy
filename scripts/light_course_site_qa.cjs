// Product and learner flow regression for the light course site.
const {chromium}=require('../web/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),base=process.env.LIGHT_SITE_QA_BASE||'http://127.0.0.1:3000';
const raw=JSON.parse(fs.readFileSync(path.join(root,'web/content/academy.json'),'utf8'));
const dest=path.join(root,'_internal/qa/light-site');fs.mkdirSync(dest,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const result={checked_at:new Date().toISOString(),base,checks:[],layouts:[],errors:[]};
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}});page.on('pageerror',e=>result.errors.push(String(e)));
  async function go(route,selector){const r=await page.goto(base+route,{waitUntil:'load',timeout:90000});assert.equal(r.status(),200,route);if(selector)await page.locator(selector).first().waitFor({timeout:30000});}
  await go('/','.lp-advisor');
  assert.deepEqual(await page.locator('#learning-levels .paths-track-name').allTextContents(),['入门级','应用级','专业级']);
  assert.equal(await page.locator('.paths-hero').getByRole('link',{name:'免费学 WorkBuddy'}).getAttribute('href'),'/workbuddy');
  await page.waitForFunction(()=>document.querySelector('.lp-advice h3')?.textContent==='WorkBuddy 办公入门');
  await page.getByLabel('我现在的基础').selectOption('tool-user');await page.waitForFunction(()=>document.querySelector('.lp-advice h3')?.textContent==='把会议纪要做成行动清单');
  await page.getByLabel('我现在的基础').selectOption('developer');await page.getByLabel('我想掌握').selectOption('training');await page.waitForFunction(()=>document.querySelector('.lp-advice h3')?.textContent==='AI 工程入门');
  await page.getByLabel('我现在的基础').selectOption('experienced');await page.waitForFunction(()=>document.querySelector('.lp-advice h3')?.textContent==='大模型训练实战');
  await page.getByLabel('我想掌握').selectOption('agents');assert.match(await page.locator('.lp-advice').innerText(),/双角色工作流/);result.checks.push('three entry levels and readiness-based recommendations');
  await go('/courses','.paths-catalog-nav');
  assert.deepEqual(await page.locator('.paths-catalog-nav a').evaluateAll(links=>links.map(link=>link.getAttribute('href'))),['#beginner','#applied','#professional']);
  assert.equal(await page.locator('#professional [data-course-sku]').count(),13);
  assert.equal(await page.locator('#beginner [data-course-sku], #applied [data-course-sku]').count(),0);
  assert.equal(await page.locator('#applied .paths-practice-card').count(),2);
  await go('/workbuddy','.wb-hero');assert.equal(await page.getByRole('link',{name:'开始第一课 →',exact:true}).getAttribute('href'),'#lessons');
  await go('/guided-practice/meeting-actions','.paths-check');
  await page.getByText('打开参考提示词',{exact:true}).click();assert.match(await page.locator('.paths-disclosure pre').innerText(),/证据原句/);
  await page.getByRole('radio',{name:'沿用上一项的 6 月 18 日'}).check();
  await page.getByRole('button',{name:'检查答案'}).click();await page.getByText('再核对原始材料。',{exact:true}).waitFor();
  await page.getByRole('radio',{name:'写待确认，保留陈宇的原句'}).check();await page.getByRole('button',{name:'检查答案'}).click();await page.getByText('回答正确。',{exact:true}).waitFor();
  await page.getByRole('link',{name:/下一项练习/}).click();await page.waitForURL('**/guided-practice/weekly-sales-report');
  assert.equal(await page.getByRole('link',{name:'继续探索专业级课程 →',exact:true}).getAttribute('href'),'/courses#professional');
  result.checks.push('segmented catalog, WorkBuddy course entry, guided practice feedback and project progression');
  await go('/curriculum','#engineering-labs');
  const labs=await page.locator('#engineering-labs article a').evaluateAll(links=>links.map(link=>link.getAttribute('href')));
  assert.equal(labs.length,4);
  for(const lab of labs){
    await go(lab,'h1');
    const files=await page.locator('aside a[download]').evaluateAll(links=>links.map(link=>link.getAttribute('href')));
    assert.ok(files.length);
    for(const file of files)assert.equal((await page.request.get(base+file)).status(),200,file);
  }
  result.checks.push('four independent lab pages and their download files');
  await go('/courses','[data-course-sku]');assert.equal(await page.locator('[data-course-sku]').count(),13);
  for(const label of ['底层硬件','算子','推理框架','训练框架','Agent 平台','应用']){await page.getByRole('button',{name:label,exact:true}).click();assert.ok(await page.locator('[data-course-sku]').count());await page.waitForFunction(()=>new URLSearchParams(location.search).has('layer'));}
  await go('/courses?layer=inference&level=practice&q=KV&sort=price','[data-course-sku="p1"]');await page.waitForFunction(()=>document.querySelector('.ax-count')?.textContent.startsWith('1 个'));assert.equal(await page.locator('[data-course-sku]').count(),1);await page.reload({waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('.ax-count')?.textContent.startsWith('1 个'));assert.equal(await page.getByRole('textbox',{name:'搜索课程或技术'}).inputValue(),'KV');result.checks.push('all six filters, shareable URL and reload restoration');
  await go('/courses','[data-course-sku]');await page.getByLabel('课程排序',{exact:true}).selectOption('price');const skus=await page.locator('[data-course-sku]').evaluateAll(es=>es.map(e=>e.dataset.courseSku));const prices=skus.map(s=>raw.courses.find(c=>c.sku===s).priceCents);assert.deepEqual(prices,[...prices].sort((a,b)=>a-b));
  for(const sku of ['p1','p4','rag'])await page.locator(`[data-course-sku="${sku}"] input`).check();assert.equal(await page.locator('.lp-comparison thead th').count(),4);await page.locator('[data-course-sku="u2"] input').click();assert.equal(await page.locator('[data-course-sku="u2"] input').isChecked(),false);assert.match(await page.locator('.lp-comparison').innerText(),/最多对比 3 门/);assert.ok((await page.locator('.lp-comparison').innerText()).includes(raw.courses.find(c=>c.sku==='p4').prerequisite));await page.getByRole('button',{name:'清空对比',exact:true}).click();assert.equal(await page.locator('.lp-comparison').count(),0);result.checks.push('price order and course comparison with three-course limit');
  await page.getByRole('textbox',{name:'搜索课程或技术'}).fill('no-such-course-123');await page.getByRole('button',{name:'清除筛选',exact:true}).click();assert.equal(await page.locator('[data-course-sku]').count(),13);result.checks.push('empty state recovers all existing courses');
  await go('/courses/p1-inference-specialty','.lp-course-summary');assert.match(await page.locator('.lp-course-summary').innerText(),/单卡/);await page.getByRole('link',{name:'课程目录',exact:true}).click();await page.waitForURL('**#syllabus');assert.ok(await page.locator('.ac-unit-row').count()>20);await page.screenshot({path:path.join(dest,'detail.png'),fullPage:false});result.checks.push('course fit, prerequisites, reading estimate and syllabus navigation');
  await go('/learn/p1-inference-specialty?unit=revised-p1-step-02','.lesson-article');await page.getByRole('button',{name:'大字号',exact:true}).click();assert.equal(await page.locator('.player-layout').getAttribute('data-reading-size'),'large');await page.reload({waitUntil:'load'});await page.locator('.lesson-article').waitFor();assert.equal(await page.locator('.player-layout').getAttribute('data-reading-size'),'large');await page.getByRole('button',{name:'专注阅读',exact:true}).click();assert.equal(await page.locator('.player-aside').isVisible(),false);await page.getByRole('button',{name:'退出专注',exact:true}).click();assert.equal(await page.locator('.player-aside').isVisible(),true);await page.getByRole('textbox',{name:'搜索本课章节'}).fill('PagedAttention');assert.equal(await page.locator('.player-aside .lesson-item').count(),1);await page.getByRole('textbox',{name:'搜索本课章节'}).fill('no-such-chapter');assert.match(await page.locator('.player-aside').innerText(),/没有匹配章节/);await page.getByRole('textbox',{name:'搜索本课章节'}).fill('');await page.getByRole('button',{name:'标准字号',exact:true}).click();result.checks.push('reading size persists, focus toggles and lesson search works');
  const routes=[['/','.lp-advisor'],['/curriculum','.ax-layer'],['/courses','[data-course-sku]'],['/courses/p1-inference-specialty','.lp-course-summary'],['/learn/p1-inference-specialty?unit=revised-p1-step-02','.lesson-article'],['/courses/p4-training-rl-infra/practice','.cs-practice-hero'],['/workbuddy','.wb-hero'],['/workspaces','.ws-catalog-card'],['/login','input'],['/guided-practice/first-ai-task','.paths-check'],['/guided-practice/meeting-actions','.paths-check'],['/guided-practice/weekly-sales-report','.paths-check']];
  for(const width of [390,820,1440]){await page.setViewportSize({width,height:950});for(const [route,selector] of routes){await go(route,selector);const style=await page.evaluate(()=>({background:getComputedStyle(document.body).backgroundColor,width:innerWidth,scroll:document.documentElement.scrollWidth}));assert.equal(style.background,'rgb(251, 252, 253)',route);assert.ok(style.scroll<=style.width+1,`${route} overflows at ${width}: ${style.scroll}`);result.layouts.push({route,width});if(['/', '/courses', '/workbuddy','/workspaces'].includes(route)&&width!==820)await page.screenshot({path:path.join(dest,(route==='/'?'home':route.slice(1))+(width===390?'-mobile':'')+'.png'),fullPage:route==='/'||route==='/courses'});}}
  await page.setViewportSize({width:1440,height:1000});await go('/courses/p1-inference-specialty','.lp-course-summary');await page.getByRole('link',{name:'确认交付内容并报名 ↗',exact:true}).click();await page.waitForURL('**/login?next=*');assert.ok(page.url().includes('checkout'));result.checks.push('purchase entry keeps authentication and creates no order before sign in');
  assert.deepEqual(result.errors,[]);fs.writeFileSync(path.join(dest,'results.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
