export const blueprint = {
  id:'cee-group-i-2026-r3', name:'CEE Group I', version:'2026 • revision 3',
  questionCount:200, durationSeconds:10800, correct:4, incorrect:-1, unanswered:0,
  subjects:[
    {id:'zoology',name:'Zoology',topics:[['evolution','Evolutionary biology',3],['animal-diversity','Animal diversity and classification',4],['tissues','Animal tissues and histology',4],['selected-animals','Study of selected animals',6],['human-physiology','Human biology and physiology',15],['immunity','Microbial diseases and immunology',4],['medical-tech','Medical technology and applied biology',2],['conservation','Biota, environment and conservation',2]]},
    {id:'botany',name:'Botany',topics:[['life','Basic component of life',2],['biodiversity','Biodiversity',9],['ecology','Ecology and vegetation',4],['cell','Cell biology',5],['genetics','Genetics',6],['plant-anatomy','Plant anatomy',3],['plant-physiology','Plant physiology',6],['development','Developmental botany',2],['applied-botany','Applied botany',3]]},
    {id:'chemistry',name:'Chemistry',topics:[['physical-chemistry','Physical chemistry',17],['inorganic','Inorganic chemistry',10],['organic','Organic chemistry',17],['applied-chemistry','Applied chemistry',3],['analytic','Analytic chemistry',3]]},
    {id:'physics',name:'Physics',topics:[['mechanics','Mechanics',10],['heat','Heat and thermodynamics',7],['waves','Waves and optics',8],['current','Current electricity and magnetism',9],['electrostatics','Electrostatics and capacitors',4],['modern','Modern physics',12]]},
    {id:'mat',name:'Mental Agility',topics:[['verbal','Verbal reasoning',5],['numerical','Numerical reasoning',5],['logical','Logical sequencing',5],['spatial','Spatial / abstract reasoning',5]]}
  ]
} as const;
export const topics=blueprint.subjects.flatMap(s=>s.topics.map(([id,name,weight])=>({id,name,weight,subject:s.id,subjectName:s.name})));
export type Rule={correct:number;incorrect:number;unanswered:number};
export type Item={id:string;topic:string;subject:string;stem:string;options:string[];correct:number;explanation:string;source:string;demo:boolean;level?:string;difficulty?:string};
export type Answer={selected:number|null;flagged:boolean;version:number};
export function grade(items:Item[],answers:Record<string,Answer>,rule:Rule){
  const summary={correct:0,incorrect:0,unanswered:0,score:0,total:items.length,subjects:{} as Record<string,{correct:number;incorrect:number;unanswered:number;score:number;total:number}>};
  let points=0;
  for(const item of items){const answer=answers[item.id]?.selected;const kind=answer==null?'unanswered':answer===item.correct?'correct':'incorrect';const s=summary.subjects[item.subject]??={correct:0,incorrect:0,unanswered:0,score:0,total:0};summary[kind]++;s[kind]++;s.total++;points+=rule[kind];s.score+=rule[kind]/4;}
  summary.score=points/4;return summary;
}
export function selectMock<T extends {id:string;topic:string}>(bank:T[], weights:readonly {id:string;weight:number}[]=topics):T[]{
  const selected:T[]=[];const seen=new Set<string>();
  for(const topic of weights){const available=bank.filter(q=>q.topic===topic.id&&!seen.has(q.id));const unique=[...new Map(available.map(q=>[q.id,q])).values()];if(unique.length<topic.weight)throw new Error('NO_VALID_MOCK: insufficient reviewed content for '+topic.id);for(const q of unique.slice(0,topic.weight)){selected.push(q);seen.add(q.id);}}
  return selected;
}
export function publicItems(items:Item[]){return items.map(({id,topic,subject,stem,options,demo})=>({id,topic,subject,stem,options,demo}));}
export function expired(expiresAt:string|null,now=Date.now()){return expiresAt!==null&&Date.parse(expiresAt)<=now;}
