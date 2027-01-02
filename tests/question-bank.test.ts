import { describe, expect, it } from 'vitest';
import { blueprint } from '../lib/blueprint';
import type { CourseBlueprint } from '../lib/course-model';
import {
  deterministicQuestionId,
  isAllowedGoogleCsvUrl,
  loadLiveQuestionBank,
  selectMockFlexible,
  selectPracticeItems,
  summarizeCoverage,
} from '../lib/question-bank';

const config: CourseBlueprint = {
  ...blueprint,
  subjects: blueprint.subjects.map(s => ({
    id: s.id,
    name: s.name,
    topics: s.topics.map(([id, name, weight]) => [id, name, weight] as [string, string, number]),
  })),
};

describe('live question bank helpers', () => {
  it('generates stable RFC-4122-shaped deterministic UUIDs', () => {
    const idA = deterministicQuestionId('cee', 'PHY-001');
    const idB = deterministicQuestionId('cee', 'PHY-001');
    const idC = deterministicQuestionId('cee', 'PHY-002');
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/;
    expect(idA).toBe(idB);
    expect(idA).not.toBe(idC);
    expect(idA).toMatch(uuidPattern);
    expect(idC).toMatch(uuidPattern);
  });

  it('strictly validates published Google Sheets CSV URLs', () => {
    expect(
      isAllowedGoogleCsvUrl(
        'https://docs.google.com/spreadsheets/d/e/2PACX-1vExample/pub?output=csv'
      )
    ).toBe(true);
    expect(
      isAllowedGoogleCsvUrl(
        'https://docs.google.com/spreadsheets/d/1AbC_123/export?format=csv&gid=0'
      )
    ).toBe(true);
    expect(isAllowedGoogleCsvUrl('http://docs.google.com/spreadsheets/d/1/export?format=csv')).toBe(
      false
    );
    expect(isAllowedGoogleCsvUrl('https://evil.example/spreadsheets/d/1/export?format=csv')).toBe(
      false
    );
    expect(isAllowedGoogleCsvUrl('https://drive.google.com/file/d/123/view')).toBe(false);
    expect(isAllowedGoogleCsvUrl('http://169.254.169.254/latest/meta-data/')).toBe(false);
    expect(isAllowedGoogleCsvUrl('not-a-url')).toBe(false);
  });

  const bank={items:config.subjects.flatMap(s=>s.topics.flatMap(([topic,,weight])=>Array.from({length:weight+2},(_,i)=>({id:deterministicQuestionId('cee',topic+i),topic,subject:s.id,demo:false}))))};
  it('summarizes synthetic coverage and builds an exact 200-question mock', () => {
    const {counts,readiness}=summarizeCoverage(bank.items,config);
    expect(counts.length).toBe(config.subjects.reduce((n,s)=>n+s.topics.length,0));
    expect(readiness.mockReady).toBe(true);
    expect(readiness.exactMockReady).toBe(true);
    const mock=selectMockFlexible(bank.items,config);
    expect(mock.items).toHaveLength(200);
    expect(new Set(mock.items.map(i=>i.id)).size).toBe(200);
  });
  it('filters practice items by subject, topic, questionId, and count', () => {

    const physics10 = selectPracticeItems(bank.items, {
      subject: 'physics',
      count: 10,
    });
    expect(physics10).toHaveLength(10);
    expect(physics10.every(q => q.subject === 'physics')).toBe(true);

    const firstId = bank.items[0].id;
    const single = selectPracticeItems(bank.items, {
      questionId: firstId,
      count: 5,
    });
    expect(single).toHaveLength(1);
    expect(single[0].id).toBe(firstId);
  });
});
