import type { Course } from './courses';

export type ExamFieldId =
  | 'medical'
  | 'engineering'
  | 'it'
  | 'management'
  | 'ctevt'
  | 'public';

export type ExamTrack =
  | 'UG Entrance'
  | 'License Exam'
  | 'CTEVT Diploma'
  | 'Public Service';

export interface ExamFieldMeta {
  id: ExamFieldId;
  label: string;
  shortLabel: string;
}

export const EXAM_FIELDS: readonly ExamFieldMeta[] = [
  { id: 'medical', label: 'Medical & Health', shortLabel: 'Medical' },
  { id: 'engineering', label: 'Engineering', shortLabel: 'Engineering' },
  { id: 'it', label: 'IT & Computing', shortLabel: 'IT & CSIT' },
  { id: 'management', label: 'Management', shortLabel: 'Management' },
  { id: 'ctevt', label: 'Technical / Vocational', shortLabel: 'CTEVT' },
  { id: 'public', label: 'Civil Service / Public', shortLabel: 'Loksewa' },
] as const;

export const TRACK_ORDER: readonly ExamTrack[] = [
  'UG Entrance',
  'License Exam',
  'CTEVT Diploma',
  'Public Service',
];

const KNOWN_FIELD: Record<string, ExamFieldId> = {
  cee: 'medical',
  nmcle: 'medical',
  ioe: 'engineering',
  nec: 'engineering',
  csit: 'it',
  cmat: 'management',
  ctevt: 'ctevt',
  loksewa: 'public',
};

const KNOWN_TRACK: Record<string, ExamTrack> = {
  cee: 'UG Entrance',
  nmcle: 'License Exam',
  ioe: 'UG Entrance',
  nec: 'License Exam',
  csit: 'UG Entrance',
  cmat: 'UG Entrance',
  ctevt: 'CTEVT Diploma',
  loksewa: 'Public Service',
};

export function classifyCourse(
  course: Pick<Course, 'id' | 'category' | 'name' | 'examType'>
): {
  field: ExamFieldId;
  track: ExamTrack;
} {
  if (
    course.examType &&
    TRACK_ORDER.includes(course.examType as ExamTrack) &&
    KNOWN_FIELD[course.id]
  ) {
    return {
      field: KNOWN_FIELD[course.id],
      track: course.examType as ExamTrack,
    };
  }

  const haystack = `${course.id} ${course.category} ${course.name} ${course.examType ?? ''}`.toLowerCase();

  const field: ExamFieldId =
    KNOWN_FIELD[course.id] ??
    (/medical|health|nmcle|cee|mbbs|nurs/.test(haystack)
      ? 'medical'
      : /csit|computing|\bit\b|software/.test(haystack)
        ? 'it'
        : /engineer|ioe|nec/.test(haystack)
          ? 'engineering'
          : /management|cmat|bba|bbm|bhm/.test(haystack)
            ? 'management'
            : /ctevt|diploma|pcl|vocational|technical/.test(haystack)
              ? 'ctevt'
              : 'public');

  const track: ExamTrack =
    KNOWN_TRACK[course.id] ??
    (course.examType && TRACK_ORDER.includes(course.examType as ExamTrack)
      ? (course.examType as ExamTrack)
      : /ctevt|diploma|pcl/.test(haystack)
        ? 'CTEVT Diploma'
        : /licen|council|nmcle|nec/.test(haystack)
          ? 'License Exam'
          : /loksewa|lok sewa|psc|public service|civil service/.test(haystack)
            ? 'Public Service'
            : 'UG Entrance');

  return { field, track };
}

export interface GroupedField extends ExamFieldMeta {
  courses: { course: Course; track: ExamTrack }[];
}

export function groupCoursesBySector(catalog: readonly Course[]): GroupedField[] {
  const bucket = new Map<ExamFieldId, { course: Course; track: ExamTrack }[]>();
  for (const field of EXAM_FIELDS) bucket.set(field.id, []);

  for (const course of catalog) {
    const { field, track } = classifyCourse(course);
    bucket.get(field)!.push({ course, track });
  }

  return EXAM_FIELDS.map(field => ({
    ...field,
    courses: bucket.get(field.id)!.sort(
      (a, b) => TRACK_ORDER.indexOf(a.track) - TRACK_ORDER.indexOf(b.track)
    ),
  })).filter(group => group.courses.length > 0);
}
