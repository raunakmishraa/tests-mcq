import {db} from './db';
import {courses} from './courses';
import {blueprint} from './blueprint';
import {blankBlueprint,type CourseRecord,type PublicCourse,type CourseBlueprint} from './course-model';
type Queryable={query:(sql:string,params?:any[])=>Promise<{rows:any[]}>};
const select='SELECT c.id,c.name,c.short_name AS "shortName",c.category,c.description,c.status,c.blueprint_id AS "blueprintId",c.revision,b.config AS blueprint,c.draft_config AS draft FROM course_catalog c JOIN blueprints b ON b.id=c.blueprint_id';
export async function listCourses(c:Queryable=db()):Promise<CourseRecord[]>{return (await c.query(select+" ORDER BY (c.status='available') DESC,c.created_at,c.id")).rows;}
export async function getCourse(c:Queryable,id:string,lock=false):Promise<CourseRecord|undefined>{return (await c.query(select+' WHERE c.id=$1'+(lock?' FOR UPDATE OF c':''),[id])).rows[0]}
export function publicCourse(c:CourseRecord):PublicCourse{const {draft,...rest}=c;return {...rest,blueprint:c.status==='available'?c.blueprint:blankBlueprint(c.blueprintId,c.name)}}
export async function publicCatalog():Promise<PublicCourse[]>{
 try{return (await listCourses()).map(publicCourse)}catch{
  // Public preview remains usable before a dedicated database is configured. Never fall back on authenticated operations.
  return courses.map(c=>({...c,blueprintId:c.blueprintId??'course:'+c.id,revision:c.id==='cee'?1:0,blueprint:(c.id==='cee'?blueprint:blankBlueprint('course:'+c.id,c.name)) as CourseBlueprint}));
 }
}
