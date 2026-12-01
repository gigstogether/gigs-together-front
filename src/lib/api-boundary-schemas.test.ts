import { z } from 'zod';

import {
  parseCommunitiesResponse,
  parseCountries,
  parseLocaleGetTranslationsResponseBody,
  parseV1GigAroundGetResponseBody,
  parseV1GigByPublicIdGetResponseBody,
  parseV1GigDatesGetResponseBody,
  parseV1GigGetResponseBody,
} from '@/lib/api-boundary-schemas';

describe('parseCommunitiesResponse', () => {
  const community = {
    id: 'community-id',
    countryIso: 'ES',
    slug: 'barcelona',
    nameTranslationKey: 'barcelona.name',
    timeZone: 'Europe/Madrid',
    defaultLocality: {
      id: 'barcelona',
      countryIso: 'ES',
      name: 'Barcelona',
      qualifier: 'Catalonia',
      timeZone: 'Europe/Madrid',
    },
    coverageLocalityIds: ['barcelona'],
  };

  it('should return the Community catalog when payload is valid', () => {
    const payload = {
      nameTranslationNamespace: 'community',
      communities: [community],
    };

    expect(parseCommunitiesResponse(payload)).toEqual(payload);
  });

  it('should throw when a Community field is missing', () => {
    const payload = {
      nameTranslationNamespace: 'community',
      communities: [{ id: 'community-id', countryIso: 'ES', slug: 'barcelona' }],
    };

    expect(() => parseCommunitiesResponse(payload)).toThrow(z.ZodError);
  });

  it('should retain geography when the default locality belongs to another country', () => {
    const payload = {
      nameTranslationNamespace: 'community',
      communities: [
        {
          ...community,
          defaultLocality: {
            id: 'paris',
            countryIso: 'FR',
            name: 'Paris',
            timeZone: 'Europe/Paris',
          },
          coverageLocalityIds: ['lyon', 'paris'],
        },
      ],
    };

    expect(parseCommunitiesResponse(payload)).toEqual(payload);
  });

  it.each([
    { condition: 'the default locality is missing', geography: { defaultLocality: undefined } },
    { condition: 'coverage is missing', geography: { coverageLocalityIds: undefined } },
    { condition: 'coverage is empty', geography: { coverageLocalityIds: [] } },
    {
      condition: 'coverage excludes the default locality',
      geography: { coverageLocalityIds: ['other-locality'] },
    },
    {
      condition: 'coverage contains duplicate localities',
      geography: { coverageLocalityIds: ['barcelona', 'barcelona'] },
    },
    {
      condition: 'the default locality is incomplete',
      geography: { defaultLocality: { id: 'barcelona', countryIso: 'ES', name: 'Barcelona' } },
    },
  ])('should reject the catalog when $condition', ({ geography }) => {
    const payload = {
      nameTranslationNamespace: 'community',
      communities: [{ ...community, ...geography }],
    };

    expect(() => parseCommunitiesResponse(payload)).toThrow(z.ZodError);
    expect(() => parseCommunitiesResponse(payload)).toThrow(/coverage|defaultLocality/i);
  });

  it('should reject the catalog when a community contains unknown fields', () => {
    const payload = {
      nameTranslationNamespace: 'community',
      communities: [{ ...community, unexpected: true }],
    };

    expect(() => parseCommunitiesResponse(payload)).toThrow(z.ZodError);
    expect(() => parseCommunitiesResponse(payload)).toThrow(/unexpected/);
  });
});

describe('parseCountries', () => {
  it('should return countries when payload is valid', () => {
    const payload = [{ iso: 'ES' }, { iso: 'US' }];
    const parsed = parseCountries(payload);
    expect(parsed).toEqual([{ iso: 'ES' }, { iso: 'US' }]);
  });

  it('should throw when countries payload shape is invalid', () => {
    const payload = [{ iso: 'ESP' }];
    expect(() => parseCountries(payload)).toThrow();
  });
});

describe('parseLocaleGetTranslationsResponseBody', () => {
  it('should return translations response when payload is valid', () => {
    const payload = {
      locale: 'en',
      translations: {
        common: {
          'button.save': {
            value: 'Save',
            format: 'plain',
            kind: 'text',
          },
        },
      },
    };
    const parsed = parseLocaleGetTranslationsResponseBody(payload);
    expect(parsed).toEqual(payload);
  });

  it('should throw when translation format is invalid', () => {
    const payload = {
      locale: 'en',
      translations: {
        common: {
          'button.save': {
            value: 'Save',
            format: 'markdown',
          },
        },
      },
    };
    expect(() => parseLocaleGetTranslationsResponseBody(payload)).toThrow();
  });

  it('should throw when translation kind is missing', () => {
    const payload = {
      locale: 'en',
      translations: {
        common: {
          'button.save': {
            value: 'Save',
            format: 'plain',
          },
        },
      },
    };
    expect(() => parseLocaleGetTranslationsResponseBody(payload)).toThrow();
  });

  it('should throw when locale is empty', () => {
    const payload = {
      locale: '',
      translations: {},
    };
    expect(() => parseLocaleGetTranslationsResponseBody(payload)).toThrow();
  });
});

describe('parseV1GigGetResponseBody', () => {
  it('should return feed response when payload is valid', () => {
    const payload = {
      gigs: [
        {
          id: '1',
          title: 'Gig',
          date: '2026-04-21',
          locality: {
            id: 'locality-id',
            countryIso: 'ES',
            name: 'Barcelona',
            qualifier: 'Catalonia',
          },
          venues: [{ id: 'venue-id', name: 'Club' }],
          ticketsUrl: 'https://example.com/tickets',
        },
      ],
      nextCursor: 'next',
    };

    const parsed = parseV1GigGetResponseBody(payload);
    expect(parsed).toEqual(payload);
  });

  it('should throw when gig payload shape is invalid', () => {
    const payload = {
      gigs: [
        {
          id: '1',
          title: 'Gig',
        },
      ],
    };

    expect(() => parseV1GigGetResponseBody(payload)).toThrow();
  });
});

describe('parseV1GigDatesGetResponseBody', () => {
  it('should return dates response when payload is valid', () => {
    const payload = { dates: ['2026-04-21', 42] };

    const parsed = parseV1GigDatesGetResponseBody(payload);
    expect(parsed).toEqual(payload);
  });

  it('should throw when date item is invalid', () => {
    const payload = { dates: [false] };
    expect(() => parseV1GigDatesGetResponseBody(payload)).toThrow();
  });
});

describe('parseV1GigAroundGetResponseBody', () => {
  it('should return around response when payload is valid', () => {
    const payload = {
      before: [],
      after: [
        {
          id: '2',
          title: 'Next Gig',
          date: 42,
          locality: {
            id: 'locality-id',
            countryIso: 'ES',
            name: 'Barcelona',
          },
          venues: [{ id: 'venue-id', name: 'Hall' }],
          ticketsUrl: 'https://example.com/tickets',
        },
      ],
      prevCursor: 'prev',
      nextCursor: 'next',
    };

    const parsed = parseV1GigAroundGetResponseBody(payload);
    expect(parsed).toEqual(payload);
  });

  it('should throw when around payload shape is invalid', () => {
    const payload = { before: [], after: {} };
    expect(() => parseV1GigAroundGetResponseBody(payload)).toThrow();
  });
});

describe('parseV1GigByPublicIdGetResponseBody', () => {
  it('should return publicId date response when payload is valid', () => {
    const payload = { date: 42 };
    const parsed = parseV1GigByPublicIdGetResponseBody(payload);
    expect(parsed).toEqual(payload);
  });

  it('should throw when publicId date payload shape is invalid', () => {
    const payload = { date: { value: '2026-04-21' } };
    expect(() => parseV1GigByPublicIdGetResponseBody(payload)).toThrow();
  });
});
