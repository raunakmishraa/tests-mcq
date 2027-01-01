import {describe,it,expect,vi} from 'vitest';
import {blankBlueprint,flatten,structureSchema,publishIssues,preservesPublished} from '../lib/course-model';
import {parseSheet,validSource,PENDING_EXPLANATION,readSheet} from '../lib/sheets';
import {generateKeyPairSync} from 'node:crypto';
const config={...blankBlueprint('course:demo','Demo course'),questionCount:3,subjects:[{id:'science',name:'Science',topics:[['first','First chapter',2],['second','Second chapter',1]]}]} as const;
describe('editable course configuration',()=>{
 it('accepts valid weights and rejects an incomplete or duplicate syllabus',()=>{
  const data=structureSchema.parse(config);expect(publishIssues(data)).toEqual([]);expect(flatten(data).map(t=>t.weight)).toEqual([2,1]);expect(publishIssues({...data,questionCount:4})).toHaveLength(1);
  expect(structureSchema.safeParse({...data,subjects:[...data.subjects,...data.subjects]}).success).toBe(false);
 });
 it('retains chapter identities while allowing weights and names to change',()=>{
  const previous={...config,...structureSchema.parse(config)};
  expect(preservesPublished(previous,{...previous,subjects:[]})).toBe(false);
  expect(preservesPublished(previous,{...previous,subjects:[{...previous.subjects[0],name:'New name'}]})).toBe(true);
 });
});
describe('chapter sheet import',()=>{
 const headers=['id','question','option_a','option_b','option_c','option_d','correct_option'];
 const values=[headers,['q1','Example demo question?','A','B','C','D','2']];
 const defaults={topic:'new-chapter',license:'Demo original',demo:true,strictChapter:true};
 it('assigns chosen chapter, maps correct options and flags missing explanations',()=>{const rows=parseSheet(values,defaults,'sheet:tab');expect(rows[0].question).toMatchObject({topic:'new-chapter',correct:1,explanation:PENDING_EXPLANATION,demo:true});expect(rows[0].key).toHaveLength(64)});
 it('rejects conflicting chapters, duplicate IDs and bad answer keys',()=>{expect(()=>parseSheet([[...headers,'topic'],[...values[1],'elsewhere']],defaults,'sheet:tab')).toThrow('topic does not match');expect(()=>parseSheet([...values,values[1]],defaults,'sheet:tab')).toThrow('Duplicate');expect(()=>parseSheet([headers,[...values[1].slice(0,-1),'Z']],defaults,'sheet:tab')).toThrow()});
 it('bounds source IDs and ranges',()=>{expect(validSource('test_id-01',"'Chapter One'!A1:O1001")).toBe(true);expect(validSource('https://evil.test','Questions!A1:O1001')).toBe(false);expect(validSource('test','Questions!A1:O1002')).toBe(false)});
});

describe('Google transport (mocked, no external connection)',()=>{
 it('uses the provided spreadsheet and range with read-only OAuth',async()=>{
  const oldEmail=process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,oldKey=process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
  process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL='test@example.test';process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY=generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({type:'pkcs8',format:'pem'}).toString();
  const fetchMock=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({access_token:'test-token'}))).mockResolvedValueOnce(new Response(JSON.stringify({values:[['question','option_a','option_b','option_c','option_d','correct_option'],['Synthetic fixture question?','A','B','C','D','D']]})));
  vi.stubGlobal('fetch',fetchMock);
  try{const result=await readSheet({topic:'custom-chapter',license:'Test only',demo:true,strictChapter:true},{id:'custom_sheet',range:'Physics!A1:F501'});expect(result.rows[0].question.correct).toBe(3);expect(result.hash).toHaveLength(64);expect(String(fetchMock.mock.calls[1][0])).toContain('/custom_sheet/values/Physics!A1%3AF501');expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer test-token');}
  finally{vi.unstubAllGlobals();if(oldEmail===undefined)delete process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;else process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL=oldEmail;if(oldKey===undefined)delete process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;else process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY=oldKey;}
 });
});
