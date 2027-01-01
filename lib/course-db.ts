import { db } from './db';
import { courses } from './courses';
import { blueprint } from './blueprint';
import {
  blankBlueprint,
  type CourseRecord,
  type PublicCourse,
  type CourseBlueprint,
} from './course-model';

type Queryable = { query: (sql: string, params?: any[]) => Promise<{ rows: any[] }> };

const select = `SELECT
  c.id,
  c.name,
  c.short_name AS "shortName",
  c.category,
  c.exam_type AS "examType",
  c.authority,
  c.description,
  c.format_summary AS "formatSummary",
  c.marking_rule AS "markingRule",
  c.question_count AS "questionCount",
  c.duration_minutes AS "durationMinutes",
  c.syllabus,
  c.status,
  c.blueprint_id AS "blueprintId",
  c.revision,
  b.config AS blueprint,
  c.draft_config AS draft
FROM course_catalog c
JOIN blueprints b ON b.id = c.blueprint_id`;

const seedOrder = new Map(courses.map((c, idx) => [c.id, idx]));

function fallbackCatalog(): PublicCourse[] {
  return courses.map(c => ({
    ...c,
    blueprintId: c.blueprintId ?? 'course:' + c.id,
    revision: c.id === 'cee' ? 1 : 0,
    blueprint: (c.id === 'cee'
      ? blueprint
      : blankBlueprint('course:' + c.id, c.name)) as CourseBlueprint,
  }));
}

function hydrateFromSeed(row: CourseRecord): CourseRecord {
  const seed = courses.find(c => c.id === row.id);
  if (!seed) return row;
  return {
    ...row,
    examType: row.examType || seed.examType,
    authority: row.authority || seed.authority,
    formatSummary: row.formatSummary || seed.formatSummary,
    markingRule: row.markingRule || seed.markingRule,
    questionCount: row.questionCount ?? seed.questionCount ?? null,
    durationMinutes: row.durationMinutes ?? seed.durationMinutes ?? null,
    syllabus: Array.isArray(row.syllabus) && row.syllabus.length ? row.syllabus : seed.syllabus,
  };
}

export async function listCourses(c: Queryable = db()): Promise<CourseRecord[]> {
  const rows = (
    await c.query(
      select + " ORDER BY (c.status='available') DESC, c.created_at, c.id"
    )
  ).rows as CourseRecord[];
  return rows
    .map(hydrateFromSeed)
    .sort((a, b) => {
      if (a.status === 'available' && b.status !== 'available') return -1;
      if (b.status === 'available' && a.status !== 'available') return 1;
      return (seedOrder.get(a.id) ?? 999) - (seedOrder.get(b.id) ?? 999);
    });
}

export async function getCourse(
  c: Queryable,
  id: string,
  lock = false
): Promise<CourseRecord | undefined> {
  const row = (
    await c.query(select + ' WHERE c.id=$1' + (lock ? ' FOR UPDATE OF c' : ''), [id])
  ).rows[0] as CourseRecord | undefined;
  return row ? hydrateFromSeed(row) : undefined;
}

export function publicCourse(c: CourseRecord): PublicCourse {
  const { draft, ...rest } = c;
  return {
    ...rest,
    blueprint:
      c.status === 'available'
        ? c.blueprint
        : blankBlueprint(c.blueprintId, c.name),
  };
}

export async function publicCatalog(): Promise<PublicCourse[]> {
  // The unconfigured public preview may display the static syllabus catalogue.
  // In demo/preview mode, also fall back if PostgreSQL is unreachable so public
  // pages stay usable. Production (DEMO_MODE !== 'true') never hides an outage.
  if (!process.env.DATABASE_URL) return fallbackCatalog();
  try {
    return (await listCourses()).map(publicCourse);
  } catch (e) {
    if (process.env.DEMO_MODE === 'true') return fallbackCatalog();
    throw e;
  }
}
