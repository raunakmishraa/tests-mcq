// Run against an isolated DEMO_MODE database only, after db:setup.
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {topics} from '../lib/blueprint.ts';
const base=process.env.APP_ORIGIN||'http://127.0.0.1:3000';
if(process.env.DEMO_MODE!=='true'||!process.env.DATABASE_URL)throw Error('Isolated demo DB required');
const db=new pg.Pool({connectionString:process.env.DATABASE_URL});
const email='student-'+randomUUID()+'@example.test', email2='student-'+randomUUID()+'@example.test';
const password='integration-test-pass';
let checks=0;
async function request(path,method='GET',body,session,expected=200,origin=base){
 const res=await fetch(base+'/api/v1/'+path,{method,headers:{'content-type':'application/json',origin,...(session?{cookie:session}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await res.json();assert.equal(res.status,expected,JSON.stringify({path,data}));checks++;return {data,cookie:res.headers.get('set-cookie')?.split(';')[0]};
}
try{
 let h=await request('health');assert.equal(h.data.demo,true);
 await request('me','GET',undefined,undefined,401);
 const s=(await request('auth/signup','POST',{email,name:'Test Student',password})).cookie;
 const other=(await request('auth/signup','POST',{email:email2,name:'Other Student',password})).cookie;
 const admin=(await request('auth/login','POST',{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD})).cookie;
 const reviewer=(await request('auth/login','POST',{email:process.env.REVIEWER_EMAIL,password:process.env.REVIEWER_PASSWORD})).cookie;
 if(process.env.EDITOR_EMAIL && process.env.EDITOR_PASSWORD){
  const editor=(await request('auth/login','POST',{email:process.env.EDITOR_EMAIL,password:process.env.EDITOR_PASSWORD})).cookie;
  assert.equal((await request('me','GET',undefined,editor)).data.user.role,'editor');
  await request('admin/questions','GET',undefined,editor);
  await request('admin/sheets','GET',undefined,editor);
  await request('admin/entitlements','POST',{email,days:30},editor,403);
  await request('admin/courses','POST',{id:'forbidden-course',name:'Forbidden',shortName:'Forbidden',category:'Engineering',description:'Forbidden role control.'},editor,403);
 }
 await request('admin/sheets','GET',undefined,reviewer,403);

 await request('me','PATCH',{name:'Test Student',goal:'MBBS'},s);
 await request('admin/questions','GET',undefined,s,403);
 await request('admin/sheets','GET',undefined,s,403);
 const initial=(await request('study','GET',undefined,s)).data;
 assert.equal(initial.completed,0);assert.equal(initial.remaining,10);
 await request('study/settings','PATCH',{dailyTarget:5,examDate:'2027-08-01'},s);
 assert.equal((await request('study','GET',undefined,s)).data.settings.daily_target,5);
 assert.equal((await request('study','GET',undefined,other)).data.settings.daily_target,10);
 const source=(await request('admin/sheets','GET',undefined,admin)).data;assert.equal(source.configured,false);
 const rls=await db.query("SELECT relrowsecurity FROM pg_class WHERE oid='public.questions'::regclass");assert.equal(rls.rows[0].relrowsecurity,true);
 const denied=await db.query("SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') AND has_table_privilege(rolname,'public.questions','SELECT')");assert.equal(denied.rows.length,0);

 await request('attempts','POST',{mode:'practice',count:1,requestKey:randomUUID()},s,403,'https://untrusted.example');
 const key=randomUUID();const a=(await request('attempts','POST',{mode:'practice',count:2,requestKey:key},s,201)).data.id;
 assert.equal((await request('attempts','POST',{mode:'practice',count:2,requestKey:key},s)).data.id,a);
 await request('attempts/'+a,'GET',undefined,other,404);
 await request('attempts/'+a+'/results','GET',undefined,s,409);
 const player=(await request('attempts/'+a,'GET',undefined,s)).data;
 assert.equal(player.items.length,2);assert.ok(player.items.every(i=>!('correct' in i)&&!('explanation' in i)));
 const first=player.items[0].id;
 await request('attempts/'+a+'/answers/'+first,'PUT',{selected:0,flagged:true,version:0},s);
 await request('attempts/'+a+'/answers/'+first,'PUT',{selected:1,flagged:false,version:0},s,409);
 const score=(await request('attempts/'+a+'/submit','POST',undefined,s)).data.result;
 const again=(await request('attempts/'+a+'/submit','POST',undefined,s)).data.result;assert.deepEqual(score,again);
 await request('attempts/'+a+'/answers/'+first,'PUT',{selected:0,flagged:false,version:1},s,409);
 const review=(await request('attempts/'+a+'/results','GET',undefined,s)).data;assert.equal(review.items.length,2);assert.ok('correct' in review.items[0]);assert.equal(score.unanswered,1);
 const study=(await request('study','GET',undefined,s)).data;
 assert.equal(study.completed,1);assert.equal(study.remaining,8);assert.equal(study.stats.reduce((n,t)=>n+t.correct+t.incorrect,0),1);
 const paged=(await request('attempts?kind=completed&pageSize=1&page=1','GET',undefined,s)).data;assert.equal(paged.total,1);assert.equal(paged.attempts[0].id,a);
 const fresh=(await request('attempts/'+a+'/retake','POST',{requestKey:randomUUID()},s,201)).data.id;
 const replay=(await request('attempts/'+fresh,'GET',undefined,s)).data;
 assert.equal(replay.items.length,2);
 assert.equal(replay.items[0].id,first);
 assert.equal(Object.keys(replay.answers).length,0);
 assert.ok(Math.abs(Date.parse(replay.expiresAt)-Date.parse(replay.serverNow)-108000)<10000);
 await request('attempts/'+a+'/retake','POST',{requestKey:randomUUID()},other,404);
 const daily=(await request('daily','POST',{selected:2},s)).data;
 assert.equal(daily.history[daily.day],2);
 assert.equal((await request('daily','GET',undefined,s)).data.streak,1);
 assert.equal((await request('daily','GET',undefined,other)).data.streak,0);
 // Exercise deterministic external UUID snapshots with no questions row/FK.
 const external=randomUUID(),synthetic={id:external,topic:'mechanics',subject:'physics',stem:'Synthetic question from a live sheet?',options:['Alpha','Beta','Gamma','Delta'],correct:1,explanation:'Synthetic test explanation.',source:'Original',demo:false,level:'Basic'};
 const ext=(await db.query("INSERT INTO attempts(user_id,blueprint_id,mode,request_key,items,rule) SELECT user_id,blueprint_id,'practice',$2,$3::jsonb,rule FROM attempts WHERE id=$1 RETURNING id",[a,randomUUID(),JSON.stringify([synthetic])])).rows[0].id;
 await request('attempts/'+ext+'/answers/'+external,'PUT',{selected:0,flagged:false,version:0},s);
 await request('attempts/'+ext+'/submit','POST',undefined,s);
 await request('bookmarks/'+external,'POST',undefined,s);
 assert.ok((await request('bookmarks','GET',undefined,s)).data.bookmarks.some(x=>x.id===external));
 await request('bookmarks/'+external,'DELETE',undefined,s);
 await request('reports','POST',{questionId:external,reason:'Synthetic report for external question'},s);
 assert.ok((await request('mistakes?setId='+ext,'GET',undefined,s)).data.mistakes.some(x=>x.id===external));
 assert.equal((await request('mistakes?setId='+ext,'GET',undefined,other)).data.mistakes.length,0);
 await request('mistakes/'+external,'DELETE',undefined,s);
 assert.ok(!(await request('mistakes?setId='+ext,'GET',undefined,s)).data.mistakes.some(x=>x.id===external));
 // Remove the synthetic row locally so legacy coverage assertions still use the original attempt.
 await db.query('DELETE FROM reports WHERE question_id=$1',[external]);
 await db.query('DELETE FROM revision_items WHERE question_id=$1',[external]);
 await db.query('DELETE FROM mistake_dismissals WHERE question_id=$1',[external]);
 await db.query('DELETE FROM attempts WHERE id=$1',[ext]);

 const rev=(await request('study/revision','GET',undefined,s)).data.items;
 assert.equal(rev.length,1);assert.equal(rev[0].id,first);assert.ok(!('correct' in rev[0]));
 assert.equal((await request('study/revision','GET',undefined,other)).data.items.length,0);
 // Force due date in the disposable database to exercise a revision-only selection.
 await db.query("UPDATE revision_items SET due_date=(now() AT TIME ZONE 'Asia/Kathmandu')::date WHERE question_id=$1",[first]);
 const revisit=(await request('attempts','POST',{mode:'practice',revision:true,count:1,requestKey:randomUUID()},s,201)).data.id;
 const revisionPlayer=(await request('attempts/'+revisit,'GET',undefined,s)).data;
 assert.equal(revisionPlayer.items[0].id,first);assert.ok(!('correct' in revisionPlayer.items[0]));
 await request('attempts/'+revisit+'/answers/'+first,'PUT',{selected:review.items[0].correct,flagged:false,version:0},s);
 await request('attempts/'+revisit+'/submit','POST',undefined,s);
 assert.ok((await request('study/revision','GET',undefined,s)).data.items[0].interval_days>=3);

 await request('courses/cee/physics/mechanics/mcqs','GET',undefined,undefined,401);
 const chapterList=(await request('courses/cee/physics/mechanics/mcqs','GET',undefined,s)).data;
 assert.equal(chapterList.total,1);assert.ok(chapterList.questions.every(q=>!('correct' in q)&&!('explanation' in q)&&!('options' in q)));
 await request('courses/ioe/physics/mechanics/mcqs','GET',undefined,s,404);
 await request('courses/cee/zoology/mechanics/mcqs','GET',undefined,s,404);
 const chosen=chapterList.questions[0].id;
 await request('attempts','POST',{mode:'practice',courseId:'ioe',count:1,requestKey:randomUUID()},s,404);
 await request('attempts','POST',{mode:'practice',courseId:'cee',count:1,subject:'zoology',topic:'human-physiology',questionId:chosen,requestKey:randomUUID()},s,409);
 const selected=(await request('attempts','POST',{mode:'practice',courseId:'cee',subject:'physics',topic:'mechanics',questionId:chosen,count:1,requestKey:randomUUID()},s,201)).data.id;
 const selectedPlayer=(await request('attempts/'+selected,'GET',undefined,s)).data;
 assert.equal(selectedPlayer.items[0].id,chosen);assert.ok(!('correct' in selectedPlayer.items[0]));
 await request('attempts/'+selected+'/submit','POST',undefined,s);
 await request('bookmarks/'+first,'POST',undefined,s);assert.equal((await request('bookmarks','GET',undefined,s)).data.bookmarks.length,1);
 await request('attempts','POST',{mode:'practice',count:10,requestKey:randomUUID()},s,403);
 await request('attempts','POST',{mode:'mock',requestKey:randomUUID()},s,403);
 await request('admin/entitlements','POST',{email,days:30},admin);
 await request('attempts','POST',{mode:'mock',requestKey:randomUUID()},s,409);
 const importTag='import-'+randomUUID();
 const raw='topic,stem,A,B,C,D,correct,explanation,source,license,difficulty,demo\nmechanics,Disposable synthetic question '+importTag+'?,One,Two,Three,Four,A,Synthetic explanation,Test fixture,Test fixture,easy,false';
 assert.equal((await request('admin/import','POST',{csv:raw,preview:true},admin)).data.count,1);
 await request('admin/import','POST',{csv:raw,preview:false},admin,201);
 await request('admin/import','POST',{csv:raw,preview:false},admin,409);
 const q=(await request('admin/questions','GET',undefined,admin)).data.questions.find(q=>q.stem.includes(importTag));
 assert.equal(q.status,'draft');
 await request('admin/questions/'+q.id+'/transition','POST',{action:'publish'},admin,409);
 await request('admin/questions/'+q.id+'/transition','POST',{action:'review'},admin);
 await request('admin/questions/'+q.id+'/transition','POST',{action:'approve'},admin,403);
 await request('admin/questions/'+q.id+'/transition','POST',{action:'approve'},reviewer);
 await request('admin/questions/'+q.id+'/transition','POST',{action:'publish'},admin);
 const sample=(await request('attempts','POST',{mode:'sample',requestKey:randomUUID()},other,201)).data.id;
 await db.query("UPDATE attempts SET expires_at=now()-interval '1 second' WHERE id=$1",[sample]);
 assert.equal((await request('attempts/'+sample,'GET',undefined,other)).data.submitted,true);
 const expired=(await request('attempts/'+sample+'/results','GET',undefined,other)).data.result;assert.equal(expired.unanswered,10);
 // Synthetic non-demo fixture is inserted only in this disposable test DB to exercise allocation.
 const tag='fixture-'+randomUUID();
 for(const t of topics)for(let i=0;i<t.weight;i++){const stem=tag+' '+t.id+' '+i;await db.query("INSERT INTO questions(blueprint_id,topic,stem,options,correct,explanation,source,license,difficulty,demo,status,fingerprint) VALUES('cee-group-i-2026-r3',$1,$2,$3,0,'Synthetic integration fixture','Test only','Test only','easy',false,'published',$2)",[t.id,stem,JSON.stringify(['A','B','C','D'])]);}
 const mock=(await request('attempts','POST',{mode:'mock',requestKey:randomUUID()},s,201)).data.id;
 const m=(await request('attempts/'+mock,'GET',undefined,s)).data;
 const page1=(await request('admin/questions?status=published&page=1','GET',undefined,admin)).data;
 const page2=(await request('admin/questions?status=published&page=2','GET',undefined,admin)).data;
 assert.equal(page1.questions.length,50);assert.equal(page2.questions.length,50);assert.ok(page1.questions.every(q=>!page2.questions.some(x=>x.id===q.id)));
 assert.equal(m.items.length,200);assert.equal(new Set(m.items.map(i=>i.id)).size,200);for(const t of topics)assert.equal(m.items.filter(i=>i.topic===t.id).length,t.weight);
 assert.ok(Date.parse(m.expiresAt)-Date.parse(m.serverNow)>10790000);
 await request('attempts/'+mock+'/answers/'+m.items[0].id,'PUT',{selected:0,flagged:false,version:0},s);
 assert.equal((await request('attempts/'+mock+'/submit','POST',undefined,s)).data.result.score,1);
 // Course management: independent bank, draft validation, publish and stable revision snapshots.
 const cid='fixture-'+randomUUID(),meta={id:cid,name:'Demo fixture course',shortName:'Fixture',category:'Engineering',description:'Disposable integration fixture only.'};
 await request('admin/courses','POST',meta,s,403);
 await request('admin/courses','POST',meta,reviewer,403);
 await request('admin/courses','POST',meta,admin,201);
 assert.equal((await request('courses')).data.courses.find(c=>c.id===cid).status,'coming-soon');
 const config={questionCount:3,durationSeconds:120,correct:4,incorrect:-1,unanswered:0,subjects:[{id:'engineering',name:'Engineering',topics:[['basics','Basics',2],['advanced','Advanced',1]]}]};
 await request('admin/courses/'+cid+'/structure','PUT',{...config,subjects:[...config.subjects,...config.subjects]},admin,400);
 await request('admin/courses/'+cid+'/structure','PUT',{...config,questionCount:4},admin);
 await request('admin/courses/'+cid+'/publish','POST',{launch:true},admin,400);
 await request('admin/courses/'+cid+'/structure','PUT',config,admin);
 await request('admin/sheets/source','PUT',{courseId:cid,topic:'basics',id:'demo_sheet',range:"'Basics'!A1:N501"},admin);
 const saved=(await request('admin/sheets?courseId='+cid+'&topic=basics','GET',undefined,admin)).data;assert.equal(saved.id,'demo_sheet');
 await request('admin/sheets/source','PUT',{courseId:cid,topic:'missing',id:'demo_sheet',range:'Basics!A1:N501'},admin,404);
 await request('catalog?courseId='+cid,'GET',undefined,s,404);
 await request('admin/courses/'+cid+'/publish','POST',{launch:true},admin);
 assert.equal((await request('catalog?courseId='+cid,'GET',undefined,s)).data.blueprint.questionCount,3);
 const question=(topic,i)=>({courseId:cid,topic,stem:'Disposable synthetic question '+cid+' '+i,options:['One','Two','Three','Four'],correct:0,explanation:'Synthetic fixture explanation',source:'Test fixture',license:'Test fixture',difficulty:'easy',demo:false});
 for(const [i,topic] of ['basics','basics','advanced'].entries()){
  const id=(await request('admin/questions','POST',question(topic,i),admin,201)).data.id;
  await request('admin/questions/'+id+'/transition','POST',{action:'review'},admin);
  await request('admin/questions/'+id+'/transition','POST',{action:'approve'},reviewer);
  await request('admin/questions/'+id+'/transition','POST',{action:'publish'},admin);
 }
 assert.equal((await request('admin/questions?courseId='+cid+'&topic=basics','GET',undefined,admin)).data.total,2);
 const newChapter=(await request('courses/'+cid+'/engineering/basics/mcqs','GET',undefined,s)).data;assert.equal(newChapter.total,2);assert.ok(!('correct' in newChapter.questions[0]));
 const newMock=(await request('attempts','POST',{courseId:cid,mode:'mock',requestKey:randomUUID()},s,201)).data.id;
 const newPlayer=(await request('attempts/'+newMock,'GET',undefined,s)).data;assert.equal(newPlayer.items.length,3);assert.equal(newPlayer.items.filter(i=>i.topic==='basics').length,2);
 await request('admin/courses/'+cid+'/structure','PUT',{...config,incorrect:-2},admin);
 await request('admin/courses/'+cid+'/publish','POST',{launch:true},admin);
 const snapshots=(await db.query('SELECT a.rule,r.revision FROM attempts a JOIN blueprint_revisions r ON r.id=a.blueprint_revision_id WHERE a.id=$1',[newMock])).rows[0];assert.equal(snapshots.revision,1);assert.equal(snapshots.rule.incorrect,-1);
 await request('admin/courses/'+cid+'/structure','PUT',{...config,subjects:[]},admin,409);
 await request('auth/logout','POST',undefined,s);await request('me','GET',undefined,s,401);
 console.log('Integration checks passed:',checks,'HTTP assertions plus scoring, ownership, expiration, and 200-item topic allocation.');
}finally{await db.end();}
