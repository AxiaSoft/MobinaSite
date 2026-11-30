import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';

const root=resolve('dist');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf'};
const server=createServer((req,res)=>{
 let pathname;
 try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400).end();return;}
 if(pathname==='/favicon.ico'){res.writeHead(204).end();return;}
 if(!pathname.startsWith('/MobinaSite/')){res.writeHead(404).end();return;}
 let relative=pathname.slice('/MobinaSite/'.length)||'index.html';
 let file=resolve(root,relative);
 if(!file.startsWith(`${root}${sep}`)&&file!==resolve(root,'index.html')){res.writeHead(403).end();return;}
 try{if(statSync(file).isDirectory())file=resolve(file,'index.html')}catch{file=resolve(root,'index.html')}
 try{const content=readFileSync(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'}).end(content)}catch{res.writeHead(404).end();}
});
await new Promise(resolveListen=>server.listen(0,'127.0.0.1',resolveListen));
const address=server.address();let browser;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:375,height:812}});const pageErrors=[],badResponses=[];
 page.on('pageerror',error=>pageErrors.push(error.message));
 page.on('response',response=>{if(response.status()>=400)badResponses.push(`${response.status()} ${response.url()}`)});
 await page.goto(`http://127.0.0.1:${address.port}/MobinaSite/`,{waitUntil:'networkidle'});
 await page.getByRole('heading',{name:/Welcome back, Alex/}).waitFor();
 await page.getByText('GitHub Pages preview',{exact:true}).waitFor();
 const languageToggle=page.locator('.language-toggle');
 await languageToggle.waitFor({state:'visible'});
 assert.equal(await languageToggle.innerText(),'FA','the English header should show a visible Persian switch');
 assert.equal(await languageToggle.getAttribute('aria-label'),'Switch to Persian','the language switch should identify its target language');
 await languageToggle.click();
 await page.locator('.breadcrumb-current').filter({hasText:'نمای کلی'}).waitFor();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('orbit.github-pages.preferences')||'{}').language==='فارسی');
 assert.deepEqual(await page.evaluate(()=>({lang:document.documentElement.lang,dir:document.documentElement.dir})),{lang:'fa',dir:'rtl'},'the header switch should change language and layout immediately');
 assert.equal(await page.locator('.language-toggle').getAttribute('aria-label'),'تغییر زبان به انگلیسی','the Persian toggle label should be translated');
 await page.reload({waitUntil:'networkidle'});
 await page.locator('.breadcrumb-current').filter({hasText:'نمای کلی'}).waitFor();
 assert.deepEqual(await page.evaluate(()=>({lang:document.documentElement.lang,dir:document.documentElement.dir})),{lang:'fa',dir:'rtl'},'the header language choice should persist after reload');
 await page.locator('.language-toggle').click();
 await page.locator('.breadcrumb-current').filter({hasText:'Overview'}).waitFor();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('orbit.github-pages.preferences')||'{}').language==='English');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375,'the sample dashboard should fit a mobile viewport');
 const heroBackground=await page.locator('.hero-card').evaluate(element=>getComputedStyle(element).backgroundImage);
 assert(heroBackground.includes('/MobinaSite/hero-art.png'),'the public hero image should use the repository base path');

 await page.getByRole('button',{name:'Open navigation'}).click();
 await page.locator('.sidebar .nav-item').getByText('Study Materials',{exact:true}).click();
 const material=page.locator('.material-name').filter({hasText:'Calculus study notes.txt'});await material.waitFor();await material.click();
 const modal=page.getByRole('dialog',{name:'Calculus study notes.txt'});await modal.waitFor();await modal.getByText(/chain rule/i).waitFor();await modal.getByRole('button',{name:'Close dialog'}).click();

 const search=page.getByRole('textbox',{name:'Search workspace'});await page.locator('.search-wrap').click();await search.fill('chain rule');
 const result=page.locator('.search-results').getByRole('button',{name:/Calculus study notes/});await result.waitFor();await result.click();await page.getByRole('dialog',{name:'Calculus study notes.txt'}).waitFor();await page.getByRole('button',{name:'Close dialog'}).click();

 await page.setViewportSize({width:320,height:700});assert.equal(await page.locator('.language-toggle').isVisible(),true,'the language switch should remain visible at a narrow phone width');await page.getByRole('button',{name:'Open navigation'}).click();await page.locator('.sidebar .nav-item').getByText('My Courses',{exact:true}).click();await page.getByRole('heading',{name:'My Courses'}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320,'course list should fit a 320px viewport');
 await page.getByRole('button',{name:'Open navigation'}).click();await page.locator('.sidebar .nav-item').getByText('Settings',{exact:true}).click();
 const languageSelect=page.locator('.field').filter({hasText:'Preferred language'}).locator('select');await languageSelect.selectOption('فارسی');
 await page.getByRole('heading',{name:'تنظیمات'}).waitFor();assert.deepEqual(await page.evaluate(()=>({lang:document.documentElement.lang,dir:document.documentElement.dir})),{lang:'fa',dir:'rtl'},'selecting Persian should switch copy and layout immediately');
 await page.getByRole('button',{name:'ذخیره ترجیحات'}).click();await page.getByRole('heading',{name:'تنظیمات'}).waitFor();
 assert.deepEqual(await page.evaluate(()=>({lang:document.documentElement.lang,dir:document.documentElement.dir,scrollWidth:document.documentElement.scrollWidth})),{lang:'fa',dir:'rtl',scrollWidth:320},'Persian should set RTL and fit a phone viewport');
 assert.match(await page.evaluate(()=>getComputedStyle(document.body).fontFamily),/Vazirmatn/,'Persian should use the bundled Vazirmatn font');
 await page.reload({waitUntil:'networkidle'});await page.locator('.breadcrumb-current').filter({hasText:'نمای کلی'}).waitFor();
 assert.deepEqual(await page.evaluate(()=>({lang:document.documentElement.lang,dir:document.documentElement.dir})),{lang:'fa',dir:'rtl'},'Persian preference should persist in the Pages demo');
 await page.getByRole('button',{name:'باز کردن منو',exact:true}).click();await page.locator('.sidebar .nav-item').getByText('تنظیمات',{exact:true}).click();
 const persianLanguageSelect=page.locator('.field').filter({hasText:'زبان دلخواه'}).locator('select');await persianLanguageSelect.selectOption('English');
 await page.getByRole('heading',{name:'Settings'}).waitFor();assert.deepEqual(await page.evaluate(()=>({lang:document.documentElement.lang,dir:document.documentElement.dir})),{lang:'en',dir:'ltr'},'selecting English should restore LTR immediately');
 await page.getByRole('button',{name:'Save preferences'}).click();await page.getByRole('heading',{name:'Settings'}).waitFor();
 assert.deepEqual(await page.evaluate(()=>({lang:document.documentElement.lang,dir:document.documentElement.dir})),{lang:'en',dir:'ltr'},'switching back to English should restore LTR');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320,'the English mobile layout should still fit after switching back');
 assert.deepEqual(pageErrors,[],'the static preview should not throw browser errors');
 assert.deepEqual(badResponses,[],'all project-base assets should load');
 console.log('GitHub Pages preview tests passed.');
} catch(error){const detail=String(error?.stack||error).replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A');console.error(`::error file=tests/pages-preview.mjs,title=Pages preview test::${detail}`);process.exitCode=1;} finally{if(browser)await browser.close();await new Promise(resolveClose=>server.close(resolveClose));}
