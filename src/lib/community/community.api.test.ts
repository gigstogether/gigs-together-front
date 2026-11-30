const apiPublicRequestMock = vi.hoisted(() => vi.fn());

vi.mock('@/lib/api-public', () => ({
  apiPublicRequest: apiPublicRequestMock,
}));

import { fetchCommunities } from '@/lib/community/community.api';
import { z } from 'zod';

describe('fetchCommunities', () => {
  beforeEach(() => {
    apiPublicRequestMock.mockReset();
  });

  it('should fetch and parse the V2 catalog when the response contains geography', async () => {
    const response = {
      nameTranslationNamespace: 'community',
      communities: [
        {
          id: 'community-id',
          countryIso: 'ES',
          slug: 'barcelona',
          nameTranslationKey: 'barcelona.name',
          timeZone: 'Europe/Madrid',
          defaultLocality: {
            id: 'barcelona',
            countryIso: 'ES',
            name: 'Barcelona',
            timeZone: 'Europe/Madrid',
          },
          coverageLocalityIds: ['barcelona'],
        },
      ],
    };
    apiPublicRequestMock.mockResolvedValue(response);

    await expect(fetchCommunities()).resolves.toEqual(response);
    expect(apiPublicRequestMock).toHaveBeenCalledWith(
      '/v2/communities',
      'GET',
      undefined,
      undefined,
    );
  });

  it('should reject the catalog when the response envelope is invalid', async () => {
    apiPublicRequestMock.mockResolvedValue({ communities: [] });

    await expect(fetchCommunities()).rejects.toBeInstanceOf(z.ZodError);
  });
});
