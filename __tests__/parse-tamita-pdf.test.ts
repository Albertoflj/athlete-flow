import { describe, it, expect } from 'vitest';
import { extractFloat, parseDate } from '@/lib/parse-tamita-pdf';

describe('extractFloat', () => {
  it('extracts a simple float', () => {
    expect(extractFloat('Weight: 70.35 kg', /(\d+\.\d+)\s*kg/)).toBe(70.35);
  });

  it('returns null when pattern not found', () => {
    expect(extractFloat('no match here', /(\d+\.\d+)\s*kg/)).toBeNull();
  });

  it('handles comma as decimal separator', () => {
    expect(extractFloat('fat 15,10 %', /(\d+,\d+)\s*%/)).toBe(15.1);
  });

  it('returns null for NaN result', () => {
    // Pattern captures non-numeric text
    expect(extractFloat('abc', /([a-z]+)/)).toBeNull();
  });

  it('extracts first match when multiple present', () => {
    expect(extractFloat('70.35 kg 10.62 kg', /(\d+\.\d+)\s*kg/)).toBe(70.35);
  });
});

describe('parseDate', () => {
  it('parses dot-separated date', () => {
    expect(parseDate('19.01.2026')).toEqual(new Date(2026, 0, 19));
  });

  it('parses slash-separated date', () => {
    expect(parseDate('19/01/2026')).toEqual(new Date(2026, 0, 19));
  });

  it('parses dash-separated date', () => {
    expect(parseDate('19-01-2026')).toEqual(new Date(2026, 0, 19));
  });

  it('returns null for empty string', () => {
    expect(parseDate('')).toBeNull();
  });

  it('returns null for incomplete date', () => {
    expect(parseDate('19.01')).toBeNull();
  });

  it('handles single-digit day/month', () => {
    expect(parseDate('1.3.2026')).toEqual(new Date(2026, 2, 1));
  });
});
