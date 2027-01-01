import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'csv-parse/sync';
import { questionSchema, type QuestionInput } from './content';
import {
  LEVEL_TO_DIFFICULTY,
  mapCeeSubjectTopic,
  normalizeLevel,
  type ToughnessLevel,
} from './profile-options';

export const CEE_DATASET_RELATIVE_PATH = 'public/assets/aistudio/PEA-CEE-1000_37b3203e';
export const CEE_DATASET_DEFAULT_LICENSE = 'Original / PEA-CEE-1000 editorial set';

export type CeeDatasetRow = QuestionInput & {
  questionCode: string;
  subject: string;
  subtopic: string;
  level: ToughnessLevel;
  questionType: string;
  sourceItem: string;
  answerText: string;
};

export type CeeDatasetStats = {
  total: number;
  bySubject: { name: string; count: number }[];
  byLevel: { level: ToughnessLevel; difficulty: string; count: number }[];
  bySource: { source: string; count: number }[];
  byKey: { key: string; count: number }[];
  byType: { type: string; count: number }[];
  fileName: string;
};

type CachedDataset = {
  mtimeMs: number;
  rows: CeeDatasetRow[];
  stats: CeeDatasetStats;
};

let cache: CachedDataset | null = null;

function resolveDatasetPath(): string {
  return path.join(process.cwd(), CEE_DATASET_RELATIVE_PATH);
}

export function mapCeeRecord(
  record: Record<string, string>,
  defaults: { license?: string; demo?: boolean } = {}
): CeeDatasetRow {
  const get = (...keys: string[]) => {
    for (const key of keys) {
      const val = record[key];
      if (val !== undefined && String(val).trim() !== '') return String(val).trim();
    }
    return '';
  };

  const questionCode = get('ID', 'id', 'question_code', 'Question Code');
  const subject = get('Subject', 'subject') || 'General';
  const subtopic = get('Topic', 'topic', 'Subtopic', 'subtopic');
  const stem = get('Question', 'question', 'stem');
  const options = [
    get('Option A', 'option_a', 'A'),
    get('Option B', 'option_b', 'B'),
    get('Option C', 'option_c', 'C'),
    get('Option D', 'option_d', 'D'),
  ];
  const rawKey = get('Key', 'key', 'correct', 'correct_option');
  const answerText = get('Answer', 'answer');

  let correctIndex = 'ABCD'.indexOf(rawKey.toUpperCase());
  if (correctIndex < 0 && /^[1-4]$/.test(rawKey)) correctIndex = Number(rawKey) - 1;
  if (correctIndex < 0 && answerText) {
    correctIndex = options.findIndex(o => o === answerText || o.toLowerCase() === answerText.toLowerCase());
  }

  const level = normalizeLevel(get('Level', 'level', 'difficulty'));
  const difficulty = LEVEL_TO_DIFFICULTY[level];
  const questionType = get('Type', 'type', 'question_type') || 'Practice';
  const sourceItem = get('Item', 'item', 'source_item');
  const sourceBase = get('Source', 'source') || 'Original';
  const source = sourceItem ? `${sourceBase} (${sourceItem})` : sourceBase;
  const explanation = get('Explanation', 'explanation') || '[Explanation pending editorial review]';
  const license = get('License', 'license') || defaults.license || CEE_DATASET_DEFAULT_LICENSE;
  const topicSlug = mapCeeSubjectTopic(subject, subtopic);

  const parsed = questionSchema.parse({
    topic: topicSlug,
    stem,
    options,
    correct: correctIndex,
    explanation,
    source,
    license,
    difficulty,
    demo: defaults.demo ?? false,
    questionCode: questionCode || undefined,
    subject,
    subtopic: subtopic || undefined,
    level,
    questionType,
    sourceItem: sourceItem || undefined,
  });

  return {
    ...parsed,
    questionCode,
    subject,
    subtopic,
    level,
    questionType,
    sourceItem,
    answerText: answerText || options[correctIndex] || '',
  };
}

export function loadCeeDataset(): { rows: CeeDatasetRow[]; stats: CeeDatasetStats } {
  const filePath = resolveDatasetPath();
  const stat = fs.statSync(filePath);
  if (cache && cache.mtimeMs === stat.mtimeMs) {
    return { rows: cache.rows, stats: cache.stats };
  }

  const raw = fs.readFileSync(filePath, 'utf8');
  const records = parse(raw, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: true,
    max_record_size: 16000,
  }) as Record<string, string>[];

  const rows = records.map(r => mapCeeRecord(r));

  const subjectCounts = new Map<string, number>();
  const levelCounts = new Map<ToughnessLevel, number>();
  const sourceCounts = new Map<string, number>();
  const keyCounts = new Map<string, number>();
  const typeCounts = new Map<string, number>();

  for (const row of rows) {
    subjectCounts.set(row.subject, (subjectCounts.get(row.subject) ?? 0) + 1);
    levelCounts.set(row.level, (levelCounts.get(row.level) ?? 0) + 1);
    const srcGroup = row.source.replace(/\s*\(Q\d+\)$/i, '').trim() || 'Original';
    sourceCounts.set(srcGroup, (sourceCounts.get(srcGroup) ?? 0) + 1);
    const keyLetter = 'ABCD'[row.correct] ?? 'A';
    keyCounts.set(keyLetter, (keyCounts.get(keyLetter) ?? 0) + 1);
    typeCounts.set(row.questionType, (typeCounts.get(row.questionType) ?? 0) + 1);
  }

  const stats: CeeDatasetStats = {
    total: rows.length,
    bySubject: ['Physics', 'Chemistry', 'Botany', 'Zoology', 'MAT']
      .filter(s => subjectCounts.has(s))
      .map(name => ({ name, count: subjectCounts.get(name) ?? 0 })),
    byLevel: (['Basic', 'Standard', 'Advanced'] as ToughnessLevel[]).map(level => ({
      level,
      difficulty: LEVEL_TO_DIFFICULTY[level],
      count: levelCounts.get(level) ?? 0,
    })),
    bySource: [...sourceCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([source, count]) => ({ source, count })),
    byKey: ['A', 'B', 'C', 'D'].map(key => ({ key, count: keyCounts.get(key) ?? 0 })),
    byType: [...typeCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([type, count]) => ({ type, count })),
    fileName: 'PEA-CEE-1000',
  };

  cache = { mtimeMs: stat.mtimeMs, rows, stats };
  return { rows, stats };
}

export function getCeeDatasetStats(): CeeDatasetStats {
  return loadCeeDataset().stats;
}

export function filterCeeDataset(params: {
  q?: string;
  subject?: string;
  topic?: string;
  level?: string;
  page?: number;
  pageSize?: number;
}) {
  const { rows, stats } = loadCeeDataset();
  const q = (params.q ?? '').trim().toLowerCase();
  const subject = (params.subject ?? '').trim().toLowerCase();
  const topic = (params.topic ?? '').trim().toLowerCase();
  const level = (params.level ?? '').trim().toLowerCase();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 15));

  const filtered = rows.filter(row => {
    if (subject && subject !== 'all' && row.subject.toLowerCase() !== subject) return false;
    if (topic && topic !== 'all' && row.topic.toLowerCase() !== topic && row.subtopic.toLowerCase() !== topic) {
      return false;
    }
    if (level && level !== 'all' && row.level.toLowerCase() !== level && row.difficulty.toLowerCase() !== level) {
      return false;
    }
    if (q) {
      const hay = `${row.questionCode} ${row.subject} ${row.subtopic} ${row.stem} ${row.explanation}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    total: filtered.length,
    page,
    pageSize,
    stats,
  };
}
