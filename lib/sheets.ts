import { createHash, createSign } from 'node:crypto';
import { questionSchema, type QuestionInput } from './content';
import {
  LEVEL_TO_DIFFICULTY,
  mapCeeSubjectTopic,
  normalizeDifficulty,
  normalizeLevel,
} from './profile-options';

export const PENDING_EXPLANATION = '[Explanation pending editorial review]';

export type SheetInput = {
  topic: string;
  license: string;
  demo: boolean;
  strictChapter?: boolean;
};

export type SheetRow = {
  question: QuestionInput;
  key: string | null;
};

const digest = (s: string) => createHash('sha256').update(s).digest('hex');
const normalize = (s: unknown) => String(s ?? '').trim();

export function parseSheet(
  values: unknown[][],
  defaults: SheetInput,
  sourceId: string
): SheetRow[] {
  if (values.length < 2 || values.length > 1001) {
    throw Error('Sheet must have a header and 1–1000 data rows');
  }
  const headers = values[0].map(v => normalize(v).toLowerCase().replace(/[ -]+/g, '_'));
  const nonEmptyHeaders = headers.filter(Boolean);
  if (new Set(nonEmptyHeaders).size !== nonEmptyHeaders.length) {
    throw Error('Duplicate sheet headers');
  }

  const column = (...names: string[]) => headers.findIndex(h => names.includes(h));
  const stem = column('question', 'stem');
  const opts = [
    column('option_a', 'a'),
    column('option_b', 'b'),
    column('option_c', 'c'),
    column('option_d', 'd'),
  ];
  const correct = column('key', 'correct_option', 'correct', 'answer');
  const answerCol = column('answer');
  if ([stem, ...opts, correct].some(i => i < 0)) {
    throw Error(
      'Required headers: question, option_a, option_b, option_c, option_d, key (or correct_option)'
    );
  }

  const rows: SheetRow[] = [];
  const keys = new Set<string>();
  const topicCol = column('topic', 'subtopic');
  const subjectCol = column('subject');
  const levelCol = column('level');
  const diffCol = column('difficulty');
  const typeCol = column('type', 'question_type');
  const itemCol = column('item', 'source_item');
  const idCol = column('id', 'question_id', 'question_code');
  const explanationCol = column('explanation');
  const sourceCol = column('source');
  const licenseCol = column('license');

  for (const [index, row] of values.slice(1).entries()) {
    if (!row.some(v => normalize(v))) continue;
    const v = (i: number) => (i < 0 ? '' : normalize(row[i]));
    const options = opts.map(v);
    const rawCorrect = v(correct);
    const letter = 'ABCD'.indexOf(rawCorrect.toUpperCase());
    const numeric = /^[1-4]$/.test(rawCorrect) ? Number(rawCorrect) - 1 : -1;
    let selected =
      rawCorrect.length === 1 && letter >= 0
        ? letter
        : numeric >= 0
          ? numeric
          : options.indexOf(rawCorrect);
    if (selected < 0 && answerCol >= 0) {
      const ans = v(answerCol);
      selected = options.findIndex(o => o === ans);
    }

    const subject = v(subjectCol);
    const rawTopic = v(topicCol);
    const isSlugTopic = rawTopic && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(rawTopic);

    if (defaults.strictChapter && isSlugTopic && rawTopic !== defaults.topic) {
      throw Error('Sheet row ' + (index + 2) + ': topic does not match selected chapter');
    }

    const resolvedTopic = defaults.strictChapter
      ? defaults.topic
      : isSlugTopic
        ? rawTopic
        : subject
          ? mapCeeSubjectTopic(subject, rawTopic)
          : defaults.topic;

    const rawLevel = v(levelCol);
    const rawDiff = v(diffCol);
    const level = rawLevel
      ? normalizeLevel(rawLevel)
      : rawDiff
        ? normalizeLevel(rawDiff)
        : undefined;
    const difficulty = rawLevel
      ? LEVEL_TO_DIFFICULTY[normalizeLevel(rawLevel)]
      : rawDiff
        ? normalizeDifficulty(rawDiff)
        : 'medium';

    const questionCode = v(idCol);
    const sourceBase = v(sourceCol) || 'Google Sheets editorial import';
    const sourceItem = v(itemCol);
    const source = sourceItem ? `${sourceBase} (${sourceItem})` : sourceBase;

    const parsed = questionSchema.safeParse({
      topic: resolvedTopic,
      stem: v(stem),
      options,
      correct: selected,
      explanation: v(explanationCol) || PENDING_EXPLANATION,
      source,
      license: v(licenseCol) || defaults.license,
      difficulty,
      demo: defaults.demo,
      questionCode: questionCode || undefined,
      subject: subject || undefined,
      subtopic: rawTopic && !isSlugTopic ? rawTopic : undefined,
      level,
      questionType: v(typeCol) || undefined,
      sourceItem: sourceItem || undefined,
    });

    if (!parsed.success) {
      throw Error(
        'Sheet row ' +
          (index + 2) +
          ': ' +
          parsed.error.issues.map(i => i.path.join('.') + ' ' + i.message).join('; ')
      );
    }

    const key = questionCode ? digest(sourceId + '\0' + questionCode) : null;
    const unique = key ?? digest(parsed.data.stem.toLowerCase());
    if (keys.has(unique)) throw Error('Duplicate source row at ' + (index + 2));
    keys.add(unique);
    rows.push({ question: parsed.data, key });
  }

  if (!rows.length) throw Error('No questions found');
  return rows;
}

export function validSource(id: string, range: string) {
  return (
    id.length <= 200 &&
    range.length <= 160 &&
    /^[A-Za-z0-9_-]+$/.test(id) &&
    /^.+!A1:[A-Z](?:[1-9]\d{0,2}|100[01])$/.test(range)
  );
}

export function sheetSettings() {
  const id = process.env.GOOGLE_SHEET_ID ?? '';
  const range = process.env.GOOGLE_SHEET_RANGE ?? 'Questions!A1:O1001';
  return {
    id,
    range,
    configured: !!(
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
      process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY
    ),
  };
}

export async function readSheet(
  defaults: SheetInput,
  source?: { id: string; range: string }
) {
  const settings = sheetSettings();
  const { id, range } = source ?? settings;
  if (!settings.configured || !validSource(id, range)) {
    throw Error('Google Sheets credentials or bounded range not configured');
  }
  const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const tokenUrl = 'https://oauth2.googleapis.com/token';
  const message =
    b64({ alg: 'RS256', typ: 'JWT' }) +
    '.' +
    b64({
      iss: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      scope: 'https://www.googleapis.com/auth/spreadsheets.readonly',
      aud: tokenUrl,
      iat: now,
      exp: now + 3600,
    });
  const assertion =
    message +
    '.' +
    createSign('RSA-SHA256')
      .update(message)
      .sign(
        process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY!.replace(/\\n/g, '\n'),
        'base64url'
      );
  const token = await fetch(tokenUrl, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  if (!token.ok) throw Error('Google service account authentication failed');
  const { access_token } = await token.json();
  if (typeof access_token !== 'string') throw Error('Google token missing');

  const response = await fetch(
    'https://sheets.googleapis.com/v4/spreadsheets/' +
      encodeURIComponent(id) +
      '/values/' +
      encodeURIComponent(range) +
      '?valueRenderOption=FORMATTED_VALUE',
    {
      headers: { Authorization: 'Bearer ' + access_token },
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    }
  );
  if (!response.ok) {
    throw Error('Unable to read Google Sheet; check sharing and range');
  }
  const raw = await response.text();
  if (raw.length > 4_000_000) throw Error('Sheet response too large');
  const data = JSON.parse(raw);
  const sourceId = id + ':' + range.split('!')[0];
  const rows = parseSheet(data.values ?? [], defaults, sourceId);
  return { rows, range, hash: digest(JSON.stringify({ id, range, rows })) };
}
