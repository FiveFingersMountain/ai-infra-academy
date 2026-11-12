const {chromium,request}=require('../web/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const base='http://localhost:3100';const apiBase='http://localhost:8100';
const out=path.resolve(__dirname,'../_internal/qa/screenshots');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},deviceScaleFactor:1});
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const checks=[];
 async function open(route){const res=await page.goto(base+route,{waitUntil:'networkidle'});assert.equal(res.status(),200,route);await page.evaluate(()=>document.fonts.ready);}
 await open('/');await page.screenshot({path:path.join(out,'home-desktop.png'),fullPage:true});
 assert.match(await page.locator('h1').innerText(),/AI 系统/);
 await page.getByRole('tab',{name:'推理服务工程'}).click();assert.equal(await page.getByRole('tab',{name:'推理服务工程'}).getAttribute('aria-selected'),'true');
 assert.match(await page.locator('.ac-path-panel').innerText(),/可信测量/);
 await open('/methodology');const slider=page.getByRole('slider',{name:'机器小时费用',exact:true});await slider.focus();await slider.press('ArrowRight');assert.match(await page.locator('.ac-cost-result').innerText(),/5.42/);checks.push('learning path tabs and cost calculation');
 await open('/fieldguide');assert.equal(await page.locator('.ac-guide-samples article').count(),3);await page.screenshot({path:path.join(out,'fieldguide-desktop.png'),fullPage:true});
 for(const img of await page.locator('.ac-guide-samples img').all()){await img.scrollIntoViewIfNeeded();await img.evaluate(el=>el.decode());assert.ok(await img.evaluate(el=>el.complete&&el.naturalWidth>0));}await page.screenshot({path:path.join(out,'fieldguide-desktop.png'),fullPage:true});checks.push('actual PDF samples load');
 await open('/courses');assert.equal(await page.locator('.ac-program-card').count(),13);await page.getByRole('button',{name:'全部课程',exact:true}).click();assert.equal(await page.locator('.ac-program-card').count(),13);
 await page.getByRole('textbox',{name:'搜索课程、技术或适合人群'}).fill('vLLM');assert.ok(await page.locator('.ac-program-card').count()>0);checks.push('catalog filters and search');
 await open('/preview/p1-inference-specialty/cost-capacity');
 await page.getByRole('button',{name:'标记本节已读',exact:true}).click();const notes=page.locator('.ac-note-label textarea');await notes.fill('QA note: window cost / qualified tokens.');await page.reload({waitUntil:'networkidle'});assert.equal(await notes.inputValue(),'QA note: window cost / qualified tokens.');assert.ok(await page.getByRole('button',{name:/已读完本节/}).isVisible());checks.push('reading progress and notes persist');
 await page.goto(base+'/preview/p1-inference-specialty/quantization',{waitUntil:'networkidle'});assert.ok(await page.getByRole('heading',{name:'404',exact:true}).isVisible());assert.equal(await page.locator('.lesson-article').count(),0);assert.match(await page.locator('meta[name="robots"]').first().getAttribute('content'),/noindex/);checks.push('paid preview URL renders not-found with no lesson content');
 await open('/preview/rag-production/rag-03');await page.waitForTimeout(1500);assert.ok(await page.locator('.ac-mermaid svg').count()>0,'RAG mermaid renders');checks.push('lesson diagram renders');
 for(const route of ['/courses/p1-inference-specialty','/methodology','/projects','/about','/purchase-guide'])await open(route);
 const mobile=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});const mp=await mobile.newPage();mp.on('pageerror',e=>errors.push(String(e)));
 for(const [i,route] of ['/', '/fieldguide','/courses','/courses/p3-platform-system','/preview/p1-inference-specialty/cost-capacity'].entries()){
  await mp.goto(base+route,{waitUntil:'networkidle'});
  const dimensions=await mp.evaluate(()=>({width:390,scroll:document.documentElement.scrollWidth}));assert.ok(dimensions.scroll<=dimensions.width+2,route+JSON.stringify(dimensions));
  if(i<2)await mp.screenshot({path:path.join(out,i===0?'home-mobile.png':'fieldguide-mobile.png'),fullPage:true});
 }
 await mp.locator('.ac-mobile-menu summary').click();assert.ok(await mp.locator('.ac-mobile-menu nav').isVisible());checks.push('mobile pages fit viewport and menu opens');
 await open('/checkout/ai-infra-fieldguide');await page.waitForURL(/login\?next=/);
 await page.getByRole('textbox',{name:'手机号',exact:true}).fill('13900000993');await page.getByRole('button',{name:'获取验证码',exact:true}).click();await page.waitForFunction(()=>Array.from(document.querySelectorAll('input')).some(el=>el.placeholder==='6 位验证码'&&el.value.length===6));await page.getByRole('button',{name:'登录',exact:true}).click();await page.waitForURL('**/checkout/ai-infra-fieldguide');
 await page.getByText('¥99.00',{exact:true}).waitFor();const buy=page.getByRole('button',{name:'创建课程订单'});assert.ok(await buy.isDisabled());await page.getByRole('checkbox').check();await buy.click();await page.getByText(/当前为开发沙箱/).waitFor();await page.getByRole('button',{name:'模拟支付并开始学习'}).click();await page.waitForURL('**/learn/ai-infra-fieldguide');await page.getByRole('button',{name:'下载完整课程资料 ↓',exact:true}).waitFor();
 const token=await page.evaluate(()=>localStorage.getItem('token'));
 const http=await request.newContext({baseURL:apiBase,extraHTTPHeaders:{Authorization:`Bearer ${token}`}});
 const link=await http.post('/learning/coursepack/ai-infra-fieldguide/download-link');assert.equal(link.status(),200);const linkData=await link.json();const bytes=await http.get(linkData.url,{headers:{Range:'bytes=0-1023'}});assert.equal(bytes.status(),206);assert.equal((await bytes.body()).subarray(0,2).toString(),'PK');
 const event=page.waitForEvent('download');await page.getByRole('button',{name:'下载完整课程资料 ↓',exact:true}).click();const download=await event;assert.equal(download.suggestedFilename(),'ai-infra-fieldguide.zip');await download.cancel();await page.screenshot({path:path.join(out,'fieldguide-purchased.png'),fullPage:true});checks.push('login → ¥99 sandbox order → entitlement → private streamed PDF download');
 await http.dispose();assert.deepEqual(errors,[]);fs.writeFileSync(path.resolve(out,'../browser-results.json'),JSON.stringify({checks,errors},null,2));console.log(JSON.stringify({checks,errors},null,2));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
