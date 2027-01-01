import {describe,it,expect} from 'vitest';
import {blueprint,topics,grade,selectMock,publicItems,expired,Item} from '../lib/blueprint';
import {parseImport,questionSchema} from '../lib/content';
import {hashPassword,verifyPassword,hashToken,token} from '../lib/security';
import {readFileSync} from 'node:fs';
const rule={correct:4,incorrect:-1,unanswered:0};
const item=(id:string):Item=>({id,topic:'mechanics',subject:'physics',stem:'Sample question',options:['a','b','c','d'],correct:0,explanation:'Explanation',source:'Fixture',demo:true});
describe('versioned CEE engine',()=>{
 it('has exact 200 topic weights and subject distribution',()=>{expect(topics.reduce((n,t)=>n+t.weight,0)).toBe(200);expect(blueprint.subjects.map(s=>s.topics.reduce((n,t)=>n+t[2],0))).toEqual([40,40,50,50,20]);expect(blueprint.durationSeconds).toBe(10800)});
 it('allocates exact chapter slots without repetition',()=>{const bank=topics.flatMap(t=>Array.from({length:t.weight+2},(_,i)=>({id:t.id+'-'+i,topic:t.id})));const selected=selectMock(bank);expect(selected).toHaveLength(200);expect(new Set(selected.map(q=>q.id)).size).toBe(200);for(const t of topics)expect(selected.filter(x=>x.topic===t.id)).toHaveLength(t.weight)});
 it('rejects missing or duplicated content',()=>{expect(()=>selectMock([{id:'1',topic:'x'},{id:'1',topic:'x'}],[{id:'x',weight:2}])).toThrow('NO_VALID_MOCK')});
 it('grades correct, incorrect and blank in integer quarter-points',()=>{const r=grade([item('a'),item('b'),item('c')],{a:{selected:0,flagged:false,version:1},b:{selected:1,flagged:false,version:1}},rule);expect(r).toMatchObject({correct:1,incorrect:1,unanswered:1,score:.75,total:3});expect(r.subjects.physics.score).toBe(.75)});
 it('supports negative scores and alternate rule versions',()=>{expect(grade([item('a')],{a:{selected:3,flagged:false,version:1}},rule).score).toBe(-.25);expect(grade([item('a')],{a:{selected:0,flagged:false,version:1}},{...rule,correct:8}).score).toBe(2)});
 it('never exposes correct answer, rationale or source in the player projection',()=>{expect(publicItems([item('x')])[0]).not.toHaveProperty('correct');expect(publicItems([item('x')])[0]).not.toHaveProperty('explanation');expect(publicItems([item('x')])[0]).not.toHaveProperty('source')});
 it('expires at the exact deadline and supports untimed practice',()=>{expect(expired('2026-01-01T00:00:00Z',Date.parse('2026-01-01T00:00:00Z'))).toBe(true);expect(expired(null)).toBe(false)});
});
describe('content import',()=>{
 const csv=readFileSync('public/question-template.csv','utf8');
 const legacyCsv='topic,stem,A,B,C,D,correct,explanation,source,license,difficulty,demo\nmechanics,What is the SI unit of force?,1 N,2 N,3 N,Newton,D,Force is measured in newtons.,Original,Original content,easy,true\n';
 it('validates PEA-CEE-1000 template and legacy template',()=>{expect(parseImport(csv)[0]).toMatchObject({correct:0,demo:false,topic:'current',questionCode:'PHY-001',level:'Advanced'});expect(parseImport(legacyCsv)[0]).toMatchObject({correct:3,demo:true,topic:'mechanics'});});
 it('rejects invalid topic, missing key and duplicate options',()=>{expect(()=>parseImport(legacyCsv.replace('mechanics,','bad-topic,'))).toThrow('Row 2');expect(()=>parseImport(legacyCsv.replace(',D,',',Z,'))).toThrow();expect(()=>parseImport(legacyCsv.replace('2 N,3 N,','2 N,2 N,'))).toThrow();expect(()=>parseImport(csv.replace('0.24 J,0.18 J,','0.24 J,0.24 J,'))).toThrow();});
 it('rejects empty explanations or missing rights basis',()=>{const q=parseImport(csv)[0];expect(questionSchema.safeParse({...q,license:''}).success).toBe(false);expect(questionSchema.safeParse({...q,explanation:''}).success).toBe(false)});
});
describe('authentication primitives',()=>{
 it('hashes salted passwords and verifies without plaintext',()=>{const p='test-password-only';const h=hashPassword(p);expect(h).not.toContain(p);expect(hashPassword(p)).not.toBe(h);expect(verifyPassword(p,h)).toBe(true);expect(verifyPassword('wrong password',h)).toBe(false)});
 it('uses random session tokens and stable hashes',()=>{const t=token();expect(t).toHaveLength(64);expect(token()).not.toBe(t);expect(hashToken(t)).toHaveLength(64);expect(hashToken(t)).not.toBe(t)});
});
