import { describe, expect, it } from 'vitest';

import {
  suggestGigFormSchema,
  formatLocalityName,
  sortLocalitiesForCommunity,
} from './suggest-form.shared';

describe('suggestGigFormSchema', () => {
  const requiredFields = {
    communityId: 'community-id',
    countryIso: 'ES',
    localityId: 'locality-id',
  };

  it('should accept a one-character title', () => {
    const parsed = suggestGigFormSchema.parse({
      ...requiredFields,
      title: 'B',
      date: '2026-08-01',
    });

    expect(parsed.title).toBe('B');
  });

  it('should reject a title longer than 300 characters', () => {
    const result = suggestGigFormSchema.safeParse({
      ...requiredFields,
      title: 'A'.repeat(301),
      date: '2026-08-01',
    });

    expect(result.success).toBe(false);
  });

  it('should accept required Community, Country, Locality, and title', () => {
    const parsed = suggestGigFormSchema.parse({
      ...requiredFields,
      title: 'Band',
      date: '2026-08-01',
      endDate: '',
      venueIds: [],
      ticketsUrl: '',
    });

    expect(parsed).toEqual({
      title: 'Band',
      ...requiredFields,
      date: '2026-08-01',
      endDate: undefined,
      venueIds: [],
      ticketsUrl: undefined,
    });
  });

  it('should accept when date is missing', () => {
    const parsed = suggestGigFormSchema.parse({
      ...requiredFields,
      title: 'Band',
      date: '',
    });

    expect(parsed.date).toBeUndefined();
  });

  it('should reject when End Date is provided without Date', () => {
    const result = suggestGigFormSchema.safeParse({
      ...requiredFields,
      title: 'Band',
      date: '',
      endDate: '2026-08-02',
    });

    expect(result.success).toBe(false);
  });

  it('should reject invalid optional ticketsUrl when provided', () => {
    const result = suggestGigFormSchema.safeParse({
      ...requiredFields,
      title: 'Band',
      date: '2026-08-01',
      ticketsUrl: 'not-a-url',
    });

    expect(result.success).toBe(false);
  });

  it('should reject a date that does not exist in the calendar', () => {
    const result = suggestGigFormSchema.safeParse({
      ...requiredFields,
      title: 'Band',
      date: '2026-02-31',
    });

    expect(result.success).toBe(false);
  });

  it('should reject an end date before the start date', () => {
    const result = suggestGigFormSchema.safeParse({
      ...requiredFields,
      title: 'Band',
      date: '2026-08-10',
      endDate: '2026-08-09',
    });

    expect(result.success).toBe(false);
  });
});

describe('formatLocalityName', () => {
  it('should include the qualifier when a Locality has one', () => {
    expect(
      formatLocalityName({
        id: 'barcelona',
        countryIso: 'ES',
        name: 'Barcelona',
        qualifier: 'Catalonia',
        timeZone: 'Europe/Madrid',
      }),
    ).toBe('Barcelona (Catalonia)');
  });

  it('should return the name when a Locality has no qualifier', () => {
    expect(
      formatLocalityName({
        id: 'barcelona',
        countryIso: 'ES',
        name: 'Barcelona',
        timeZone: 'Europe/Madrid',
      }),
    ).toBe('Barcelona');
  });
});

describe('sortLocalitiesForCommunity', () => {
  const localities = ['Zaragoza', 'Madrid', 'Alicante', 'Girona', 'Bilbao'].map((name) => ({
    id: name,
    name,
    countryIso: 'ES',
    timeZone: 'Europe/Madrid',
  }));

  it('should prioritize coverage when sorting a Country catalog', () => {
    const ordered = sortLocalitiesForCommunity({
      localities,
      coverageLocalityIds: ['Zaragoza', 'Madrid', 'Girona'],
    });
    expect(ordered.map((locality) => locality.name)).toEqual([
      'Girona',
      'Madrid',
      'Zaragoza',
      'Alicante',
      'Bilbao',
    ]);
  });

  it('should preserve the original catalog order when producing sorted options', () => {
    sortLocalitiesForCommunity({
      localities,
      coverageLocalityIds: ['Zaragoza'],
    });
    expect(localities.map((locality) => locality.name)).toEqual([
      'Zaragoza',
      'Madrid',
      'Alicante',
      'Girona',
      'Bilbao',
    ]);
  });

  it('should retain all choices when coverage includes Localities in another Country', () => {
    const ordered = sortLocalitiesForCommunity({
      localities,
      coverageLocalityIds: ['Paris', 'Madrid'],
    });
    expect(ordered.map((locality) => locality.name)).toEqual([
      'Madrid',
      'Alicante',
      'Bilbao',
      'Girona',
      'Zaragoza',
    ]);
  });
});
