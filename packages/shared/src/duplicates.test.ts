import { describe, expect, it } from 'vitest';
import { comparableLink, findDuplicatePairs, organisationsResemble } from './duplicates.js';
import type { DuplicateCandidateInput } from './duplicates.js';

function listing(over: Partial<DuplicateCandidateInput> & { id: string }): DuplicateCandidateInput {
  return {
    title: 'التدريب التعاوني',
    organisation: 'شركة المثال',
    type: 'coop',
    deadline: null,
    applyUrl: null,
    isActive: true,
    ...over,
  };
}

describe('organisation names', () => {
  it('treats spelling variants and generic words as the same organisation', () => {
    expect(organisationsResemble('النهدي', 'شركة النهدي الطبية')).toBe(true);
    expect(organisationsResemble('أرامكو السعودية', 'ارامكو')).toBe(true);
    expect(organisationsResemble('مصرف الإنماء', 'بنك الإنماء')).toBe(true);
    expect(organisationsResemble('الهيئة السعودية للمقيّمين المعتمدين (تقييم)', 'الهيئة السعودية للمقيمين المعتمدين')).toBe(true);
    expect(organisationsResemble('Expenditure Efficiency Authority (EXPRO)', 'EXPRO')).toBe(true);
    expect(organisationsResemble('Saipem', 'Saipem (Snamprogetti Saudi Arabia Co. Ltd)')).toBe(true);
  });

  it('keeps different organisations apart, however generic their names', () => {
    expect(organisationsResemble('الهيئة السعودية للتخصصات الصحية', 'الهيئة السعودية للمقيمين المعتمدين')).toBe(false);
    expect(organisationsResemble('General Entertainment Authority', 'General Authority for Statistics')).toBe(false);
    expect(organisationsResemble('وزارة المالية', 'وزارة العدل')).toBe(false);
    expect(organisationsResemble('شركة', 'شركة')).toBe(false); // nothing but generic words
    // Only a sector word in common:
    expect(organisationsResemble('كفاءة المالية', 'وزارة المالية')).toBe(false);
    expect(organisationsResemble('شركة المياه الوطنية', 'وزارة البيئة والمياه والزراعة')).toBe(false);
    // A company and an authority:
    expect(organisationsResemble('شركة المياه الوطنية', 'الهيئة السعودية للمياه')).toBe(false);
  });
});

describe('duplicate suggestions', () => {
  it('pairs the same organisation from two sources, whatever the titles say', () => {
    const pairs = findDuplicatePairs([
      listing({ id: 'a', organisation: 'النهدي', title: 'فرصة تدريب في التسويق' }),
      listing({ id: 'b', organisation: 'شركة النهدي الطبية', title: 'COOP Internship Program 2027' }),
    ]);
    expect(pairs).toEqual([{ a: 'a', b: 'b', reasons: ['same_organisation'] }]);
  });

  it('pairs listings that share an apply link once tracking is ignored', () => {
    const pairs = findDuplicatePairs([
      listing({ id: 'a', organisation: 'Saudi Electricity', applyUrl: 'https://www.se.com.sa/coop/' }),
      listing({ id: 'b', organisation: 'الشركة السعودية للكهرباء', applyUrl: 'https://se.com.sa/coop?utm_source=x' }),
    ]);
    expect(pairs[0]?.reasons).toContain('same_link');
  });

  it('matches an organisation spelled in two languages through its own careers site', () => {
    const pairs = findDuplicatePairs([
      listing({ id: 'a', organisation: 'Ma’aden', applyUrl: 'https://careers.maaden.com.sa/coop' }),
      listing({ id: 'b', organisation: 'معادن', applyUrl: 'https://careers.maaden.com.sa/apply/123' }),
    ]);
    expect(pairs).toEqual([{ a: 'a', b: 'b', reasons: ['same_organisation'] }]);
  });

  it('does not pair two organisations that merely use the same application platform', () => {
    const pairs = findDuplicatePairs([
      listing({ id: 'a', organisation: 'Mozn', applyUrl: 'https://apply.workable.com/mozn/j/1' }),
      listing({ id: 'b', organisation: 'Qiddiya', applyUrl: 'https://apply.workable.com/qiddiya/j/2' }),
    ]);
    expect(pairs).toEqual([]);
  });

  it('never pairs a co-op with a graduate programme', () => {
    const pairs = findDuplicatePairs([
      listing({ id: 'a', type: 'coop', applyUrl: 'https://careers.example.sa/' }),
      listing({ id: 'b', type: 'gdp', applyUrl: 'https://careers.example.sa/' }),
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
});

describe('comparable links', () => {
  it('drops scheme, www, tracking and the trailing slash', () => {
    expect(comparableLink('https://www.Example.sa/jobs/?utm_medium=a&id=4#top')).toBe('example.sa/jobs?id=4');
  });

  it('compares email links by their address', () => {
    expect(comparableLink('mailto:Coop@Example.sa')).toBe(comparableLink('mailto:coop@example.sa'));
  });

  it('gives null for text that is not a link', () => {
    expect(comparableLink('not a link')).toBeNull();
  });
});
