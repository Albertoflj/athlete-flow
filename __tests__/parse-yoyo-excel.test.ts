import { describe, it, expect } from 'vitest';
import { mapWeather, parseDatetimeString, parseAgeCategory } from '@/lib/parse-yoyo-excel';

describe('mapWeather', () => {
  it('maps Romanian snow word', () => expect(mapWeather('Ninsoare')).toBe('SNOW'));
  it('maps Romanian rain word', () => expect(mapWeather('ploaie')).toBe('RAIN'));
  it('maps Romanian wind word', () => expect(mapWeather('vânt')).toBe('WIND'));
  it('maps alternate wind spelling', () => expect(mapWeather('vant')).toBe('WIND'));
  it('maps Romanian clear/sunny', () => expect(mapWeather('soare')).toBe('CLEAR'));
  it('maps senin (clear)', () => expect(mapWeather('senin')).toBe('CLEAR'));
  it('maps noros (cloudy)', () => expect(mapWeather('noros')).toBe('CLOUDY'));
  it('maps English cloudy', () => expect(mapWeather('cloudy')).toBe('CLOUDY'));
  it('maps extreme heat (Romanian)', () => expect(mapWeather('căldură extremă')).toBe('EXTREME_HEAT'));
  it('maps extreme heat (English)', () => expect(mapWeather('extreme heat')).toBe('EXTREME_HEAT'));
  it('maps extreme cold (Romanian)', () => expect(mapWeather('frig extrem')).toBe('EXTREME_COLD'));
  it('maps extreme cold (English)', () => expect(mapWeather('extreme cold')).toBe('EXTREME_COLD'));
  it('returns null for unknown string', () => expect(mapWeather('foggy')).toBeNull());
  it('returns null for empty string', () => expect(mapWeather('')).toBeNull());
  it('is case-insensitive', () => expect(mapWeather('PLOAIE')).toBe('RAIN'));
});

describe('parseDatetimeString', () => {
  it('parses full format with all parts', () => {
    const result = parseDatetimeString('10.02.2026 / 20:00 / 0 Grade /Ninsoare');
    expect(result.date).toEqual(new Date(2026, 1, 10, 20, 0));
    expect(result.temperatureCelsius).toBe(0);
    expect(result.weatherCondition).toBe('SNOW');
  });

  it('parses negative temperature', () => {
    const result = parseDatetimeString('01.12.2025 / 18:30 / -5 Grade /Ninsoare');
    expect(result.temperatureCelsius).toBe(-5);
  });

  it('parses decimal temperature', () => {
    const result = parseDatetimeString('01.06.2025 / 10:00 / 23.5 Grade /soare');
    expect(result.temperatureCelsius).toBe(23.5);
  });

  it('returns null date for empty string', () => {
    const result = parseDatetimeString('');
    expect(result.date).toBeNull();
  });

  it('returns correct weather condition', () => {
    const result = parseDatetimeString('15.03.2026 / 09:00 / 12 Grade /ploaie');
    expect(result.weatherCondition).toBe('RAIN');
  });

  it('returns null weather for unknown condition', () => {
    const result = parseDatetimeString('15.03.2026 / 09:00 / 12 Grade /smog');
    expect(result.weatherCondition).toBeNull();
  });
});

describe('parseAgeCategory', () => {
  it('parses U15', () => expect(parseAgeCategory('U15')).toBe('U15'));
  it('parses U17', () => expect(parseAgeCategory('U17')).toBe('U17'));
  it('parses U19', () => expect(parseAgeCategory('U19')).toBe('U19'));
  it('parses SENIOR (case insensitive)', () => expect(parseAgeCategory('Senior')).toBe('SENIOR'));
  it('parses sheet name with prefix', () => expect(parseAgeCategory('Grupa U17 Fotbal')).toBe('U17'));
  it('parses lowercase u19', () => expect(parseAgeCategory('u19')).toBe('U19'));
  it('returns null for unknown age group', () => expect(parseAgeCategory('U21')).toBeNull());
  it('returns null for unrelated name', () => expect(parseAgeCategory('Sheet1')).toBeNull());
  it('returns null for empty string', () => expect(parseAgeCategory('')).toBeNull());
});
