import {describe,it,expect} from 'vitest';
import {safeReturnPath,authDestination,staffPageAllowed} from '../lib/auth-policy';
describe('authentication return policy',()=>{
 it('only returns internal app paths',()=>{
  expect(safeReturnPath('/app/courses/cee')).toBe('/app/courses/cee');
  for(const invalid of ['//evil.example','https://evil.example/app','/app/../admin','/app/%2e%2e/admin','/app?next=https://evil.example','/app\\evil','/admin'])expect(safeReturnPath(invalid)).toBe('/app');
 });
 it('sends staff to their workspace and students to their restricted return path',()=>{
  expect(authDestination('reviewer','/app/courses/cee')).toBe('/admin');
  expect(authDestination('student','/app/attempt/123')).toBe('/app/attempt/123');
 });
 it('mirrors role visibility but rejects access by student and review-only editors',()=>{
  expect(staffPageAllowed('student')).toBe(false);
  expect(staffPageAllowed('reviewer','sheets')).toBe(false);
  expect(staffPageAllowed('editor','sheets')).toBe(true);
  expect(staffPageAllowed('editor','access')).toBe(false);
  expect(staffPageAllowed('admin','access')).toBe(true);
 });
});
