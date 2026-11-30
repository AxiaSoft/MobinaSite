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
const workspace=makeWorkspace();
const unavailable=()=>new Error('Learning records are read-only in this GitHub Pages demo. Deploy the full app with its server to create accounts or change your workspace data.');
function pathParts(path){const [pathname,query='']=path.split('?');return {pathname,params:new URLSearchParams(query)}}
function preferenceBoot(){
 const preferences=readPreferences();
 return {...workspace.boot,user:{...workspace.boot.user,name:preferences.name||'Alex'},preferences,ai:workspace.boot.ai};
}
function filteredData(period){
 const data=workspace.data,activities=data.activity;
 const cutoff=period==='day'?data.stats.today:period==='week'?shiftDay(data.stats.today,-6):period==='month'?shiftDay(data.stats.today,-29):'0000-01-01';
 const studyMinutes=activities.filter(item=>item.local_day>=cutoff&&item.local_day<=data.stats.today).reduce((sum,item)=>sum+item.minutes,0);
 return {...data,stats:{...data.stats,period,studyMinutes}};
}
function search(query){
 const q=query.trim().toLowerCase();if(!q)return [];
 const results=[];
 for(const course of workspace.data.courses){if(`${course.title} ${course.description}`.toLowerCase().includes(q))results.push({id:course.id,title:course.title,subtitle:course.description,type:'course'})}
 for(const material of workspace.materials){if(`${material.name} ${material.content}`.toLowerCase().includes(q))results.push({id:material.id,title:material.name,subtitle:material.type,type:'material'})}
 for(const deck of [workspace.deck]){if(`${deck.title} ${workspace.cards.map(card=>`${card.front} ${card.back}`).join(' ')}`.toLowerCase().includes(q))results.push({id:deck.id,title:deck.title,subtitle:'Flashcard deck',type:'deck'})}
 if(`${workspace.quiz.title} ${workspace.questions.map(question=>question.prompt).join(' ')}`.toLowerCase().includes(q))results.push({id:workspace.quiz.id,title:workspace.quiz.title,subtitle:'Practice quiz',type:'quiz'});
 return results.slice(0,15);
}
export function isGithubPagesDemo(){return import.meta.env.VITE_GITHUB_PAGES==='true'}
export function pagesApi(path,{method='GET',body}={}){
 const {pathname,params}=pathParts(path);
 if(method==='PATCH'&&pathname==='/api/preferences'){
  const preferences={...readPreferences(),...(body||{})};
  try{localStorage.setItem(preferenceKey,JSON.stringify(preferences))}catch{/* keep the current page usable when storage is blocked */}
  return {...preferenceBoot(),preferences};
 }
 if(method!=='GET')throw unavailable();
 if(pathname==='/api/health')return {ok:true};
 if(pathname==='/api/bootstrap')return preferenceBoot();
 if(pathname==='/api/data')return filteredData(['day','week','month','all'].includes(params.get('period'))?params.get('period'):'week');
 if(pathname==='/api/search')return search(params.get('q')||'');
 const materialMatch=pathname.match(/^\/api\/materials\/([^/]+)$/);
 if(materialMatch){const material=workspace.materials.find(item=>item.id===materialMatch[1]);if(material)return material;}
 const deckMatch=pathname.match(/^\/api\/decks\/([^/]+)\/cards$/);
 if(deckMatch&&deckMatch[1]===workspace.deck.id)return {deck:workspace.deck,cards:workspace.cards};
 const quizMatch=pathname.match(/^\/api\/quizzes\/([^/]+)\/preview$/);
 if(quizMatch&&quizMatch[1]===workspace.quiz.id){const {questions_json,...quiz}=workspace.quiz;return {...quiz,questions:questions_json.map(({correct,explanation,...item})=>item)}}
 throw unavailable();
}
export function pagesBlob(path){
 const {pathname}=pathParts(path),match=pathname.match(/^\/api\/materials\/([^/]+)\/download$/);
 const material=match&&workspace.materials.find(item=>item.id===match[1]);
 if(!material)throw unavailable();
 return new Blob([material.content],{type:'text/plain;charset=utf-8'});
}
