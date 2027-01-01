import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { topics } from '../lib/blueprint';
import { loadCeeDataset, filterCeeDataset } from '../lib/cee-dataset';
import { parseImport } from '../lib/content';
import { parseSheet, validSource } from '../lib/sheets';
import { EXAM_TARGET_OPTIONS, profileUpdateSchema } from '../lib/profile-options';

const validTopicIds = new Set<string>(topics.map(t => t.id));

describe('PEA-CEE-1000 dataset', () => {
  it('parses all 1,000 questions with exact distributions and valid blueprint topics', () => {
    const { rows, stats } = loadCeeDataset();
    expect(rows.length).toBe(1000);
    expect(stats.total).toBe(1000);

    const bySubject = Object.fromEntries(stats.bySubject.map(s => [s.name, s.count]));
    expect(bySubject).toEqual({
      Physics: 225,
      Chemistry: 225,
      Botany: 225,
      Zoology: 225,
      MAT: 100,
    });

    const byLevel = Object.fromEntries(stats.byLevel.map(l => [l.level, l.count]));
    expect(byLevel).toEqual({
      Basic: 225,
      Standard: 591,
      Advanced: 184,
    });

    const byKey = Object.fromEntries(stats.byKey.map(k => [k.key, k.count]));
    expect(byKey).toEqual({ A: 250, B: 250, C: 250, D: 250 });

    for (const row of rows) {
      expect(row.questionCode.length).toBeGreaterThan(0);
      expect(row.subtopic.length).toBeGreaterThan(0);
      expect(validTopicIds.has(row.topic)).toBe(true);
      expect(row.options).toHaveLength(4);
      expect(row.explanation.length).toBeGreaterThanOrEqual(5);
    }

    // Genetics case-sensitivity regression check (BOT-076)
    const bot76 = rows.find(r => r.questionCode === 'BOT-076');
    expect(bot76).toBeDefined();
    expect(new Set(bot76!.options).size).toBe(4);
  });

  it('filters by subject, toughness level, and question code', () => {
    const phyAdv = filterCeeDataset({ subject: 'Physics', level: 'Advanced', page: 1, pageSize: 10 });
    expect(phyAdv.total).toBeGreaterThan(0);
    expect(phyAdv.items.every(i => i.subject === 'Physics' && i.level === 'Advanced')).toBe(true);

    const byCode = filterCeeDataset({ q: 'PHY-001' });
    expect(byCode.total).toBe(1);
    expect(byCode.items[0].questionCode).toBe('PHY-001');
  });

  it('supports bulk CSV import of the full 1,000-row PEA-CEE-1000 file', () => {
    const csv = fs.readFileSync('public/assets/aistudio/PEA-CEE-1000_37b3203e', 'utf8');
    const parsed = parseImport(csv);
    expect(parsed.length).toBe(1000);
    expect(parsed[0].questionCode).toBe('PHY-001');
    expect(parsed[0].level).toBe('Advanced');
  });

  it('accepts PEA-CEE-1000 headers and A1:O1001 range in Google Sheets helper', () => {
    expect(validSource('1AbCdEfGhIjKlMnOpQrStUv', 'Questions!A1:O1001')).toBe(true);
    expect(validSource('1AbCdEfGhIjKlMnOpQrStUv', 'Sheet1!A1:O1002')).toBe(false);

    const rows = parseSheet(
      [
        ['ID', 'Subject', 'Topic', 'Question', 'Option A', 'Option B', 'Option C', 'Option D', 'Key', 'Answer', 'Explanation', 'Level', 'Type', 'Source', 'Item'],
        ['PHY-001', 'Physics', 'Electricity', 'What is the SI unit of electrical resistance?', 'Ohm', 'Volt', 'Ampere', 'Watt', 'A', 'Ohm', 'Resistance is measured in ohms.', 'Basic', 'Recall-based', 'Original', 'Q1'],
      ],
      { topic: 'current', license: 'Original content', demo: false, strictChapter: false },
      'sheet-1:Questions'
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].question.questionCode).toBe('PHY-001');
    expect(rows[0].question.level).toBe('Basic');
    expect(rows[0].question.difficulty).toBe('easy');
    expect(rows[0].question.topic).toBe('current');
  });
});

describe('Profile settings validation', () => {
  it('supports all 8 exam options and validates phone numbers', () => {
    expect(EXAM_TARGET_OPTIONS).toHaveLength(8);
    for (const exam of EXAM_TARGET_OPTIONS) {
      const result = profileUpdateSchema.safeParse({
        name: 'Aarav Sharma',
        phone: '+977 9801234567',
        goal: exam.shortName,
      });
      expect(result.success).toBe(true);
    }

    expect(
      profileUpdateSchema.safeParse({ name: 'Aarav', phone: '', goal: 'CEE-UG' }).success
    ).toBe(true);

    expect(
      profileUpdateSchema.safeParse({ name: 'Aarav', phone: 'not-a-phone!', goal: 'CEE-UG' }).success
    ).toBe(false);

    expect(
      profileUpdateSchema.safeParse({ name: 'Aarav', phone: '+977 9801234567', goal: 'UNKNOWN-EXAM' }).success
    ).toBe(false);
  });
});
