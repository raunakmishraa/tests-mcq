import {topics} from './blueprint';
export type TopicStats={topic:string;correct:number;incorrect:number;unanswered:number};
export type Coverage={topic:string;count:number;real?:number};
export type StudySettings={daily_target:number;exam_date:string|null};
export function nextReview(correct:boolean,previousInterval=0){
  return correct?Math.min(30,previousInterval===0?3:Math.max(3,previousInterval*2)):0;
}
export function makePlan(stats:TopicStats[],coverage:Coverage[],remaining:number,target:number,completed:number,due:number){
  const budget=Math.max(0,Math.min(remaining,target-completed));
  const ranked=topics.map(t=>{
    const s=stats.find(x=>x.topic===t.id), n=(s?.correct??0)+(s?.incorrect??0);
    const accuracy=n?s!.correct/n:null;
    return {...t,accuracy,available:coverage.find(c=>c.topic===t.id)?.count??0,priority:t.weight*(accuracy===null?0.55:1-accuracy+0.15)};
  }).filter(t=>t.available>0).sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
  const revisionCount=Math.min(due,budget,Math.max(1,Math.ceil(budget/2)));
  let left=budget-revisionCount;
  const tasks=[] as {topic:string;name:string;subject:string;count:number;reason:string}[];
  for(const t of ranked){if(left<=0||tasks.length===3)break;const count=Math.min(left,t.available,Math.max(1,Math.ceil((budget-revisionCount)/2)));tasks.push({topic:t.id,name:t.name,subject:t.subjectName,count,reason:t.accuracy===null?'Not practiced yet':Math.round(t.accuracy*100)+'% accuracy'});left-=count;}
  for(const task of tasks){if(left<=0)break;const available=ranked.find(t=>t.id===task.topic)!.available;const extra=Math.min(left,available-task.count);task.count+=extra;left-=extra;}
  return {budget,revisionCount,tasks};
}
