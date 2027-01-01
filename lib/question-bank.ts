import { createHash } from 'node:crypto';
import { parse } from 'csv-parse/sync';
import type { CourseBlueprint } from './course-model';
import { flatten } from './course-model';
import type { Item } from './blueprint';
import { loadCeeDataset } from './cee-dataset';
import { parseImport, type QuestionInput } from './content';
import { readSheet, sheetSettings, validSource } from './sheets';
import { DIFFICULTY_TO_LEVEL } from './profile-options';

export type QuestionSourceKind = 'google-sheet' | 'dataset' | 'database' | 'none';

export type BankItem = Item & {
  difficulty: 'easy' | 'medium' | 'hard';
  level: string;
  questionCode: string | null;
  subjectName: string;
  subtopic: string | null;
  questionType: string | null;
  license: string;
};

export type LoadedBank = {
  source: QuestionSourceKind;
  sourceLabel: string;
  items: BankItem[];
  syncedAt: string;
  range?: string;
  warning?: string;
};

export type TopicCoverage = {
  topic: string;
  count: number;
  real: number;
};

export type ReadinessSummary = {
  mockReady: boolean;
  exactMockReady: boolean;
  totalQuestions: number;
  chaptersReady: number;
  totalChapters: number;
  shortChapters: { id: string; name: string; subject: string; weight: number; have: number }[];
  subjectCounts: { id: string; name: string; weight: number; have: number }[];
  usedSubjectFill: boolean;
};

const DEFAULT_CACHE_MS = 5 * 60 * 1000;

let sheetCache: {
  key: string;
  bank: LoadedBank;
  expiresAt: number;
} | null = null;

function cacheTtlMs(): number {
  const sec = Number(process.env.QUESTION_SHEET_CACHE_SECONDS);
  if (Number.isFinite(sec) && sec >= 10 && sec <= 3600) return sec * 1000;
  return DEFAULT_CACHE_MS;
}

/** Deterministic RFC-4122-shaped UUID derived from courseId + code/stem so existing UUID schemas work without DB imports. */
export function deterministicQuestionId(courseId: string, identity: string): string {
  const hex = createHash('sha256').update(`${courseId}\0${identity}`).digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    '4' + hex.slice(13, 16),
    '8' + hex.slice(17, 20),
    hex.slice(20, 32),
  ].join('-');
}

export function isAllowedGoogleCsvUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'docs.google.com' &&
      parsed.pathname.startsWith('/spreadsheets/')
    );
  } catch {
    return false;
  }
}

export function sheetSourceStatus() {
  const service = sheetSettings();
  const csvUrl = (process.env.GOOGLE_SHEET_CSV_URL ?? '').trim();
  const csvConfigured = Boolean(csvUrl && isAllowedGoogleCsvUrl(csvUrl));
  const mode = (process.env.QUESTION_SOURCE ?? 'auto').trim().toLowerCase();
  const serviceReady = Boolean(service.configured && validSource(service.id, service.range));
  return {
    mode,
    serviceConfigured: service.configured,
    serviceReady,
    sheetId: service.id,
    range: service.range,
    csvConfigured,
    liveSheetConfigured: serviceReady || csvConfigured,
    cacheSeconds: Math.round(cacheTtlMs() / 1000),
    lastSyncedAt: sheetCache?.bank.syncedAt ?? null,
    lastCount: sheetCache?.bank.items.length ?? null,
  };
}

export function invalidateSheetBankCache() {
  sheetCache = null;
}

function toBankItem(
  courseId: string,
  q: QuestionInput,
  subjectMap: Map<string, { subject: string; subjectName: string }>,
  index: number
): BankItem {
  const meta = subjectMap.get(q.topic);
  const code = q.questionCode?.trim() || '';
  const id = deterministicQuestionId(courseId, code || `${q.topic}\0${q.stem.trim().toLowerCase()}\0${index}`);
  return {
    id,
    topic: q.topic,
    subject: meta?.subject ?? q.subject?.toLowerCase() ?? 'general',
    subjectName: meta?.subjectName ?? q.subject ?? 'General',
    stem: q.stem,
    options: [...q.options],
    correct: q.correct,
    explanation: q.explanation,
    source: q.source,
    demo: Boolean(q.demo),
    difficulty: q.difficulty,
    level: q.level ?? DIFFICULTY_TO_LEVEL[q.difficulty],
    questionCode: code || null,
    subtopic: q.subtopic ?? null,
    questionType: q.questionType ?? null,
    license: q.license,
  };
}

function buildSubjectMap(config: CourseBlueprint) {
  const map = new Map<string, { subject: string; subjectName: string }>();
  for (const ch of flatten(config)) {
    map.set(ch.id, { subject: ch.subject, subjectName: ch.subjectName });
  }
  return map;
}

async function fetchPublishedCsvBank(
  courseId: string,
  config: CourseBlueprint,
  csvUrl: string
): Promise<LoadedBank> {
  if (!isAllowedGoogleCsvUrl(csvUrl)) {
    throw Error('GOOGLE_SHEET_CSV_URL must be an https://docs.google.com/spreadsheets/ URL');
  }
  const response = await fetch(csvUrl, {
    cache: 'no-store',
    redirect: 'follow',
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    throw Error('Unable to fetch published Google Sheet CSV (HTTP ' + response.status + ')');
  }
  // Double-check final redirected URL stays on Google domains.
  const finalUrl = response.url;
  if (finalUrl) {
    const parsed = new URL(finalUrl);
    if (
      parsed.protocol !== 'https:' ||
      (!parsed.hostname.endsWith('.google.com') &&
        !parsed.hostname.endsWith('.googleusercontent.com'))
    ) {
      throw Error('Unexpected redirect while fetching Google Sheet CSV');
    }
  }
  const raw = await response.text();
  if (raw.length > 4_000_000) throw Error('Google Sheet CSV exceeds 4 MB');
  // Quick sanity check so HTML login pages fail with a clear actionable message.
  if (raw.trimStart().startsWith('<!DOCTYPE') || raw.trimStart().startsWith('<html')) {
    throw Error('Google Sheet URL returned an HTML sign-in page. Publish it to the web as CSV or use a service account.');
  }
  // Ensure CSV parses cleanly with non-empty header.
  const previewRows = parse(raw, { to_line: 2, skip_empty_lines: true });
  if (!previewRows.length) throw Error('Google Sheet CSV is empty');

  const allowedTopics = flatten(config).map(t => t.id);
  const parsed = parseImport(raw, allowedTopics, {
    license: 'Google Sheets live question bank',
    demo: false,
  });
  const subjectMap = buildSubjectMap(config);
  return {
    source: 'google-sheet',
    sourceLabel: 'Live Google Sheet (CSV)',
    items: parsed.map((q, i) => toBankItem(courseId, q, subjectMap, i)),
    syncedAt: new Date().toISOString(),
  };
}

async function fetchServiceAccountBank(
  courseId: string,
  config: CourseBlueprint
): Promise<LoadedBank> {
  const settings = sheetSettings();
  const defaultTopic = flatten(config)[0]?.id ?? 'mechanics';
  const fetched = await readSheet({
    topic: defaultTopic,
    license: 'Google Sheets live question bank',
    demo: false,
    strictChapter: false,
  });
  const subjectMap = buildSubjectMap(config);
  const allowedTopics = new Set(flatten(config).map(t => t.id));
  const items = fetched.rows
    .filter(r => allowedTopics.has(r.question.topic))
    .map((r, i) => toBankItem(courseId, r.question, subjectMap, i));
  return {
    source: 'google-sheet',
    sourceLabel: 'Live Google Sheet',
    items,
    range: fetched.range,
    syncedAt: new Date().toISOString(),
  };
}

/**
 * Loads the active external question bank (Google Sheet live -> optional local PEA-CEE-1000 fallback).
 * Returns null when the app should read from the Supabase `questions` table instead.
 */
export async function loadLiveQuestionBank(
  courseId: string,
  config: CourseBlueprint,
  options: { forceRefresh?: boolean } = {}
): Promise<LoadedBank | null> {
  const status = sheetSourceStatus();
  const mode = status.mode; // 'auto' | 'sheet' | 'dataset' | 'db'

  if (mode === 'db') return null;

  // Currently the primary live Sheet / PEA-CEE-1000 dataset serves the CEE-UG bank.
  const isCee = courseId === 'cee';
  if (!isCee && mode !== 'sheet') return null;

  const canUseSheet = status.serviceReady || status.csvConfigured;
  if (canUseSheet && isCee) {
    const cacheKey = `${courseId}:${status.serviceReady ? `${status.sheetId}|${status.range}` : process.env.GOOGLE_SHEET_CSV_URL}`;
    const now = Date.now();
    if (!options.forceRefresh && sheetCache && sheetCache.key === cacheKey && sheetCache.expiresAt > now) {
      return sheetCache.bank;
    }
    try {
      const bank = status.serviceReady
        ? await fetchServiceAccountBank(courseId, config)
        : await fetchPublishedCsvBank(courseId, config, (process.env.GOOGLE_SHEET_CSV_URL ?? '').trim());
      sheetCache = { key: cacheKey, bank, expiresAt: now + cacheTtlMs() };
      return bank;
    } catch (err) {
      // Serve stale snapshot if available so an active student session never crashes on transient API blips.
      if (sheetCache && sheetCache.key === cacheKey) {
        return {
          ...sheetCache.bank,
          warning: (err as Error).message,
        };
      }
      if (mode === 'sheet') throw err;
      // In auto mode, fall back cleanly to local dataset when Sheets temporarily fails.
      if (isCee) {
        const fallback = loadDatasetBank(courseId, config);
        if (fallback) {
          return { ...fallback, warning: 'Google Sheet unreachable (' + (err as Error).message + '); serving cached PEA-CEE-1000 bank.' };
        }
      }
      throw err;
    }
  }

  if (mode === 'sheet') {
    throw Error(
      'Google Sheet source is not configured. Set GOOGLE_SHEET_ID + service account credentials OR GOOGLE_SHEET_CSV_URL.'
    );
  }

  // Auto / dataset mode for CEE when Sheets credentials are not set yet.
  if (isCee && (mode === 'dataset' || mode === 'auto')) {
    return loadDatasetBank(courseId, config);
  }

  return null;
}

export function loadDatasetBank(courseId: string, config: CourseBlueprint): LoadedBank | null {
  try {
    const { rows } = loadCeeDataset();
    if (!rows.length) return null;
    const subjectMap = buildSubjectMap(config);
    return {
      source: 'dataset',
      sourceLabel: 'PEA-CEE-1000 dataset',
      items: rows.map((r, i) => toBankItem(courseId, r, subjectMap, i)),
      syncedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function summarizeCoverage(
  items: Pick<BankItem, 'topic' | 'subject' | 'demo'>[],
  config: CourseBlueprint
): { counts: TopicCoverage[]; readiness: ReadinessSummary } {
  const flat = flatten(config);
  const byTopic = new Map<string, { count: number; real: number }>();
  const bySubject = new Map<string, number>();

  for (const item of items) {
    const cur = byTopic.get(item.topic) ?? { count: 0, real: 0 };
    cur.count++;
    if (!item.demo) cur.real++;
    byTopic.set(item.topic, cur);
    if (!item.demo) {
      bySubject.set(item.subject, (bySubject.get(item.subject) ?? 0) + 1);
    }
  }

  const counts: TopicCoverage[] = [...byTopic.entries()].map(([topic, val]) => ({
    topic,
    count: val.count,
    real: val.real,
  }));

  const shortChapters = flat
    .map(ch => ({
      id: ch.id,
      name: ch.name,
      subject: ch.subject,
      weight: ch.weight,
      have: byTopic.get(ch.id)?.real ?? 0,
    }))
    .filter(c => c.have < c.weight);

  const subjectCounts = config.subjects.map(s => ({
    id: s.id,
    name: s.name,
    weight: s.topics.reduce((acc, t) => acc + t[2], 0),
    have: bySubject.get(s.id) ?? 0,
  }));

  const exactMockReady = flat.length > 0 && shortChapters.length === 0;
  const subjectReady =
    config.subjects.length > 0 && subjectCounts.every(s => s.have >= s.weight);
  const mockReady = exactMockReady || subjectReady;

  return {
    counts,
    readiness: {
      mockReady,
      exactMockReady,
      totalQuestions: items.filter(i => !i.demo).length,
      chaptersReady: flat.length - shortChapters.length,
      totalChapters: flat.length,
      shortChapters,
      subjectCounts,
      usedSubjectFill: mockReady && !exactMockReady,
    },
  };
}

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Selects a full mock matching exact blueprint chapter weights first,
 * and if a few chapters are short, fills those exact missing slots from unused
 * questions in the SAME subject so total subject weights (e.g. 50/50/40/40/20 = 200)
 * remain strictly accurate.
 */
export function selectMockFlexible<T extends { id: string; topic: string; subject: string }>(
  bank: T[],
  config: CourseBlueprint
): { items: T[]; usedSubjectFill: boolean } {
  const selected: T[] = [];
  const used = new Set<string>();
  let usedSubjectFill = false;

  for (const subject of config.subjects) {
    const subjectPool = shuffle(bank.filter(q => q.subject === subject.id));
    let subjectDeficit = 0;

    for (const [topicId, , weight] of subject.topics) {
      const candidates = subjectPool.filter(q => q.topic === topicId && !used.has(q.id));
      const take = candidates.slice(0, weight);
      for (const q of take) {
        selected.push(q);
        used.add(q.id);
      }
      if (take.length < weight) subjectDeficit += weight - take.length;
    }

    if (subjectDeficit > 0) {
      usedSubjectFill = true;
      const fillCandidates = subjectPool.filter(q => !used.has(q.id));
      if (fillCandidates.length < subjectDeficit) {
        throw new Error(
          `Not enough questions in ${subject.name} (need ${subject.topics.reduce((a, t) => a + t[2], 0)}, have ${subjectPool.length})`
        );
      }
      for (const q of fillCandidates.slice(0, subjectDeficit)) {
        selected.push(q);
        used.add(q.id);
      }
    }
  }

  return { items: selected, usedSubjectFill };
}

export function selectPracticeItems<T extends { id: string; topic: string; subject: string; demo: boolean }>(
  bank: T[],
  opts: {
    subject?: string;
    topic?: string;
    count: number;
    questionId?: string;
    includeDemo?: boolean;
  }
): T[] {
  let pool = bank.filter(q => (opts.includeDemo || !q.demo));
  if (opts.questionId) {
    pool = pool.filter(q => q.id === opts.questionId);
    return pool.slice(0, 1);
  }
  if (opts.subject) pool = pool.filter(q => q.subject === opts.subject);
  if (opts.topic) pool = pool.filter(q => q.topic === opts.topic);
  return shuffle(pool).slice(0, opts.count);
}
