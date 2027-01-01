import type {PoolClient} from 'pg';
import {blueprint,type Item,type Answer} from './blueprint';
import {makePlan,type StudySettings,type TopicStats,type Coverage} from './study';
import {nepalDay} from './daily-practice';
import {dailyHistory} from './learning-db';
export async function scheduleRevision(c:PoolClient,a:{id:string;user_id:string;items:Item[];answers:Record<string,Answer>}){
  const answered=a.items.filter(item=>a.answers[item.id]?.selected!=null).map(item=>({id:item.id,correct:a.answers[item.id]?.selected===item.correct}));
  if(!answered.length)return;
  await c.query(`INSERT INTO revision_items(user_id,question_id,due_date,interval_days,last_attempt_id)
    SELECT $1,x.id,(now() AT TIME ZONE 'Asia/Kathmandu')::date + CASE WHEN x.correct THEN 3 ELSE 0 END,CASE WHEN x.correct THEN 3 ELSE 0 END,$2
    FROM jsonb_to_recordset($3::jsonb) x(id uuid,correct boolean)
    ON CONFLICT(user_id,question_id) DO UPDATE SET
      interval_days=CASE WHEN excluded.interval_days=0 THEN 0 ELSE least(30,greatest(3,revision_items.interval_days*2)) END,
      due_date=(now() AT TIME ZONE 'Asia/Kathmandu')::date + CASE WHEN excluded.interval_days=0 THEN 0 ELSE least(30,greatest(3,revision_items.interval_days*2)) END,
      last_attempt_id=excluded.last_attempt_id,updated_at=now()`,[a.user_id,a.id,JSON.stringify(answered)]);
}
export async function studyOverview(c:PoolClient,userId:string,demo:boolean,premium:boolean,externalCoverage?:Coverage[]){
  const settings:StudySettings=(await c.query('SELECT daily_target,exam_date::text FROM study_settings WHERE user_id=$1',[userId])).rows[0]??{daily_target:10,exam_date:null};
  const stats:TopicStats[]=(await c.query(`SELECT i->>'topic' topic,
    count(*) FILTER(WHERE a.answers->(i->>'id')->>'selected' = i->>'correct')::int correct,
    count(*) FILTER(WHERE a.answers->(i->>'id')->>'selected' IS NOT NULL AND a.answers->(i->>'id')->>'selected' <> i->>'correct')::int incorrect,
    count(*) FILTER(WHERE a.answers->(i->>'id')->>'selected' IS NULL)::int unanswered
    FROM attempts a CROSS JOIN LATERAL jsonb_array_elements(a.items) i
    WHERE a.user_id=$1 AND a.submitted_at IS NOT NULL AND a.blueprint_id=$2 GROUP BY 1`,[userId,blueprint.id])).rows;
  const activity=(await c.query(`SELECT (submitted_at AT TIME ZONE 'Asia/Kathmandu')::date::text AS "day",
    sum((result->>'correct')::int+(result->>'incorrect')::int)::int answered,
    sum((result->>'correct')::int)::int correct,count(*)::int sessions
    FROM attempts WHERE user_id=$1 AND submitted_at IS NOT NULL AND blueprint_id=$2
    AND submitted_at>=now()-interval '15 days' GROUP BY 1 ORDER BY 1`,[userId,blueprint.id])).rows;
  const coverage:Coverage[]=externalCoverage??(await c.query("SELECT topic,count(*)::int count FROM questions WHERE blueprint_id=$1 AND status='published' AND (NOT demo OR $2) GROUP BY topic",[blueprint.id,demo])).rows;
  const due=(await c.query(`SELECT count(*)::int count FROM revision_items r JOIN attempts a ON a.id=r.last_attempt_id AND a.user_id=r.user_id
    WHERE r.user_id=$1 AND r.due_date<=(now() AT TIME ZONE 'Asia/Kathmandu')::date AND a.blueprint_id=$2`,[userId,blueprint.id])).rows[0].count;
  const used=(await c.query("SELECT coalesce(sum(jsonb_array_length(items)),0)::int n FROM attempts WHERE user_id=$1 AND (started_at AT TIME ZONE 'Asia/Kathmandu')::date=(now() AT TIME ZONE 'Asia/Kathmandu')::date AND mode!='mock' AND original_attempt_id IS NULL",[userId])).rows[0].n;
  const today=nepalDay(),completed=activity.find(x=>x.day===today)?.answered??0,remaining=premium?40:Math.max(0,10-used);
  const daily=await dailyHistory(c,userId);
  return {settings,stats,activity,due,today,completed,remaining,dailyStreak:daily.streak,dailyHistory:daily.history,plan:makePlan(stats,coverage,remaining,settings.daily_target,completed,due)};
}
