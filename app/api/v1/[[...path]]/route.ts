import {NextRequest,NextResponse} from 'next/server';
import {z,ZodError} from 'zod';
import {db,tx} from '../../../../lib/db';
import {hashPassword,hashToken,verifyPassword,token} from '../../../../lib/security';
import {getCourse,listCourses,publicCatalog,publicCourse} from '../../../../lib/course-db';
import {createCourseSchema,metadataSchema,structureSchema,flatten,publishIssues,preservesPublished,blankBlueprint,slug} from '../../../../lib/course-model';
import {blueprint,topics,grade,selectMock,publicItems,expired,Item,Answer,Rule} from '../../../../lib/blueprint';
import {parseImport,questionSchema,QuestionInput} from '../../../../lib/content';
import {isSecureCookie,linkedProfile,localDemoAuth,ProfileConflictError,supabaseConfigured,isGoogleAuthEnabled} from '../../../../lib/supabase-auth';
import {oauthRouteClient} from '../../../../lib/oauth-route';
import {studyOverview,scheduleRevision} from '../../../../lib/study-db';
import {appOrigin,safeReturnPath} from '../../../../lib/auth-policy';
import {PENDING_EXPLANATION,readSheet,sheetSettings,validSource} from '../../../../lib/sheets';
import {profileUpdateSchema,DIFFICULTY_TO_LEVEL} from '../../../../lib/profile-options';
import {filterCeeDataset,getCeeDatasetStats,loadCeeDataset} from '../../../../lib/cee-dataset';
import {invalidateSheetBankCache,loadLiveQuestionBank,selectMockFlexible,selectPracticeItems,sheetSourceStatus,summarizeCoverage} from '../../../../lib/question-bank';
import type {PoolClient} from 'pg';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const demo=()=>process.env.DEMO_MODE==='true';
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
class Fault extends Error{constructor(public status:number,message:string){super(message)}}
function fail(status:number,message:string):never{throw new Fault(status,message)}
const uuid=z.string().uuid();
type User={id:string;email:string;name:string;role:string;goal:string|null;phone?:string|null};
async function user(req:NextRequest):Promise<User>{
  if(!localDemoAuth()){
    const origin=appOrigin(req.nextUrl.origin);
    const {client}=oauthRouteClient(req,origin);
    const {data,error}=await client.auth.getUser();
    if(error||!data.user)fail(401,'Sign in to continue');
    if(!data.user.email_confirmed_at||data.user.is_anonymous)fail(403,'Confirm your email to continue');
    let profile;try{profile=await linkedProfile(data.user);}catch(e){if(e instanceof ProfileConflictError)fail(409,e.message);throw e;}
    if(!profile)fail(403,'Account disabled');
    return profile;
  }
  const s=req.cookies.get('mcq_session')?.value;
  if(!s)fail(401,'Sign in to continue');
  const {rows}=await db().query("SELECT u.id,u.email,u.name,u.role,u.goal,to_jsonb(u)->>'phone' AS phone FROM sessions s JOIN users u ON s.user_id=u.id WHERE token_hash=$1 AND expires_at>now() AND NOT u.disabled",[hashToken(s)]);
  if(!rows[0])fail(401,'Session expired');
  return rows[0];
}
function role(u:User,allowed:string[]){if(!allowed.includes(u.role))fail(403,'Not permitted')}
async function body(req:NextRequest){const t=await req.text();if(t.length>2_600_000)fail(413,'Request too large');try{return JSON.parse(t)}catch{fail(400,'Invalid JSON')}}
async function session(u:User,req:NextRequest){
  const s=token();
  await tx(async c=>{const old=req.cookies.get('mcq_session')?.value;if(old)await c.query('DELETE FROM sessions WHERE token_hash=$1',[hashToken(old)]);await c.query("INSERT INTO sessions VALUES($1,$2,now()+interval '7 days')",[hashToken(s),u.id]);});
  const secure=isSecureCookie(appOrigin(req.nextUrl.origin));
  const r=json({user:{id:u.id,name:u.name,email:u.email,role:u.role,goal:u.goal,phone:u.phone??null}});
  r.cookies.set('mcq_session',s,{httpOnly:true,secure,sameSite:'lax',path:'/',maxAge:604800});
  return r;
}
async function limit(key:string){const {rows}=await db().query("INSERT INTO auth_limits VALUES($1,1,now()) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN auth_limits.window_start<now()-interval '15 minutes' THEN 1 ELSE auth_limits.attempts+1 END,window_start=CASE WHEN auth_limits.window_start<now()-interval '15 minutes' THEN now() ELSE auth_limits.window_start END RETURNING attempts",[hashToken(key)]);if(rows[0].attempts>10)fail(429,'Too many attempts. Try again later.')}
async function own(c:PoolClient,id:string,u:string){const {rows}=await c.query('SELECT * FROM attempts WHERE id=$1 AND user_id=$2 FOR UPDATE',[uuid.parse(id),u]);if(!rows[0])fail(404,'Attempt not found');return rows[0]}
async function finalize(c:PoolClient,a:any){if(a.result)return a.result;await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[a.user_id]);const out=grade(a.items,a.answers,a.rule);await c.query('UPDATE attempts SET result=$1,submitted_at=now() WHERE id=$2',[JSON.stringify(out),a.id]);await scheduleRevision(c,a);a.result=out;a.submitted_at=new Date();return out;}
const allowedDemo=()=>demo();
async function entitlement(c:PoolClient,u:string){return (await c.query('SELECT 1 FROM entitlements WHERE user_id=$1 AND starts_at<=now() AND ends_at>now() AND NOT revoked LIMIT 1',[u])).rowCount!==0}
async function insertQuestion(c:PoolClient,q:QuestionInput,u:User,bankId=blueprint.id as string){
  if(q.demo&&!demo())fail(400,'Demo imports disabled');
  const level=q.level??DIFFICULTY_TO_LEVEL[q.difficulty];
  const r=await c.query(
    'INSERT INTO questions(blueprint_id,topic,stem,options,correct,explanation,source,license,difficulty,demo,author_id,fingerprint,question_code,subject,subtopic,question_type,source_item,level) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING id',
    [bankId,q.topic,q.stem,JSON.stringify(q.options),q.correct,q.explanation,q.source,q.license,q.difficulty,q.demo,u.id,hashToken(q.stem.trim().toLowerCase()),q.questionCode??null,q.subject??null,q.subtopic??null,q.questionType??null,q.sourceItem??null,level]
  );
  await c.query("INSERT INTO audit_events(actor_id,action,entity_id) VALUES($1,'draft_created',$2)",[u.id,r.rows[0].id]);
  return r.rows[0].id;
}
async function dispatch(req:NextRequest,p:string[]){
 const path=p.join('/'),method=req.method;
 if(method!=='GET'){const origin=req.headers.get('origin');const expected=appOrigin(req.nextUrl.origin);if(origin!==expected)fail(403,'Origin mismatch');}
 if(path==='health'&&method==='GET'){
   const ready=localDemoAuth()||supabaseConfigured();
   if(!ready||!process.env.DATABASE_URL)return json({status:'unavailable',demo:demo(),auth:localDemoAuth()?'local-demo':'supabase',supabaseConfigured:supabaseConfigured()},503);
   try{
    appOrigin(req.nextUrl.origin);
    const {rows}=await db().query("SELECT EXISTS(SELECT 1 FROM public.course_catalog) AND to_regclass('public.users') IS NOT NULL AND to_regclass('public.attempts') IS NOT NULL AS ready");
    return json({status:rows[0]?.ready?'ok':'unavailable',demo:demo(),auth:localDemoAuth()?'local-demo':'supabase',supabaseConfigured:supabaseConfigured()},rows[0]?.ready?200:503);
   }catch{return json({status:'unavailable'},503)}
 }
 if(path==='auth/status'&&method==='GET')return json({googleEnabled:await isGoogleAuthEnabled()});
 if(path==='auth/session'&&method==='GET'){
   try{
     const u=await user(req);
     return json({authenticated:true,user:{id:u.id,name:u.name,email:u.email,role:u.role,goal:u.goal,phone:u.phone??null}});
   }catch{
     return json({authenticated:false});
   }
 }
 if(path==='auth/google'&&method==='POST'){
   if(!(await isGoogleAuthEnabled()))fail(503,'Google sign-in is not configured yet');
   const b=z.object({next:z.string().max(200).optional()}).parse(await body(req));
   const origin=appOrigin(req.nextUrl.origin);
   const callback=new URL('/auth/callback',origin);
   const {client,apply}=oauthRouteClient(req,origin);
   const {data,error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:callback.toString(),skipBrowserRedirect:true}});
   if(error||!data.url){console.error('Google OAuth start failed:',error?.name??'missing_url');fail(503,'Google sign-in is unavailable. Try email instead.');}
   const response=apply(json({url:data.url}));
   response.cookies.set('mcq_auth_next',safeReturnPath(b.next),{httpOnly:true,secure:isSecureCookie(origin),sameSite:'lax',path:'/auth/callback',maxAge:900});
   return response;
 }
 if(path==='auth/signup'||path==='auth/login'){
  if(method!=='POST')fail(405,'Method not allowed');
  const b=z.object({email:z.string().trim().email().max(254).transform(s=>s.toLowerCase()),password:z.string().min(12).max(128),name:z.string().trim().min(2).max(80).optional(),next:z.string().max(200).optional()}).parse(await body(req));
  await limit('account:'+b.email);
  if(!localDemoAuth()){
    const origin=appOrigin(req.nextUrl.origin);
    const {client,apply}=oauthRouteClient(req,origin);
    if(path==='auth/signup'){
      if(!b.name)fail(400,'Name required');
      const redirect=new URL('/auth/callback',origin);
      const {data,error}=await client.auth.signUp({email:b.email,password:b.password,options:{data:{name:b.name},emailRedirectTo:redirect.toString()}});
      if(error)fail(400,'Registration failed. Try again or sign in.');
      if(!data.session||!data.user?.email_confirmed_at){const response=apply(json({confirmationRequired:true}));response.cookies.set('mcq_auth_next',safeReturnPath(b.next),{httpOnly:true,secure:isSecureCookie(origin),sameSite:'lax',path:'/auth/callback',maxAge:900});return response;}
      let profile;try{profile=await linkedProfile(data.user);}catch(e){if(e instanceof ProfileConflictError)fail(409,e.message);throw e;}if(!profile)fail(403,'Account disabled');return apply(json({user:profile}));
    }
    const {data,error}=await client.auth.signInWithPassword({email:b.email,password:b.password});
    if(error||!data.user||!data.user.email_confirmed_at)fail(401,'Invalid credentials or email not confirmed');
    let profile;try{profile=await linkedProfile(data.user);}catch(e){if(e instanceof ProfileConflictError)fail(409,e.message);throw e;}if(!profile)fail(403,'Account disabled');return apply(json({user:profile}));
  }

  if(path==='auth/signup'){if(!demo())fail(503,'Registration disabled until email verification is configured');if(!b.name)fail(400,'Name required');const r=await db().query("INSERT INTO users(email,name,password_hash) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id,email,name,role,goal,to_jsonb(users)->>'phone' AS phone",[b.email,b.name,hashPassword(b.password)]);if(!r.rows[0])fail(409,'Account already exists');return session(r.rows[0],req);}
  const r=await db().query("SELECT *,to_jsonb(users)->>'phone' AS phone FROM users WHERE email=$1 AND NOT disabled",[b.email]);if(!r.rows[0]||!(typeof r.rows[0].password_hash==='string'&&verifyPassword(b.password,r.rows[0].password_hash)))fail(401,'Invalid email or password');return session(r.rows[0],req);
 }
 if(path==='courses'&&method==='GET')return json({courses:await publicCatalog()});
 if(path==='auth/logout'&&method==='POST'){
  if(!localDemoAuth()){
    const origin=appOrigin(req.nextUrl.origin);
    const {client,apply}=oauthRouteClient(req,origin);
    const {error}=await client.auth.signOut({scope:'local'});
    if(error)fail(503,'Unable to sign out');
    return apply(json({ok:true}));
  }
  const old=req.cookies.get('mcq_session')?.value;
  if(old)await db().query('DELETE FROM sessions WHERE token_hash=$1',[hashToken(old)]);
  const r=json({ok:true});
  r.cookies.delete('mcq_session');
  return r;
 }
 const u=await user(req);
 if(path==='me'&&method==='GET')return json({user:u,demo:demo(),premium:await tx(c=>entitlement(c,u.id))});
 if(path==='me'&&method==='PATCH'){
   const b=profileUpdateSchema.parse(await body(req));
   await db().query('UPDATE users SET name=$1,goal=$2,phone=$3 WHERE id=$4',[b.name,b.goal,b.phone??null,u.id]);
   return json({ok:true,user:{...u,name:b.name,goal:b.goal,phone:b.phone??null}});
 }
 if(path==='study'&&method==='GET'){
   const course=await getCourse(db(),'cee');
   const liveBank=course?await loadLiveQuestionBank(course.id,course.blueprint).catch(()=>null):null;
   const externalCoverage=liveBank?summarizeCoverage(liveBank.items,course!.blueprint).counts.map(c=>({topic:c.topic,count:c.count})):undefined;
   return tx(async c=>json(await studyOverview(c,u.id,demo(),await entitlement(c,u.id),externalCoverage)));
 }
 if(path==='study/settings'&&method==='PATCH'){
  const b=z.object({dailyTarget:z.number().int().min(1).max(40),examDate:z.string().date().nullable()}).parse(await body(req));
  await db().query('INSERT INTO study_settings(user_id,daily_target,exam_date) VALUES($1,$2,$3) ON CONFLICT(user_id) DO UPDATE SET daily_target=excluded.daily_target,exam_date=excluded.exam_date',[u.id,b.dailyTarget,b.examDate]);return json({ok:true});
 }
 if(path==='study/revision'&&method==='GET'){
  const {rows}=await db().query(`SELECT q.id,q.topic,q.stem,r.due_date::text,r.interval_days FROM revision_items r JOIN questions q ON q.id=r.question_id WHERE r.user_id=$1 AND q.status='published' AND q.blueprint_id=$2 AND (NOT q.demo OR $3) ORDER BY r.due_date,q.id LIMIT 200`,[u.id,blueprint.id,demo()]);
  return json({items:rows});
 }
 if(path==='catalog'&&method==='GET'){
  const course=await getCourse(db(),req.nextUrl.searchParams.get('courseId')??'cee');
  if(!course||course.status!=='available')fail(404,'Course not available');
  const liveBank=await loadLiveQuestionBank(course.id,course.blueprint).catch(err=>fail(503,(err as Error).message));
  if(liveBank){
   const {counts,readiness}=summarizeCoverage(liveBank.items,course.blueprint);
   return json({course:publicCourse(course),blueprint:course.blueprint,counts,demo:demo(),source:liveBank.source,sourceLabel:liveBank.sourceLabel,syncedAt:liveBank.syncedAt,warning:liveBank.warning??null,readiness});
  }
  const {rows}=await db().query("SELECT topic,count(*)::int AS count,count(*) FILTER(WHERE NOT demo)::int AS real FROM questions WHERE status='published' AND blueprint_id=$1 AND (NOT demo OR $2) GROUP BY topic",[course.blueprintId,allowedDemo()]);
  const flat=flatten(course.blueprint);
  const byTopic=new Map(rows.map(r=>[r.topic,r]));
  const shortChapters=flat.map(ch=>({id:ch.id,name:ch.name,subject:ch.subject,weight:ch.weight,have:byTopic.get(ch.id)?.real??0})).filter(c=>c.have<c.weight);
  const totalQuestions=rows.reduce((acc,r)=>acc+r.real,0);
  const subjectCounts=course.blueprint.subjects.map(s=>({id:s.id,name:s.name,weight:s.topics.reduce((a,t)=>a+t[2],0),have:s.topics.reduce((a,t)=>a+(byTopic.get(t[0])?.real??0),0)}));
  const exactMockReady=flat.length>0&&shortChapters.length===0;
  return json({course:publicCourse(course),blueprint:course.blueprint,counts:rows,demo:demo(),source:'database',sourceLabel:'Supabase database',syncedAt:new Date().toISOString(),warning:null,readiness:{mockReady:exactMockReady,exactMockReady,totalQuestions,chaptersReady:flat.length-shortChapters.length,totalChapters:flat.length,shortChapters,subjectCounts,usedSubjectFill:false}});
 }
 if(p[0]==='courses'&&p.length===5&&p[4]==='mcqs'&&method==='GET'){
  const course=await getCourse(db(),p[1]);
  const chapter=course?.status==='available'&&flatten(course.blueprint).find(t=>t.subject===p[2]&&t.id===p[3]);
  if(!chapter||!course)fail(404,'Course or chapter not available');
  const page=z.coerce.number().int().min(1).max(100000).default(1).parse(req.nextUrl.searchParams.get('page')??undefined);
  const liveBank=await loadLiveQuestionBank(course.id,course.blueprint).catch(err=>fail(503,(err as Error).message));
  if(liveBank){
   const chapterItems=liveBank.items.filter(q=>q.topic===chapter.id&&(demo()||!q.demo));
   const start=(page-1)*20;
   const rows=chapterItems.slice(start,start+20).map(q=>({id:q.id,stem:q.stem,demo:q.demo,question_code:q.questionCode,level:q.level,subtopic:q.subtopic}));
   return json({questions:rows,total:chapterItems.length,page,pageSize:20,source:liveBank.source});
  }
  const args=[course.blueprintId,chapter.id,demo()];const where="WHERE blueprint_id=$1 AND topic=$2 AND status='published' AND (NOT demo OR $3)";
  const {rows}=await db().query('SELECT id,stem,demo FROM questions '+where+' ORDER BY created_at,id LIMIT 20 OFFSET $4',[...args,(page-1)*20]);const total=(await db().query('SELECT count(*)::int total FROM questions '+where,args)).rows[0].total;
  return json({questions:rows,total,page,pageSize:20,source:'database'});
 }
 if(path==='attempts'&&method==='GET'){const {rows}=await db().query('SELECT a.id,a.mode,a.started_at,a.expires_at,a.submitted_at,a.result,jsonb_array_length(a.items) AS count,c.id AS course_id,c.short_name AS course_name FROM attempts a LEFT JOIN course_catalog c ON c.blueprint_id=a.blueprint_id WHERE a.user_id=$1 ORDER BY a.started_at DESC LIMIT 100',[u.id]);return json({attempts:rows});}
 if(path==='attempts'&&method==='POST'){
  const b=z.object({mode:z.enum(['practice','mock','sample']),topic:z.string().optional(),subject:z.string().optional(),count:z.number().int().min(1).max(40).default(10),revision:z.boolean().default(false),courseId:z.string().default('cee'),questionId:uuid.optional(),requestKey:uuid}).parse(await body(req));
  return tx(async c=>{
   await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[u.id]);
   const prev=await c.query('SELECT id FROM attempts WHERE user_id=$1 AND request_key=$2',[u.id,b.requestKey]);if(prev.rows[0])return json({id:prev.rows[0].id});
   const course=await getCourse(c,b.courseId,true);if(!course||course.status!=='available')fail(404,'Course not available');
   const config=course.blueprint,topicMap=flatten(config);
   if(b.questionId&&(b.mode!=='practice'||b.count!==1||b.revision||!topicMap.some(t=>t.id===b.topic&&t.subject===b.subject)))fail(400,'Select one question from a valid chapter');
   const premium=await entitlement(c,u.id);
   if(b.mode==='mock'&&!premium)fail(403,'Full mocks require an active entitlement');
   if(b.mode==='sample'&&(!demo()||b.courseId!=='cee'))fail(403,'Demo sample disabled');
   if(b.revision&&b.mode!=='practice')fail(400,'Revision must be practice');
   if(b.topic&&!topicMap.some(t=>t.id===b.topic))fail(400,'Unknown topic');
   if(b.subject&&!config.subjects.some(s=>s.id===b.subject))fail(400,'Unknown subject');

   const liveBank=b.revision?null:await loadLiveQuestionBank(course.id,config).catch(err=>fail(503,(err as Error).message));
   let items:Item[];
   if(liveBank){
    if(b.mode==='mock'){
     try{
      const picked=selectMockFlexible(liveBank.items.filter(q=>!q.demo),config);
      items=picked.items.map(({id,topic,subject,stem,options,correct,explanation,source,demo})=>({id,topic,subject,stem,options,correct,explanation,source,demo}));
     }catch(e){fail(409,(e as Error).message)}
    } else {
     const count=b.mode==='sample'?10:b.count;
     const picked=selectPracticeItems(liveBank.items,{subject:b.subject,topic:b.topic,count,questionId:b.questionId,includeDemo:demo()||b.mode==='sample'});
     if(picked.length<count)fail(409,'Not enough questions in this selection ('+picked.length+' available)');
     if(!premium&&count>10)fail(403,'Free practice is limited to 10 questions per day');
     if(!premium){const used=await c.query("SELECT coalesce(sum(jsonb_array_length(items)),0)::int AS n FROM attempts WHERE user_id=$1 AND (started_at AT TIME ZONE 'Asia/Kathmandu')::date=(now() AT TIME ZONE 'Asia/Kathmandu')::date AND mode!='mock'",[u.id]);if(used.rows[0].n+count>10)fail(403,'Daily free allowance reached');}
     items=picked.map(({id,topic,subject,stem,options,correct,explanation,source,demo})=>({id,topic,subject,stem,options,correct,explanation,source,demo}));
    }
   } else {
    const weights=topicMap.map(({id,weight})=>({id,weight}));
    const selectedTopics=topicMap.filter(t=>(!b.topic||t.id===b.topic)&&(!b.subject||t.subject===b.subject)).map(t=>t.id);
    const selectColumns='q.id,q.topic,q.stem,q.options,q.correct,q.explanation,q.source,q.demo';
    const {rows}=b.mode==='mock'
     ?await c.query(`SELECT item.* FROM jsonb_to_recordset($2::jsonb) w(id text,weight int) CROSS JOIN LATERAL (SELECT ${selectColumns} FROM questions q WHERE q.blueprint_id=$1 AND q.topic=w.id AND q.status='published' AND NOT q.demo ORDER BY random() LIMIT w.weight) item`,[course.blueprintId,JSON.stringify(weights)])
     :await c.query(`SELECT ${selectColumns} FROM questions q LEFT JOIN revision_items r ON r.question_id=q.id AND r.user_id=$5 WHERE q.blueprint_id=$1 AND q.status='published' AND (NOT q.demo OR $2) AND q.topic=ANY($3::text[]) AND (NOT $4::boolean OR q.demo) AND (NOT $6::boolean OR r.due_date<=(now() AT TIME ZONE 'Asia/Kathmandu')::date) AND ($8::uuid IS NULL OR q.id=$8::uuid) ORDER BY CASE WHEN $6 THEN r.due_date END NULLS LAST,random() LIMIT $7`,[course.blueprintId,demo(),selectedTopics,b.mode==='sample',u.id,b.revision,b.mode==='sample'?10:b.count,b.questionId??null]);
    const bank:Item[]=rows.map(r=>({...r,subject:topicMap.find(t=>t.id===r.topic)?.subject??'unknown'}));
    if(b.mode==='mock'){try{items=selectMock(bank,weights)}catch(e){fail(409,(e as Error).message)}}
    else {const count=b.mode==='sample'?10:b.count;if(bank.length<count)fail(409,'Not enough published questions for this selection');if(!premium&&count>10)fail(403,'Free practice is limited to 10 questions per day');if(!premium){const used=await c.query("SELECT coalesce(sum(jsonb_array_length(items)),0)::int AS n FROM attempts WHERE user_id=$1 AND (started_at AT TIME ZONE 'Asia/Kathmandu')::date=(now() AT TIME ZONE 'Asia/Kathmandu')::date AND mode!='mock'",[u.id]);if(used.rows[0].n+count>10)fail(403,'Daily free allowance reached');}items=bank.slice(0,count);}
   }
   const seconds=b.mode==='mock'?config.durationSeconds:b.mode==='sample'?600:null;
   const rule:Rule={correct:config.correct,incorrect:config.incorrect,unanswered:config.unanswered};
   const revision=(await c.query("SELECT id FROM blueprint_revisions WHERE course_id=$1 AND revision=$2",[course.id,course.revision])).rows[0];if(!revision)fail(503,"Published blueprint missing");
   const r=await c.query("INSERT INTO attempts(user_id,blueprint_id,mode,request_key,expires_at,items,rule,blueprint_revision_id) VALUES($1,$2,$3,$4,CASE WHEN $5::int IS NULL THEN NULL ELSE now()+make_interval(secs=>$5::int) END,$6,$7,$8) RETURNING id",[u.id,course.blueprintId,b.mode,b.requestKey,seconds,JSON.stringify(items),JSON.stringify(rule),revision.id]);
   return json({id:r.rows[0].id},201);
  });
 }
 if(p[0]==='attempts'&&p[1])return tx(async c=>{
  const a=await own(c,p[1],u.id);
  if(!a.submitted_at&&expired(a.expires_at?new Date(a.expires_at).toISOString():null))await finalize(c,a);
  if(method==='GET'&&p.length===2)return json({id:a.id,mode:a.mode,expiresAt:a.expires_at,serverNow:new Date().toISOString(),submitted:!!a.submitted_at,items:publicItems(a.items),answers:a.answers});
  if(method==='PUT'&&p[2]==='answers'&&p[3]){
   if(a.submitted_at)fail(409,'Attempt finalized');if(!a.items.some((i:Item)=>i.id===p[3]))fail(404,'Question not found');
   const b=z.object({selected:z.number().int().min(0).max(3).nullable(),flagged:z.boolean(),version:z.number().int().min(0)}).parse(await body(req));const last:Answer|undefined=a.answers[p[3]];if((last?.version??0)!==b.version)fail(409,'Answer changed in another tab; refresh');
   const answer={...b,version:b.version+1};a.answers[p[3]]=answer;await c.query('UPDATE attempts SET answers=$1 WHERE id=$2',[JSON.stringify(a.answers),a.id]);return json({answer});
  }
  if(method==='POST'&&p[2]==='submit')return json({result:await finalize(c,a)});
  if(method==='GET'&&p[2]==='results'){if(!a.submitted_at)fail(409,'Submit first');return json({result:a.result,items:a.items,answers:a.answers,mode:a.mode});}
  fail(404,'Unknown attempt operation');
 });
 if(path==='bookmarks'&&method==='GET'){const {rows}=await db().query("SELECT q.id,q.stem,q.topic FROM bookmarks b JOIN questions q ON q.id=b.question_id WHERE b.user_id=$1 AND q.status='published' AND (NOT q.demo OR $2)",[u.id,demo()]);return json({bookmarks:rows})}
 if(p[0]==='bookmarks'&&p[1]&&['POST','DELETE'].includes(method)){const id=uuid.parse(p[1]);if(method==='POST')await db().query("INSERT INTO bookmarks(user_id,question_id) SELECT $1,id FROM questions WHERE id=$2 AND status='published' AND (NOT demo OR $3) ON CONFLICT DO NOTHING",[u.id,id,demo()]);else await db().query('DELETE FROM bookmarks WHERE user_id=$1 AND question_id=$2',[u.id,id]);return json({ok:true})}
 if(path==='mistakes'&&method==='GET'){const {rows}=await db().query("SELECT items,answers FROM attempts WHERE user_id=$1 AND submitted_at IS NOT NULL ORDER BY submitted_at DESC LIMIT 100",[u.id]);const seen=new Set<string>();const mistakes=[];for(const a of rows)for(const i of a.items as Item[]){if(seen.has(i.id))continue;seen.add(i.id);const selected=a.answers[i.id]?.selected;if(selected!=null&&selected!==i.correct)mistakes.push({id:i.id,stem:i.stem,topic:i.topic,options:i.options,correct:i.correct,explanation:i.explanation,selected});}return json({mistakes})}
 if(path==='reports'&&method==='POST'){const b=z.object({questionId:uuid,reason:z.string().trim().min(5).max(1000)}).parse(await body(req));await db().query("INSERT INTO reports(user_id,question_id,reason) SELECT $1,id,$3 FROM questions WHERE id=$2 AND (NOT demo OR $4) AND (status='published' OR EXISTS(SELECT 1 FROM attempts WHERE user_id=$1 AND submitted_at IS NOT NULL AND items @> $5::jsonb))",[u.id,b.questionId,b.reason,demo(),JSON.stringify([{id:b.questionId}])]);return json({ok:true})}
 if(p[0]==='admin'){
  role(u,['admin','editor','reviewer']);
  if(path==='admin/courses'&&method==='GET')return json({courses:await listCourses()});
  if(path==='admin/courses'&&method==='POST'){
   role(u,['admin']);const b=createCourseSchema.parse(await body(req));return tx(async c=>{const bankId='course:'+b.id,config=blankBlueprint(bankId,b.name);await c.query('INSERT INTO blueprints(id,config) VALUES($1,$2)',[bankId,JSON.stringify(config)]);await c.query('INSERT INTO course_catalog(id,name,short_name,category,description,blueprint_id,draft_config) VALUES($1,$2,$3,$4,$5,$6,$7)',[b.id,b.name,b.shortName,b.category,b.description,bankId,JSON.stringify(config)]);return json({course:await getCourse(c,b.id)},201)});
  }
  if(p[1]==='courses'&&p[2]){
   if(method==='GET'&&p.length===3){const course=await getCourse(db(),p[2]);if(!course)fail(404,'Course not found');return json({course});}
   role(u,['admin']);return tx(async c=>{const course=await getCourse(c,p[2],true);if(!course)fail(404,'Course not found');
    if(method==='PATCH'&&p.length===3){const b=metadataSchema.parse(await body(req));await c.query('UPDATE course_catalog SET name=$1,short_name=$2,category=$3,description=$4,updated_at=now() WHERE id=$5',[b.name,b.shortName,b.category,b.description,course.id]);}
    else if(method==='PUT'&&p[3]==='structure'){const b=structureSchema.parse(await body(req));if(!preservesPublished(course.draft,b))fail(409,'Existing subject and chapter IDs cannot be removed or moved');await c.query('UPDATE course_catalog SET draft_config=$1,updated_at=now() WHERE id=$2',[JSON.stringify({...b,id:course.blueprintId,name:course.name,version:'Draft'}),course.id]);}
    else if(method==='POST'&&p[3]==='publish'){const b=z.object({launch:z.boolean()}).parse(await body(req)),config=structureSchema.parse(course.draft),issues=publishIssues(config);if(issues.length)fail(400,issues.join(' '));if(!preservesPublished(course.blueprint,config))fail(409,'Published chapters cannot be removed');const revision=course.revision+1,published={...config,id:course.blueprintId,name:course.name,version:'Revision '+revision};await c.query('INSERT INTO blueprint_revisions(course_id,revision,config,actor_id) VALUES($1,$2,$3,$4)',[course.id,revision,JSON.stringify(published),u.id]);await c.query('UPDATE blueprints SET config=$1 WHERE id=$2',[JSON.stringify(published),course.blueprintId]);await c.query("UPDATE course_catalog SET revision=$1,status=CASE WHEN $2 THEN 'available' ELSE status END,updated_at=now() WHERE id=$3",[revision,b.launch,course.id]);}
    else fail(404,'Unknown course operation');return json({course:await getCourse(c,course.id)});
   });
  }
  if(path==='admin/dataset/cee'&&method==='GET'){
   role(u,['admin','editor','reviewer']);
   const q=req.nextUrl.searchParams.get('q')??'';
   const subject=req.nextUrl.searchParams.get('subject')??'';
   const level=req.nextUrl.searchParams.get('level')??'';
   const topic=req.nextUrl.searchParams.get('topic')??'';
   const page=z.coerce.number().int().min(1).max(1000).default(1).parse(req.nextUrl.searchParams.get('page')??undefined);
   const pageSize=z.coerce.number().int().min(5).max(50).default(15).parse(req.nextUrl.searchParams.get('pageSize')??undefined);
   try{return json(filterCeeDataset({q,subject,topic,level,page,pageSize}))}catch(e){fail(500,'Dataset unavailable: '+(e as Error).message)}
  }
  if(path==='admin/dataset/cee'&&method==='POST'){
   role(u,['admin','editor']);
   const b=z.object({courseId:slug.default('cee'),subject:z.string().max(40).optional(),level:z.string().max(40).optional(),demo:z.boolean().default(false),license:z.string().trim().min(3).max(500).default('Original / PEA-CEE-1000 editorial set')}).parse(await body(req));
   if(b.demo&&!demo())fail(400,'Demo imports disabled');
   const course=await getCourse(db(),b.courseId);if(!course)fail(404,'Course not found');
   const {rows}=loadCeeDataset();
   const selected=rows.filter(r=>(!b.subject||b.subject==='all'||r.subject.toLowerCase()===b.subject.toLowerCase())&&(!b.level||b.level==='all'||r.level.toLowerCase()===b.level.toLowerCase()));
   if(!selected.length)fail(400,'No dataset questions match your selection');
   return tx(async c=>{
     let imported=0;
     for(const q of selected){
       const r=await c.query(
         'INSERT INTO questions(blueprint_id,topic,stem,options,correct,explanation,source,license,difficulty,demo,author_id,fingerprint,question_code,subject,subtopic,question_type,source_item,level) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) ON CONFLICT DO NOTHING RETURNING id',
         [course.blueprintId,q.topic,q.stem,JSON.stringify(q.options),q.correct,q.explanation,q.source,b.license,q.difficulty,b.demo,u.id,hashToken(q.stem.trim().toLowerCase()),q.questionCode||null,q.subject||null,q.subtopic||null,q.questionType||null,q.sourceItem||null,q.level]
       );
       if(r.rowCount){imported++;await c.query("INSERT INTO audit_events(actor_id,action,entity_id) VALUES($1,'dataset_draft_created',$2)",[u.id,r.rows[0].id]);}
     }
     await c.query('INSERT INTO sheet_imports(actor_id,range_name,imported,skipped,course_id,topic) VALUES($1,$2,$3,$4,$5,$6)',[u.id,'PEA-CEE-1000',imported,selected.length-imported,b.courseId,b.subject&&b.subject!=='all'?b.subject:null]);
     return json({imported,skipped:selected.length-imported,total:selected.length},201);
   });
  }
  if(path==='admin/sheets/status'&&method==='GET'){
   role(u,['admin','editor','reviewer']);
   return json(sheetSourceStatus());
  }
  if(path==='admin/sheets/refresh'&&method==='POST'){
   role(u,['admin','editor']);
   invalidateSheetBankCache();
   const course=await getCourse(db(),'cee');
   if(!course)fail(404,'Course not found');
   try{
    const liveBank=await loadLiveQuestionBank(course.id,course.blueprint,{forceRefresh:true});
    if(!liveBank)return json({refreshed:false,source:'database',count:0});
    const {readiness}=summarizeCoverage(liveBank.items,course.blueprint);
    return json({refreshed:true,source:liveBank.source,sourceLabel:liveBank.sourceLabel,count:liveBank.items.length,syncedAt:liveBank.syncedAt,warning:liveBank.warning??null,readiness});
   }catch(e){fail(503,(e as Error).message)}
  }
  if(path==='admin/sheets'&&method==='GET'){role(u,['admin','editor']);const {configured,range,id}=sheetSettings(),courseId=req.nextUrl.searchParams.get('courseId')??'cee',topic=req.nextUrl.searchParams.get('topic')??'';const source=(await db().query('SELECT spreadsheet_id AS id,range_name AS range FROM chapter_sheet_sources WHERE course_id=$1 AND topic=$2',[courseId,topic])).rows[0];const imports=(await db().query("SELECT range_name,imported,skipped,created_at FROM sheet_imports WHERE course_id=$1 OR (course_id IS NULL AND $1='cee') ORDER BY created_at DESC LIMIT 10",[courseId])).rows;return json({configured,range:source?.range??range,id:source?.id??id,imports,liveStatus:sheetSourceStatus()});}
  if(path==='admin/sheets/source'&&method==='PUT'){role(u,['admin','editor']);const b=z.object({courseId:slug,topic:slug,id:z.string(),range:z.string()}).parse(await body(req));if(!validSource(b.id,b.range))fail(400,'Enter a spreadsheet ID and bounded range like Questions!A1:O1001');return tx(async c=>{const course=await getCourse(c,b.courseId,true);if(!course||!flatten(course.draft).some(t=>t.id===b.topic))fail(404,'Chapter not found');await c.query('INSERT INTO chapter_sheet_sources(course_id,topic,spreadsheet_id,range_name) VALUES($1,$2,$3,$4) ON CONFLICT(course_id,topic) DO UPDATE SET spreadsheet_id=excluded.spreadsheet_id,range_name=excluded.range_name,updated_at=now()',[b.courseId,b.topic,b.id,b.range]);return json({ok:true})});}
  if(path==='admin/sheets'&&method==='POST'){
   role(u,['admin','editor']);const b=z.object({courseId:slug.default('cee'),topic:slug,license:z.string().trim().min(3).max(500),demo:z.boolean(),preview:z.boolean(),hash:z.string().optional(),id:z.string().optional(),range:z.string().optional(),strictChapter:z.boolean().default(true)}).parse(await body(req));
   const course=await getCourse(db(),b.courseId);if(!course||!flatten(course.draft).some(t=>t.id===b.topic))fail(404,'Chapter not found');if(b.demo&&!demo())fail(400,'Demo imports disabled');
   const saved=(await db().query('SELECT spreadsheet_id AS id,range_name AS range FROM chapter_sheet_sources WHERE course_id=$1 AND topic=$2',[b.courseId,b.topic])).rows[0];
   if((b.id!==undefined||b.range!==undefined)&&(!b.id||!b.range||!validSource(b.id,b.range)))fail(400,'Enter a valid spreadsheet ID and bounded range');let fetched:Awaited<ReturnType<typeof readSheet>>;try{fetched=await readSheet({...b,strictChapter:b.strictChapter},b.id&&b.range?{id:b.id,range:b.range}:saved)}catch(e){fail(400,(e as Error).message)}
   const {rows,range}=fetched,hash=hashToken(b.courseId+':'+b.topic+':'+fetched.hash);
   if(b.preview)return json({count:rows.length,hash,preview:rows.slice(0,5).map(r=>r.question),missingExplanations:rows.filter(r=>r.question.explanation===PENDING_EXPLANATION).length});
   if(b.hash!==hash)fail(409,'Sheet or destination changed after preview. Preview again.');
   return tx(async c=>{let imported=0;for(const {question:q,key} of rows){const level=q.level??DIFFICULTY_TO_LEVEL[q.difficulty];const r=await c.query('INSERT INTO questions(blueprint_id,topic,stem,options,correct,explanation,source,license,difficulty,demo,author_id,fingerprint,sheet_source_key,question_code,subject,subtopic,question_type,source_item,level) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) ON CONFLICT DO NOTHING RETURNING id',[course.blueprintId,q.topic,q.stem,JSON.stringify(q.options),q.correct,q.explanation,q.source,q.license,q.difficulty,q.demo,u.id,hashToken(q.stem.trim().toLowerCase()),key,q.questionCode??null,q.subject??null,q.subtopic??null,q.questionType??null,q.sourceItem??null,level]);if(r.rowCount){imported++;await c.query("INSERT INTO audit_events(actor_id,action,entity_id) VALUES($1,'sheet_draft_created',$2)",[u.id,r.rows[0].id]);}}
    await c.query('INSERT INTO sheet_imports(actor_id,range_name,imported,skipped,course_id,topic) VALUES($1,$2,$3,$4,$5,$6)',[u.id,range,imported,rows.length-imported,b.courseId,b.topic]);return json({imported,skipped:rows.length-imported},201);
   });
  }
  if(path==='admin/questions'&&method==='GET'){
   const filters=z.object({
     q:z.string().max(200).default(''),
     status:z.enum(['all','draft','in_review','approved','published','retired']).default('all'),
     level:z.enum(['all','Basic','Standard','Advanced','easy','medium','hard']).default('all'),
     subject:z.string().max(60).default(''),
     page:z.coerce.number().int().min(1).max(100000).default(1)
   }).parse(Object.fromEntries(req.nextUrl.searchParams));
   const course=await getCourse(db(),req.nextUrl.searchParams.get('courseId')??'cee');if(!course)fail(404,'Course not found');
   const topic=req.nextUrl.searchParams.get('topic')??'';
   const diffFilter=filters.level==='Basic'?'easy':filters.level==='Standard'?'medium':filters.level==='Advanced'?'hard':filters.level;
   const where="WHERE ($1='all' OR status=$1) AND ($2='' OR strpos(lower(stem),lower($2))>0 OR strpos(lower(coalesce(to_jsonb(questions)->>'question_code','')),lower($2))>0 OR strpos(lower(coalesce(to_jsonb(questions)->>'subtopic','')),lower($2))>0) AND blueprint_id=$4 AND ($5='' OR topic=$5) AND ($6='all' OR difficulty=$6) AND ($7='' OR lower(coalesce(to_jsonb(questions)->>'subject',''))=lower($7))";
   const {rows}=await db().query("SELECT id,topic,stem,options,correct,explanation,source,license,difficulty,demo,status,author_id,reviewer_id,to_jsonb(questions)->>'question_code' AS question_code,to_jsonb(questions)->>'subject' AS subject,to_jsonb(questions)->>'subtopic' AS subtopic,to_jsonb(questions)->>'question_type' AS question_type,to_jsonb(questions)->>'source_item' AS source_item,coalesce(to_jsonb(questions)->>'level',CASE difficulty WHEN 'easy' THEN 'Basic' WHEN 'hard' THEN 'Advanced' ELSE 'Standard' END) AS level FROM questions "+where+' ORDER BY created_at DESC,id DESC LIMIT 50 OFFSET $3',[filters.status,filters.q,(filters.page-1)*50,course.blueprintId,topic,diffFilter,filters.subject]);
   const total=(await db().query('SELECT count(*)::int n FROM questions '+where.replaceAll('$4','$3').replaceAll('$5','$4').replaceAll('$6','$5').replaceAll('$7','$6'),[filters.status,filters.q,course.blueprintId,topic,diffFilter,filters.subject])).rows[0].n;
   return json({questions:rows,total,page:filters.page,pageSize:50});
  }
  if(path==='admin/questions'&&method==='POST'){role(u,['admin','editor']);const raw=await body(req),q=questionSchema.parse(raw);return tx(async c=>{const course=await getCourse(c,raw.courseId??'cee');if(!course||!flatten(course.draft).some(t=>t.id===q.topic))fail(400,'Unknown chapter');return json({id:await insertQuestion(c,q,u,course.blueprintId)},201)});}
  if(path==='admin/import'&&method==='POST'){role(u,['admin','editor']);const b=z.object({csv:z.string().max(2_500_000),preview:z.boolean().default(true),courseId:slug.default('cee')}).parse(await body(req));const course=await getCourse(db(),b.courseId);if(!course)fail(404,'Course not found');let rows:QuestionInput[];try{rows=parseImport(b.csv,flatten(course.draft).map(t=>t.id),{demo:false})}catch(e){fail(400,(e as Error).message)}if(b.preview)return json({count:rows.length,preview:rows.slice(0,5)});return tx(async c=>{for(const q of rows)await insertQuestion(c,q,u,course.blueprintId);return json({count:rows.length},201)});}
  if(p[1]==='questions'&&p[2]&&method==='PATCH'){role(u,['admin','editor']);const id=uuid.parse(p[2]);const q=questionSchema.parse(await body(req));if(q.demo&&!demo())fail(400,'Demo content disabled');const level=q.level??DIFFICULTY_TO_LEVEL[q.difficulty];return tx(async c=>{const bank=(await c.query('SELECT c.draft_config FROM course_catalog c JOIN questions q ON q.blueprint_id=c.blueprint_id WHERE q.id=$1',[id])).rows[0];if(!bank||!flatten(bank.draft_config).some(t=>t.id===q.topic))fail(400,'Unknown chapter');const r=await c.query("UPDATE questions SET topic=$1,stem=$2,options=$3,correct=$4,explanation=$5,source=$6,license=$7,difficulty=$8,demo=$9,fingerprint=$10,question_code=$14,subject=$15,subtopic=$16,level=$17 WHERE id=$11 AND status='draft' AND (author_id=$12 OR $13='admin') RETURNING id",[q.topic,q.stem,JSON.stringify(q.options),q.correct,q.explanation,q.source,q.license,q.difficulty,q.demo,hashToken(q.stem.trim().toLowerCase()),id,u.id,u.role,q.questionCode??null,q.subject??null,q.subtopic??null,level]);if(!r.rowCount)fail(409,'Only owned drafts may be edited');await c.query("INSERT INTO audit_events(actor_id,action,entity_id) VALUES($1,'draft_updated',$2)",[u.id,id]);return json({ok:true})});}
  if(p[1]==='questions'&&p[2]&&p[3]==='transition'&&method==='POST'){
   const id=uuid.parse(p[2]);const b=z.object({action:z.enum(['review','approve','reject','publish','retire'])}).parse(await body(req));
   return tx(async c=>{const q=(await c.query('SELECT * FROM questions WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!q)fail(404,'Question not found');const transitions={review:['draft','in_review',['admin','editor']],approve:['in_review','approved',['admin','reviewer']],reject:['in_review','draft',['admin','reviewer']],publish:['approved','published',['admin']],retire:['published','retired',['admin']]} as const;const [from,to,roles]=transitions[b.action];role(u,[...roles]);if(q.status!==from)fail(409,'Invalid editorial transition');if(b.action==='review'&&q.explanation===PENDING_EXPLANATION)fail(409,'Add an explanation before submitting for review');if(b.action==='review'&&q.author_id!==u.id&&u.role!=='admin')fail(403,'Only author can submit');if(['approve','reject'].includes(b.action)&&q.author_id===u.id)fail(403,'Independent reviewer required');if(b.action==='publish'&&!q.reviewer_id)fail(409,'Independent review required');await c.query('UPDATE questions SET status=$1,reviewer_id=CASE WHEN $1=\'approved\' THEN $2::uuid ELSE reviewer_id END WHERE id=$3',[to,u.id,id]);await c.query('INSERT INTO audit_events(actor_id,action,entity_id) VALUES($1,$2,$3)',[u.id,b.action,id]);return json({ok:true})});
  }
  if(path==='admin/overview'&&method==='GET'){
   const counts=(await db().query('SELECT status,count(*)::int AS count FROM questions GROUP BY status')).rows;
   const reports=(await db().query('SELECT id,question_id,reason,status FROM reports ORDER BY created_at DESC LIMIT 100')).rows;
   const ready=(await db().query("SELECT topic,count(*)::int AS count FROM questions WHERE status='published' AND blueprint_id=$1 AND NOT demo GROUP BY topic",[blueprint.id])).rows;
   const byDifficulty=(await db().query('SELECT difficulty,count(*)::int AS count FROM questions GROUP BY difficulty')).rows;
   const byTopic=(await db().query('SELECT topic,count(*)::int AS count FROM questions WHERE blueprint_id=$1 GROUP BY topic',[blueprint.id])).rows;
   const recentImports=(await db().query('SELECT range_name,imported,skipped,created_at FROM sheet_imports ORDER BY created_at DESC LIMIT 5')).rows;
   const learners=(await db().query("SELECT count(*)::int count FROM users WHERE role='student' AND NOT disabled")).rows[0].count;
   let dataset=null;try{dataset=getCeeDatasetStats()}catch{}
   let liveBank=null;
   try{
    const cee=await getCourse(db(),'cee');
    if(cee){
     const bank=await loadLiveQuestionBank(cee.id,cee.blueprint);
     if(bank){
      const {readiness}=summarizeCoverage(bank.items,cee.blueprint);
      liveBank={source:bank.source,sourceLabel:bank.sourceLabel,syncedAt:bank.syncedAt,warning:bank.warning??null,readiness};
     }
    }
   }catch(e){liveBank={source:'google-sheet',sourceLabel:'Google Sheet (error)',syncedAt:null,warning:(e as Error).message,readiness:null};}
   return json({counts,reports,ready,byDifficulty,byTopic,recentImports,learners,dataset,liveBank,sheetStatus:sheetSourceStatus(),updatedAt:new Date().toISOString()});
  }
  if(path==='admin/entitlements'&&method==='POST'){role(u,['admin']);const b=z.object({email:z.string().email().transform(s=>s.toLowerCase()),days:z.number().int().min(1).max(365)}).parse(await body(req));return tx(async c=>{const r=await c.query("INSERT INTO entitlements(user_id,ends_at) SELECT id,now()+make_interval(days=>$2::int) FROM users WHERE email=$1 RETURNING id",[b.email,b.days]);if(!r.rowCount)fail(404,'User not found');await c.query("INSERT INTO audit_events(actor_id,action,entity_id) VALUES($1,'manual_entitlement',$2)",[u.id,r.rows[0].id]);return json({ok:true})})}
 }
 fail(404,'Route not found');
}
async function handle(req:NextRequest,{params}:{params:Promise<{path?:string[]}>}){try{return await dispatch(req,(await params).path??[])}catch(e){if(e instanceof Fault)return json({error:e.message},e.status);if(e instanceof ZodError)return json({error:e.issues.map(i=>i.path.join('.')+': '+i.message).join('; ')},400);if((e as {code?:string}).code==='23505')return json({error:'Duplicate record or question; import rolled back'},409);console.error('API failure',e instanceof Error?e.name:'unknown');return json({error:'Service unavailable. Check database configuration.'},503)}}
export const GET=handle;export const POST=handle;export const PATCH=handle;export const PUT=handle;export const DELETE=handle;
