import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiClientRequestMock } = vi.hoisted(() => ({
  apiClientRequestMock: vi.fn(),
}));

vi.mock('@/lib/api-session-client', () => ({
  apiClientRequest: apiClientRequestMock,
}));

import { createGigCandidate } from './gig-candidate-api';

describe('createGigCandidate', () => {
  it.each(['json', 'multipart'])(
    'should include suggested names when using %s transport',
    async (transport) => {
      apiClientRequestMock.mockResolvedValue({ id: 'gig-candidate-id' });
      const gig = {
        communityId: 'community-id',
        localityId: 'locality-id',
        venueIds: ['venue-id'],
        suggestedVenueNames: ['Sala Nueva'],
        title: 'Band',
      };
      const file = new File(['image'], 'poster.png', { type: 'image/png' });

      await createGigCandidate({
        gig,
        poster: {
          mode: transport === 'multipart' ? 'upload' : 'url',
          file: transport === 'multipart' ? file : null,
          url: '',
        },
      });

      const body: unknown = apiClientRequestMock.mock.calls[0]?.[2];
      if (transport === 'multipart') {
        if (!(body instanceof FormData)) throw new Error('Expected multipart body');
        const rawGig = body.get('gig');
        if (typeof rawGig !== 'string') throw new Error('Expected serialized gig');
        const parsedGig: unknown = JSON.parse(rawGig);
        expect(parsedGig).toEqual(gig);
      } else expect(body).toEqual({ gig });
    },
  );

  beforeEach(() => {
    apiClientRequestMock.mockReset();
  });

  it('should POST JSON gig payload and parse id', async () => {
    apiClientRequestMock.mockResolvedValue({ id: '507f1f77bcf86cd799439099' });

    const result = await createGigCandidate({
      gig: {
        communityId: 'community-id',
        localityId: 'locality-id',
        venueIds: ['venue-id-1', 'venue-id-2'],
        title: 'Band',
        date: '2026-08-01',
      },
      poster: { mode: 'url', file: null, url: '' },
    });

    expect(apiClientRequestMock).toHaveBeenCalledWith('v1/gig-candidates', 'POST', {
      gig: {
        communityId: 'community-id',
        localityId: 'locality-id',
        venueIds: ['venue-id-1', 'venue-id-2'],
        title: 'Band',
        date: '2026-08-01',
      },
    });
    expect(result).toEqual({ id: '507f1f77bcf86cd799439099' });
  });

  it('should omit date when it is not provided', async () => {
    apiClientRequestMock.mockResolvedValue({ id: '507f1f77bcf86cd799439099' });

    await createGigCandidate({
      gig: {
        communityId: 'community-id',
        localityId: 'locality-id',
        title: 'Band',
      },
      poster: { mode: 'url', file: null, url: '' },
    });

    expect(apiClientRequestMock).toHaveBeenCalledWith('v1/gig-candidates', 'POST', {
      gig: {
        communityId: 'community-id',
        localityId: 'locality-id',
        title: 'Band',
      },
    });
  });

  it('should POST JSON with posterUrl when url mode has a valid URL', async () => {
    apiClientRequestMock.mockResolvedValue({ id: '507f1f77bcf86cd799439099' });

    await createGigCandidate({
      gig: {
        communityId: 'community-id',
        localityId: 'locality-id',
        title: 'Band',
        date: '2026-08-01',
      },
      poster: { mode: 'url', file: null, url: 'https://cdn.example/poster.jpg' },
    });

    expect(apiClientRequestMock).toHaveBeenCalledWith('v1/gig-candidates', 'POST', {
      gig: {
        communityId: 'community-id',
        localityId: 'locality-id',
        title: 'Band',
        date: '2026-08-01',
        posterUrl: 'https://cdn.example/poster.jpg',
      },
    });
  });

  it('should POST FormData when poster mode is upload', async () => {
    apiClientRequestMock.mockResolvedValue({ id: '507f1f77bcf86cd799439099' });
    const file = new File(['img'], 'poster.png', { type: 'image/png' });

    await createGigCandidate({
      gig: {
        communityId: 'community-id',
        localityId: 'locality-id',
        title: 'Band',
        date: '2026-08-01',
      },
      poster: { mode: 'upload', file, url: '' },
    });

    expect(apiClientRequestMock).toHaveBeenCalledWith(
      'v1/gig-candidates',
      'POST',
      expect.any(FormData),
    );
    const fd = apiClientRequestMock.mock.calls[0]?.[2];
    expect(fd).toBeInstanceOf(FormData);
    if (!(fd instanceof FormData)) {
      throw new Error('Expected FormData body');
    }
    expect(fd.get('posterFile')).toBe(file);
    expect(fd.get('gig')).toBe(
      JSON.stringify({
        communityId: 'community-id',
        localityId: 'locality-id',
        title: 'Band',
        date: '2026-08-01',
      }),
    );
  });

  it('should throw when poster URL is invalid', async () => {
    await expect(
      createGigCandidate({
        gig: {
          communityId: 'community-id',
          localityId: 'locality-id',
          title: 'Band',
          date: '2026-08-01',
        },
        poster: { mode: 'url', file: null, url: 'not-a-url' },
      }),
    ).rejects.toThrow();
    expect(apiClientRequestMock).not.toHaveBeenCalled();
  });

  it('should throw when response is not an object', async () => {
    apiClientRequestMock.mockResolvedValue('nope');

    await expect(
      createGigCandidate({
        gig: {
          communityId: 'community-id',
          localityId: 'locality-id',
          title: 'Band',
          date: '2026-08-01',
        },
        poster: { mode: 'url', file: null, url: '' },
      }),
    ).rejects.toThrow(/expected an object/);
  });

  it('should throw when response id is missing', async () => {
    apiClientRequestMock.mockResolvedValue({});

    await expect(
      createGigCandidate({
        gig: {
          communityId: 'community-id',
          localityId: 'locality-id',
          title: 'Band',
          date: '2026-08-01',
        },
        poster: { mode: 'url', file: null, url: '' },
      }),
    ).rejects.toThrow(/"id"/);
  });
});
