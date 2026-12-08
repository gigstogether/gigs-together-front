import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiPublicRequestMock } = vi.hoisted(() => ({
  apiPublicRequestMock: vi.fn(),
}));

vi.mock('@/lib/api-public', () => ({
  apiPublicRequest: apiPublicRequestMock,
}));

import { fetchPublicLocalities, fetchPublicVenues } from './location-catalog-api';

const LOCALITY = {
  id: 'locality-id',
  countryIso: 'ES',
  name: 'Barcelona',
  qualifier: 'Catalonia',
  timeZone: 'Europe/Madrid',
};

describe('locationCatalogApi', () => {
  beforeEach(() => {
    apiPublicRequestMock.mockReset();
  });

  it('should fetch Localities for the selected Country', async () => {
    apiPublicRequestMock.mockResolvedValue({ localities: [LOCALITY] });

    await expect(fetchPublicLocalities('ES')).resolves.toEqual({
      localities: [LOCALITY],
    });
    expect(apiPublicRequestMock).toHaveBeenCalledWith('/v1/localities?countryIso=ES', 'GET');
  });

  it('should reject an invalid Locality response', async () => {
    apiPublicRequestMock.mockResolvedValue({ localities: [{ id: '' }] });

    await expect(fetchPublicLocalities('ES')).rejects.toThrow();
  });

  it.each([{ aliases: [] }, { aliases: ['The Loft 4'] }])(
    'should preserve venue aliases when the catalog contains %j',
    async ({ aliases }) => {
      const venue = { id: 'venue-id', name: 'Razzmatazz', aliases };
      apiPublicRequestMock.mockResolvedValue({ locality: LOCALITY, venues: [venue] });

      await expect(fetchPublicVenues('locality-id')).resolves.toEqual({
        locality: LOCALITY,
        venues: [venue],
      });
    },
  );

  it('should reject a venue response when an alias is not a string', async () => {
    apiPublicRequestMock.mockResolvedValue({
      locality: LOCALITY,
      venues: [{ id: 'venue-id', name: 'Razzmatazz', aliases: [4] }],
    });

    await expect(fetchPublicVenues('locality-id')).rejects.toMatchObject({
      name: 'ZodError',
      issues: [
        expect.objectContaining({ code: 'invalid_type', path: ['venues', 0, 'aliases', 0] }),
      ],
    });
  });

  it('should reject a venue response when aliases are missing', async () => {
    apiPublicRequestMock.mockResolvedValue({
      locality: LOCALITY,
      venues: [{ id: 'venue-id', name: 'Razzmatazz' }],
    });

    await expect(fetchPublicVenues('locality-id')).rejects.toMatchObject({
      name: 'ZodError',
      issues: [expect.objectContaining({ code: 'invalid_type', path: ['venues', 0, 'aliases'] })],
    });
    expect(apiPublicRequestMock).toHaveBeenCalledWith('/v1/venues?localityId=locality-id', 'GET');
  });
});
