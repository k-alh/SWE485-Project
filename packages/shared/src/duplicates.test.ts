import { describe, expect, it } from 'vitest';
import { comparableLink, findDuplicatePairs } from './duplicates.js';
import type { DuplicateCandidateInput } from './duplicates.js';

function listing(over: Partial<DuplicateCandidateInput> & { id: string }): DuplicateCandidateInput {
  return {
    title: 'برنامج التدريب التعاوني 2026',
    organisation: 'شركة المثال',
    type: 'coop',
    deadline: null,
    applyUrl: null,
    isActive: true,
    ...over,
  };
}

describe('duplicate suggestions', () => {
  it('pairs the same programme imported from two sources under different wording', () => {
    const pairs = findDuplicatePairs([
      listing({ id: 'a', organisation: 'أرامكو السعودية', title: 'برنامج التدريب التعاوني لطلاب الهندسة' }),
      listing({ id: 'b', organisation: 'ارامكو', title: 'تدريب تعاوني - الهندسة 2026' }),
    ]);
    expect(pairs).toEqual([{ a: 'a', b: 'b', reasons: ['similar_title'] }]);
  });

  it('pairs listings that share an application link once tracking is ignored', () => {
    const pairs = findDuplicatePairs([
      listing({ id: 'a', organisation: 'Saudi Electricity', applyUrl: 'https://www.se.com.sa/coop/' }),
      listing({ id: 'b', organisation: 'الشركة السعودية للكهرباء', applyUrl: 'https://se.com.sa/coop?utm_source=x' }),
    ]);
    expect(pairs[0]?.reasons).toContain('same_link');
  });

  it('matches organisations spelled in two languages through their own careers site', () => {
    const pairs = findDuplicatePairs([
      listing({ id: 'a', organisation: 'Ma’aden', applyUrl: 'https://careers.maaden.com.sa/coop' }),
      listing({ id: 'b', organisation: 'معادن', applyUrl: 'https://careers.maaden.com.sa/apply/123' }),
    ]);
    expect(pairs).toHaveLength(1);
  });

  it('keeps a co-op and a graduate programme of one organisation apart', () => {
    const pairs = findDuplicatePairs([
      listing({ id: 'a', type: 'coop', applyUrl: 'https://careers.example.sa/' }),
      listing({ id: 'b', type: 'gdp', title: 'برنامج تطوير الخريجين', applyUrl: 'https://careers.example.sa/' }),
    ]);
    expect(pairs).toEqual([]);
  });

  it('keeps two different roles of one organisation apart', () => {
    const pairs = findDuplicatePairs([
      listing({ id: 'a', title: 'تدريب تعاوني - الموارد البشرية' }),
      listing({ id: 'b', title: 'تدريب تعاوني - الأمن السيبراني' }),
    ]);
    expect(pairs).toEqual([]);
  });

  it('leaves out archived listings, resolved copies and pairs marked as different', () => {
    const base = [
      listing({ id: 'a' }),
      listing({ id: 'b', isActive: false }),
      listing({ id: 'c', duplicateOf: 'a' }),
      listing({ id: 'd', notDuplicateOf: ['a'] }),
    ];
    expect(findDuplicatePairs(base)).toEqual([]);
  });

  it('notes a shared deadline as a reason', () => {
    const pairs = findDuplicatePairs([
      listing({ id: 'a', deadline: '2027-01-15' }),
      listing({ id: 'b', deadline: '2027-01-15' }),
    ]);
    expect(pairs[0]?.reasons).toEqual(['similar_title', 'same_deadline']);
  });
});

describe('comparable links', () => {
  it('drops scheme, www, tracking and the trailing slash', () => {
    expect(comparableLink('https://www.Example.sa/jobs/?utm_medium=a&id=4#top')).toBe('example.sa/jobs?id=4');
  });

  it('gives null for text that is not a link', () => {
    expect(comparableLink('not a link')).toBeNull();
  });
});
