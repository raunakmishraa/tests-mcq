import { describe, it, expect } from 'vitest';
import { dailyQuestion, nepalDay, shiftDay, recentDays, practiceStreak, validHistory, DAILY_SAMPLE_COUNT } from '../lib/daily-practice';
describe('Daily demo practice', () => {
  it('changes date at midnight in Nepal, not UTC', () => {
    expect(nepalDay(new Date('2026-12-29T18:14:59Z'))).toBe('2026-12-29');
    expect(nepalDay(new Date('2026-12-29T18:15:00Z'))).toBe('2026-12-30');
  });
  it('rotates through the ten distinct original samples', () => {
    const first='2026-12-29';
    const stems=Array.from({length:DAILY_SAMPLE_COUNT},(_,i)=>dailyQuestion(shiftDay(first,i)).stem);
    expect(new Set(stems).size).toBe(DAILY_SAMPLE_COUNT);
    expect(dailyQuestion(shiftDay(first,DAILY_SAMPLE_COUNT))).toEqual(dailyQuestion(first));
  });
  it('retains yesterday’s streak until today is answered and resets after missed days', () => {
    const history={'2026-12-27':1,'2026-12-28':0};
    expect(practiceStreak(history,'2026-12-29')).toBe(2);
    expect(practiceStreak({...history,'2026-12-29':2},'2026-12-29')).toBe(3);
    expect(practiceStreak(history,'2026-12-30')).toBe(0);
  });
  it('validates malformed persisted history and generates a seven day range', () => {
    expect(validHistory({'2026-12-29':0,'2026-12-28':9,'invalid':2})).toEqual({'2026-12-29':0});
    expect(validHistory(null)).toEqual({});
    expect(recentDays('2026-12-29')).toEqual(['2026-12-23','2026-12-24','2026-12-25','2026-12-26','2026-12-27','2026-12-28','2026-12-29']);
  });
});
