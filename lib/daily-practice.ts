import samples from '../db/demo.json';

export type DailyQuestion = { topic: string; stem: string; options: string[]; correct: number; explanation: string };
export type DailyHistory = Record<string, number>;
const DAY_MS = 86_400_000;
export const DAILY_STORAGE_KEY = 'tests-mcq:daily-demo:v1';
export const DAILY_SAMPLE_COUNT = samples.length;

export function nepalDay(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map(key => parts.find(p => p.type === key)?.value).join('-');
}

export function shiftDay(day: string, offset: number): string {
  return new Date(Date.parse(day + 'T00:00:00Z') + offset * DAY_MS).toISOString().slice(0, 10);
}

export function dailyQuestion(day: string): DailyQuestion {
  const ordinal = Math.floor(Date.parse(day + 'T00:00:00Z') / DAY_MS);
  const index = ((ordinal % samples.length) + samples.length) % samples.length;
  const [topic, stem, options, correct, explanation] = samples[index] as [string, string, string[], number, string];
  return { topic, stem, options, correct, explanation };
}

export function validHistory(value: unknown): DailyHistory {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([day, answer]) =>
    /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) && Number.isInteger(answer) && answer >= 0 && answer < 4
  ));
}

export function practiceStreak(history: DailyHistory, today: string): number {
  let day = Object.hasOwn(history, today) ? today : shiftDay(today, -1);
  let streak = 0;
  while (Object.hasOwn(history, day)) { streak++; day = shiftDay(day, -1); }
  return streak;
}

export function recentDays(today: string): string[] {
  return Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6));
}
