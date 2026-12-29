import {describe,expect,it,vi} from 'vitest';
import {generateKeyPairSync} from 'node:crypto';
import {makePlan,nextReview} from '../lib/study';
import {parseSheet,PENDING_EXPLANATION,readSheet} from '../lib/sheets';
describe('adaptive plan',()=>{
 it('respects allowance, target, coverage and allocates due revision first',()=>{
  const p=makePlan([{topic:'mechanics',correct:0,incorrect:3,unanswered:0}], [{topic:'mechanics',count:10},{topic:'organic',count:1}],5,10,2,2);
  expect(p.budget).toBe(5);expect(p.revisionCount).toBe(2);expect(p.tasks[0].topic).toBe('mechanics');expect(p.tasks.reduce((n,t)=>n+t.count,0)).toBeLessThanOrEqual(3);
 });
 it('stops when goal or allowance is used',()=>{expect(makePlan([],[],10,5,5,3).revisionCount).toBe(0);expect(makePlan([],[],0,10,0,5).tasks).toEqual([])});
 it('expands review intervals, caps and resets',()=>{expect(nextReview(true,0)).toBe(3);expect(nextReview(true,3)).toBe(6);expect(nextReview(true,24)).toBe(30);expect(nextReview(false,30)).toBe(0)});
});
describe('private sheet rows',()=>{
 const defaults={topic:'mechanics',license:'Original authorized content',demo:true},headers=['question','option_a','option_b','option_c','option_d','correct_option'];
 it('maps minimal headers and marks missing explanation',()=>{const [r]=parseSheet([headers,['Which answer is correct?','One','Two','Three','Four','B']],defaults,'sheet:Questions');expect(r.question.correct).toBe(1);expect(r.question.explanation).toBe(PENDING_EXPLANATION);expect(r.question.topic).toBe('mechanics')});
 it('supports stable ID and numeric one-based answer',()=>{const row=['test-id','Which answer is correct?','One','Two','Three','Four',4];const [r]=parseSheet([['id',...headers],row],defaults,'source');expect(r.question.correct).toBe(3);expect(r.key).toBeTruthy();expect(()=>parseSheet([['id',...headers],row,row],defaults,'source')).toThrow('Duplicate source row')});
 it('rejects missing answer, duplicate options, invalid topic and missing headers',()=>{expect(()=>parseSheet([headers,['Which answer is correct?','One','One','Three','Four','B']],defaults,'source')).toThrow();expect(()=>parseSheet([headers,['Which answer is correct?','One','Two','Three','Four','Z']],defaults,'source')).toThrow();expect(()=>parseSheet([['question'],['Example']],defaults,'source')).toThrow()});
});

it('uses the read-only Sheets scope, configured range and authenticated fetch (mock transport)',async()=>{
 const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const defaults={topic:'mechanics',license:'Original',demo:true};
 vi.stubEnv('GOOGLE_SHEET_ID','test_sheet');
 vi.stubEnv('GOOGLE_SHEET_RANGE','Questions!A1:N501');
 vi.stubEnv('GOOGLE_SERVICE_ACCOUNT_EMAIL','test@example.invalid');
 vi.stubEnv('GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY',privateKey.export({type:'pkcs8',format:'pem'}).toString());
 const fetchMock=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({access_token:'fake-token'}))).mockResolvedValueOnce(new Response(JSON.stringify({values:[['question','option_a','option_b','option_c','option_d','correct_option'],['Which answer is correct?','One','Two','Three','Four','C']]})));
 vi.stubGlobal('fetch',fetchMock);
 try{const result=await readSheet(defaults);expect(result.rows[0].question.correct).toBe(2);expect(result.hash).toHaveLength(64);
 const request=fetchMock.mock.calls[0][1].body as URLSearchParams;
 const claims=JSON.parse(Buffer.from(request.get('assertion')!.split('.')[1],'base64url').toString());
 expect(claims.scope).toBe('https://www.googleapis.com/auth/spreadsheets.readonly');
 expect(fetchMock.mock.calls[1][0]).toContain('test_sheet/values/Questions!A1%3AN501');
 expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer fake-token');
 }finally{vi.unstubAllEnvs();vi.unstubAllGlobals()}
});
