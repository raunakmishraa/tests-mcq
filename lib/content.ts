import { z } from 'zod';
import { parse } from 'csv-parse/sync';
import { topics } from './blueprint';
import {
  LEVEL_TO_DIFFICULTY,
  mapCeeSubjectTopic,
  normalizeDifficulty,
  normalizeLevel,
} from './profile-options';

export const questionSchema = z.object({
  topic: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  stem: z.string().trim().min(8).max(3000),
  options: z
    .array(z.string().trim().min(1).max(1000))
    .length(4)
    // Exact trimmed equality preserves genetics alleles like "TT × tt" vs "Tt × tt"
    .refine(a => new Set(a.map(x => x.trim())).size === 4, 'Options must be unique'),
  correct: z.number().int().min(0).max(3),
  explanation: z.string().trim().min(5).max(5000),
  source: z.string().trim().min(3).max(1000),
  license: z.string().trim().min(3).max(500),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  demo: z.boolean().default(false),
  questionCode: z.string().trim().max(40).optional(),
  subject: z.string().trim().max(80).optional(),
  subtopic: z.string().trim().max(160).optional(),
  level: z.enum(['Basic', 'Standard', 'Advanced']).optional(),
  questionType: z.string().trim().max(60).optional(),
  sourceItem: z.string().trim().max(40).optional(),
});

export type QuestionInput = z.infer<typeof questionSchema>;

function pick(row: Record<string, string>, ...keys: string[]): string {
  const lowered = new Map<string, string>();
  for (const [k, v] of Object.entries(row)) {
    lowered.set(k.trim().toLowerCase().replace(/[ -]+/g, '_'), String(v ?? '').trim());
  }
  for (const key of keys) {
    const val = lowered.get(key.toLowerCase().replace(/[ -]+/g, '_'));
    if (val !== undefined && val !== '') return val;
  }
  return '';
}

export function parseImport(
  csv: string,
  allowedTopics: readonly string[] = topics.map(t => t.id),
  defaults?: { license?: string; demo?: boolean }
): QuestionInput[] {
  if (csv.length > 2_500_000) throw new Error('CSV exceeds 2.5 MB');
  const rows = parse(csv, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: true,
    max_record_size: 16000,
  }) as Record<string, string>[];
  if (!rows.length || rows.length > 1000) {
    throw new Error('Import requires 1–1000 rows');
  }

  return rows.map((r, i) => {
    const rawCorrect = pick(r, 'correct', 'correct_option', 'key', 'answer');
    const options = [
      pick(r, 'option_a', 'a'),
      pick(r, 'option_b', 'b'),
      pick(r, 'option_c', 'c'),
      pick(r, 'option_d', 'd'),
    ];
    let index = ['A', 'B', 'C', 'D'].indexOf(rawCorrect.toUpperCase());
    if (index < 0 && /^[1-4]$/.test(rawCorrect)) index = Number(rawCorrect) - 1;
    if (index < 0) {
      const answerVal = pick(r, 'answer');
      if (answerVal) index = options.findIndex(o => o === answerVal);
    }

    const subject = pick(r, 'subject');
    const rawTopic = pick(r, 'topic', 'subtopic');
    const isLegacyTopicSlug =
      rawTopic && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(rawTopic) && allowedTopics.includes(rawTopic);
    const resolvedTopic = isLegacyTopicSlug
      ? rawTopic
      : subject
        ? mapCeeSubjectTopic(subject, rawTopic)
        : rawTopic;

    const rawLevel = pick(r, 'level');
    const rawDifficulty = pick(r, 'difficulty');
    const level = rawLevel ? normalizeLevel(rawLevel) : rawDifficulty ? normalizeLevel(rawDifficulty) : undefined;
    const difficulty = rawLevel
      ? LEVEL_TO_DIFFICULTY[normalizeLevel(rawLevel)]
      : rawDifficulty
        ? normalizeDifficulty(rawDifficulty)
        : 'medium';

    const sourceBase = pick(r, 'source') || 'CSV editorial import';
    const sourceItem = pick(r, 'item', 'source_item');
    const source = sourceItem ? `${sourceBase} (${sourceItem})` : sourceBase;
    const license =
      pick(r, 'license') ||
      defaults?.license ||
      'Original or rights-cleared content';
    const demoFlag = pick(r, 'demo');
    const demo = demoFlag ? demoFlag.toLowerCase() === 'true' : (defaults?.demo ?? false);

    const result = questionSchema.safeParse({
      topic: resolvedTopic,
      stem: pick(r, 'stem', 'question'),
      options,
      correct: index,
      explanation: pick(r, 'explanation') || '[Explanation pending editorial review]',
      source,
      license,
      difficulty,
      demo,
      questionCode: pick(r, 'id', 'question_id', 'question_code') || undefined,
      subject: subject || undefined,
      subtopic: rawTopic && !isLegacyTopicSlug ? rawTopic : undefined,
      level,
      questionType: pick(r, 'type', 'question_type') || undefined,
      sourceItem: sourceItem || undefined,
    });

    if (!result.success) {
      throw new Error(
        'Row ' +
          (i + 2) +
          ': ' +
          result.error.issues.map(e => e.path.join('.') + ' ' + e.message).join('; ')
      );
    }
    if (!allowedTopics.includes(result.data.topic)) {
      throw new Error('Row ' + (i + 2) + ': Unknown topic code "' + result.data.topic + '"');
    }
    return result.data;
  });
}
