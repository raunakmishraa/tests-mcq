import {z} from 'zod';
export const slug=z.string().min(1).max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/,'Use lowercase letters, numbers and hyphens');
export const label=z.string().trim().min(2).max(120);
export const metadataSchema=z.object({name:label,shortName:z.string().trim().min(1).max(20),category:z.string().trim().min(2).max(60),description:z.string().trim().min(5).max(1000)});
export const createCourseSchema=metadataSchema.extend({id:slug});
const subjectSchema=z.object({id:slug,name:label,topics:z.array(z.tuple([slug,label,z.number().int().min(1).max(500)])).max(150)});
export const structureSchema=z.object({questionCount:z.number().int().min(1).max(500),durationSeconds:z.number().int().min(60).max(36000),correct:z.literal(4),incorrect:z.number().int().min(-4).max(0),unanswered:z.literal(0),subjects:z.array(subjectSchema).max(40)}).superRefine((config,ctx)=>{
 const subjects=new Set<string>(),chapters=new Set<string>();
 for(const s of config.subjects){if(subjects.has(s.id))ctx.addIssue({code:'custom',message:'Duplicate subject ID: '+s.id});subjects.add(s.id);
 for(const [id] of s.topics){if(chapters.has(id))ctx.addIssue({code:'custom',message:'Duplicate chapter ID: '+id});chapters.add(id);}
 }
});
export type Structure=z.infer<typeof structureSchema>;
export type CourseBlueprint=Structure&{id:string;name:string;version:string};
export type CourseRecord = {
  id: string;
  name: string;
  shortName: string;
  category: string;
  examType?: string;
  authority?: string;
  description: string;
  formatSummary?: string;
  markingRule?: string;
  questionCount?: number | null;
  durationMinutes?: number | null;
  status: 'available' | 'coming-soon';
  blueprintId: string;
  revision: number;
  blueprint: CourseBlueprint;
  draft: CourseBlueprint;
  syllabus?: {
    id: string;
    name: string;
    weightLabel: string;
    chapters: { name: string; allocation?: string }[];
  }[];
};
export type PublicCourse = Omit<CourseRecord, 'draft'>;
export function flatten(config:Pick<CourseBlueprint,'subjects'>){return config.subjects.flatMap(s=>s.topics.map(([id,name,weight])=>({id,name,weight,subject:s.id,subjectName:s.name})))}
export function publishIssues(config:Structure){const total=flatten(config).reduce((n,t)=>n+t.weight,0);return [...(!config.subjects.length||config.subjects.some(s=>!s.topics.length)?['Every subject needs at least one chapter.']:[]),...(total!==config.questionCount?['Chapter weights sum to '+total+'; expected '+config.questionCount+'.']:[])]}
export function preservesPublished(previous:CourseBlueprint,next:Structure){
 return previous.subjects.every(s=>{const current=next.subjects.find(x=>x.id===s.id);return !!current&&s.topics.every(([id])=>current.topics.some(([other])=>other===id));});
}
export function blankBlueprint(id:string,name:string):CourseBlueprint{return {id,name,version:'Draft',questionCount:100,durationSeconds:7200,correct:4,incorrect:-1,unanswered:0,subjects:[]}}
