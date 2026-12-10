import { describe, expect, it } from 'vitest';
import { orgInitial } from './ar.js';

describe('orgInitial', () => {
  it('skips a generic prefix so cards do not all show the same letter', () => {
    expect(orgInitial('شركة علم')).toBe('ع');
    expect(orgInitial('مجموعة تداول السعودية')).toBe('ت');
    expect(orgInitial('الهيئة السعودية للمقيمين المعتمدين (تقييم)')).toBe('م');
  });

  it('uses the first letter of a name with no prefix, in upper case for Latin names', () => {
    expect(orgInitial('فيزا')).toBe('ف');
    expect(orgInitial('bain & company')).toBe('B');
    expect(orgInitial('Strategy& (من PwC)')).toBe('S');
  });

  it('falls back to the whole name when it is only a prefix, and to a dot when empty', () => {
    expect(orgInitial('شركة')).toBe('ش');
    expect(orgInitial('   ')).toBe('•');
  });
});
