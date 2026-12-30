import {createHash,createSign} from 'node:crypto';
import {questionSchema,type QuestionInput} from './content';
export const PENDING_EXPLANATION='[Explanation pending editorial review]';
export type SheetInput={topic:string;license:string;demo:boolean;strictChapter?:boolean};
export type SheetRow={question:QuestionInput;key:string|null};
const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
const normalize=(s:unknown)=>String(s??'').trim();
export function parseSheet(values:unknown[][],defaults:SheetInput,sourceId:string):SheetRow[]{
  if(values.length<2||values.length>501)throw Error('Sheet must have a header and 1–500 data rows');
  const headers=values[0].map(v=>normalize(v).toLowerCase().replace(/[ -]+/g,'_'));
  if(new Set(headers.filter(Boolean)).size!==headers.filter(Boolean).length)throw Error('Duplicate sheet headers');
  const column=(...names:string[])=>headers.findIndex(h=>names.includes(h));
  const stem=column('question','stem'),opts=[column('option_a','a'),column('option_b','b'),column('option_c','c'),column('option_d','d')],correct=column('correct','correct_option','answer');
  if([stem,...opts,correct].some(i=>i<0))throw Error('Required headers: question, option_a, option_b, option_c, option_d, correct_option');
  const rows:SheetRow[]=[];const keys=new Set<string>();
  for(const [index,row] of values.slice(1).entries()){
    if(!row.some(v=>normalize(v)))continue;
    const v=(i:number)=>i<0?'':normalize(row[i]);
    const options=opts.map(v),answer=v(correct);
    const letter='ABCD'.indexOf(answer.toUpperCase()), numeric=/^[1-4]$/.test(answer)?Number(answer)-1:-1;
    const selected=answer.length===1&&letter>=0?letter:numeric>=0?numeric:options.indexOf(answer);
    if(defaults.strictChapter&&v(column('topic'))&&v(column('topic'))!==defaults.topic)throw Error('Sheet row '+(index+2)+': topic does not match selected chapter');
    const parsed=questionSchema.safeParse({topic:v(column('topic'))||defaults.topic,stem:v(stem),options,correct:selected,explanation:v(column('explanation'))||PENDING_EXPLANATION,source:v(column('source'))||'Google Sheets editorial import',license:v(column('license'))||defaults.license,difficulty:v(column('difficulty'))||'medium',demo:defaults.demo});
    if(!parsed.success)throw Error('Sheet row '+(index+2)+': '+parsed.error.issues.map(i=>i.path.join('.')+' '+i.message).join('; '));
    const id=v(column('id','question_id')),key=id?digest(sourceId+'\0'+id):null;
    const unique=key??digest(parsed.data.stem.toLowerCase());if(keys.has(unique))throw Error('Duplicate source row at '+(index+2));keys.add(unique);
    rows.push({question:parsed.data,key});
  }
  if(!rows.length)throw Error('No questions found');
  return rows;
}
export function validSource(id:string,range:string){return id.length<=200&&range.length<=160&&/^[A-Za-z0-9_-]+$/.test(id)&&/^.+!A1:[A-Z](?:[1-9]\d?|[1-4]\d\d|50[01])$/.test(range)}
export function sheetSettings(){
  const id=process.env.GOOGLE_SHEET_ID??'',range=process.env.GOOGLE_SHEET_RANGE??'Questions!A1:N501';
  return {id,range,configured:!!(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL&&process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY)};
}
export async function readSheet(defaults:SheetInput,source?:{id:string;range:string}){
  const settings=sheetSettings(),{id,range}=source??settings;if(!settings.configured||!validSource(id,range))throw Error('Google Sheets credentials or bounded range not configured');
  const b64=(v:unknown)=>Buffer.from(JSON.stringify(v)).toString('base64url');
  const now=Math.floor(Date.now()/1000),tokenUrl='https://oauth2.googleapis.com/token';
  const message=b64({alg:'RS256',typ:'JWT'})+'.'+b64({iss:process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,scope:'https://www.googleapis.com/auth/spreadsheets.readonly',aud:tokenUrl,iat:now,exp:now+3600});
  const assertion=message+'.'+createSign('RSA-SHA256').update(message).sign(process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY!.replace(/\\n/g,'\n'),'base64url');
  const token=await fetch(tokenUrl,{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}),cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!token.ok)throw Error('Google service account authentication failed');
  const {access_token}=await token.json();if(typeof access_token!=='string')throw Error('Google token missing');
  const response=await fetch('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id)+'/values/'+encodeURIComponent(range)+'?valueRenderOption=FORMATTED_VALUE',{headers:{Authorization:'Bearer '+access_token},cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('Unable to read Google Sheet; check sharing and range');
  const raw=await response.text();if(raw.length>2_000_000)throw Error('Sheet response too large');
  const data=JSON.parse(raw),sourceId=id+':'+range.split('!')[0],rows=parseSheet(data.values??[],defaults,sourceId);
  return {rows,range,hash:digest(JSON.stringify({id,range,rows}))};
}
