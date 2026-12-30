import {blueprint,topics} from './blueprint';
export type Category='Medical'|'Engineering'|'Management'|'Public service'|'Licensing'|'School & scholarship'|'Law';
export type Course={id:string;name:string;shortName:string;category:string;description:string;status:'available'|'coming-soon';blueprintId?:string};
import seeds from '../db/courses.json';
export const courses:readonly Course[]=seeds as Course[];
export const categories=[...new Set(courses.map(c=>c.category))];
export function findCourse(id:string){return courses.find(c=>c.id===id)}
export function activeCourse(id:string){const c=findCourse(id);return c?.status==='available'&&c.blueprintId===blueprint.id?c:undefined}
export function findSubject(courseId:string,subjectId:string){return activeCourse(courseId)?blueprint.subjects.find(s=>s.id===subjectId):undefined}
export function findChapter(courseId:string,subjectId:string,chapterId:string){return findSubject(courseId,subjectId)?topics.find(t=>t.subject===subjectId&&t.id===chapterId):undefined}
