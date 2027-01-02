import type {PoolClient} from 'pg';
import {nepalDay,practiceStreak} from './daily-practice';

export async function dailyHistory(c:PoolClient,userId:string){
 const {rows}=await c.query("SELECT day::text AS day,selected FROM daily_mcq_history WHERE user_id=$1 ORDER BY day DESC",[userId]);
 const history=Object.fromEntries(rows.map(r=>[r.day,r.selected]));
 const day=nepalDay(),streak=practiceStreak(history,day);
 return {day,history,streak};
}
export async function revisionSnapshotRows(c:PoolClient,userId:string){
 return (await c.query(`SELECT r.question_id AS id,i.item->>'topic' topic,i.item->>'stem' stem,r.due_date::text,r.interval_days
 FROM revision_items r JOIN attempts a ON a.id=r.last_attempt_id AND a.user_id=r.user_id CROSS JOIN LATERAL jsonb_array_elements(a.items) i(item)
 WHERE r.user_id=$1 AND i.item->>'id'=r.question_id::text ORDER BY r.due_date,r.question_id LIMIT 200`,[userId])).rows;
}
export async function recordBookmark(c:PoolClient,userId:string,id:string,demo:boolean){
 const r=await c.query(`INSERT INTO bookmarks(user_id,question_id)
 SELECT $1,$2 WHERE EXISTS(SELECT 1 FROM questions WHERE id=$2 AND status='published' AND (NOT demo OR $3))
 OR EXISTS(SELECT 1 FROM attempts WHERE user_id=$1 AND items @> $4::jsonb)
 ON CONFLICT DO NOTHING RETURNING question_id`,[userId,id,demo,JSON.stringify([{id}])]);
 return Boolean(r.rowCount)||(await c.query('SELECT 1 FROM bookmarks WHERE user_id=$1 AND question_id=$2',[userId,id])).rowCount!==0;
}
export async function bookmarkRows(c:PoolClient,userId:string,demo:boolean){
 return (await c.query(`SELECT b.question_id id,coalesce(s.item->>'stem',q.stem) stem,coalesce(s.item->>'topic',q.topic) topic,
 s.item->>'subject' subject,s.attempt_id, CASE WHEN s.submitted_at IS NOT NULL THEN s.item->'options' END AS options, CASE WHEN s.submitted_at IS NOT NULL THEN (s.item->>'correct')::int END AS correct, CASE WHEN s.submitted_at IS NOT NULL THEN s.item->>'explanation' END AS explanation
 FROM bookmarks b LEFT JOIN questions q ON q.id=b.question_id AND q.status='published' AND (NOT q.demo OR $2)
 LEFT JOIN LATERAL (SELECT i.item,a.id attempt_id,a.submitted_at FROM attempts a CROSS JOIN LATERAL jsonb_array_elements(a.items) i(item)
 WHERE a.user_id=b.user_id AND i.item->>'id'=b.question_id::text ORDER BY (a.submitted_at IS NOT NULL) DESC,a.started_at DESC LIMIT 1) s ON true
 WHERE b.user_id=$1 AND (s.item IS NOT NULL OR q.id IS NOT NULL)`,[userId,demo])).rows;
}
export async function mistakeRows(c:PoolClient,userId:string,filters:Record<string,string>){
 return (await c.query(`WITH wrong AS (
 SELECT i.item,a.id attempt_id,coalesce(a.original_attempt_id,a.id) set_id,a.submitted_at,cc.id course_id,a.answers->(i.item->>'id')->>'selected' selected
 FROM attempts a LEFT JOIN course_catalog cc ON cc.blueprint_id=a.blueprint_id CROSS JOIN LATERAL jsonb_array_elements(a.items) i(item)
 LEFT JOIN mistake_dismissals d ON d.user_id=a.user_id AND d.question_id=(i.item->>'id')::uuid
 WHERE a.user_id=$1 AND a.submitted_at IS NOT NULL AND (d.dismissed_at IS NULL OR a.submitted_at>d.dismissed_at)
 AND a.answers->(i.item->>'id')->>'selected' IS NOT NULL AND a.answers->(i.item->>'id')->>'selected' <> i.item->>'correct'
 AND ($2='' OR a.id::text=$2 OR a.original_attempt_id::text=$2) AND ($3='' OR i.item->>'subject'=$3)
 AND ($4='' OR i.item->>'topic'=$4) AND ($5='' OR cc.id=$5)
 ), newest AS (SELECT DISTINCT ON(item->>'id') * FROM wrong ORDER BY item->>'id',submitted_at DESC),
 origins AS (SELECT item->>'id' id,array_agg(DISTINCT attempt_id) attempt_ids,array_agg(DISTINCT set_id) set_ids FROM wrong GROUP BY 1)
 SELECT n.item || jsonb_build_object('attempt_id',n.attempt_id,'attempt_ids',o.attempt_ids,'set_ids',o.set_ids,'course_id',n.course_id,'selected',n.selected::int) AS mistake
 FROM newest n JOIN origins o ON o.id=n.item->>'id' ORDER BY n.submitted_at DESC`,[userId,filters.setId??'',filters.subject??'',filters.topic??'',filters.courseId??''])).rows.map(r=>r.mistake);
}
