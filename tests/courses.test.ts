import {describe,it,expect} from 'vitest';
import {courses,activeCourse,findChapter,findSubject} from '../lib/courses';
import {blueprint,topics} from '../lib/blueprint';
describe('course catalog boundaries',()=>{
 it('only CEE has an active blueprint; upcoming courses cannot resolve MCQs',()=>{
  expect(courses.length).toBeGreaterThan(8);
  expect(courses.filter(c=>activeCourse(c.id)).map(c=>c.id)).toEqual(['cee']);
  for(const c of courses.filter(c=>c.id!=='cee'))expect(findChapter(c.id,'physics','mechanics')).toBeUndefined();
 });
 it('validates chapter membership and course/subject hierarchy',()=>{
  expect(findSubject('cee','physics')?.name).toBe('Physics');
  expect(findChapter('cee','physics','mechanics')?.weight).toBe(10);
  expect(findChapter('cee','zoology','mechanics')).toBeUndefined();
  expect(findChapter('unknown','physics','mechanics')).toBeUndefined();
 });
 it('maintains the reviewed blueprint mark distribution',()=>{
  expect(topics.reduce((total,t)=>total+t.weight,0)).toBe(blueprint.questionCount);
  expect(new Set(topics.map(t=>t.id)).size).toBe(topics.length);
 });
});
