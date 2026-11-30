import { z } from 'zod';

describe('fetchCommunities', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_APP_API_BASE_URL', 'https://api.example.com');
    vi.resetModules();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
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
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(response), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const { fetchCommunities } = await import('@/lib/community/community.api');

    await expect(fetchCommunities()).resolves.toEqual(response);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      'https://api.example.com/v2/communities',
      expect.objectContaining({ method: 'GET', credentials: 'omit' }),
    );
  });

  it('should reject the catalog when the response envelope is invalid', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ communities: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const { fetchCommunities } = await import('@/lib/community/community.api');

    await expect(fetchCommunities()).rejects.toBeInstanceOf(z.ZodError);
  });
});
