// Produces the initial catalogue data, without credentials or question content.
import {readFileSync} from 'node:fs';
import {blueprint} from '../lib/blueprint.ts';
const seeds=JSON.parse(readFileSync(new URL('../db/courses.json',import.meta.url),'utf8'));
const slug=v=>String(v).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,72)||'topic';
const lit=v=>v==null?'NULL':typeof v==='number'?String(v):"'"+String(v).replaceAll("'","''")+"'";
const j=v=>lit(JSON.stringify(v))+'::jsonb';
for(const s of seeds){
 const bank=s.blueprintId??'course:'+s.id;
 const config=s.id==='cee'?blueprint:{id:bank,name:s.name,version:'Syllabus Draft',questionCount:s.questionCount??100,durationSeconds:(s.durationMinutes??120)*60,correct:4,incorrect:s.markingRule?.toLowerCase().includes('no negative')?0:-1,unanswered:0,subjects:(s.syllabus??[]).map(sub=>({id:slug(sub.id||sub.name),name:sub.name,topics:sub.chapters.map((ch,i)=>[slug(`${sub.id||sub.name}-${i+1}-${ch.name}`),ch.name,Math.max(1,Math.round((s.questionCount??100)/Math.max(1,s.syllabus.length)/Math.max(1,sub.chapters.length)))])}))};
 const values=[s.id,s.name,s.shortName,s.category,s.examType,s.authority,s.description,s.formatSummary,s.markingRule,s.questionCount,s.durationMinutes];
 console.log(`INSERT INTO public.blueprints(id,config) VALUES(${lit(bank)},${j(config)}) ON CONFLICT DO NOTHING;`);
 console.log(`INSERT INTO public.course_catalog(id,name,short_name,category,exam_type,authority,description,format_summary,marking_rule,question_count,duration_minutes,syllabus,status,blueprint_id,draft_config,revision) VALUES(${values.map(lit).join(',')},${j(s.syllabus??[])},${lit(s.status)},${lit(bank)},${j(config)},${s.id==='cee'?1:0}) ON CONFLICT DO NOTHING;`);
 if(s.id==='cee')console.log(`INSERT INTO public.blueprint_revisions(course_id,revision,config) VALUES('cee',1,${j(config)}) ON CONFLICT DO NOTHING;`);
}
