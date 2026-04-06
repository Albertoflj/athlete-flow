import { describe, it, expect } from 'vitest';
import { ageCategoryFromAge } from '@/lib/athlete-utils';

describe('ageCategoryFromAge', () => {
  it('returns U15 for age 10', () => expect(ageCategoryFromAge(10)).toBe('U15'));
  it('returns U15 for age 14', () => expect(ageCategoryFromAge(14)).toBe('U15'));
  it('returns U17 for age 15', () => expect(ageCategoryFromAge(15)).toBe('U17'));
  it('returns U17 for age 16', () => expect(ageCategoryFromAge(16)).toBe('U17'));
  it('returns U19 for age 17', () => expect(ageCategoryFromAge(17)).toBe('U19'));
  it('returns U19 for age 18', () => expect(ageCategoryFromAge(18)).toBe('U19'));
  it('returns SENIOR for age 19', () => expect(ageCategoryFromAge(19)).toBe('SENIOR'));
  it('returns SENIOR for age 25', () => expect(ageCategoryFromAge(25)).toBe('SENIOR'));
  it('returns SENIOR for age 40', () => expect(ageCategoryFromAge(40)).toBe('SENIOR'));
});
