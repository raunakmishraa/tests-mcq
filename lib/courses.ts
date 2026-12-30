import {blueprint,topics} from './blueprint';
export type Category='Medical'|'Engineering'|'Management'|'Public service'|'Licensing'|'School & scholarship'|'Law';
export type Course={id:string;name:string;shortName:string;category:Category;description:string;status:'available'|'coming-soon';blueprintId?:string};
export const courses:readonly Course[]=[
 {id:'cee',name:'Medical CEE',shortName:'CEE',category:'Medical',description:'Group I medical entrance preparation for MBBS, BDS, Nursing and other eligible programs.',status:'available',blueprintId:blueprint.id},
 {id:'ioe',name:'IOE Engineering Entrance',shortName:'IOE',category:'Engineering',description:'Entrance preparation for undergraduate engineering programs.',status:'coming-soon'},
 {id:'csit',name:'B.Sc. CSIT Entrance',shortName:'CSIT',category:'Engineering',description:'Practice for computer science and information technology entrance exams.',status:'coming-soon'},
 {id:'cmat',name:'CMAT',shortName:'CMAT',category:'Management',description:'Undergraduate management entrance preparation.',status:'coming-soon'},
 {id:'loksewa',name:'Lok Sewa',shortName:'PSC',category:'Public service',description:'Preparation for Nepal’s public service competitive examinations.',status:'coming-soon'},
 {id:'nec',name:'NEC Engineering License',shortName:'NEC',category:'Licensing',description:'Preparation for the engineering registration examination.',status:'coming-soon'},
 {id:'nmc',name:'NMC Licensing Exam',shortName:'NMC',category:'Licensing',description:'Medical licensing examination preparation.',status:'coming-soon'},
 {id:'nnc',name:'Nursing License',shortName:'NNC',category:'Licensing',description:'Nursing licensing examination preparation.',status:'coming-soon'},
 {id:'class-11',name:'Class 11 Entrance & Scholarship',shortName:'11',category:'School & scholarship',description:'Practice for higher-secondary entrance and scholarship examinations.',status:'coming-soon'},
 {id:'neb',name:'NEB Grade 12',shortName:'NEB',category:'School & scholarship',description:'Subject-based multiple-choice practice for Grade 12.',status:'coming-soon'},
 {id:'law',name:'Law Entrance',shortName:'LAW',category:'Law',description:'Preparation for undergraduate law entrance tests.',status:'coming-soon'},
 {id:'agriculture',name:'Agriculture Entrance',shortName:'AG',category:'School & scholarship',description:'Preparation for undergraduate agriculture entrance tests.',status:'coming-soon'},
];
export const categories=[...new Set(courses.map(c=>c.category))];
export function findCourse(id:string){return courses.find(c=>c.id===id)}
export function activeCourse(id:string){const c=findCourse(id);return c?.status==='available'&&c.blueprintId===blueprint.id?c:undefined}
export function findSubject(courseId:string,subjectId:string){return activeCourse(courseId)?blueprint.subjects.find(s=>s.id===subjectId):undefined}
export function findChapter(courseId:string,subjectId:string,chapterId:string){return findSubject(courseId,subjectId)?topics.find(t=>t.subject===subjectId&&t.id===chapterId):undefined}
