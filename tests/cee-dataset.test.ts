import { describe, expect, it } from 'vitest';
import { topics } from '../lib/blueprint';
import { parseSheet, validSource } from '../lib/sheets';
import { EXAM_TARGET_OPTIONS, profileUpdateSchema } from '../lib/profile-options';

const validTopicIds = new Set<string>(topics.map(t => t.id));

describe('PEA-CEE-1000 dataset', () => {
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
