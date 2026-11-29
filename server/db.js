import Database from 'better-sqlite3';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import { mkdirSync, chmodSync } from 'node:fs';
import { resolve } from 'node:path';

process.umask(0o077);
export const dataDir = resolve(process.env.DATA_DIR || './data');
mkdirSync(dataDir, { recursive: true, mode: 0o700 });
mkdirSync(resolve(dataDir, 'uploads'), { recursive: true, mode: 0o700 });
export const db = new Database(resolve(dataDir, 'orbit.sqlite'));
try { chmodSync(resolve(dataDir, 'orbit.sqlite'),0o600); } catch { /* deployment filesystem controls permissions */ }
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE, password_hash TEXT, name TEXT NOT NULL, is_demo INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS preferences (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, theme TEXT NOT NULL DEFAULT 'dark', language TEXT NOT NULL DEFAULT 'English', level TEXT NOT NULL DEFAULT 'Intermediate', daily_goal INTEGER NOT NULL DEFAULT 60, timezone TEXT NOT NULL DEFAULT 'UTC', notifications INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS auth_sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at TEXT NOT NULL, expires_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_auth_user ON auth_sessions(user_id);
CREATE TABLE IF NOT EXISTS courses (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', instructor TEXT NOT NULL DEFAULT '', color TEXT NOT NULL DEFAULT '#a78bfa', archived INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_courses_user ON courses(user_id);
CREATE TABLE IF NOT EXISTS lessons (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE, title TEXT NOT NULL, minutes INTEGER NOT NULL DEFAULT 30, completed INTEGER NOT NULL DEFAULT 0, position INTEGER NOT NULL DEFAULT 0, last_accessed TEXT, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_lessons_course ON lessons(user_id, course_id);
CREATE TABLE IF NOT EXISTS materials (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, course_id TEXT REFERENCES courses(id) ON DELETE SET NULL, name TEXT NOT NULL, type TEXT NOT NULL, size INTEGER NOT NULL DEFAULT 0, content TEXT NOT NULL, disk_name TEXT, status TEXT NOT NULL DEFAULT 'ready', created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_materials_user ON materials(user_id, course_id);
CREATE TABLE IF NOT EXISTS summaries (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, course_id TEXT REFERENCES courses(id) ON DELETE SET NULL, material_id TEXT REFERENCES materials(id) ON DELETE SET NULL, title TEXT NOT NULL, style TEXT NOT NULL DEFAULT 'Notes', content TEXT NOT NULL, origin TEXT NOT NULL DEFAULT 'manual', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_summaries_user ON summaries(user_id);
CREATE TABLE IF NOT EXISTS conversations (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, mode TEXT NOT NULL DEFAULT 'Explain', level TEXT NOT NULL DEFAULT 'Intermediate', material_id TEXT REFERENCES materials(id) ON DELETE SET NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE, role TEXT NOT NULL, content TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at);
CREATE TABLE IF NOT EXISTS study_sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, course_id TEXT REFERENCES courses(id) ON DELETE SET NULL, title TEXT NOT NULL, start_at TEXT NOT NULL, duration INTEGER NOT NULL, priority TEXT NOT NULL DEFAULT 'Medium', status TEXT NOT NULL DEFAULT 'planned', notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_sessions_user_start ON study_sessions(user_id, start_at);
CREATE TABLE IF NOT EXISTS exams (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, course_id TEXT REFERENCES courses(id) ON DELETE SET NULL, title TEXT NOT NULL, date_at TEXT NOT NULL, duration INTEGER NOT NULL DEFAULT 60, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_exams_user_date ON exams(user_id, date_at);
CREATE TABLE IF NOT EXISTS quizzes (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, course_id TEXT REFERENCES courses(id) ON DELETE SET NULL, material_id TEXT REFERENCES materials(id) ON DELETE SET NULL, title TEXT NOT NULL, difficulty TEXT NOT NULL DEFAULT 'Medium', questions_json TEXT NOT NULL, draft_answers TEXT NOT NULL DEFAULT '{}', duration INTEGER NOT NULL DEFAULT 0, origin TEXT NOT NULL DEFAULT 'manual', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS quiz_attempts (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE, answers_json TEXT NOT NULL, score INTEGER NOT NULL, correct INTEGER NOT NULL, total INTEGER NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_attempts_user ON quiz_attempts(user_id, created_at);
CREATE TABLE IF NOT EXISTS decks (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, course_id TEXT REFERENCES courses(id) ON DELETE SET NULL, title TEXT NOT NULL, origin TEXT NOT NULL DEFAULT 'manual', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS cards (id TEXT PRIMARY KEY, deck_id TEXT NOT NULL REFERENCES decks(id) ON DELETE CASCADE, front TEXT NOT NULL, back TEXT NOT NULL, category TEXT NOT NULL DEFAULT '', bookmarked INTEGER NOT NULL DEFAULT 0, interval_days INTEGER NOT NULL DEFAULT 0, ease REAL NOT NULL DEFAULT 2.5, reviews INTEGER NOT NULL DEFAULT 0, due_at TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_cards_deck ON cards(deck_id, due_at);
CREATE TABLE IF NOT EXISTS card_reviews (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE, rating TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS activities (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, label TEXT NOT NULL, course_id TEXT REFERENCES courses(id) ON DELETE SET NULL, ref_type TEXT, ref_id TEXT, points INTEGER NOT NULL DEFAULT 0, minutes INTEGER NOT NULL DEFAULT 0, local_day TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_activity_user_day ON activities(user_id, local_day);
CREATE INDEX IF NOT EXISTS idx_activity_reference ON activities(user_id, ref_type, ref_id);
CREATE TABLE IF NOT EXISTS ai_usage (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, feature TEXT NOT NULL, model TEXT NOT NULL, input_tokens INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit_events (id TEXT PRIMARY KEY, user_id TEXT, event TEXT NOT NULL, created_at TEXT NOT NULL);
`);
if (!db.prepare("PRAGMA table_info(users)").all().some(c => c.name === 'onboarding_complete')) db.exec("ALTER TABLE users ADD COLUMN onboarding_complete INTEGER NOT NULL DEFAULT 1");
if (!db.prepare("PRAGMA table_info(preferences)").all().some(c => c.name === 'education_level')) db.exec("ALTER TABLE preferences ADD COLUMN education_level TEXT NOT NULL DEFAULT 'Undergraduate'");
if (!db.prepare("PRAGMA table_info(preferences)").all().some(c => c.name === 'preferred_study_time')) db.exec("ALTER TABLE preferences ADD COLUMN preferred_study_time TEXT NOT NULL DEFAULT '18:00'");
if (!db.prepare("PRAGMA table_info(users)").all().some(c => c.name === 'has_sample')) { db.exec("ALTER TABLE users ADD COLUMN has_sample INTEGER NOT NULL DEFAULT 0"); db.exec("UPDATE users SET has_sample=1 WHERE is_demo=1"); }
if (!db.prepare("PRAGMA table_info(quizzes)").all().some(c => c.name === 'draft_started_at')) db.exec("ALTER TABLE quizzes ADD COLUMN draft_started_at TEXT");
if (!db.prepare("PRAGMA table_info(quizzes)").all().some(c => c.name === 'draft_token')) db.exec("ALTER TABLE quizzes ADD COLUMN draft_token TEXT");
if (!db.prepare("PRAGMA table_info(quizzes)").all().some(c => c.name === 'draft_revision')) db.exec("ALTER TABLE quizzes ADD COLUMN draft_revision INTEGER NOT NULL DEFAULT 0");
export const id = () => randomUUID();
export const now = () => new Date().toISOString();
export const hash = token => createHash('sha256').update(token).digest('hex');
export const createToken = (userId, ttlMs=30*24*3600e3) => {
 const token = randomBytes(32).toString('base64url');
 const at = now();
 db.prepare('INSERT INTO auth_sessions VALUES (?, ?, ?, ?)').run(hash(token), userId, at, new Date(Date.now()+ttlMs).toISOString());
 return token;
};
export const localDay = (date = new Date(), timezone = 'UTC') => {
 try { const parts = new Intl.DateTimeFormat('en-US',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date); const get = k => parts.find(p => p.type === k).value; return `${get('year')}-${get('month')}-${get('day')}`; }
 catch { return date.toISOString().slice(0,10); }
};
export const addDays = (day, n) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); };
export const ensureTimezone = zone => { try { new Intl.DateTimeFormat('en-US',{ timeZone: zone }).format(); return zone; } catch { return 'UTC'; } };

export function seedDemo(userId, timezone='UTC') {
 const day = localDay(new Date(), timezone), created = now();
 const courseStmt = db.prepare('INSERT INTO courses (id,user_id,title,description,instructor,color,created_at) VALUES (?,?,?,?,?,?,?)');
 const lessonStmt = db.prepare('INSERT INTO lessons (id,user_id,course_id,title,minutes,completed,position,last_accessed,created_at) VALUES (?,?,?,?,?,?,?,?,?)');
 const materialStmt = db.prepare('INSERT INTO materials (id,user_id,course_id,name,type,size,content,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)');
 const sessionStmt = db.prepare('INSERT INTO study_sessions (id,user_id,course_id,title,start_at,duration,priority,status,notes,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)');
 const activityStmt = db.prepare('INSERT INTO activities (id,user_id,kind,label,course_id,ref_type,ref_id,points,minutes,local_day,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
 const examStmt = db.prepare('INSERT INTO exams (id,user_id,course_id,title,date_at,duration,created_at) VALUES (?,?,?,?,?,?,?)');
 const cid = [id(),id(),id()];
 const tx = db.transaction(() => {
  const courses = [
   ['Calculus II','Limits, derivatives, and the foundations of change.','Prof. Wilson','#A994FF', ['Understanding limits','Continuity & functions','Introduction to derivatives','The chain rule','Applications of derivatives','Introduction to integrals'],3],
   ['Cognitive Psychology','Exploring how we think, learn, and remember.','Dr. Bennett','#76CDB8', ['Introduction to cognition','Attention and perception','Working memory','Long-term memory','Language and thought','Problem solving'],2],
   ['Computer Science','Core concepts, algorithms, and data structures.','Prof. Chen','#F0A66B', ['Programming fundamentals','Algorithm analysis','Arrays and linked lists','Stacks and queues','Trees and graphs','Searching and sorting'],1],
  ];
  courses.forEach((c,i)=>{
   courseStmt.run(cid[i],userId,c[0],c[1],c[2],c[3],created);
   c[4].forEach((title,j)=>{const lessonId=id(),done=j<c[5];lessonStmt.run(lessonId,userId,cid[i],title,j%2?40:35,done?1:0,j,j===c[5]?created:null,created);if(done){const completedDay=addDays(day,-((i+j+1)%7));activityStmt.run(id(),userId,'lesson','Completed a lesson',cid[i],'lesson',lessonId,25,0,completedDay,`${completedDay}T13:00:00.000Z`);}});
  });
  const sampleTexts = [
   ['Calculus study notes.txt',cid[0],`CALCULUS II — SAMPLE STUDY NOTES\n\nA derivative measures the instantaneous rate of change of a function. Geometrically, it is the slope of the tangent line at a point.\n\nThe chain rule: if y = f(g(x)), then dy/dx = f'(g(x))g'(x). Apply the derivative of the outer function, then multiply by the derivative of the inner function.\n\nFor example, if y = (x² + 1)³, then y' = 3(x² + 1)² · 2x.\n\nA critical point is a point where the derivative is zero or does not exist. Critical points may help locate maxima or minima.`],
   ['Memory & learning notes.txt',cid[1],`COGNITIVE PSYCHOLOGY — SAMPLE NOTES\n\nWorking memory temporarily holds and manipulates information needed for complex tasks. Attention helps select information for further processing.\n\nLong-term memory includes declarative memory (facts and events) and procedural memory (skills). Retrieval practice strengthens access to stored knowledge.\n\nSpacing study sessions over time is generally more effective for long-term retention than massing all review into one session.`],
   ['Data structures overview.txt',cid[2],`COMPUTER SCIENCE — SAMPLE NOTES\n\nAn array stores elements in indexed order. A linked list stores nodes connected by references.\n\nA stack follows last-in, first-out order, while a queue follows first-in, first-out order.\n\nBig O notation describes an asymptotic upper bound on growth. A linear search takes O(n) time in the worst case.`]
  ];
  sampleTexts.forEach(([name,course,content])=>materialStmt.run(id(),userId,course,name,'TXT',Buffer.byteLength(content),content,'ready',created));
  const pastMinutes=[40,55,30,65,45,50,45];
  pastMinutes.forEach((minutes,i)=>{
   const d=addDays(day,i-6), sid=id(), course=cid[i%3];
   sessionStmt.run(sid,userId,course,['Concept review','Focused study','Practice & recall'][i%3],`${d}T09:00`,minutes,'Medium','completed','Sample completed session',created);
   activityStmt.run(id(),userId,'session','Completed a study session',course,'session',sid,Math.round(minutes/3),minutes,d,`${d}T12:00:00.000Z`);
  });
  sessionStmt.run(id(),userId,cid[0],'The chain rule',`${day}T10:00`,45,'High','planned','Work through the examples.',created);
  sessionStmt.run(id(),userId,cid[1],'Working memory',`${day}T13:30`,40,'Medium','planned','Review key concepts.',created);
  sessionStmt.run(id(),userId,cid[2],'Arrays and linked lists',`${day}T16:00`,45,'Medium','planned','Compare the two structures.',created);
  sessionStmt.run(id(),userId,cid[0],'Derivatives practice',`${addDays(day,1)}T10:00`,45,'High','planned','',created);
  examStmt.run(id(),userId,cid[0],'Calculus midterm',`${addDays(day,5)}T10:00`,90,created);
  examStmt.run(id(),userId,cid[1],'Cognition quiz',`${addDays(day,12)}T14:00`,45,created);
  const deck=id(); db.prepare('INSERT INTO decks VALUES (?,?,?,?,?,?)').run(deck,userId,cid[1],'Memory essentials','manual',created);
  const cardStmt=db.prepare('INSERT INTO cards (id,deck_id,front,back,due_at,created_at) VALUES (?,?,?,?,?,?)');
  [['What is working memory?','A system for temporarily holding and manipulating information.'],['What is retrieval practice?','Actively recalling information from memory as a way of learning.'],['What is spaced practice?','Reviewing material across multiple sessions separated in time.']].forEach(([front,back])=>cardStmt.run(id(),deck,front,back,day,created));
  const questions=[
   {id:id(),type:'multiple_choice',prompt:'What does a derivative measure?',options:['Instantaneous rate of change','Total area under a curve','The domain of a function','The average of all values'],correct:'Instantaneous rate of change',explanation:'A derivative describes the instantaneous rate at which a function changes.'},
   {id:id(),type:'multiple_choice',prompt:'Which rule applies when differentiating a composition of functions?',options:['Chain rule','Product rule only','Pythagorean theorem','Mean value theorem'],correct:'Chain rule',explanation:'The chain rule differentiates an outer function and multiplies by the derivative of the inner function.'},
   {id:id(),type:'true_false',prompt:'A critical point may occur where the derivative is zero.',options:['True','False'],correct:'True',explanation:'Critical points can occur where the derivative is zero or undefined.'}
  ];
  db.prepare('INSERT INTO quizzes (id,user_id,course_id,title,difficulty,questions_json,duration,origin,created_at) VALUES (?,?,?,?,?,?,?,?,?)').run(id(),userId,cid[0],'Derivatives check-in','Beginner',JSON.stringify(questions),0,'sample',created);
 });
 tx();
}
