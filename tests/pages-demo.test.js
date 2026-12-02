import test from 'node:test';
import assert from 'node:assert/strict';
import { pagesApi, pagesBlob } from '../src/pagesDemo.js';

async function withBrowserStorage(callback){
 const previous=globalThis.localStorage,values=new Map();
 globalThis.localStorage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key),clear:()=>values.clear()};
 try{return await callback(values)}finally{if(previous===undefined)delete globalThis.localStorage;else globalThis.localStorage=previous;}
}
const api=(path,options)=>pagesApi(path,options);

test('the local workspace starts with helpful example data and a browser-only study helper',()=>withBrowserStorage(async()=>{
 const boot=await api('/api/bootstrap?tz=Europe%2FBerlin');
 const data=await api('/api/data?period=week');
 assert.equal(boot.user.is_static_preview,true);
 assert.equal(boot.ai.localOnly,true);
 assert.equal(boot.user.name,'Alex');
 assert.equal(data.courses.length,3);
 assert.equal(data.lessons.length,data.stats.totalLessons);
 assert.equal(data.lessons.filter(lesson=>lesson.completed).length,data.stats.completedLessons);
 assert.equal(data.materials.length,3);
 assert.equal(data.decks.length,1);
 assert.equal(data.quizzes.length,1);
 assert.equal(data.stats.period,'week');
 assert.equal(data.stats.weekly.length,7);
}));

test('local course, lesson, preference, and text-material changes survive a fresh read',()=>withBrowserStorage(async values=>{
 const boot=await api('/api/bootstrap');
 const updated=await api('/api/preferences',{method:'PATCH',body:{theme:'light',name:'Sam',language:'فارسی'}});
 assert.equal(updated.preferences.theme,'light');assert.equal(updated.preferences.language,'فارسی');assert.equal(updated.user.name,'Sam');
 const created=await api('/api/courses',{method:'POST',body:{title:'Cell Biology',description:'A study course',instructor:'Dr. Lee'}});
 await api(`/api/courses/${created.id}/lessons`,{method:'POST',body:{title:'Cell structure',minutes:35}});
 const lesson=(await api('/api/data')).lessons.find(item=>item.course_id===created.id);
 await api(`/api/lessons/${lesson.id}`,{method:'PATCH',body:{completed:true}});
 const material=await api('/api/materials/text',{method:'POST',body:{name:'Cell notes',content:'Cells are the basic structural units of living organisms.',courseId:created.id}});
 const result=await api(`/api/materials/${material.id}`);
 assert.match(result.content,/structural units/);
 assert.equal((await api('/api/bootstrap')).user.name,'Sam');
 assert.equal((await api('/api/data')).courses.find(item=>item.id===created.id).completed_count,1);
 assert.equal((await api('/api/data')).materials.some(item=>item.id===material.id),true);
 assert(values.has('orbit.github-pages.workspace.v1'),'workspace records should be stored in browser local storage');
}));

test('local search, material downloads, flashcards, and answer-safe quiz previews work',()=>withBrowserStorage(async()=>{
 const results=await api('/api/search?q=chain%20rule');
 assert(results.some(result=>result.type==='material'&&result.title==='Calculus study notes.txt'));
 const material=await api('/api/materials/pages-material-calculus');assert.match(material.content,/chain rule/i);
 const file=await pagesBlob('/api/materials/pages-material-calculus/download');assert.match(await file.text(),/CALCULUS II/);
 const cards=await api('/api/decks/pages-deck-memory/cards');assert.equal(cards.cards.length,3);
 const quiz=await api('/api/quizzes/pages-quiz-derivatives/preview');assert.equal(quiz.questions.length,3);
 assert.equal('correct' in quiz.questions[0],false);assert.equal('explanation' in quiz.questions[0],false);
}));

test('local summaries and generated questions are saved and can be edited',()=>withBrowserStorage(async()=>{
 const summary=await api('/api/ai/summaries',{method:'POST',body:{materialId:'pages-material-calculus',style:'Quick Summary',length:'Short'}});
 let saved=await api(`/api/summaries/${summary.id}`);assert.match(saved.content,/derivative/i);
 await api(`/api/summaries/${summary.id}`,{method:'PATCH',body:{title:'Reviewed calculus notes'}});
 saved=await api(`/api/summaries/${summary.id}`);assert.equal(saved.title,'Reviewed calculus notes');
 const generated=await api('/api/ai/questions',{method:'POST',body:{materialId:'pages-material-calculus',count:4,type:'multiple_choice',difficulty:'Beginner'}});
 const quiz=await api(`/api/quizzes/${generated.id}/preview`);assert.equal(quiz.questions.length,4);assert(quiz.questions.every(question=>question.options.length===4&&!('correct' in question)));
}));

test('local practice attempts save drafts, grade answers, and appear in progress',()=>withBrowserStorage(async()=>{
 const quiz=await api('/api/quizzes/pages-quiz-derivatives/start',{method:'POST',body:{}});
 const answers={[quiz.questions[0].id]:'Instantaneous rate of change',[quiz.questions[1].id]:'Chain rule',[quiz.questions[2].id]:'True'};
 await api(`/api/quizzes/${quiz.id}/draft`,{method:'PUT',body:{draftToken:quiz.draft_token,revision:1,answers}});
 const submitted=await api(`/api/quizzes/${quiz.id}/submit`,{method:'POST',body:{draftToken:quiz.draft_token,answers}});
 assert.equal(submitted.score,100);assert.equal(submitted.total,3);
 const attempt=await api(`/api/attempts/${submitted.id}`);assert.equal(attempt.quiz_title,'Derivatives check-in');assert.equal(attempt.answers[quiz.questions[0].id],answers[quiz.questions[0].id]);
 assert.equal((await api('/api/data')).attempts[0].score,100);
}));

test('local decks, card review, sessions, exams, and the study planner persist changes',()=>withBrowserStorage(async()=>{
 const deck=await api('/api/decks',{method:'POST',body:{title:'Biology cards'}});
 const card=await api(`/api/decks/${deck.id}/cards`,{method:'POST',body:{front:'What is a cell?',back:'The basic unit of life.'}});
 const review=await api(`/api/cards/${card.id}/review`,{method:'POST',body:{rating:'easy'}});assert(review.interval>=4);
 const data=await api('/api/data');assert(data.decks.some(item=>item.id===deck.id&&item.card_count===1));
 const plan=await api('/api/ai/plan',{method:'POST',body:{courseIds:['pages-course-calculus'],startDate:data.stats.today,startTime:'18:00',dailyMinutes:60,days:2}});assert(plan.sessions.length>0);
 const confirmed=await api('/api/plan/confirm',{method:'POST',body:{sessions:plan.sessions}});assert(confirmed.ids.length>0);
 const dateAt=`${data.stats.today}T20:00`;
 const exam=await api('/api/exams',{method:'POST',body:{title:'Biology review',courseId:null,dateAt,duration:60}});
 assert((await api('/api/data')).exams.some(item=>item.id===exam.id));
}));

test('the local study helper creates persistent conversations without calling a server',()=>withBrowserStorage(async()=>{
 const conversation=await api('/api/conversations',{method:'POST',body:{materialId:'pages-material-calculus'}});
 await api('/api/ai/chat',{method:'POST',body:{conversationId:conversation.id,materialId:'pages-material-calculus',message:'Explain the chain rule',mode:'Explain',level:'Beginner'}});
 const messages=await api(`/api/conversations/${conversation.id}`);
 assert.equal(messages.messages.length,2);assert.match(messages.messages[1].content,/chain rule|local/i);
 assert.equal((await api('/api/data')).conversations[0].id,conversation.id);
}));

test('the local study helper can search across saved materials when no source is selected',()=>withBrowserStorage(async()=>{
 const conversation=await api('/api/conversations',{method:'POST',body:{}});
 const result=await api('/api/ai/chat',{method:'POST',body:{conversationId:conversation.id,message:'Find information about working memory'}});
 assert.match(result.answer,/Memory & learning notes\.txt/);
 assert.match(result.answer,/temporarily holds and manipulates information/i);
 assert.match(result.answer,/found locally/i);
}));

test('a local reset restores the original sample workspace and preferences',()=>withBrowserStorage(async()=>{
 await api('/api/preferences',{method:'PATCH',body:{theme:'light',language:'فارسی'}});
 await api('/api/courses',{method:'POST',body:{title:'Temporary course'}});
 await api('/api/local/reset',{method:'POST',body:{}});
 const boot=await api('/api/bootstrap'),data=await api('/api/data');
 assert.equal(boot.preferences.theme,'dark');assert.equal(boot.preferences.language,'English');assert.equal(data.courses.length,3);
}));
