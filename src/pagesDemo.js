const preferenceKey='orbit.github-pages.preferences';
const demoUserId='github-pages-sample';

function todayInTimezone(timezone){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const get=type=>parts.find(part=>part.type===type).value;
 return `${get('year')}-${get('month')}-${get('day')}`;
}
function shiftDay(day,amount){const value=new Date(`${day}T12:00:00Z`);value.setUTCDate(value.getUTCDate()+amount);return value.toISOString().slice(0,10)}
function getBasePreferences(){
 const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
 return {theme:'dark',language:'English',level:'Intermediate',daily_goal:60,timezone,notifications:1,education_level:'Undergraduate',preferred_study_time:'18:00'};
}
function readPreferences(){
 const base=getBasePreferences();
 try{return {...base,...JSON.parse(localStorage.getItem(preferenceKey)||'{}')}}catch{return base}
}
function makeWorkspace(){
 const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
 const today=todayInTimezone(timezone),createdAt=new Date().toISOString(),day=offset=>shiftDay(today,offset);
 const courseDefs=[
  {id:'pages-course-calculus',title:'Calculus II',description:'Limits, derivatives, and the foundations of change.',instructor:'Prof. Wilson',color:'#A994FF',lessons:['Understanding limits','Continuity & functions','Introduction to derivatives','The chain rule','Applications of derivatives','Introduction to integrals'],completed:3},
  {id:'pages-course-psychology',title:'Cognitive Psychology',description:'Exploring how we think, learn, and remember.',instructor:'Dr. Bennett',color:'#76CDB8',lessons:['Introduction to cognition','Attention and perception','Working memory','Long-term memory','Language and thought','Problem solving'],completed:2},
  {id:'pages-course-computing',title:'Computer Science',description:'Core concepts, algorithms, and data structures.',instructor:'Prof. Chen',color:'#F0A66B',lessons:['Programming fundamentals','Algorithm analysis','Arrays and linked lists','Stacks and queues','Trees and graphs','Searching and sorting'],completed:1},
 ];
 const courses=courseDefs.map(course=>({id:course.id,user_id:demoUserId,title:course.title,description:course.description,instructor:course.instructor,color:course.color,archived:0,created_at:createdAt,lesson_count:course.lessons.length,completed_count:course.completed,material_count:1}));
 const lessons=courseDefs.flatMap(course=>course.lessons.map((title,index)=>({id:`${course.id}-lesson-${index+1}`,user_id:demoUserId,course_id:course.id,title,minutes:index%2?40:35,completed:Number(index<course.completed),position:index,last_accessed:index<course.completed?createdAt:null,created_at:createdAt,course_title:course.title,course_color:course.color})));
 const materials=[
  {id:'pages-material-calculus',course_id:courseDefs[0].id,name:'Calculus study notes.txt',type:'TXT',size:484,status:'ready',created_at:createdAt,course_title:courseDefs[0].title,course_color:courseDefs[0].color,content:'CALCULUS II — SAMPLE STUDY NOTES\n\nA derivative measures the instantaneous rate of change of a function. Geometrically, it is the slope of the tangent line at a point.\n\nThe chain rule: if y = f(g(x)), then dy/dx = f\'(g(x))g\'(x). Apply the derivative of the outer function, then multiply by the derivative of the inner function.\n\nFor example, if y = (x² + 1)³, then y\' = 3(x² + 1)² · 2x.\n\nA critical point is a point where the derivative is zero or does not exist.'},
  {id:'pages-material-memory',course_id:courseDefs[1].id,name:'Memory & learning notes.txt',type:'TXT',size:379,status:'ready',created_at:new Date(Date.now()-86400000).toISOString(),course_title:courseDefs[1].title,course_color:courseDefs[1].color,content:'COGNITIVE PSYCHOLOGY — SAMPLE NOTES\n\nWorking memory temporarily holds and manipulates information needed for complex tasks. Attention helps select information for further processing.\n\nLong-term memory includes declarative memory (facts and events) and procedural memory (skills). Retrieval practice strengthens access to stored knowledge.\n\nSpacing study sessions over time is generally more effective for long-term retention than massing all review into one session.'},
  {id:'pages-material-data',course_id:courseDefs[2].id,name:'Data structures overview.txt',type:'TXT',size:302,status:'ready',created_at:new Date(Date.now()-2*86400000).toISOString(),course_title:courseDefs[2].title,course_color:courseDefs[2].color,content:'COMPUTER SCIENCE — SAMPLE NOTES\n\nAn array stores elements in indexed order. A linked list stores nodes connected by references.\n\nA stack follows last-in, first-out order, while a queue follows first-in, first-out order.\n\nBig O notation describes an asymptotic upper bound on growth. A linear search takes O(n) time in the worst case.'},
 ];
 const sessionDefs=[
  {id:'pages-session-today-1',course:courseDefs[0],title:'The chain rule',date:day(0),time:'10:00',duration:45,status:'planned',priority:'High'},
  {id:'pages-session-today-2',course:courseDefs[1],title:'Working memory',date:day(0),time:'13:30',duration:40,status:'planned',priority:'Medium'},
  {id:'pages-session-today-3',course:courseDefs[2],title:'Arrays and linked lists',date:day(0),time:'16:00',duration:45,status:'planned',priority:'Medium'},
  {id:'pages-session-tomorrow',course:courseDefs[0],title:'Derivatives practice',date:day(1),time:'10:00',duration:45,status:'planned',priority:'High'},
  {id:'pages-session-next',course:courseDefs[1],title:'Retrieval practice',date:day(2),time:'14:00',duration:35,status:'planned',priority:'Medium'},
 ];
 const sessions=sessionDefs.map(session=>({id:session.id,user_id:demoUserId,course_id:session.course.id,title:session.title,start_at:`${session.date}T${session.time}`,duration:session.duration,priority:session.priority,status:session.status,notes:'Sample study session',created_at:createdAt,course_title:session.course.title,course_color:session.course.color}));
 const exams=[
  {id:'pages-exam-calculus',user_id:demoUserId,course_id:courseDefs[0].id,title:'Calculus midterm',date_at:`${day(5)}T10:00`,duration:90,created_at:createdAt,course_title:courseDefs[0].title,course_color:courseDefs[0].color},
  {id:'pages-exam-cognition',user_id:demoUserId,course_id:courseDefs[1].id,title:'Cognition quiz',date_at:`${day(12)}T14:00`,duration:45,created_at:createdAt,course_title:courseDefs[1].title,course_color:courseDefs[1].color},
 ];
 const questions=[
  {id:'pages-question-1',type:'multiple_choice',prompt:'What does a derivative measure?',options:['Instantaneous rate of change','Total area under a curve','The domain of a function','The average of all values'],correct:'Instantaneous rate of change',explanation:'A derivative describes the instantaneous rate at which a function changes.'},
  {id:'pages-question-2',type:'multiple_choice',prompt:'Which rule applies when differentiating a composition of functions?',options:['Chain rule','Product rule only','Pythagorean theorem','Mean value theorem'],correct:'Chain rule',explanation:'The chain rule differentiates an outer function and multiplies by the derivative of the inner function.'},
  {id:'pages-question-3',type:'true_false',prompt:'A critical point may occur where the derivative is zero.',options:['True','False'],correct:'True',explanation:'Critical points can occur where the derivative is zero or undefined.'},
 ];
 const quiz={id:'pages-quiz-derivatives',user_id:demoUserId,course_id:courseDefs[0].id,material_id:materials[0].id,title:'Derivatives check-in',difficulty:'Beginner',questions_json:questions,duration:0,origin:'sample',created_at:createdAt,draft_answers:{},draft_started_at:null,draft_token:null,draft_revision:0,question_count:questions.length,has_draft:false};
 const deck={id:'pages-deck-memory',user_id:demoUserId,course_id:courseDefs[1].id,title:'Memory essentials',origin:'manual',created_at:createdAt,course_title:courseDefs[1].title,course_color:courseDefs[1].color,card_count:3,due_count:3};
 const cards=[
  {id:'pages-card-working-memory',deck_id:deck.id,front:'What is working memory?',back:'A system for temporarily holding and manipulating information.',category:'',bookmarked:0,interval_days:0,ease:2.5,reviews:0,due_at:today,created_at:createdAt},
  {id:'pages-card-retrieval',deck_id:deck.id,front:'What is retrieval practice?',back:'Actively recalling information from memory as a way of learning.',category:'',bookmarked:0,interval_days:0,ease:2.5,reviews:0,due_at:today,created_at:createdAt},
  {id:'pages-card-spacing',deck_id:deck.id,front:'What is spaced practice?',back:'Reviewing material across multiple sessions separated in time.',category:'',bookmarked:0,interval_days:0,ease:2.5,reviews:0,due_at:today,created_at:createdAt},
 ];
 const minuteValues=[40,55,30,65,45,50,45];
 const activity=minuteValues.map((minutes,index)=>{
  const activityDay=day(index-6),course=courseDefs[index%courseDefs.length];
  return {id:`pages-activity-${index+1}`,user_id:demoUserId,kind:'session',label:'Completed a study session',course_id:course.id,ref_type:'session',ref_id:`completed-${index+1}`,points:Math.round(minutes/3),minutes,local_day:activityDay,created_at:`${activityDay}T12:00:00.000Z`,course_title:course.title,course_color:course.color};
 });
 const weekly=minuteValues.map((minutes,index)=>({date:day(index-6),minutes}));
 const courseTime=courseDefs.map(course=>({id:course.id,title:course.title,color:course.color,minutes:activity.filter(item=>item.course_id===course.id).reduce((sum,item)=>sum+item.minutes,0)}));
 const data={courses,lessons,materials:materials.map(({content,...item})=>item),summaries:[],sessions,exams,quizzes:[{...quiz,questions_json:undefined,draft_answers:undefined,draft_token:undefined,draft_started_at:undefined,draft_revision:undefined}],attempts:[],decks:[deck],conversations:[],activity,stats:{today,points:activity.reduce((sum,item)=>sum+item.points,0)+150,completedLessons:6,totalLessons:18,streak:7,studyMinutes:330,weekly,courseTime,studyDays:weekly.map(item=>item.date),dueCards:cards.length,period:'week'}};
 const user={id:demoUserId,email:null,name:'Alex',is_demo:1,has_sample:1,onboarding_complete:1,is_static_preview:true,created_at:createdAt};
 const preferences={theme:'dark',language:'English',level:'Intermediate',daily_goal:60,timezone,notifications:1,education_level:'Undergraduate',preferred_study_time:'18:00'};
 const boot={user,preferences,ai:{configured:false,model:null}};
  return {boot,data,materials,quiz,questions,deck,cards};
 }
 const workspaceKey='orbit.github-pages.workspace.v1';
 const fileDbName='orbit-local-files';
 let memoryState=null;
 const clone=value=>JSON.parse(JSON.stringify(value));
 const timestamp=()=>new Date().toISOString();
 const makeId=()=>globalThis.crypto?.randomUUID?.()||`local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,12)}`;
 function safeStorage(){try{return typeof globalThis.localStorage==='undefined'?null:globalThis.localStorage}catch{return null}}

function initialState(){
 const seed=makeWorkspace();let preferences={...seed.boot.preferences};
 try{preferences={...preferences,...JSON.parse(safeStorage()?.getItem(preferenceKey)||'{}')}}catch{/* Start with fresh browser preferences if old data is invalid. */}
 const starterQuiz={...seed.quiz,questions:seed.questions};delete starterQuiz.questions_json;delete starterQuiz.question_count;delete starterQuiz.has_draft;
 return {
  version:1,
  user:{...seed.boot.user,name:preferences.name||seed.boot.user.name},
  preferences,
  courses:seed.data.courses,
  lessons:seed.data.lessons,
  materials:seed.materials,
  summaries:[],
  sessions:seed.data.sessions,
  exams:seed.data.exams,
  quizzes:[starterQuiz],
  attempts:[],
  decks:[{...seed.deck,cards:seed.cards}],
  conversations:[],
  activity:seed.data.activity,
 };
}
function persistState(state){
 state.version=1;
 const storage=safeStorage();
 if(storage){
  try{
   storage.setItem(workspaceKey,JSON.stringify(state));
   storage.setItem(preferenceKey,JSON.stringify(state.preferences));
  }catch(error){
   if(error?.name==='QuotaExceededError'||error?.code===22)throw new Error('This browser is out of storage space. Remove a large item or export your notes before continuing.');
   throw new Error('The browser could not save this change. Check the site storage permission and try again.');
  }
 }
 memoryState=clone(state);
}
function normalizeState(state){
 const normalized={...state};
 normalized.user={...normalized.user};normalized.preferences={...normalized.preferences};
 for(const key of ['courses','lessons','materials','summaries','sessions','exams','attempts','decks','conversations','activity'])if(!Array.isArray(normalized[key]))normalized[key]=[];
 normalized.quizzes=(Array.isArray(normalized.quizzes)?normalized.quizzes:[]).map(quiz=>{
  let questions=quiz.questions;
  if(!Array.isArray(questions)){try{questions=typeof quiz.questions_json==='string'?JSON.parse(quiz.questions_json):quiz.questions_json}catch{questions=[]}}
  const {questions_json,...rest}=quiz;
  return {...rest,questions:Array.isArray(questions)?questions:[],draft_answers:quiz.draft_answers||{},draft_revision:Number(quiz.draft_revision)||0};
 });
 normalized.decks=normalized.decks.map(deck=>({...deck,cards:Array.isArray(deck.cards)?deck.cards:[]}));
 normalized.conversations=normalized.conversations.map(conversation=>({...conversation,messages:Array.isArray(conversation.messages)?conversation.messages:[]}));
 normalized.version=1;
 return normalized;
}
function loadState(){
 const storage=safeStorage();
 if(storage){
  try{
   const raw=storage.getItem(workspaceKey);
   if(raw){const parsed=JSON.parse(raw);if(parsed?.version===1&&Array.isArray(parsed.courses)&&Array.isArray(parsed.materials))return normalizeState(parsed);}
  }catch{/* Reset invalid local state to the starter workspace. */}
  const fresh=initialState();persistState(fresh);return fresh;
 }
 if(memoryState)return clone(memoryState);
 memoryState=initialState();return clone(memoryState);
}
function updatePrefs(state,changes){
 state.preferences={...state.preferences,...(changes||{})};
 if(changes?.name)state.user.name=changes.name;
 persistState(state);
 return preferenceBoot(state);
}
function preferenceBoot(state=loadState()){
 return {user:{...state.user,name:state.preferences.name||state.user.name||'Alex',is_static_preview:true},preferences:{...state.preferences},ai:{configured:true,localOnly:true,model:'Browser study tools'}};
}
function today(state){return todayInTimezone(state.preferences.timezone||'UTC')}
function courseFor(state,courseId){return state.courses.find(course=>course.id===courseId)}
function validateCourse(state,courseId){if(courseId&&!courseFor(state,courseId))throw new Error('Course not found.');}
function withCourse(state,item){const course=courseFor(state,item.course_id);return {...item,course_title:course?.title||null,course_color:course?.color||null}}
function activity(state,kind,label,courseId,refType,refId,points=0,minutes=0){
 const day=today(state);state.activity.unshift({id:makeId(),user_id:demoUserId,kind,label,course_id:courseId||null,ref_type:refType,ref_id:refId,points,minutes,local_day:day,created_at:timestamp(),course_title:courseFor(state,courseId)?.title||null,course_color:courseFor(state,courseId)?.color||null});
}
function removeActivity(state,refType,refId){state.activity=state.activity.filter(item=>!(item.ref_type===refType&&item.ref_id===refId));}
function listData(state,period='week'){
 const now=today(state),courses=state.courses.map(course=>{const lessons=state.lessons.filter(item=>item.course_id===course.id);return {...course,lesson_count:lessons.length,completed_count:lessons.filter(item=>item.completed).length,material_count:state.materials.filter(item=>item.course_id===course.id).length}});
 const courseMap=new Map(courses.map(item=>[item.id,item]));
 const lessons=state.lessons.map(item=>{const course=courseMap.get(item.course_id);return {...item,course_title:course?.title||null,course_color:course?.color||null}});
 const materials=state.materials.map(({content,file_id,...item})=>withCourse(state,item));
 const summaries=state.summaries.map(item=>({...withCourse(state,item),material_name:state.materials.find(material=>material.id===item.material_id)?.name||null}));
 const sessions=state.sessions.map(item=>withCourse(state,item)).sort((a,b)=>a.start_at.localeCompare(b.start_at));
 const exams=state.exams.map(item=>withCourse(state,item)).sort((a,b)=>a.date_at.localeCompare(b.date_at));
 const quizzes=state.quizzes.map(({questions,draft_answers,draft_token,draft_started_at,draft_revision,questions_json,...quiz})=>({...withCourse(state,quiz),question_count:questions.length,has_draft:Boolean(draft_token||draft_started_at||Object.keys(draft_answers||{}).length)}));
 const attempts=state.attempts.map(item=>({...item,quiz_title:state.quizzes.find(quiz=>quiz.id===item.quiz_id)?.title||item.quiz_title||'Practice set'})).sort((a,b)=>b.created_at.localeCompare(a.created_at));
 const decks=state.decks.map(deck=>{const course=courseMap.get(deck.course_id),cards=deck.cards||[];return {...deck,cards:undefined,course_title:course?.title||null,course_color:course?.color||null,card_count:cards.length,due_count:cards.filter(card=>card.due_at<=now).length}});
 const conversations=state.conversations.map(({messages,...item})=>({...item})).sort((a,b)=>b.updated_at.localeCompare(a.updated_at));
 const activities=state.activity.map(item=>{const course=courseMap.get(item.course_id);return {...item,course_title:course?.title||item.course_title||null,course_color:course?.color||item.course_color||null}}).sort((a,b)=>b.created_at.localeCompare(a.created_at));
 const daySet=new Set(activities.filter(item=>item.minutes>0||item.points>0).map(item=>item.local_day));let streak=0,cursor=daySet.has(now)?now:shiftDay(now,-1);while(daySet.has(cursor)&&streak<3650){streak++;cursor=shiftDay(cursor,-1)}
 const weekly=Array.from({length:7},(_,index)=>{const date=shiftDay(now,index-6);return {date,minutes:activities.filter(item=>item.local_day===date).reduce((sum,item)=>sum+(item.minutes||0),0)}});
 const cutoff=period==='day'?now:period==='week'?shiftDay(now,-6):period==='month'?shiftDay(now,-29):'0000-01-01';
 const courseTime=courses.map(course=>({id:course.id,title:course.title,color:course.color,minutes:activities.filter(item=>item.course_id===course.id).reduce((sum,item)=>sum+(item.minutes||0),0)}));
 const stats={today:now,points:activities.reduce((sum,item)=>sum+(item.points||0),0),completedLessons:lessons.filter(item=>item.completed).length,totalLessons:lessons.length,streak,studyMinutes:activities.filter(item=>item.local_day>=cutoff&&item.local_day<=now).reduce((sum,item)=>sum+(item.minutes||0),0),weekly,courseTime,studyDays:[...daySet],dueCards:decks.reduce((sum,item)=>sum+item.due_count,0),period};
 return {courses,lessons,materials,summaries,sessions,exams,quizzes,attempts,decks,conversations,activity:activities.slice(0,30),stats};
}
function getMaterial(state,id){const item=state.materials.find(material=>material.id===id);if(!item)throw new Error('Material not found.');const {file_id,...safe}=item;return withCourse(state,safe)}
function getSummary(state,id){const item=state.summaries.find(summary=>summary.id===id);if(!item)throw new Error('Summary not found.');return withCourse(state,item)}
function getQuiz(state,id){const item=state.quizzes.find(quiz=>quiz.id===id);if(!item)throw new Error('Practice set not found.');return item}
function getDeck(state,id){const item=state.decks.find(deck=>deck.id===id);if(!item)throw new Error('Flashcard deck not found.');return item}
function getCard(state,id){for(const deck of state.decks){const item=(deck.cards||[]).find(card=>card.id===id);if(item)return {...item,course_id:deck.course_id}}throw new Error('Flashcard not found.')}
function getConversation(state,id){const item=state.conversations.find(conversation=>conversation.id===id);if(!item)throw new Error('Conversation not found.');return item}
function search(state,query){
 const q=String(query||'').trim().toLowerCase();if(!q)return [];
 const results=[],add=(type,item,title,subtitle,haystack)=>{if(results.filter(x=>x.type===type).length<5&&haystack.toLowerCase().includes(q))results.push({id:item.id,title,subtitle,type})};
 state.courses.forEach(item=>add('course',item,item.title,item.description||'Course',`${item.title} ${item.description||''}`));
 state.materials.forEach(item=>add('material',item,item.name,item.type,`${item.name} ${item.content||''}`));
 state.summaries.forEach(item=>add('summary',item,item.title,item.style||'Summary',`${item.title} ${item.content}`));
 state.decks.forEach(item=>add('deck',item,item.title,'Flashcard deck',`${item.title} ${(item.cards||[]).map(card=>`${card.front} ${card.back}`).join(' ')}`));
 state.conversations.forEach(item=>add('conversation',item,item.title,'Conversation',`${item.title} ${(item.messages||[]).map(message=>message.content).join(' ')}`));
 state.quizzes.forEach(item=>add('quiz',item,item.title,'Practice quiz',`${item.title} ${(item.questions||[]).map(question=>question.prompt).join(' ')}`));
 return results.slice(0,15);
}
function textSentences(text,limit=12){
 const clean=String(text||'').replace(/\r/g,'\n').replace(/\n{2,}/g,'\n').replace(/\s+/g,' ').trim();
 if(!clean)return [];
 const sentences=clean.split(/(?<=[.!?؟])\s+|(?<=\n)/).map(item=>item.trim().replace(/^[-*#>\d.\s]+/, '')).filter(item=>item.length>12).slice(0,limit);
 return sentences.length?sentences:[clean.slice(0,1200)];
}
function sourceFor(state,body={}){
 const material=body.materialId?state.materials.find(item=>item.id===body.materialId):null;
 const summary=body.summaryId?state.summaries.find(item=>item.id===body.summaryId):null;
 if(body.materialId&&!material)throw new Error('Material not found.');
 if(body.summaryId&&!summary)throw new Error('Summary not found.');
 validateCourse(state,body.courseId);
 return {material,summary,text:material?.content||summary?.content||'',courseId:material?.course_id||summary?.course_id||body.courseId||null,title:material?.name||summary?.title||body.topic||'Your study topic'};
}
function makeLocalSummary(state,body){
 const source=sourceFor(state,body);if(!source.text.trim())throw new Error('No readable text was found in this source. Paste your notes or upload a text-searchable document first.');
 const sentences=textSentences(source.text,body.length==='Short'?3:body.length==='Long'?12:7);
 const title=(source.title||'Study notes').replace(/\.[a-z0-9]{2,5}$/i,'');
 const bullets=sentences.length?sentences.map(sentence=>`- ${sentence}`).join('\n'):`- Review the key ideas and definitions related to ${body.topic||title}.\n- Break the topic into smaller concepts and connect each concept to an example.`;
 const style=body.style||'Quick Summary';
 const content=`# ${title}\n\n## ${style}\n\n${bullets}\n\n> Local browser summary: these key lines are selected from your source text. Check the original material for full context.`;
 const item={id:makeId(),user_id:demoUserId,course_id:source.courseId||null,material_id:source.material?.id||null,title:`${title} — summary`,style,content,origin:'local',created_at:timestamp(),updated_at:timestamp()};
 state.summaries.unshift(item);activity(state,'study','Created a browser-generated summary',item.course_id,'summary',item.id,5,0);return {id:item.id};
}
function buildQuestions(state,body){
 const source=sourceFor(state,body),topic=body.topic||source.title||'the selected topic',sentences=textSentences(source.text,30),count=Math.min(15,Math.max(1,Number(body.count)||5)),type=body.type||'multiple_choice';
 if(!sentences.length&&!String(body.topic||'').trim())throw new Error('No readable text was found. Add a topic or use a text-searchable source.');
 const facts=sentences.length?sentences:Array.from({length:Math.max(count,4)},(_,i)=>`${topic} includes an important concept to review, example ${i+1}.`);
 const questions=[];
 for(let i=0;i<count;i++){
  const fact=facts[i%facts.length],otherFacts=facts.filter((_,j)=>j!==i),questionId=makeId();
  if(type==='true_false'){
   const isTrue=i%2===0;questions.push({id:questionId,type,prompt:`True or false: ${isTrue?fact:`The source does not discuss ${topic}; it contains no information about the subject.`}`,options:['True','False'],correct:isTrue?'True':'False',explanation:'Generated locally from your topic or selected material. Verify it against the source.'});
  }else if(type==='short_answer'||type==='fill_blank'){
   const words=fact.split(/\s+/),split=Math.max(1,Math.floor(words.length/2)),answer=type==='fill_blank'?words.slice(split).join(' ').replace(/[.!?]+$/,''):fact;
   const prompt=type==='fill_blank'?`Complete the key point: ${words.slice(0,split).join(' ')} …`:`According to the selected material, explain this key point: ${fact}`;
   questions.push({id:questionId,type,prompt,options:[],correct:answer,explanation:'This prompt was generated locally from the selected text. Short-answer grading compares the text exactly.'});
  }else if(type==='essay'){
   questions.push({id:questionId,type,prompt:`Explain the main idea and give an example related to ${topic}. Use this source point as a starting place: ${fact}`,options:[],correct:`Discuss this source point accurately: ${fact}`,explanation:'Essay responses are saved for review and are not automatically graded.'});
  }else if(type==='matching'){
   const pairFacts=[fact,...otherFacts].slice(0,Math.min(4,Math.max(2,count)));while(pairFacts.length<2)pairFacts.push(`${topic}: another key concept to review.`);
   const pairs=pairFacts.map((value,index)=>({left:`${topic} ${index+1}`,right:value})),options=pairs.map(pair=>pair.right).reverse();
   questions.push({id:questionId,type,prompt:`Match each ${topic} cue to the related point from your notes.`,items:pairs.map(pair=>pair.left),options,correct:JSON.stringify(pairs.map(pair=>pair.right)),explanation:'Pairs are generated locally from distinct source sentences.'});
  }else{
   const filler=[...otherFacts,`An unrelated idea about ${topic}.`,`A definition not found in the notes about ${topic}.`,`A different example of ${topic}.`];
   const options=[fact];for(const option of filler){if(options.length>=4)break;if(!options.includes(option))options.push(option)}
   let suffix=1;while(options.length<4)options.push(`Another possible answer ${suffix++} about ${topic}.`);
   const shuffled=[...options];for(let j=shuffled.length-1;j>0;j--){const k=(i+j*7)% (j+1);[shuffled[j],shuffled[k]]=[shuffled[k],shuffled[j]];}
   questions.push({id:questionId,type:'multiple_choice',prompt:`Which point appears in the material about ${topic}?`,options:shuffled,correct:fact,explanation:'Generated locally from your topic or selected material. Verify the answer against the original source.'});
  }
 }
 const title=`${topic.replace(/\.[a-z0-9]{2,5}$/i,'')} — practice`;
 const quiz={id:makeId(),user_id:demoUserId,course_id:source.courseId||null,material_id:source.material?.id||null,title,difficulty:body.difficulty||'Intermediate',questions,duration:Number(body.duration)||0,origin:'local',created_at:timestamp(),draft_answers:{},draft_started_at:null,draft_token:null,draft_revision:0};
 state.quizzes.unshift(quiz);activity(state,'study','Created local practice questions',quiz.course_id,'quiz',quiz.id,5,0);return {id:quiz.id};
}
function makeLocalDeck(state,body){
 const source=sourceFor(state,body),topic=String(body.topic||source.title||'Your topic').trim(),sentences=textSentences(source.text,30),count=Math.min(20,Math.max(1,Number(body.count)||8));
 if(!source.text.trim()&&!String(body.topic||'').trim())throw new Error('Add a topic or use a text-searchable source to make flashcards.');
 const facts=sentences.length?sentences:Array.from({length:count},(_,i)=>`Review the main idea ${i+1} related to ${topic}. Add an example from your notes when you study.`);
 const deck={id:makeId(),user_id:demoUserId,course_id:source.courseId||null,title:`${topic.replace(/\.[a-z0-9]{2,5}$/i,'')} — review cards`,origin:'local',created_at:timestamp(),cards:[]};
 deck.cards=Array.from({length:count},(_,index)=>({id:makeId(),deck_id:deck.id,front:`What is one key point about ${topic}? (${index+1})`,back:facts[index%facts.length],category:'',bookmarked:0,interval_days:0,ease:2.5,reviews:0,due_at:today(state),created_at:timestamp()}));
 state.decks.unshift(deck);activity(state,'study','Created local flashcards',deck.course_id,'deck',deck.id,5,0);return {id:deck.id};
}
function localReply(state,body){
 const conversation=getConversation(state,body.conversationId),hasMaterial=Object.prototype.hasOwnProperty.call(body,'materialId'),materialId=hasMaterial?body.materialId:conversation.material_id,source=materialId?state.materials.find(item=>item.id===materialId):null;
 if(materialId&&!source)throw new Error('Material not found.');
 const prompt=String(body.message||'').trim();if(!prompt)throw new Error('Write a message first.');
 const terms=[...new Set(prompt.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(word=>word.length>3))];
 const searchable=source?[source]:state.materials;
 const ranked=searchable.flatMap(material=>textSentences(material.content,30).map(sentence=>({material,sentence,score:terms.filter(word=>sentence.toLowerCase().includes(word)).length}))).sort((a,b)=>b.score-a.score);
 const matched=ranked.filter(item=>item.score>0).slice(0,3),fa=state.preferences.language==='فارسی';
 let answer;
 if(matched.length){
  const excerptText=matched.map(item=>source?`${fa?'•':'>'} ${item.sentence}`:`${fa?'•':'>'} «${item.material.name}»: ${item.sentence}`).join('\n\n');
  answer=fa?`از ${source?`متن «${source.name}»`:'منابع ذخیره‌شده'} چند بخش مرتبط پیدا کردم:\n\n${excerptText}\n\nاین بخش‌ها در همین مرورگر و از متن ذخیره‌شده پیدا شده‌اند. برای جزئیات بیشتر، منبع اصلی را بررسی کنید.`:`I found relevant passages in ${source?`“${source.name}”`:'your saved materials'}:\n\n${excerptText}\n\nThese passages were found locally in saved text. Check the original source for full context.`;
 }else if(source)answer=fa?`در متن «${source.name}» بخشی که به‌روشنی با این پرسش مرتبط باشد پیدا نکردم. واژه‌های دیگری را امتحان کنید یا منبع را مستقیم مرور کنید.`:`I couldn't find a passage in “${source.name}” that clearly matches this question. Try different keywords or review the source directly.`;
 else answer=fa?`در منابع ذخیره‌شده بخشی که با این واژه‌ها مرتبط باشد پیدا نکردم. یک منبع متنی انتخاب کنید یا با چند واژه مشخص‌تر دوباره جست‌وجو کنید. این ابزار فقط متن‌های ذخیره‌شده را جست‌وجو می‌کند و پاسخ تخصصی تولید نمی‌کند.`:`I couldn't find a close match in your saved materials. Select a text source or try a few more specific keywords. This helper searches saved text; it does not generate expert answers.`;
 const now=timestamp(),regenerate=Boolean(body.regenerate),last=conversation.messages.at(-1);
 if(regenerate&&last?.role==='assistant')conversation.messages.pop();
 if(!regenerate||!conversation.messages.some(message=>message.role==='user'))conversation.messages.push({id:makeId(),role:'user',content:prompt,created_at:now});
 if(!conversation.title||conversation.title==='New conversation')conversation.title=prompt.slice(0,55)||'New conversation';
 conversation.messages.push({id:makeId(),role:'assistant',content:answer,created_at:timestamp()});conversation.updated_at=timestamp();
 conversation.material_id=source?.id||null;conversation.course_id=source?.course_id||null;conversation.mode=body.mode||'Explain';conversation.level=body.level||state.preferences.level||'Intermediate';
 activity(state,'study','Asked the local study helper',source?.course_id||null,'conversation',conversation.id,2,0);return {answer};
}
function validDateTime(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)&&Number.isFinite(Date.parse(`${value}:00Z`))&&new Date(`${value}:00Z`).toISOString().slice(0,16)===value}
function canSchedule(state,startAt,duration,excludeId=''){
 const start=Date.parse(`${startAt}:00Z`);if(!Number.isFinite(start))return false;
 return !state.sessions.some(session=>{if(session.id===excludeId||session.status==='cancelled')return false;const existing=Date.parse(`${session.start_at}:00Z`);return Number.isFinite(existing)&&start<existing+session.duration*60000&&existing<start+duration*60000});
}
function makePlan(state,body){
 const courseIds=(body.courseIds||[]).filter(id=>courseFor(state,id));if(!courseIds.length)throw new Error('Choose at least one course before generating a plan.');
 const startDay=body.startDate||today(state),days=Math.min(7,Math.max(1,Number(body.days)||7)),dailyLimit=Math.max(30,Number(body.dailyMinutes)||60),startTime=body.startTime||'18:00',sessions=[];let rejected=0;
 for(let dayIndex=0;dayIndex<days;dayIndex++){
  const date=shiftDay(startDay,dayIndex);let used=state.sessions.filter(item=>item.start_at.startsWith(date)&&item.status==='completed').reduce((sum,item)=>sum+item.duration,0);
  for(let round=0;round<2;round++){
   const remaining=dailyLimit-used;if(remaining<25)break;
   const duration=Math.min(45,remaining);const course=courseFor(state,courseIds[(dayIndex+round)%courseIds.length]);
   const lesson=state.lessons.find(item=>item.course_id===course.id&&!item.completed);const title=lesson?`Study: ${lesson.title}`:`Review ${course.title}`;
   let [hour,minute]=startTime.split(':').map(Number);let startMinute=hour*60+minute+round*(duration+15);let picked=null;
   for(let attempt=0;attempt<8;attempt++,startMinute+=15){if(startMinute+duration>23*60)break;const startAt=`${date}T${String(Math.floor(startMinute/60)).padStart(2,'0')}:${String(startMinute%60).padStart(2,'0')}`;if(canSchedule(state,startAt,duration)&&!sessions.some(item=>{const a=Date.parse(`${item.startAt}:00Z`),b=Date.parse(`${startAt}:00Z`);return b<a+item.duration*60000&&a<b+duration*60000})){picked=startAt;break}}
   if(!picked){rejected++;continue}
   sessions.push({courseId:course.id,title,startAt:picked,duration,priority:dayIndex<2?'High':'Medium',notes:''});used+=duration;
  }
 }
 return {sessions,rejected};
}
function createSession(state,body){
 const title=String(body.title||'').trim(),courseId=body.courseId||null,startAt=body.startAt,duration=Number(body.duration),priority=body.priority||'Medium',notes=String(body.notes||'');
 if(!title||title.length>200||!validDateTime(startAt))throw new Error('Enter a session title, date, and time.');validateCourse(state,courseId);
 if(!Number.isInteger(duration)||duration<5||duration>480)throw new Error('Session duration must be between 5 and 480 minutes.');
 if(!['Low','Medium','High'].includes(priority)||notes.length>2000)throw new Error('Check the session priority and notes.');
 if(!canSchedule(state,startAt,duration))throw new Error('This overlaps another study session. Choose a different time.');
 const item={id:makeId(),user_id:demoUserId,course_id:courseId,title,start_at:startAt,duration,priority,notes,status:body.status||'planned',created_at:timestamp()};state.sessions.push(item);return item;
}
function normalizeQuestion(question){return {...question,id:question.id||makeId(),options:Array.isArray(question.options)?question.options:[],explanation:question.explanation||''}}
function scoreQuiz(questions,answers){
 const normalized=value=>String(value||'').trim().replace(/\s+/g,' ').toLocaleLowerCase();
 const graded=questions.filter(question=>question.type!=='essay');const correct=graded.filter(question=>{
  if(question.type==='matching'){
   let expected=[],actual=[];try{expected=JSON.parse(question.correct||'[]');actual=JSON.parse(answers[question.id]||'[]')}catch{}
   return Array.isArray(expected)&&expected.length===actual.length&&expected.every((value,index)=>normalized(value)===normalized(actual[index]));
  }
  return normalized(answers[question.id])===normalized(question.correct);
 }).length;
 return {correct,total:graded.length,score:graded.length?Math.round(correct/graded.length*100):0};
}
function fileDatabase(){
 if(!globalThis.indexedDB)return Promise.reject(new Error('This browser does not support local file storage. Try a modern browser or paste the document text instead.'));
 return new Promise((resolve,reject)=>{const request=globalThis.indexedDB.open(fileDbName,1);request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('files'))request.result.createObjectStore('files')};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('Could not open browser file storage.'))});
}
async function storeFile(id,file){const db=await fileDatabase();try{await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').put(file,id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('Could not save this file in the browser.'))})}finally{db.close()}}
async function readFile(id){const db=await fileDatabase();try{return await new Promise((resolve,reject)=>{const request=db.transaction('files','readonly').objectStore('files').get(id);request.onsuccess=()=>resolve(request.result||null);request.onerror=()=>reject(request.error||new Error('Could not read the saved file.'))})}finally{db.close()}}
async function removeFile(id){if(!id||!globalThis.indexedDB)return;const db=await fileDatabase();try{await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}finally{db.close()}}
async function clearFiles(){if(!globalThis.indexedDB)return;const db=await fileDatabase();try{await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}finally{db.close()}}
async function materialFileBlob(material){
 if(material.file_id){try{const saved=await readFile(material.file_id);if(saved)return saved}catch(error){if(!material.content)throw new Error('The original file is not available in this browser. Try uploading it again.')}}
 if(material.content)return new Blob([material.content],{type:'text/plain;charset=utf-8'});
 throw new Error('The original file is not available in this browser. Try uploading it again.');
}
function cleanXml(xml){return String(xml||'').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g,' ').trim()}
async function extractDocumentText(file){
 const name=String(file.name||'').toLowerCase(),type=String(file.type||'');
 if(type.startsWith('text/')||/\.(txt|md|csv|json)$/i.test(name))return {content:await file.text(),status:'ready'};
 if(/\.(docx|pptx)$/i.test(name)){
  const {default:JSZip}=await import('jszip');const zip=await JSZip.loadAsync(file),entries=Object.keys(zip.files).filter(path=>/\.xml$/i.test(path)&&!zip.files[path].dir);
  const targets=name.endsWith('.docx')?entries.filter(path=>path==='word/document.xml'):entries.filter(path=>/^ppt\/slides\/slide\d+\.xml$/i.test(path)).sort((a,b)=>Number(a.match(/slide(\d+)/i)?.[1])-Number(b.match(/slide(\d+)/i)?.[1]));
  const chunks=[];for(const path of targets){const xml=await zip.file(path).async('string');const matches=[...xml.matchAll(/<(?:w:t|a:t)[^>]*>([\s\S]*?)<\/(?:w:t|a:t)>/g)].map(match=>cleanXml(match[1])).filter(Boolean);if(matches.length)chunks.push(matches.join(' '));}
  const content=chunks.join('\n\n').slice(0,500000);return {content,status:content?'ready':'partial'};
 }
 return {content:'',status:'partial'};
}
function pathParts(path){const parsed=new URL(path,'http://orbit.local');return {pathname:decodeURIComponent(parsed.pathname),params:parsed.searchParams}}
function safeQuestion(question){const {correct,explanation,...safe}=question;return safe}
function safeQuiz(quiz,withDraft=false){const {questions,draft_answers,draft_token,questions_json,...rest}=quiz;const items=Array.isArray(questions)?questions:[];return {...rest,question_count:items.length,questions:items.map(safeQuestion),...(withDraft?{draft:clone(draft_answers||{}),draft_token,draft_started_at:quiz.draft_started_at,draft_revision:quiz.draft_revision}:{}),...(withDraft?{}:{has_draft:Boolean(draft_token)})}}
function notFound(message){throw new Error(message)}
export function isGithubPagesDemo(){return import.meta.env.VITE_GITHUB_PAGES==='true'}
export async function pagesApi(path,{method='GET',body}={}){
 const verb=String(method||'GET').toUpperCase(),{pathname,params}=pathParts(path),parts=pathname.split('/').filter(Boolean);
 if(pathname==='/api/health')return {ok:true,local:true};
 if(pathname==='/api/local/reset'&&verb==='POST'){
  await clearFiles();const storage=safeStorage();storage?.removeItem(workspaceKey);storage?.removeItem(preferenceKey);memoryState=null;const fresh=initialState();persistState(fresh);return {ok:true};
 }
 const state=loadState();
 if(verb==='PATCH'&&pathname==='/api/preferences')return updatePrefs(state,body);
 if(verb==='POST'&&pathname==='/api/onboarding'){
  const values=body||{};if(values.language)state.preferences.language=values.language;if(values.level)state.preferences.level=values.level;if(values.dailyGoal)state.preferences.daily_goal=Number(values.dailyGoal);if(values.preferredStudyTime)state.preferences.preferred_study_time=values.preferredStudyTime;if(values.educationLevel)state.preferences.education_level=values.educationLevel;
  if(values.courseTitle?.trim()){const course={id:makeId(),user_id:demoUserId,title:values.courseTitle.trim(),description:'',instructor:'',color:'#A994FF',archived:0,created_at:timestamp()};state.courses.push(course)}
  if(values.examDate&&values.examTitle?.trim())state.exams.push({id:makeId(),user_id:demoUserId,course_id:null,title:values.examTitle.trim(),date_at:values.examDate,duration:60,created_at:timestamp()});persistState(state);return {ok:true};
 }
 if(verb==='GET'&&pathname==='/api/bootstrap')return preferenceBoot(state);
 if(verb==='GET'&&pathname==='/api/data')return listData(state,['day','week','month','all'].includes(params.get('period'))?params.get('period'):'week');
 if(verb==='GET'&&pathname==='/api/search')return search(state,params.get('q')||'');

 if(parts[1]==='courses'){
  const id=parts[2];
  if(!id&&verb==='POST'){const item={id:makeId(),user_id:demoUserId,title:String(body?.title||'').trim(),description:body?.description||'',instructor:body?.instructor||'',color:body?.color||'#A994FF',archived:0,created_at:timestamp()};if(!item.title)throw new Error('Enter a course name.');state.courses.push(item);persistState(state);return {id:item.id}}
  if(id&&parts[3]==='lessons'&&verb==='POST'){
   validateCourse(state,id);const lessons=state.lessons.filter(item=>item.course_id===id),item={id:makeId(),user_id:demoUserId,course_id:id,title:String(body?.title||'').trim(),minutes:Number(body?.minutes)||30,position:lessons.length,completed:0,last_accessed:null,created_at:timestamp()};if(!item.title)throw new Error('Enter a lesson title.');state.lessons.push(item);persistState(state);return {id:item.id};
  }
  if(id&&verb==='PATCH'){
   const item=courseFor(state,id);if(!item)notFound('Course not found.');Object.assign(item,body||{});if(typeof item.archived==='boolean')item.archived=Number(item.archived);persistState(state);return {ok:true};
  }
  if(id&&verb==='DELETE'){
   if(!courseFor(state,id))notFound('Course not found.');state.courses=state.courses.filter(item=>item.id!==id);state.lessons.filter(item=>item.course_id===id).forEach(item=>removeActivity(state,'lesson',item.id));state.lessons=state.lessons.filter(item=>item.course_id!==id);
   for(const collection of [state.materials,state.summaries,state.sessions,state.exams,state.quizzes,state.decks,state.conversations,state.activity])for(const item of collection)if(item.course_id===id)item.course_id=null;
   persistState(state);return {ok:true};
  }
 }
 if(parts[1]==='lessons'){
  const id=parts[2],item=state.lessons.find(lesson=>lesson.id===id);
  if(id&&verb==='PATCH'){
   if(!item)notFound('Lesson not found.');const was=Boolean(item.completed);Object.assign(item,body||{});item.completed=Number(Boolean(item.completed));if(body?.open)item.last_accessed=timestamp();if(Boolean(item.completed)!==was){if(item.completed)activity(state,'lesson','Completed a lesson',item.course_id,'lesson',item.id,25,0);else removeActivity(state,'lesson',item.id)}persistState(state);return {ok:true};
  }
  if(id&&verb==='DELETE'){
   if(!item)notFound('Lesson not found.');removeActivity(state,'lesson',id);state.lessons=state.lessons.filter(lesson=>lesson.id!==id);persistState(state);return {ok:true};
  }
 }
 if(parts[1]==='materials'){
  if(parts.length===2&&verb==='POST'){
   const file=typeof FormData!=='undefined'&&body instanceof FormData?body.get('file'):body?.file;if(!file||typeof file.arrayBuffer!=='function')throw new Error('Choose a file to upload.');if(file.size>10*1024*1024)throw new Error('File exceeds the 10 MB limit.');
   const formCourse=typeof FormData!=='undefined'&&body instanceof FormData?body.get('courseId'):body?.courseId||null;validateCourse(state,formCourse);const extracted=await extractDocumentText(file),id=makeId();
   try{await storeFile(id,file)}catch(error){if(extracted.content){/* Keep extracted text even if file blob storage is unavailable. */}else throw error}
   const item={id,user_id:demoUserId,course_id:formCourse||null,name:file.name||'Study material',type:(String(file.name||'').split('.').pop()||'FILE').toUpperCase(),size:file.size||0,status:extracted.status,content:extracted.content||'',file_id:id,created_at:timestamp()};state.materials.unshift(item);try{persistState(state)}catch(error){await removeFile(id);throw error}return {id};
  }
  if(parts[2]==='text'&&verb==='POST'){
   const name=String(body?.name||'').trim(),content=String(body?.content||'').trim();validateCourse(state,body?.courseId);if(!name||!content)throw new Error('Add a name and some notes.');if(content.length>500000)throw new Error('Notes must be 500,000 characters or fewer.');const item={id:makeId(),user_id:demoUserId,course_id:body.courseId||null,name,type:'TEXT',size:new TextEncoder().encode(content).length,status:'ready',content,created_at:timestamp()};state.materials.unshift(item);persistState(state);return {id:item.id};
  }
  const id=parts[2],item=state.materials.find(material=>material.id===id);
  if(id&&parts[3]==='download'&&verb==='GET'){
   if(!item)notFound('Material not found.');return materialFileBlob(item);
  }
  if(id&&parts.length===3&&verb==='GET')return clone(getMaterial(state,id));
  if(id&&verb==='PATCH'){
   if(!item)notFound('Material not found.');validateCourse(state,body?.courseId);if(body?.name!==undefined)item.name=String(body.name).trim();if(body?.courseId!==undefined)item.course_id=body.courseId||null;persistState(state);return {ok:true};
  }
  if(id&&verb==='DELETE'){
   if(!item)notFound('Material not found.');if(item.file_id)await removeFile(item.file_id);state.materials=state.materials.filter(material=>material.id!==id);persistState(state);return {ok:true};
  }
 }
 if(parts[1]==='summaries'){
  if(parts.length===2&&verb==='POST'){
   const item={id:makeId(),user_id:demoUserId,course_id:body?.courseId||null,material_id:null,title:String(body?.title||'').trim(),style:'Notes',content:String(body?.content||''),origin:'manual',created_at:timestamp(),updated_at:timestamp()};validateCourse(state,item.course_id);if(!item.title)throw new Error('Enter a title for your notes.');state.summaries.unshift(item);persistState(state);return {id:item.id};
  }
  const id=parts[2],item=state.summaries.find(summary=>summary.id===id);
  if(id&&verb==='GET')return clone(getSummary(state,id));
  if(id&&verb==='PATCH'){
   if(!item)notFound('Summary not found.');if(body?.title!==undefined)item.title=String(body.title);if(body?.content!==undefined)item.content=String(body.content);item.updated_at=timestamp();persistState(state);return {ok:true};
  }
  if(id&&verb==='DELETE'){
   if(!item)notFound('Summary not found.');removeActivity(state,'summary',id);state.summaries=state.summaries.filter(summary=>summary.id!==id);persistState(state);return {ok:true};
  }
 }
 if(parts[1]==='conversations'){
  if(parts.length===2&&verb==='POST'){
   const materialId=body?.materialId||null;if(materialId&&!state.materials.some(item=>item.id===materialId))notFound('Material not found.');const item={id:makeId(),user_id:demoUserId,title:String(body?.title||'New conversation'),mode:'Explain',level:state.preferences.level||'Intermediate',material_id:materialId,course_id:state.materials.find(material=>material.id===materialId)?.course_id||null,messages:[],created_at:timestamp(),updated_at:timestamp()};state.conversations.unshift(item);persistState(state);return {id:item.id};
  }
  const id=parts[2],item=state.conversations.find(conversation=>conversation.id===id);
  if(id&&verb==='GET')return clone(getConversation(state,id));
  if(id&&verb==='PATCH'){
   if(!item)notFound('Conversation not found.');item.title=String(body?.title||item.title);item.updated_at=timestamp();persistState(state);return {ok:true};
  }
  if(id&&verb==='DELETE'){
   if(!item)notFound('Conversation not found.');removeActivity(state,'conversation',id);state.conversations=state.conversations.filter(conversation=>conversation.id!==id);persistState(state);return {ok:true};
  }
 }
 if(pathname==='/api/ai/chat'&&verb==='POST'){const result=localReply(state,body||{});persistState(state);return result}
 if(pathname==='/api/ai/summaries'&&verb==='POST'){const result=makeLocalSummary(state,body||{});persistState(state);return result}
 if(pathname==='/api/ai/questions'&&verb==='POST'){const result=buildQuestions(state,body||{});persistState(state);return result}
 if(pathname==='/api/ai/flashcards'&&verb==='POST'){const result=makeLocalDeck(state,body||{});persistState(state);return result}
 if(pathname==='/api/ai/plan'&&verb==='POST')return makePlan(state,body||{});
 if(pathname==='/api/plan/confirm'&&verb==='POST'){
  const inputs=body?.sessions||[];if(!inputs.length)throw new Error('Add at least one study session to your plan.');const created=[];
  for(const input of inputs)created.push(createSession(state,input));persistState(state);return {ids:created.map(item=>item.id)};
 }
 if(parts[1]==='sessions'){
  if(parts.length===2&&verb==='POST'){const item=createSession(state,body||{});persistState(state);return {id:item.id}}
  const id=parts[2],item=state.sessions.find(session=>session.id===id);
  if(id&&verb==='PATCH'){
   if(!item)notFound('Study session not found.');const previous={...item},next={...item};
   if(body?.title!==undefined){next.title=String(body.title).trim();if(!next.title||next.title.length>200)throw new Error('Enter a session title.')}
   if(body?.courseId!==undefined)next.course_id=body.courseId||null;validateCourse(state,next.course_id);
   if(body?.startAt!==undefined){if(!validDateTime(body.startAt))throw new Error('Enter a valid date and time.');next.start_at=body.startAt}
   if(body?.duration!==undefined){next.duration=Number(body.duration);if(!Number.isInteger(next.duration)||next.duration<5||next.duration>480)throw new Error('Session duration must be between 5 and 480 minutes.')}
   if(body?.priority!==undefined){if(!['Low','Medium','High'].includes(body.priority))throw new Error('Choose a valid priority.');next.priority=body.priority}
   if(body?.notes!==undefined){next.notes=String(body.notes);if(next.notes.length>2000)throw new Error('Session notes must be 2,000 characters or fewer.')}
   if(body?.status!==undefined){if(!['planned','completed'].includes(body.status))throw new Error('Choose a valid session status.');next.status=body.status}
   if((body?.startAt!==undefined||body?.duration!==undefined)&&!canSchedule(state,next.start_at,next.duration,id))throw new Error('This overlaps another study session. Choose a different time.');
   Object.assign(item,next);
   if(body?.status!==undefined&&body.status!==previous.status){if(body.status==='completed')activity(state,'session','Completed a study session',item.course_id,'session',item.id,Math.max(5,Math.round(item.duration/3)),item.duration);else removeActivity(state,'session',item.id)}
   else if(previous.status==='completed'&&(body?.duration!==undefined||body?.courseId!==undefined)){const log=state.activity.find(entry=>entry.ref_type==='session'&&entry.ref_id===id);if(log){log.course_id=item.course_id;log.minutes=item.duration;log.points=Math.max(5,Math.round(item.duration/3))}}
   persistState(state);return {ok:true};
  }
  if(id&&verb==='DELETE'){
   if(!item)notFound('Session not found.');removeActivity(state,'session',id);state.sessions=state.sessions.filter(session=>session.id!==id);persistState(state);return {ok:true};
  }
 }
 if(parts[1]==='exams'){
  if(parts.length===2&&verb==='POST'){
   validateCourse(state,body?.courseId);const title=String(body?.title||'').trim(),dateAt=body?.dateAt,duration=Number(body?.duration??60);if(!title||title.length>200||!validDateTime(dateAt))throw new Error('Enter an assessment name, date, and time.');if(!Number.isInteger(duration)||duration<1||duration>600)throw new Error('Assessment duration must be between 1 and 600 minutes.');const item={id:makeId(),user_id:demoUserId,course_id:body?.courseId||null,title,date_at:dateAt,duration,created_at:timestamp()};state.exams.push(item);persistState(state);return {id:item.id};
  }
  if(parts[2]&&verb==='DELETE'){const before=state.exams.length;state.exams=state.exams.filter(item=>item.id!==parts[2]);if(state.exams.length===before)notFound('Exam not found.');persistState(state);return {ok:true}}
 }
 if(parts[1]==='quizzes'){
  if(parts.length===2&&verb==='POST'){
   const questions=(body?.questions||[]).map(normalizeQuestion),title=String(body?.title||'').trim();validateCourse(state,body?.courseId);if(!title||!questions.length)throw new Error('Add a title and at least one question.');const quiz={id:makeId(),user_id:demoUserId,course_id:body.courseId||null,title,difficulty:body.difficulty||'Intermediate',questions,duration:Number(body.duration)||0,origin:'manual',created_at:timestamp(),draft_answers:{},draft_started_at:null,draft_token:null,draft_revision:0};state.quizzes.unshift(quiz);persistState(state);return {id:quiz.id};
  }
  const id=parts[2],item=state.quizzes.find(quiz=>quiz.id===id);
  if(id&&parts[3]==='preview'&&verb==='GET')return clone(safeQuiz(getQuiz(state,id)));
  if(id&&parts[3]==='start'&&verb==='POST'){
   const quiz=getQuiz(state,id);if(!quiz.draft_token){quiz.draft_started_at=quiz.draft_started_at||timestamp();quiz.draft_token=makeId();quiz.draft_revision=0;}persistState(state);return {...safeQuiz(quiz,true),server_now:timestamp()};
  }
  if(id&&parts[3]==='draft'&&verb==='PUT'){
   const quiz=getQuiz(state,id);if(!quiz.draft_token||body?.draftToken!==quiz.draft_token)throw new Error('This attempt has changed. Reopen the assessment to continue.');const revision=Number(body?.revision)||0;if(revision<=quiz.draft_revision)return {ok:true,stale:true};
   const allowed=new Set(quiz.questions.map(question=>question.id));if(Object.keys(body?.answers||{}).some(key=>!allowed.has(key)))throw new Error('Invalid answer.');quiz.draft_answers=clone(body.answers||{});quiz.draft_revision=revision;persistState(state);return {ok:true};
  }
  if(id&&parts[3]==='submit'&&verb==='POST'){
   const quiz=getQuiz(state,id);if(!quiz.draft_token||body?.draftToken!==quiz.draft_token)throw new Error('This attempt has changed. Reopen the assessment to continue.');const answers=clone(body?.answers||{}),graded=scoreQuiz(quiz.questions,answers),attempt={id:makeId(),user_id:demoUserId,quiz_id:id,answers,answers_json:JSON.stringify(answers),...graded,created_at:timestamp(),quiz_title:quiz.title,questions:clone(quiz.questions)};
   state.attempts.unshift(attempt);quiz.draft_answers={};quiz.draft_started_at=null;quiz.draft_token=null;quiz.draft_revision=0;activity(state,'study','Completed a practice quiz',quiz.course_id,'attempt',attempt.id,20,0);persistState(state);return {id:attempt.id,score:attempt.score,correct:attempt.correct,total:attempt.total};
  }
  if(id&&verb==='DELETE'){
   if(!item)notFound('Practice set not found.');const attemptIds=new Set(state.attempts.filter(attempt=>attempt.quiz_id===id).map(attempt=>attempt.id));state.attempts=state.attempts.filter(attempt=>attempt.quiz_id!==id);state.activity=state.activity.filter(entry=>!(entry.ref_type==='quiz'&&entry.ref_id===id)&&!(entry.ref_type==='attempt'&&attemptIds.has(entry.ref_id)));state.quizzes=state.quizzes.filter(quiz=>quiz.id!==id);persistState(state);return {ok:true};
  }
 }
 if(parts[1]==='attempts'&&parts[2]&&verb==='GET'){
  const item=state.attempts.find(attempt=>attempt.id===parts[2]);if(!item)notFound('Attempt not found.');return clone({...item,quiz_title:state.quizzes.find(quiz=>quiz.id===item.quiz_id)?.title||item.quiz_title});
 }
 if(parts[1]==='decks'){
  if(parts.length===2&&verb==='POST'){
   validateCourse(state,body?.courseId);const deck={id:makeId(),user_id:demoUserId,course_id:body?.courseId||null,title:String(body?.title||'').trim(),origin:'manual',created_at:timestamp(),cards:[]};if(!deck.title)throw new Error('Enter a name for this deck.');state.decks.unshift(deck);persistState(state);return {id:deck.id};
  }
  const id=parts[2],deck=state.decks.find(item=>item.id===id);
  if(id&&parts[3]==='cards'&&verb==='GET'){
   const item=getDeck(state,id),course=courseFor(state,item.course_id),cards=(item.cards||[]).map(card=>({...card,course_id:item.course_id})).sort((a,b)=>a.created_at.localeCompare(b.created_at));return {deck:{id:item.id,user_id:demoUserId,course_id:item.course_id,title:item.title,origin:item.origin,created_at:item.created_at,course_title:course?.title||null,course_color:course?.color||null},cards:clone(cards)};
  }
  if(id&&parts[3]==='cards'&&verb==='POST'){
   const item=getDeck(state,id),front=String(body?.front||'').trim(),back=String(body?.back||'').trim();if(!front||!back)throw new Error('Add a question and answer.');const card={id:makeId(),deck_id:id,front,back,category:body.category||'',bookmarked:0,interval_days:0,ease:2.5,reviews:0,due_at:today(state),created_at:timestamp()};item.cards.push(card);persistState(state);return {id:card.id};
  }
  if(id&&verb==='DELETE'){
   if(!deck)notFound('Flashcard deck not found.');removeActivity(state,'deck',id);state.decks=state.decks.filter(item=>item.id!==id);persistState(state);return {ok:true};
  }
 }
 if(parts[1]==='cards'){
  const id=parts[2];
  if(id&&verb==='PATCH'){
   const card=getCard(state,id);if(body?.front!==undefined)card.front=body.front;if(body?.back!==undefined)card.back=body.back;if(body?.bookmarked!==undefined)card.bookmarked=Number(Boolean(body.bookmarked));const item=state.decks.find(deck=>deck.id===card.deck_id).cards.find(x=>x.id===id);Object.assign(item,card);persistState(state);return {ok:true};
  }
  if(id&&verb==='DELETE'){
   getCard(state,id);for(const deck of state.decks)deck.cards=deck.cards.filter(card=>card.id!==id);persistState(state);return {ok:true};
  }
  if(id&&parts[3]==='review'&&verb==='POST'){
   const card=getCard(state,id),rating=body?.rating;if(!['difficult','medium','easy'].includes(rating))throw new Error('Choose a review rating.');const interval=rating==='difficult'?1:rating==='medium'?Math.max(2,Math.round((card.interval_days||1)*2)):Math.max(4,Math.round((card.interval_days||1)*2.5)),item=state.decks.find(deck=>deck.id===card.deck_id).cards.find(x=>x.id===id);item.interval_days=interval;item.reviews=(item.reviews||0)+1;item.due_at=shiftDay(today(state),interval);activity(state,'study','Reviewed a flashcard',card.course_id,'card_review',makeId(),3,0);persistState(state);return {due:item.due_at,interval};
  }
 }
 if(pathname==='/api/auth/logout'&&verb==='POST')return {ok:true};
 if((pathname==='/api/auth/register'||pathname==='/api/auth/login')&&verb==='POST'){
  if(body?.name)state.user.name=String(body.name).trim();if(body?.email)state.user.email=String(body.email).trim();persistState(state);return {ok:true};
 }
 throw new Error(`This local workspace does not support ${verb} ${pathname}.`);
}
export async function pagesBlob(path){
 const {pathname}=pathParts(path),match=pathname.match(/^\/api\/materials\/([^/]+)\/download$/);if(!match)throw new Error('Download not found.');const state=loadState(),material=state.materials.find(item=>item.id===match[1]);if(!material)throw new Error('Material not found.');return materialFileBlob(material);
}
