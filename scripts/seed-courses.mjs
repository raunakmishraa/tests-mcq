import pg from 'pg';
import { readFileSync } from 'node:fs';
import { blueprint } from '../lib/blueprint.ts';

if (!process.env.DATABASE_URL) {
  throw Error('Set DATABASE_URL to your Supabase PostgreSQL connection string before seeding courses.');
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const toSlug = value =>
  String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72) || 'topic';

function buildDraftBlueprint(seed, bankId) {
  if (seed.id === 'cee') return blueprint;
  const subjects = (seed.syllabus ?? []).map(sub => {
    const count = Math.max(1, sub.chapters.length);
    return {
      id: toSlug(sub.id || sub.name),
      name: sub.name,
      topics: sub.chapters.map((ch, idx) => [
        toSlug(`${sub.id || sub.name}-${idx + 1}-${ch.name}`),
        ch.name,
        Math.max(1, Math.round((seed.questionCount ?? 100) / Math.max(1, seed.syllabus.length) / count)),
      ]),
    };
  });
  return {
    id: bankId,
    name: seed.name,
    version: 'Syllabus Draft',
    questionCount: seed.questionCount ?? 100,
    durationSeconds: (seed.durationMinutes ?? 120) * 60,
    correct: 4,
    incorrect: seed.markingRule?.toLowerCase().includes('no negative') ? 0 : -1,
    unanswered: 0,
    subjects,
  };
}

const c = await pool.connect();
try {
  await c.query('BEGIN');
  await c.query(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'));

  const seeds = JSON.parse(readFileSync(new URL('../db/courses.json', import.meta.url), 'utf8'));
  for (const seed of seeds) {
    const bank = seed.blueprintId ?? 'course:' + seed.id;
    const config = buildDraftBlueprint(seed, bank);
    await c.query('INSERT INTO blueprints(id,config) VALUES($1,$2) ON CONFLICT DO NOTHING', [
      bank,
      JSON.stringify(config),
    ]);
    await c.query(
      `INSERT INTO course_catalog (
        id, name, short_name, category, exam_type, authority, description,
        format_summary, marking_rule, question_count, duration_minutes, syllabus,
        status, blueprint_id, draft_config, revision
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        short_name = EXCLUDED.short_name,
        category = EXCLUDED.category,
        exam_type = EXCLUDED.exam_type,
        authority = EXCLUDED.authority,
        description = EXCLUDED.description,
        format_summary = EXCLUDED.format_summary,
        marking_rule = EXCLUDED.marking_rule,
        question_count = EXCLUDED.question_count,
        duration_minutes = EXCLUDED.duration_minutes,
        syllabus = EXCLUDED.syllabus,
        updated_at = now()`,
      [
        seed.id,
        seed.name,
        seed.shortName,
        seed.category,
        seed.examType ?? null,
        seed.authority ?? null,
        seed.description,
        seed.formatSummary ?? null,
        seed.markingRule ?? null,
        seed.questionCount ?? null,
        seed.durationMinutes ?? null,
        JSON.stringify(seed.syllabus ?? []),
        seed.status,
        bank,
        JSON.stringify(config),
        seed.id === 'cee' ? 1 : 0,
      ]
    );
  }

  await c.query('COMMIT');
  console.log(`Synced ${seeds.length} core exams and syllabus outlines to Supabase PostgreSQL.`);
} catch (e) {
  await c.query('ROLLBACK');
  throw e;
} finally {
  c.release();
  await pool.end();
}
