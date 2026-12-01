import { describe, expect, it } from 'vitest';
import { formatLocalityName, sortLocalitiesForCommunity } from './community-locality-options';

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
