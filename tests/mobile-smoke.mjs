import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:375,height:812},deviceScaleFactor:1});let errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:5173/',{waitUntil:'networkidle'});
 await page.locator('.search-wrap').click();const search=page.getByRole('textbox',{name:'Search workspace'});assert(await search.evaluate(el=>document.activeElement===el),'mobile search should focus when tapped');await search.fill('chain rule');await page.locator('.search-results').getByRole('button',{name:/Calculus study notes/}).click();assert(await page.getByRole('dialog').isVisible());await page.getByRole('button',{name:'Close dialog'}).click();console.log('PASS mobile global search');
 for(const [name,heading] of [['AI Study Assistant','AI Study Assistant'],['My Courses','My Courses'],['Study Materials','Study Materials'],['AI Summaries','AI Summaries'],['Practice Questions','Practice Questions'],['Exams & Quizzes','Exams & Quizzes'],['Study Planner','Study Planner'],['Flashcards','Flashcards'],['Progress & Analytics','Progress & Analytics'],['Settings','Settings'],['Overview',null]]){
  await page.getByRole('button',{name:'Open navigation'}).click();await page.locator('.sidebar .nav-item').getByText(name,{exact:true}).click();if(heading)await page.getByRole('heading',{name:heading,exact:true}).waitFor();else await page.getByRole('heading',{name:'Welcome back, Alex'}).waitFor();
  const size=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,inner:innerWidth}));assert.equal(size.scroll,size.inner,`${name} overflows the mobile screen`);console.log('PASS mobile',name);
 }
 await page.getByRole('button',{name:'Open navigation'}).click();await page.locator('.sidebar .nav-item').getByText('Study Materials',{exact:true}).click();await page.getByRole('button',{name:'Add material',exact:true}).first().click();assert(await page.getByRole('dialog').isVisible());await page.keyboard.press('Escape');assert.equal(await page.getByRole('dialog').count(),0);console.log('PASS mobile modal keyboard dismissal');
 await page.setViewportSize({width:320,height:700});for(const name of ['Overview','Practice Questions','Exams & Quizzes']){await page.getByRole('button',{name:'Open navigation'}).click();await page.locator('.sidebar .nav-item').getByText(name,{exact:true}).click();await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320,`${name} overflows a 320px viewport`)}console.log('PASS narrow-screen layouts');
 if(errors.length)throw Error(errors.join('; '));console.log('MOBILE SMOKE TESTS PASSED');
} catch(e){console.error(e);await page.screenshot({path:'mobile-failure.png',fullPage:true});process.exitCode=1}finally{await browser.close()}
