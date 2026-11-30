import test from 'node:test';
import assert from 'node:assert/strict';
import { pagesApi, pagesBlob } from '../src/pagesDemo.js';

test('the Pages adapter boots with a read-only workspace and useful sample records',()=>{
 const boot=pagesApi('/api/bootstrap?tz=Europe%2FBerlin');
 const data=pagesApi('/api/data?period=week');
 assert.equal(boot.user.is_static_preview,true);
 assert.equal(boot.user.name,'Alex');
 assert.equal(data.courses.length,3);
 assert.equal(data.lessons.length,data.stats.totalLessons);
 assert.equal(data.lessons.filter(lesson=>lesson.completed).length,data.stats.completedLessons);
 assert.equal(data.materials.length,3);
 assert.equal(data.decks.length,1);
 assert.equal(data.quizzes.length,1);
 assert.equal(data.stats.period,'week');
 assert.equal(data.stats.weekly.length,7);
});

test('the Pages adapter supports search, document previews, flashcards, and answer-safe quiz previews',()=>{
 const results=pagesApi('/api/search?q=chain%20rule');
 assert(results.some(result=>result.type==='material'&&result.title==='Calculus study notes.txt'));
 const material=pagesApi('/api/materials/pages-material-calculus');
 assert.match(material.content,/chain rule/i);
 const cards=pagesApi('/api/decks/pages-deck-memory/cards');
 assert.equal(cards.cards.length,3);
 const quiz=pagesApi('/api/quizzes/pages-quiz-derivatives/preview');
 assert.equal(quiz.questions.length,3);
 assert.equal('correct' in quiz.questions[0],false);
 assert.equal('explanation' in quiz.questions[0],false);
});

test('the Pages adapter stores preferences locally while rejecting workspace writes',()=>{
 const values=new Map();
 globalThis.localStorage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};
 try{
  const updated=pagesApi('/api/preferences',{method:'PATCH',body:{theme:'light',name:'Sam',language:'فارسی'}});
  assert.equal(updated.preferences.theme,'light');
  assert.equal(updated.preferences.language,'فارسی');
  assert.equal(updated.user.name,'Sam');
  assert.equal(pagesApi('/api/bootstrap').preferences.theme,'light');
  assert.equal(pagesApi('/api/bootstrap').preferences.language,'فارسی');
  assert.throws(()=>pagesApi('/api/courses',{method:'POST',body:{title:'New course'}}),/read-only/);
  assert.throws(()=>pagesApi('/api/auth/register',{method:'POST',body:{}}),/read-only/);
 }finally{delete globalThis.localStorage;}
});

test('sample material downloads are provided locally without an API server',async()=>{
 const file=pagesBlob('/api/materials/pages-material-calculus/download');
 assert.equal(file.type,'text/plain;charset=utf-8');
 assert.match(await file.text(),/CALCULUS II/);
 assert.throws(()=>pagesBlob('/api/materials/missing/download'),/read-only/);
});
