import { blueprint, topics } from './blueprint';
import seeds from '../db/courses.json';

export type Category =
  | 'Medical & Health'
  | 'Engineering'
  | 'IT & Computing'
  | 'Management'
  | 'Technical / Vocational'
  | 'Civil Service / Public';

export type ExamType =
  | 'UG Entrance'
  | 'License Exam'
  | 'CTEVT Diploma'
  | 'Public Service';

export interface SyllabusChapter {
  name: string;
  allocation?: string;
}

export interface SyllabusSubject {
  id: string;
  name: string;
  weightLabel: string;
  chapters: SyllabusChapter[];
}

export type Course = {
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
  blueprintId?: string;
  syllabus?: SyllabusSubject[];
};

export const courses: readonly Course[] = seeds as Course[];
export const categories = [...new Set(courses.map(c => c.category))];
export function findCourse(id: string) {
  return courses.find(c => c.id === id);
}
export function activeCourse(id: string) {
  const c = findCourse(id);
  return c?.status === 'available' && c.blueprintId === blueprint.id ? c : undefined;
}
export function findSubject(courseId: string, subjectId: string) {
  return activeCourse(courseId) ? blueprint.subjects.find(s => s.id === subjectId) : undefined;
}
export function findChapter(courseId: string, subjectId: string, chapterId: string) {
  return findSubject(courseId, subjectId)
    ? topics.find(t => t.subject === subjectId && t.id === chapterId)
    : undefined;
}
