import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { z, ZodError } from 'zod';
import { randomUUID } from 'node:crypto';
import { writeFileSync, unlinkSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { db, dataDir, id, now, localDay, addDays, ensureTimezone } from './db.js';
import { loadAuth, requireAuth, createDemo, authRoutes } from './auth.js';
import { extractDocument } from './documents.js';
import { aiRoutes } from './ai.js';

const app=express(), port=Number(process.env.PORT)||3001;
app.set('trust proxy',1);
// Frame restrictions should be set by the deployment proxy; the workspace preview is cross-origin embedded.
app.use(helmet({contentSecurityPolicy:false,crossOriginEmbedderPolicy:false,frameguard:false}));
app.use(cookieParser());
app.use((req,res,next)=>{
 if(['POST','PUT','PATCH','DELETE'].includes(req.method)&&req.get('origin')){
  try { const origin=new URL(req.get('origin')); const host=(req.get('x-forwarded-host')||req.get('host')||'').split(',')[0].trim(); if(origin.host!==host)return res.status(403).json({error:'Cross-site request blocked.'}); }
  catch{return res.status(403).json({error:'Invalid request origin.'});}
 }
 next();
});
app.use(loadAuth);
// Optional, token-free diagnostics for troubleshooting an embedded preview.
if(process.env.PREVIEW_AUTH_DIAGNOSTICS==='1')app.use((req,res,next)=>{
 if(['/api/bootstrap','/api/data','/api/auth/preview-session'].includes(req.path))res.on('finish',()=>console.log('Preview auth',req.method,req.path,res.statusCode,`sessionHeader=${Boolean(req.get('x-orbit-session'))}`,`authorization=${Boolean(req.get('authorization'))}`,`cookie=${Boolean(req.get('cookie'))}`,`mode=${req.authMethod||'none'}`,`secure=${Boolean(req.secure)}`));
 next();
});
// Pasted study materials can be substantially larger than ordinary form payloads.
app.use('/api/materials/text',requireAuth,express.json({limit:'4mb'}));
app.use(express.json({limit:'1mb'}));
const asyncRoute=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const own=(table,item,user)=>db.prepare(`SELECT * FROM ${table} WHERE id=? AND user_id=?`).get(item,user);
const nullableId=z.string().uuid().nullable().optional();
const bounded=z.string().trim().min(1).max(200);
const timeSchema=z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).refine(s=>!Number.isNaN(Date.parse(s+'Z'))&&new Date(s+'Z').toISOString().slice(0,16)===s,'Enter a valid date and time.');
const validateCourse=(uid,courseId)=>{if(courseId&&!own('courses',courseId,uid)){const e=new Error('Course not found.');e.status=404;throw e;}};
const recordActivity=(uid,kind,label,courseId,refType,refId,points=0,minutes=0)=>{
 const tz=db.prepare('SELECT timezone FROM preferences WHERE user_id=?').get(uid)?.timezone||'UTC';
 db.prepare('INSERT INTO activities VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(id(),uid,kind,label,courseId||null,refType,refId,points,minutes,localDay(new Date(),tz),now());
};
const removeActivity=(uid,type,ref)=>db.prepare('DELETE FROM activities WHERE user_id=? AND ref_type=? AND ref_id=?').run(uid,type,ref);
const cleanJson=(s,fallback={})=>{try{return JSON.parse(s)}catch{return fallback}};
const userData=userId=>{const user=db.prepare('SELECT id,email,name,is_demo,has_sample,onboarding_complete,created_at FROM users WHERE id=?').get(userId);const preferences=db.prepare('SELECT theme,language,level,daily_goal,timezone,notifications,education_level,preferred_study_time FROM preferences WHERE user_id=?').get(userId);return {user,preferences,ai:{configured:!!process.env.OPENAI_API_KEY,model:process.env.OPENAI_API_KEY?(process.env.OPENAI_MODEL||'gpt-4o-mini'):null}};};

app.get('/api/health',(_req,res)=>res.json({ok:true}));
const bootstrapLimiter=rateLimit({windowMs:15*60*1000,limit:100,standardHeaders:true,legacyHeaders:false,message:{error:'Too many workspace requests. Please try again later.'}});
app.get('/api/bootstrap',bootstrapLimiter,(req,res)=>{ const user=req.user||createDemo(req,res);res.set('Cache-Control','no-store');res.json(userData(user.id));});
// Fallback for embedded browsers that refuse all cookies. This creates only a
// fresh demo, never exports a token for an existing cookie-authenticated user.
app.post('/api/auth/preview-session',bootstrapLimiter,(req,res)=>{
 if(req.get('X-Orbit-Preview-Session')!=='1')return res.status(400).json({error:'Invalid preview session request.'});
 if(req.user)return res.status(409).json({error:'A session is already active. Refresh the page.'});
 const {token}=createDemo(req,res,{browserToken:true});res.set('Cache-Control','no-store');res.json({sessionToken:token});
});
authRoutes(app);
app.use('/api', (req,res,next)=>{if(req.path==='/health'||req.path==='/bootstrap')return next();requireAuth(req,res,next);});
app.patch('/api/preferences',(req,res,next)=>{try{
 const input=z.object({name:z.string().trim().min(1).max(80).optional(),theme:z.enum(['dark','light']).optional(),language:z.string().trim().min(1).max(50).optional(),level:z.enum(['Beginner','Intermediate','Advanced']).optional(),daily_goal:z.number().int().min(15).max(480).optional(),timezone:z.string().max(100).optional(),notifications:z.boolean().optional(),education_level:z.enum(['High school','Undergraduate','Graduate','Self-directed','Other']).optional(),preferred_study_time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional()}).parse(req.body);
 db.transaction(()=>{if(input.name)db.prepare('UPDATE users SET name=? WHERE id=?').run(input.name,req.user.id); const prev=db.prepare('SELECT * FROM preferences WHERE user_id=?').get(req.user.id);db.prepare('UPDATE preferences SET theme=?,language=?,level=?,daily_goal=?,timezone=?,notifications=?,education_level=?,preferred_study_time=? WHERE user_id=?').run(input.theme??prev.theme,input.language??prev.language,input.level??prev.level,input.daily_goal??prev.daily_goal,input.timezone?ensureTimezone(input.timezone):prev.timezone,input.notifications===undefined?prev.notifications:Number(input.notifications),input.education_level??prev.education_level,input.preferred_study_time??prev.preferred_study_time,req.user.id);})();res.json(userData(req.user.id));
 }catch(e){next(e)}});

app.post('/api/onboarding',(req,res,next)=>{try{
 if(req.user.onboarding_complete)return res.status(409).json({error:'Setup has already been completed. Change your preferences in Settings.'});
 const x=z.object({skip:z.boolean().default(false),language:z.string().min(1).max(50).optional(),educationLevel:z.enum(['High school','Undergraduate','Graduate','Self-directed','Other']).optional(),level:z.enum(['Beginner','Intermediate','Advanced']).optional(),dailyGoal:z.number().int().min(15).max(480).optional(),preferredStudyTime:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),courseTitle:z.string().trim().max(200).optional(),examTitle:z.string().trim().max(200).optional(),examDate:timeSchema.optional().or(z.literal(''))}).parse(req.body);
 const pref=db.prepare('SELECT * FROM preferences WHERE user_id=?').get(req.user.id);
 db.transaction(()=>{if(!x.skip){db.prepare('UPDATE preferences SET language=?,education_level=?,level=?,daily_goal=?,preferred_study_time=? WHERE user_id=?').run(x.language||pref.language,x.educationLevel||pref.education_level,x.level||pref.level,x.dailyGoal||pref.daily_goal,x.preferredStudyTime||pref.preferred_study_time,req.user.id);let course=null;if(x.courseTitle){course=id();db.prepare('INSERT INTO courses (id,user_id,title,description,instructor,color,created_at) VALUES (?,?,?,?,?,?,?)').run(course,req.user.id,x.courseTitle,'','','#A994FF',now());}if(x.examDate){db.prepare('INSERT INTO exams VALUES (?,?,?,?,?,?,?)').run(id(),req.user.id,course,x.examTitle||'Upcoming exam',x.examDate,60,now());}}db.prepare('UPDATE users SET onboarding_complete=1 WHERE id=?').run(req.user.id);})();res.json({ok:true});
 }catch(e){next(e)}});

app.get('/api/data',(req,res)=>{
 const uid=req.user.id, pref=db.prepare('SELECT * FROM preferences WHERE user_id=?').get(uid), today=localDay(new Date(),pref.timezone);
 const courses=db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id) AS lesson_count,(SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id AND l.completed=1) AS completed_count,(SELECT COUNT(*) FROM materials m WHERE m.course_id=c.id) AS material_count FROM courses c WHERE c.user_id=? ORDER BY c.archived,c.created_at`).all(uid);
 const lessons=db.prepare('SELECT l.*,c.title AS course_title,c.color AS course_color FROM lessons l JOIN courses c ON c.id=l.course_id WHERE l.user_id=? ORDER BY l.position,l.created_at LIMIT 500').all(uid);
 const materials=db.prepare('SELECT m.id,m.course_id,m.name,m.type,m.size,m.status,m.created_at,c.title AS course_title,c.color AS course_color FROM materials m LEFT JOIN courses c ON c.id=m.course_id WHERE m.user_id=? ORDER BY m.created_at DESC LIMIT 500').all(uid);
 const summaries=db.prepare('SELECT s.id,s.course_id,s.material_id,s.title,s.style,s.origin,s.created_at,s.updated_at,m.name AS material_name,c.title AS course_title FROM summaries s LEFT JOIN materials m ON m.id=s.material_id LEFT JOIN courses c ON c.id=s.course_id WHERE s.user_id=? ORDER BY s.updated_at DESC LIMIT 300').all(uid);
 const sessions=db.prepare('SELECT s.*,c.title AS course_title,c.color AS course_color FROM study_sessions s LEFT JOIN courses c ON c.id=s.course_id WHERE s.user_id=? ORDER BY s.start_at ASC LIMIT 1000').all(uid);
 const exams=db.prepare('SELECT e.*,c.title AS course_title,c.color AS course_color FROM exams e LEFT JOIN courses c ON c.id=e.course_id WHERE e.user_id=? ORDER BY e.date_at ASC LIMIT 300').all(uid);
 const quizzes=db.prepare('SELECT q.*,c.title AS course_title FROM quizzes q LEFT JOIN courses c ON c.id=q.course_id WHERE q.user_id=? ORDER BY q.created_at DESC LIMIT 300').all(uid).map(({questions_json,draft_answers,draft_token,...q})=>({...q,question_count:cleanJson(questions_json,[]).length,has_draft:Object.keys(cleanJson(draft_answers)).length>0||!!q.draft_started_at}));
 const attempts=db.prepare('SELECT a.id,a.quiz_id,a.score,a.correct,a.total,a.created_at,q.title AS quiz_title,q.course_id FROM quiz_attempts a JOIN quizzes q ON q.id=a.quiz_id WHERE a.user_id=? ORDER BY a.created_at DESC LIMIT 200').all(uid);
 const decks=db.prepare('SELECT d.*,c.title AS course_title,c.color AS course_color,(SELECT COUNT(*) FROM cards x WHERE x.deck_id=d.id) AS card_count,(SELECT COUNT(*) FROM cards x WHERE x.deck_id=d.id AND x.due_at<=?) AS due_count FROM decks d LEFT JOIN courses c ON c.id=d.course_id WHERE d.user_id=? ORDER BY d.created_at DESC LIMIT 300').all(today,uid);
 const conversations=db.prepare('SELECT * FROM conversations WHERE user_id=? ORDER BY updated_at DESC LIMIT 200').all(uid);
 const activityDayFormatter=new Intl.DateTimeFormat('en-US',{timeZone:pref.timezone,year:'numeric',month:'2-digit',day:'2-digit'});
 const activityDay=value=>{const p=activityDayFormatter.formatToParts(new Date(value));const v=k=>p.find(x=>x.type===k).value;return `${v('year')}-${v('month')}-${v('day')}`};
 const activity=db.prepare('SELECT a.*,c.title AS course_title,c.color AS course_color FROM activities a LEFT JOIN courses c ON c.id=a.course_id WHERE a.user_id=? ORDER BY a.created_at DESC LIMIT 5000').all(uid).map(a=>({...a,local_day:activityDay(a.created_at)}));
 const days=new Set(activity.filter(a=>a.minutes>0||a.points>0).map(a=>a.local_day));let streak=0;let cursor=days.has(today)?today:addDays(today,-1);while(days.has(cursor)&&streak<3650){streak++;cursor=addDays(cursor,-1);}
 const period=['day','week','month','all'].includes(req.query.period)?req.query.period:'week';
 const cutoff=period==='day'?today:period==='week'?addDays(today,-6):period==='month'?addDays(today,-29):'0000-01-01';
 const weekly=Array.from({length:7},(_,i)=>{const date=addDays(today,i-6);return {date,minutes:activity.filter(a=>a.local_day===date).reduce((s,a)=>s+a.minutes,0)};});
 const courseTime=courses.map(c=>({id:c.id,title:c.title,color:c.color,minutes:activity.filter(a=>a.course_id===c.id).reduce((s,a)=>s+a.minutes,0)}));
 const stats={today,points:activity.reduce((s,a)=>s+a.points,0),completedLessons:lessons.filter(l=>l.completed).length,totalLessons:lessons.length,streak,studyMinutes:activity.filter(a=>a.local_day>=cutoff&&a.local_day<=today).reduce((s,a)=>s+a.minutes,0),weekly,courseTime,studyDays:[...days],dueCards:decks.reduce((s,d)=>s+d.due_count,0),period};
 res.set('Cache-Control','no-store');res.json({courses,lessons,materials,summaries,sessions,exams,quizzes,attempts,decks,conversations,activity:activity.slice(0,30),stats});
});

app.get('/api/search',(req,res)=>{
 const q=String(req.query.q||'').trim().slice(0,100);if(!q)return res.json([]);
 const pattern=`%${q.replace(/[\\%_]/g,'\\$&')}%`,uid=req.user.id,results=[];
 const queries=[
  ['course',`SELECT id,title,description AS subtitle FROM courses WHERE user_id=? AND (title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\') LIMIT 5`,2],
  ['material',`SELECT id,name AS title,type AS subtitle FROM materials WHERE user_id=? AND (name LIKE ? ESCAPE '\\' OR content LIKE ? ESCAPE '\\') LIMIT 5`,2],
  ['summary',`SELECT id,title,style AS subtitle FROM summaries WHERE user_id=? AND (title LIKE ? ESCAPE '\\' OR content LIKE ? ESCAPE '\\') LIMIT 5`,2],
  ['deck',`SELECT d.id,d.title,'Flashcard deck' AS subtitle FROM decks d WHERE d.user_id=? AND (d.title LIKE ? ESCAPE '\\' OR EXISTS(SELECT 1 FROM cards c WHERE c.deck_id=d.id AND (c.front LIKE ? ESCAPE '\\' OR c.back LIKE ? ESCAPE '\\'))) LIMIT 5`,3],
  ['conversation',`SELECT c.id,c.title,'Conversation' AS subtitle FROM conversations c WHERE c.user_id=? AND (c.title LIKE ? ESCAPE '\\' OR EXISTS(SELECT 1 FROM messages m WHERE m.conversation_id=c.id AND m.content LIKE ? ESCAPE '\\')) LIMIT 5`,2],
  ['quiz',`SELECT id,title,'Practice quiz' AS subtitle FROM quizzes WHERE user_id=? AND title LIKE ? ESCAPE '\\' LIMIT 5`,1]
 ];
 for(const [type,sql,count] of queries){const args=[uid,...Array(count).fill(pattern)];results.push(...db.prepare(sql).all(...args).map(x=>({...x,type})));}res.json(results.slice(0,15));
});

// Courses and lessons
app.post('/api/courses',(req,res,next)=>{try{const x=z.object({title:bounded,description:z.string().max(1000).default(''),instructor:z.string().max(100).default(''),color:z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#A994FF')}).parse(req.body);const course=id();db.prepare('INSERT INTO courses (id,user_id,title,description,instructor,color,created_at) VALUES (?,?,?,?,?,?,?)').run(course,req.user.id,x.title,x.description,x.instructor,x.color,now());res.status(201).json({id:course});}catch(e){next(e)}});
app.patch('/api/courses/:id',(req,res,next)=>{try{const course=own('courses',req.params.id,req.user.id);if(!course)return res.status(404).json({error:'Course not found.'});const x=z.object({title:bounded.optional(),description:z.string().max(1000).optional(),instructor:z.string().max(100).optional(),color:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),archived:z.boolean().optional()}).parse(req.body);db.prepare('UPDATE courses SET title=?,description=?,instructor=?,color=?,archived=? WHERE id=? AND user_id=?').run(x.title??course.title,x.description??course.description,x.instructor??course.instructor,x.color??course.color,x.archived===undefined?course.archived:Number(x.archived),course.id,req.user.id);res.json({ok:true});}catch(e){next(e)}});
app.delete('/api/courses/:id',(req,res)=>{const c=own('courses',req.params.id,req.user.id);if(!c)return res.status(404).json({error:'Course not found.'});db.transaction(()=>{db.prepare("DELETE FROM activities WHERE user_id=? AND ref_type='lesson' AND ref_id IN (SELECT id FROM lessons WHERE course_id=? AND user_id=?)").run(req.user.id,c.id,req.user.id);db.prepare('DELETE FROM courses WHERE id=? AND user_id=?').run(c.id,req.user.id);})();res.json({ok:true});});
app.post('/api/courses/:id/lessons',(req,res,next)=>{try{validateCourse(req.user.id,req.params.id);const x=z.object({title:bounded,minutes:z.number().int().min(1).max(600).default(30)}).parse(req.body);const lesson=id();const position=db.prepare('SELECT COALESCE(MAX(position),-1)+1 AS n FROM lessons WHERE course_id=?').get(req.params.id).n;db.prepare('INSERT INTO lessons (id,user_id,course_id,title,minutes,position,created_at) VALUES (?,?,?,?,?,?,?)').run(lesson,req.user.id,req.params.id,x.title,x.minutes,position,now());res.status(201).json({id:lesson});}catch(e){next(e)}});
app.patch('/api/lessons/:id',(req,res,next)=>{try{const lesson=own('lessons',req.params.id,req.user.id);if(!lesson)return res.status(404).json({error:'Lesson not found.'});const x=z.object({title:bounded.optional(),minutes:z.number().int().min(1).max(600).optional(),completed:z.boolean().optional(),position:z.number().int().min(0).optional(),open:z.boolean().optional()}).parse(req.body);db.transaction(()=>{db.prepare('UPDATE lessons SET title=?,minutes=?,completed=?,position=?,last_accessed=? WHERE id=? AND user_id=?').run(x.title??lesson.title,x.minutes??lesson.minutes,x.completed===undefined?lesson.completed:Number(x.completed),x.position??lesson.position,x.open?now():lesson.last_accessed,lesson.id,req.user.id);if(x.completed!==undefined&&Number(x.completed)!==lesson.completed){if(x.completed)recordActivity(req.user.id,'lesson','Completed a lesson',lesson.course_id,'lesson',lesson.id,25,0);else removeActivity(req.user.id,'lesson',lesson.id);}})();res.json({ok:true});}catch(e){next(e)}});
app.delete('/api/lessons/:id',(req,res)=>{const l=own('lessons',req.params.id,req.user.id);if(!l)return res.status(404).json({error:'Lesson not found.'});db.transaction(()=>{removeActivity(req.user.id,'lesson',l.id);db.prepare('DELETE FROM lessons WHERE id=? AND user_id=?').run(l.id,req.user.id);})();res.json({ok:true});});

// Private study materials
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:10*1024*1024,files:1}});
app.post('/api/materials',upload.single('file'),asyncRoute(async(req,res)=>{
 if(!req.file)return res.status(400).json({error:'Choose a file to upload.'});
 const courseId=req.body.courseId||null;validateCourse(req.user.id,courseId);
 let extracted;try{extracted=await extractDocument(req.file)}catch(e){e.status=400;throw e}const materialId=id(), diskName=randomUUID();
 const diskPath=resolve(dataDir,'uploads',diskName);writeFileSync(diskPath,req.file.buffer,{mode:0o600});
 try{db.prepare('INSERT INTO materials (id,user_id,course_id,name,type,size,content,disk_name,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)').run(materialId,req.user.id,courseId,extracted.name,extracted.type,req.file.size,extracted.content,diskName,extracted.status||'ready',now());}catch(e){unlinkSync(diskPath);throw e;}
 res.status(201).json({id:materialId});
}));
app.post('/api/materials/text',(req,res,next)=>{try{const x=z.object({name:bounded,content:z.string().trim().min(1).max(500000),courseId:nullableId}).parse(req.body);validateCourse(req.user.id,x.courseId);const materialId=id();db.prepare('INSERT INTO materials (id,user_id,course_id,name,type,size,content,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)').run(materialId,req.user.id,x.courseId||null,x.name,'TEXT',Buffer.byteLength(x.content),x.content,'ready',now());res.status(201).json({id:materialId});}catch(e){next(e)}});
app.get('/api/materials/:id',(req,res)=>{const m=own('materials',req.params.id,req.user.id);if(!m)return res.status(404).json({error:'Material not found.'});const {disk_name,...safe}=m;res.set('Cache-Control','no-store');res.json(safe);});
app.get('/api/materials/:id/download',(req,res)=>{const m=own('materials',req.params.id,req.user.id);if(!m)return res.status(404).json({error:'Material not found.'});res.set('X-Content-Type-Options','nosniff');if(m.disk_name&&existsSync(resolve(dataDir,'uploads',m.disk_name)))return res.download(resolve(dataDir,'uploads',m.disk_name),m.name);res.set('Content-Type','text/plain; charset=utf-8');res.set('Content-Disposition',`attachment; filename="${m.name.replace(/[^a-zA-Z0-9._-]/g,'_')}"`);res.send(m.content);});
app.patch('/api/materials/:id',(req,res,next)=>{try{const m=own('materials',req.params.id,req.user.id);if(!m)return res.status(404).json({error:'Material not found.'});const x=z.object({name:bounded.optional(),courseId:nullableId}).parse(req.body);if(x.courseId)validateCourse(req.user.id,x.courseId);db.prepare('UPDATE materials SET name=?,course_id=? WHERE id=? AND user_id=?').run(x.name??m.name,x.courseId===undefined?m.course_id:x.courseId,m.id,req.user.id);res.json({ok:true});}catch(e){next(e)}});
app.delete('/api/materials/:id',(req,res)=>{const m=own('materials',req.params.id,req.user.id);if(!m)return res.status(404).json({error:'Material not found.'});db.prepare('DELETE FROM materials WHERE id=? AND user_id=?').run(m.id,req.user.id);if(m.disk_name){try{unlinkSync(resolve(dataDir,'uploads',m.disk_name))}catch{}}res.json({ok:true});});

// Summaries and conversations
app.get('/api/summaries/:id',(req,res)=>{const s=own('summaries',req.params.id,req.user.id);if(!s)return res.status(404).json({error:'Summary not found.'});res.json(s);});
app.post('/api/summaries',(req,res,next)=>{try{const x=z.object({title:bounded,content:z.string().max(100000),courseId:nullableId}).parse(req.body);validateCourse(req.user.id,x.courseId);const sid=id(),t=now();db.prepare('INSERT INTO summaries VALUES (?,?,?,?,?,?,?,?,?,?)').run(sid,req.user.id,x.courseId||null,null,x.title,'Notes',x.content,'manual',t,t);res.status(201).json({id:sid});}catch(e){next(e)}});
app.patch('/api/summaries/:id',(req,res,next)=>{try{const s=own('summaries',req.params.id,req.user.id);if(!s)return res.status(404).json({error:'Summary not found.'});const x=z.object({title:bounded.optional(),content:z.string().max(100000).optional()}).parse(req.body);db.prepare('UPDATE summaries SET title=?,content=?,updated_at=? WHERE id=? AND user_id=?').run(x.title??s.title,x.content??s.content,now(),s.id,req.user.id);res.json({ok:true});}catch(e){next(e)}});
app.delete('/api/summaries/:id',(req,res)=>{const item=own('summaries',req.params.id,req.user.id);if(!item)return res.status(404).json({error:'Summary not found.'});db.transaction(()=>{removeActivity(req.user.id,'summary',item.id);db.prepare('DELETE FROM summaries WHERE id=? AND user_id=?').run(item.id,req.user.id);})();res.json({ok:true});});
app.post('/api/conversations',(req,res,next)=>{try{const x=z.object({title:z.string().trim().min(1).max(100).default('New conversation'),materialId:nullableId}).parse(req.body);if(x.materialId&&!own('materials',x.materialId,req.user.id))return res.status(404).json({error:'Material not found.'});const c=id(),t=now();db.prepare('INSERT INTO conversations (id,user_id,title,material_id,created_at,updated_at) VALUES (?,?,?,?,?,?)').run(c,req.user.id,x.title,x.materialId||null,t,t);res.status(201).json({id:c});}catch(e){next(e)}});
app.get('/api/conversations/:id',(req,res)=>{const c=own('conversations',req.params.id,req.user.id);if(!c)return res.status(404).json({error:'Conversation not found.'});res.json({...c,messages:db.prepare('SELECT id,role,content,created_at FROM messages WHERE conversation_id=? ORDER BY rowid').all(c.id)});});
app.patch('/api/conversations/:id',(req,res,next)=>{try{const c=own('conversations',req.params.id,req.user.id);if(!c)return res.status(404).json({error:'Conversation not found.'});const x=z.object({title:bounded}).parse(req.body);db.prepare('UPDATE conversations SET title=?,updated_at=? WHERE id=? AND user_id=?').run(x.title,now(),c.id,req.user.id);res.json({ok:true});}catch(e){next(e)}});
app.delete('/api/conversations/:id',(req,res)=>{const item=own('conversations',req.params.id,req.user.id);if(!item)return res.status(404).json({error:'Conversation not found.'});db.transaction(()=>{removeActivity(req.user.id,'conversation',item.id);db.prepare('DELETE FROM conversations WHERE id=? AND user_id=?').run(item.id,req.user.id);})();res.json({ok:true});});

// Study sessions and exams
const sessionShape=z.object({title:bounded,courseId:nullableId,startAt:timeSchema,duration:z.number().int().min(5).max(480),priority:z.enum(['Low','Medium','High']).default('Medium'),notes:z.string().max(2000).default('')});
function assertNoOverlap(uid,start,duration,exclude=''){
 const day=start.slice(0,10);const existing=db.prepare('SELECT id,start_at,duration FROM study_sessions WHERE user_id=? AND id!=? AND status!=? AND start_at>=? AND start_at<?').all(uid,exclude,'cancelled',addDays(day,-1),addDays(day,2));
 const target=Date.parse(start+'Z'); if(existing.some(s=>target<Date.parse(s.start_at+'Z')+s.duration*60000&&Date.parse(s.start_at+'Z')<target+duration*60000)){const e=new Error('This overlaps another study session. Choose a different time.');e.status=409;throw e;}
}
function insertSession(uid,x){validateCourse(uid,x.courseId);assertNoOverlap(uid,x.startAt,x.duration);const sid=id();db.prepare('INSERT INTO study_sessions (id,user_id,course_id,title,start_at,duration,priority,notes,created_at) VALUES (?,?,?,?,?,?,?,?,?)').run(sid,uid,x.courseId||null,x.title,x.startAt,x.duration,x.priority,x.notes,now());return sid;}
app.post('/api/sessions',(req,res,next)=>{try{const x=sessionShape.parse(req.body);res.status(201).json({id:insertSession(req.user.id,x)});}catch(e){next(e)}});
app.post('/api/plan/confirm',(req,res,next)=>{try{const x=z.object({sessions:z.array(sessionShape).min(1).max(35)}).parse(req.body);const ids=db.transaction(()=>x.sessions.map(s=>insertSession(req.user.id,s)))();res.status(201).json({ids});}catch(e){next(e)}});
app.patch('/api/sessions/:id',(req,res,next)=>{try{const s=own('study_sessions',req.params.id,req.user.id);if(!s)return res.status(404).json({error:'Study session not found.'});const x=sessionShape.partial().extend({status:z.enum(['planned','completed']).optional()}).parse(req.body);const courseId=x.courseId===undefined?s.course_id:x.courseId;validateCourse(req.user.id,courseId);if(x.startAt!==undefined||x.duration!==undefined)assertNoOverlap(req.user.id,x.startAt??s.start_at,x.duration??s.duration,s.id);db.transaction(()=>{db.prepare('UPDATE study_sessions SET title=?,course_id=?,start_at=?,duration=?,priority=?,notes=?,status=? WHERE id=? AND user_id=?').run(x.title??s.title,courseId,x.startAt??s.start_at,x.duration??s.duration,x.priority??s.priority,x.notes??s.notes,x.status??s.status,s.id,req.user.id);if(x.status!==undefined&&x.status!==s.status){if(x.status==='completed')recordActivity(req.user.id,'session','Completed a study session',courseId,'session',s.id,Math.max(5,Math.round((x.duration??s.duration)/3)),x.duration??s.duration);else removeActivity(req.user.id,'session',s.id);}else if(s.status==='completed'&&(x.duration!==undefined||x.courseId!==undefined)){db.prepare("UPDATE activities SET course_id=?,minutes=?,points=? WHERE user_id=? AND ref_type='session' AND ref_id=?").run(courseId,x.duration??s.duration,Math.max(5,Math.round((x.duration??s.duration)/3)),req.user.id,s.id);}})();res.json({ok:true});}catch(e){next(e)}});
app.delete('/api/sessions/:id',(req,res)=>{const s=own('study_sessions',req.params.id,req.user.id);if(!s)return res.status(404).json({error:'Session not found.'});db.transaction(()=>{removeActivity(req.user.id,'session',s.id);db.prepare('DELETE FROM study_sessions WHERE id=? AND user_id=?').run(s.id,req.user.id);})();res.json({ok:true});});
app.post('/api/exams',(req,res,next)=>{try{const x=z.object({title:bounded,courseId:nullableId,dateAt:timeSchema,duration:z.number().int().min(1).max(600).default(60)}).parse(req.body);validateCourse(req.user.id,x.courseId);const eid=id();db.prepare('INSERT INTO exams VALUES (?,?,?,?,?,?,?)').run(eid,req.user.id,x.courseId||null,x.title,x.dateAt,x.duration,now());res.status(201).json({id:eid});}catch(e){next(e)}});
app.delete('/api/exams/:id',(req,res)=>{const r=db.prepare('DELETE FROM exams WHERE id=? AND user_id=?').run(req.params.id,req.user.id);if(!r.changes)return res.status(404).json({error:'Exam not found.'});res.json({ok:true});});

// Assessment answers stay on the server until submission.
const questionShape=z.object({type:z.enum(['multiple_choice','true_false','short_answer','fill_blank','essay']),prompt:z.string().trim().min(1).max(3000),options:z.array(z.string().trim().min(1).max(600)).max(6),correct:z.string().trim().min(1).max(3000),explanation:z.string().max(4000).default('')});
app.post('/api/quizzes',(req,res,next)=>{try{const x=z.object({title:bounded,courseId:nullableId,difficulty:z.enum(['Beginner','Intermediate','Advanced']).default('Intermediate'),duration:z.number().int().min(0).max(240).default(0),questions:z.array(questionShape).min(1).max(30)}).parse(req.body);validateCourse(req.user.id,x.courseId);if(x.questions.some(q=>q.type==='multiple_choice'?(q.options.length!==4||new Set(q.options.map(o=>o.trim().toLowerCase())).size!==4||!q.options.includes(q.correct)):q.type==='true_false'?(q.options.length!==2||!q.options.includes('True')||!q.options.includes('False')||!q.options.includes(q.correct)):q.options.length!==0))return res.status(400).json({error:'Choice questions need distinct options and exactly one matching correct answer.'});const quiz=id();db.prepare('INSERT INTO quizzes (id,user_id,course_id,title,difficulty,questions_json,duration,origin,created_at) VALUES (?,?,?,?,?,?,?,?,?)').run(quiz,req.user.id,x.courseId||null,x.title,x.difficulty,JSON.stringify(x.questions.map(q=>({...q,id:id()}))),x.duration,'manual',now());res.status(201).json({id:quiz});}catch(e){next(e)}});
app.get('/api/quizzes/:id/preview',(req,res)=>{const q=own('quizzes',req.params.id,req.user.id);if(!q)return res.status(404).json({error:'Quiz not found.'});const {questions_json,draft_answers,draft_token,...rest}=q;res.json({...rest,questions:cleanJson(questions_json,[]).map(({correct,explanation,...safe})=>safe)});});
app.post('/api/quizzes/:id/start',(req,res)=>{const q=own('quizzes',req.params.id,req.user.id);if(!q)return res.status(404).json({error:'Quiz not found.'});if(!q.draft_token){q.draft_started_at=q.draft_started_at||now();q.draft_token=id();q.draft_revision=0;db.prepare('UPDATE quizzes SET draft_started_at=?,draft_token=?,draft_revision=0 WHERE id=? AND user_id=?').run(q.draft_started_at,q.draft_token,q.id,req.user.id);}const {questions_json,draft_answers,...rest}=q;res.set('Cache-Control','no-store');res.json({...rest,server_now:now(),questions:cleanJson(questions_json,[]).map(({correct,explanation,...safe})=>safe),draft:cleanJson(draft_answers)});});
app.put('/api/quizzes/:id/draft',(req,res,next)=>{try{const q=own('quizzes',req.params.id,req.user.id);if(!q)return res.status(404).json({error:'Quiz not found.'});const x=z.object({draftToken:z.string().uuid(),revision:z.number().int().positive(),answers:z.record(z.string(),z.string().max(5000))}).parse(req.body);if(!q.draft_token||x.draftToken!==q.draft_token)return res.status(409).json({error:'This attempt has changed. Reopen the assessment to continue.'});if(q.duration>0&&Date.now()>=Date.parse(q.draft_started_at)+q.duration*60000)return res.status(409).json({error:'Time is up. Submit the saved answers to see your results.'});const allowed=new Set(cleanJson(q.questions_json,[]).map(x=>x.id));if(Object.keys(x.answers).some(k=>!allowed.has(k)))return res.status(400).json({error:'Invalid answer.'});if(x.revision<=q.draft_revision)return res.json({ok:true,stale:true});db.prepare('UPDATE quizzes SET draft_answers=?,draft_revision=? WHERE id=? AND user_id=?').run(JSON.stringify(x.answers),x.revision,q.id,req.user.id);res.json({ok:true});}catch(e){next(e)}});
app.post('/api/quizzes/:id/submit',(req,res,next)=>{try{const q=own('quizzes',req.params.id,req.user.id);if(!q)return res.status(404).json({error:'Quiz not found.'});const x=z.object({draftToken:z.string().uuid(),answers:z.record(z.string(),z.string().max(5000)).default({})}).parse(req.body);if(!q.draft_token||x.draftToken!==q.draft_token)return res.status(409).json({error:'This attempt has changed. Reopen the assessment to continue.'});const answers=q.duration>0&&Date.now()>=Date.parse(q.draft_started_at)+q.duration*60000?cleanJson(q.draft_answers):x.answers,questions=cleanJson(q.questions_json,[]),allowed=new Set(questions.map(x=>x.id));if(Object.keys(answers).some(k=>!allowed.has(k)))return res.status(400).json({error:'Invalid answer.'});const norm=s=>String(s||'').trim().replace(/\s+/g,' ').toLocaleLowerCase();const graded=questions.filter(x=>x.type!=='essay');const correct=graded.filter(x=>{if(x.type==='matching'){const expected=cleanJson(x.correct,[]),actual=cleanJson(answers[x.id]||'[]',[]);return Array.isArray(expected)&&Array.isArray(actual)&&expected.length===actual.length&&expected.every((v,i)=>norm(v)===norm(actual[i]));}return norm(answers[x.id])===norm(x.correct)}).length,score=graded.length?Math.round(correct/graded.length*100):0,attempt=id(),t=now();db.transaction(()=>{db.prepare('INSERT INTO quiz_attempts VALUES (?,?,?,?,?,?,?,?)').run(attempt,req.user.id,q.id,JSON.stringify(answers),score,correct,graded.length,t);db.prepare("UPDATE quizzes SET draft_answers='{}',draft_started_at=NULL,draft_token=NULL,draft_revision=0 WHERE id=? AND user_id=?").run(q.id,req.user.id);recordActivity(req.user.id,'quiz','Completed a practice quiz',q.course_id,'attempt',attempt,20,0);})();res.json({id:attempt,score,correct,total:graded.length});}catch(e){next(e)}});
app.get('/api/attempts/:id',(req,res)=>{const a=own('quiz_attempts',req.params.id,req.user.id);if(!a)return res.status(404).json({error:'Attempt not found.'});const q=own('quizzes',a.quiz_id,req.user.id);res.json({...a,answers:cleanJson(a.answers_json),questions:cleanJson(q.questions_json,[]),quiz_title:q.title});});
app.delete('/api/quizzes/:id',(req,res)=>{const q=own('quizzes',req.params.id,req.user.id);if(!q)return res.status(404).json({error:'Quiz not found.'});db.transaction(()=>{removeActivity(req.user.id,'quiz',q.id);db.prepare("DELETE FROM activities WHERE user_id=? AND ref_type='attempt' AND ref_id IN (SELECT id FROM quiz_attempts WHERE quiz_id=? AND user_id=?)").run(req.user.id,q.id,req.user.id);db.prepare('DELETE FROM quizzes WHERE id=? AND user_id=?').run(q.id,req.user.id);})();res.json({ok:true});});

// Flashcards with a simple persisted interval schedule.
app.post('/api/decks',(req,res,next)=>{try{const x=z.object({title:bounded,courseId:nullableId}).parse(req.body);validateCourse(req.user.id,x.courseId);const d=id();db.prepare('INSERT INTO decks VALUES (?,?,?,?,?,?)').run(d,req.user.id,x.courseId||null,x.title,'manual',now());res.status(201).json({id:d});}catch(e){next(e)}});
app.get('/api/decks/:id/cards',(req,res)=>{const d=own('decks',req.params.id,req.user.id);if(!d)return res.status(404).json({error:'Deck not found.'});res.json({deck:d,cards:db.prepare('SELECT * FROM cards WHERE deck_id=? ORDER BY created_at,id').all(d.id)});});
app.delete('/api/decks/:id',(req,res)=>{const d=own('decks',req.params.id,req.user.id);if(!d)return res.status(404).json({error:'Deck not found.'});db.transaction(()=>{removeActivity(req.user.id,'deck',d.id);db.prepare('DELETE FROM decks WHERE id=? AND user_id=?').run(d.id,req.user.id);})();res.json({ok:true});});
app.post('/api/decks/:id/cards',(req,res,next)=>{try{const d=own('decks',req.params.id,req.user.id);if(!d)return res.status(404).json({error:'Deck not found.'});const x=z.object({front:z.string().trim().min(1).max(2000),back:z.string().trim().min(1).max(4000),category:z.string().max(100).default('')}).parse(req.body);const card=id(),tz=db.prepare('SELECT timezone FROM preferences WHERE user_id=?').get(req.user.id)?.timezone||'UTC';db.prepare('INSERT INTO cards (id,deck_id,front,back,category,due_at,created_at) VALUES (?,?,?,?,?,?,?)').run(card,d.id,x.front,x.back,x.category,localDay(new Date(),tz),now());res.status(201).json({id:card});}catch(e){next(e)}});
const getCard=(cid,uid)=>db.prepare('SELECT cards.*,decks.course_id FROM cards JOIN decks ON decks.id=cards.deck_id WHERE cards.id=? AND decks.user_id=?').get(cid,uid);
app.patch('/api/cards/:id',(req,res,next)=>{try{const c=getCard(req.params.id,req.user.id);if(!c)return res.status(404).json({error:'Card not found.'});const x=z.object({front:z.string().trim().min(1).max(2000).optional(),back:z.string().trim().min(1).max(4000).optional(),bookmarked:z.boolean().optional()}).parse(req.body);db.prepare('UPDATE cards SET front=?,back=?,bookmarked=? WHERE id=?').run(x.front??c.front,x.back??c.back,x.bookmarked===undefined?c.bookmarked:Number(x.bookmarked),c.id);res.json({ok:true});}catch(e){next(e)}});
app.delete('/api/cards/:id',(req,res)=>{const c=getCard(req.params.id,req.user.id);if(!c)return res.status(404).json({error:'Card not found.'});db.prepare('DELETE FROM cards WHERE id=?').run(c.id);res.json({ok:true});});
app.post('/api/cards/:id/review',(req,res,next)=>{try{const c=getCard(req.params.id,req.user.id);if(!c)return res.status(404).json({error:'Card not found.'});const {rating}=z.object({rating:z.enum(['difficult','medium','easy'])}).parse(req.body);const interval=rating==='difficult'?1:rating==='medium'?Math.max(2,Math.round((c.interval_days||1)*2)):Math.max(4,Math.round((c.interval_days||1)*2.5));const tz=db.prepare('SELECT timezone FROM preferences WHERE user_id=?').get(req.user.id)?.timezone||'UTC',due=addDays(localDay(new Date(),tz),interval);db.transaction(()=>{db.prepare('UPDATE cards SET interval_days=?,reviews=reviews+1,due_at=? WHERE id=?').run(interval,due,c.id);db.prepare('INSERT INTO card_reviews VALUES (?,?,?,?,?)').run(id(),req.user.id,c.id,rating,now());recordActivity(req.user.id,'flashcard','Reviewed a flashcard',c.course_id,'card_review',id(),3,0);})();res.json({due,interval});}catch(e){next(e)}});

aiRoutes(app);

app.use('/api',(_req,res)=>res.status(404).json({error:'Endpoint not found.'}));
app.use((err,req,res,_next)=>{
 if(err instanceof ZodError)return res.status(400).json({error:err.issues.map(i=>`${i.path.join('.')||'Input'}: ${i.message}`).join('; ')});
 if(err instanceof multer.MulterError)return res.status(400).json({error:err.code==='LIMIT_FILE_SIZE'?'File exceeds the 10 MB limit.':err.message});
 if(err.type==='entity.too.large')return res.status(413).json({error:'Request is too large.'});
 if(err instanceof SyntaxError&&err.status===400)return res.status(400).json({error:'Invalid JSON request.'});
 const status=err.status||500; if(status>=500)console.error('Request failed:',err.name);
 res.status(status).json({error:err.status?(err.message||'Request failed.'):'Unexpected server error. Please try again.'});
});
if(process.env.NODE_ENV==='production'){
 const root=resolve('dist');app.use(express.static(root));app.get('*',(_req,res)=>res.sendFile(resolve(root,'index.html')));
}
// Remove abandoned demo workspaces and expired tokens after their 30-day session lifetime.
function cleanupExpired(){
 const current=now(),cutoff=new Date(Date.now()-30*24*3600e3).toISOString();
 const stale=db.prepare(`SELECT id FROM users u WHERE u.is_demo=1 AND u.created_at<? AND NOT EXISTS (SELECT 1 FROM auth_sessions s WHERE s.user_id=u.id AND s.expires_at>?)`).all(cutoff,current);
 for(const u of stale){const files=db.prepare('SELECT disk_name FROM materials WHERE user_id=? AND disk_name IS NOT NULL').all(u.id);db.prepare('DELETE FROM users WHERE id=?').run(u.id);for(const f of files){try{unlinkSync(resolve(dataDir,'uploads',f.disk_name))}catch{}}}
 db.prepare('DELETE FROM auth_sessions WHERE expires_at<=?').run(current);
}
cleanupExpired();setInterval(cleanupExpired,24*3600e3).unref();
app.listen(port,'0.0.0.0',()=>console.log(`Orbit API listening on ${port}`));
