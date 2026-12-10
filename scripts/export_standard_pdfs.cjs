// Export only each course's main path, not duplicate archives or the frozen P1 sample.
const {chromium}=require('../web/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),catalog=require('../web/content/course-standard.json').courses;
const base=process.env.QA_WEB_ORIGIN||'http://127.0.0.1:3100';
const onlineOrigin=process.env.COURSE_SITE_ORIGIN||'http://127.0.0.1:3000';
const css=`@page{size:A4;margin:17mm 14mm}*{box-sizing:border-box}body{font:11px/1.9 'Microsoft YaHei',Arial,sans-serif;color:#183342;background:#fff}h1{font-size:24px;line-height:1.6}h2{font-size:18px;margin-top:26px;break-after:avoid}h3{font-size:14px;break-after:avoid}a{color:#286181;text-decoration:none}pre{font:9px/1.65 Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;background:#edf4f6;padding:12px;border:1px solid #b7cbd3}table{border-collapse:collapse;width:100%;font-size:9px;margin:16px 0}th,td{border:1px solid #bacdd3;padding:6px;vertical-align:top}blockquote{border-left:3px solid #91a99d;background:#f0f5f2;padding:10px 15px;margin:18px 0}figure{margin:22px 0;break-inside:avoid}img{width:100%;height:auto}figcaption{font-size:10px;line-height:1.9;margin-top:8px}details{padding:12px;border:1px solid #c4d0cb;margin:15px 0}details summary{font-weight:bold}details> :not(summary){display:block!important}button,input,.cm-lesson-outline,.cs-context-links,.ac-mermaid>details,.cc-heading,.cc-downloads,.cc-start,.cc-message{display:none!important}.ac-mermaid{padding:12px;background:#111a23;color:#e5ecef;border-radius:5px}.ac-mermaid svg{display:block;width:100%;max-width:100%!important;height:auto}.ac-mermaid text{fill:#e5ecef}.cs-lesson-context{padding:15px;background:#eef4f7;border:1px solid #bed0d7;margin:20px 0}.cs-lesson-context>div:first-child,.cs-lesson-context>small{font-size:10px}.cs-lesson-context>div:first-child>a{display:none}.cs-lesson-context figure{margin:12px 0}.cs-evidence{font-weight:bold}.tl-answer{background:#faf7ef}.chapter{break-before:page}.cover{padding:70px 0;break-after:page}.cover h1{font-size:29px;line-height:1.7}.cover p{font-size:13px}.quiz-print article,.diagnostic-print article{padding:15px 0;border-top:1px solid #bccfd4}.answer-print{background:#f0f6f2;padding:12px}.ac-eyebrow{font-size:10px;color:#53707d}li{margin:5px 0}.md-toc{display:none}`;
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const page=await browser.newPage({viewport:{width:1280,height:1000}});const result=[];
 for(const c of catalog.filter(c=>!process.env.COURSE_SKUS||process.env.COURSE_SKUS.split(',').includes(c.sku))){
  const ids=[c.previewUnit,...c.steps.map(s=>s.uid),c.projectUnit,'revised-'+c.sku+'-review'];let chapters=[],diagrams=0;
  for(const uid of ids){
   const response=await page.goto(base+'/learn/'+c.slug+'?unit='+uid,{waitUntil:'load'});assert.equal(response.status(),200);
   await page.locator('.lesson-article .md-body').first().waitFor();
   const figures=page.locator('.lesson-article .ac-mermaid');
   await page.waitForFunction(()=>[...document.querySelectorAll('.lesson-article .ac-mermaid')].every(el=>el.querySelector('svg')),null,{timeout:30000});
   diagrams+=await figures.count();
   await page.locator('.lesson-article img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
   await page.locator('.lesson-article details').evaluateAll(nodes=>nodes.forEach(el=>el.open=true));
   const source=fs.readFileSync(path.join(root,'server/content/lessons',uid+'.md'),'utf8');
   const quizMatch=source.match(/```course-quiz\s*([\s\S]*?)```/),quiz=quizMatch?JSON.parse(quizMatch[1]):[];
   const html=await page.locator('.lesson-article .md-body').first().evaluate((el,{diagnostics,quiz,base})=>{
    const copy=el.cloneNode(true),make=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
    for(const img of copy.querySelectorAll('img')){img.src=new URL(img.getAttribute('src'),location.origin).href;img.removeAttribute('srcset');img.removeAttribute('loading')}
    for(const a of copy.querySelectorAll('a'))a.href=new URL(a.getAttribute('href'),base).href;
    const widget=copy.querySelector('.cs-diagnostics');if(widget){const section=make('section');section.className='diagnostic-print';section.append(make('h2','三组故障与决策诊断 · 附参考解析'),make('p','构造教学案例；不代表客户日志或设备实测。请先独立作答。'));for(const d of diagnostics){const article=make('article');article.append(make('h3',d.title),make('p',d.observation));const list=make('ol');d.choices.forEach(o=>list.append(make('li',o.id+'：'+o.text)));article.append(list);const answer=make('div');answer.className='answer-print';answer.append(make('p','参考选择：'+d.best),make('p',d.answer),make('p','反证与下一步：'+d.counterfactual));article.append(answer);section.append(article)}widget.replaceWith(section)}
    const qwidget=copy.querySelector('.cm-quiz');if(qwidget){const section=make('section');section.className='quiz-print';section.append(make('h2','理解自测 · 附参考答案'));for(const q of quiz){const article=make('article');article.append(make('h3',q.prompt));const list=make('ul');q.options.forEach(o=>list.append(make('li',o.id+'：'+o.text)));article.append(list,make('p','参考答案：'+q.answers.join('、')),make('p',q.correct));section.append(article)}qwidget.replaceWith(section)}
    return copy.outerHTML;
   },{diagnostics:c.diagnostics,quiz,base:onlineOrigin});
   assert.ok(html.includes('cs-lesson-context')||html.includes('cc-delivery'),uid);assert.doesNotMatch(html,/commercial-depth:/,uid+' authoring markers leaked into PDF');chapters.push('<section class="chapter">'+html+'</section>');
  }
  const print=await browser.newPage();const cover=await page.evaluate(c=>{const d=document.createElement('div');d.className='cover';for(const [tag,text]of [['p','JINBEI · AI ENGINEERING ACADEMY'],['h1',c.title+' · 主线讲义'],['p','系统地图 · '+c.steps.length+' 项实践 · 三组诊断 · 项目验收'],['p','版本 2026.11 · 基于已确认样板的全课程标准'],['p',c.scenario],['p','本册包含主线章节与项目任务书。补充专题、原稿与专用样板在网站继续阅读。'],['p',c.truth],['p','本机方法和起始包已验证；真实设备、专家签审与试学效果待完成。先独立预测，再查参考解析。'],['p','在线入口：'+c.onlineOrigin+c.practice]]){const el=document.createElement(tag);el.textContent=text;d.append(el)}return d.outerHTML},{...c,onlineOrigin});
  await print.setContent('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>'+css+'</style><body>'+cover+chapters.join('')+'</body></html>',{waitUntil:'load'});
  await print.evaluate(()=>document.fonts.ready);await print.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
  const dest=path.join(root,'server/storage/products',c.slug+'-standard.pdf');fs.mkdirSync(path.dirname(dest),{recursive:true});
  await print.pdf({path:dest,format:'A4',printBackground:true,displayHeaderFooter:true,headerTemplate:'<span></span>',footerTemplate:'<div style="font:9px Arial;width:100%;padding:0 15mm;color:#58707c">JINBEI · Main Path Workbook <span style="float:right"><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>'});await print.close();
  if(c.workbookPublic)fs.copyFileSync(dest,path.join(root,'web/public/labs/standard',c.slug+'-workbook.pdf'));
  const record={sku:c.sku,slug:c.slug,chapters:ids.length,diagrams,bytes:fs.statSync(dest).size,public:c.workbookPublic,pdf_sha256:crypto.createHash('sha256').update(fs.readFileSync(dest)).digest('hex'),sources:Object.fromEntries(ids.map(uid=>[uid,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'server/content/lessons',uid+'.md'))).digest('hex')]))};result.push(record);console.log(JSON.stringify({sku:c.sku,chapters:ids.length,diagrams,bytes:record.bytes}));
 }
 const report=path.join(root,'_internal/qa/standard-pdf-export.json');const previous=process.env.COURSE_SKUS&&fs.existsSync(report)?JSON.parse(fs.readFileSync(report,'utf8')).filter(r=>!result.some(n=>n.sku===r.sku)):[];
 fs.writeFileSync(report,JSON.stringify([...previous,...result],null,2));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
