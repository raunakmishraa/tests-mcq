// Run against an isolated DEMO_MODE database only, after db:setup.
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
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
 await request('me','PATCH',{name:'Test Student',goal:'MBBS'},s);
 await request('admin/questions','GET',undefined,s,403);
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
 await request('bookmarks/'+first,'POST',undefined,s);assert.equal((await request('bookmarks','GET',undefined,s)).data.bookmarks.length,1);
 await request('attempts','POST',{mode:'practice',count:10,requestKey:randomUUID()},s,403);
 await request('attempts','POST',{mode:'mock',requestKey:randomUUID()},s,403);
 await request('admin/entitlements','POST',{email,days:30},admin);
 await request('attempts','POST',{mode:'mock',requestKey:randomUUID()},s,409);
 const raw=readFileSync('public/question-template.csv','utf8').replace('A 3 kg object','Test '+randomUUID()+' A 3 kg object');
 assert.equal((await request('admin/import','POST',{csv:raw,preview:true},admin)).data.count,1);
 await request('admin/import','POST',{csv:raw,preview:false},admin,201);
 await request('admin/import','POST',{csv:raw,preview:false},admin,409);
 const q=(await request('admin/questions','GET',undefined,admin)).data.questions.find(q=>q.stem.includes(raw.split('Test ')[1].split(' A 3')[0]));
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
 assert.equal(m.items.length,200);assert.equal(new Set(m.items.map(i=>i.id)).size,200);for(const t of topics)assert.equal(m.items.filter(i=>i.topic===t.id).length,t.weight);
 assert.ok(Date.parse(m.expiresAt)-Date.parse(m.serverNow)>10790000);
 await request('attempts/'+mock+'/answers/'+m.items[0].id,'PUT',{selected:0,flagged:false,version:0},s);
 assert.equal((await request('attempts/'+mock+'/submit','POST',undefined,s)).data.result.score,1);
 await request('auth/logout','POST',undefined,s);await request('me','GET',undefined,s,401);
 console.log('Integration checks passed:',checks,'HTTP assertions plus scoring, ownership, expiration, and 200-item topic allocation.');
}finally{await db.end();}
