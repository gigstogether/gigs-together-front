import {
  fetchFeedAnchorYmdByPublicId,
  fetchFeedAround,
  fetchFeedAvailableDates,
  fetchFeedPage,
} from './feed.api';

const { apiPublicRequestMock } = vi.hoisted(() => ({
  apiPublicRequestMock: vi.fn(),
}));

vi.mock('@/lib/api-public', () => ({
  apiPublicRequest: apiPublicRequestMock,
}));

describe('fetchFeedPage', () => {
  beforeEach(() => {
    apiPublicRequestMock.mockReset();
  });

  it('should request a community feed page when the route and cursor are provided', async () => {
    apiPublicRequestMock.mockResolvedValueOnce({
      gigs: [],
      prevCursor: 'prev',
      nextCursor: 'next',
    });

    const result = await fetchFeedPage({
      limit: 10,
      cursor: 'abc',
      direction: 'prev',
      countryIso: 'es',
      communitySlug: 'barcelona',
    });

    expect(result).toEqual({
      gigs: [],
      prevCursor: 'prev',
      nextCursor: 'next',
    });
    expect(apiPublicRequestMock).toHaveBeenCalledWith(
      'v1/gigs?limit=10&cursor=abc&direction=prev&country=es&communitySlug=barcelona',
      'GET',
      undefined,
      undefined,
    );
  });

  it('should pass requestInit when requestInit is provided', async () => {
    apiPublicRequestMock.mockResolvedValueOnce({
      gigs: [],
      prevCursor: undefined,
      nextCursor: undefined,
    });

    await fetchFeedPage({
      limit: 10,
      requestInit: {
        next: {
          revalidate: 60,
        },
      },
    });

    expect(apiPublicRequestMock).toHaveBeenCalledWith('v1/gigs?limit=10', 'GET', undefined, {
      next: {
        revalidate: 60,
      },
    });
  });

  it('should encode the title filter when searching a community feed', async () => {
    apiPublicRequestMock.mockResolvedValueOnce({ gigs: [] });

    await fetchFeedPage({
      limit: 12,
      cursor: 'next',
      countryIso: 'ES',
      communitySlug: 'barcelona',
      titleQuery: 'AC/DC & Friends',
    });

    expect(apiPublicRequestMock).toHaveBeenCalledWith(
      'v1/gigs?limit=12&cursor=next&q=AC%2FDC+%26+Friends&country=ES&communitySlug=barcelona',
      'GET',
      undefined,
      undefined,
    );
  });

  it('should merge signal over requestInit when both are provided', async () => {
    const signal = new AbortController().signal;
    apiPublicRequestMock.mockResolvedValueOnce({
      gigs: [],
      prevCursor: undefined,
      nextCursor: undefined,
    });

    await fetchFeedPage({
      limit: 10,
      signal,
      requestInit: {
        next: {
          revalidate: 60,
        },
      },
    });

    expect(apiPublicRequestMock).toHaveBeenCalledWith('v1/gigs?limit=10', 'GET', undefined, {
      next: {
        revalidate: 60,
      },
      signal,
    });
  });
});

describe('fetchFeedAvailableDates', () => {
  beforeEach(() => {
    apiPublicRequestMock.mockReset();
  });

  it('should request gig dates for a community when its route is provided', async () => {
    apiPublicRequestMock.mockResolvedValueOnce({
      dates: ['2026-04-21', '2026-05-01'],
    });

    const result = await fetchFeedAvailableDates({
      countryIso: 'es',
      communitySlug: 'barcelona',
    });

    expect(result).toEqual({
      dates: ['2026-04-21', '2026-05-01'],
    });
    expect(apiPublicRequestMock).toHaveBeenCalledWith(
      'v1/gigs/dates?country=es&communitySlug=barcelona',
      'GET',
      undefined,
      undefined,
    );
  });
});

describe('fetchFeedAround', () => {
  beforeEach(() => {
    apiPublicRequestMock.mockReset();
  });

  it('should request around endpoint when anchor and limits are provided', async () => {
    apiPublicRequestMock.mockResolvedValueOnce({
      before: [],
      after: [],
      prevCursor: 'prev',
      nextCursor: 'next',
    });

    const result = await fetchFeedAround({
      anchorYmd: '2026-04-21',
      beforeLimit: 10,
      afterLimit: 10,
      countryIso: 'es',
      communitySlug: 'barcelona',
    });

    expect(result).toEqual({
      before: [],
      after: [],
      prevCursor: 'prev',
      nextCursor: 'next',
    });
    expect(apiPublicRequestMock).toHaveBeenCalledWith(
      'v1/gigs/around?anchor=2026-04-21&beforeLimit=10&afterLimit=10&country=es&communitySlug=barcelona',
      'GET',
      undefined,
      undefined,
    );
  });
});

describe('fetchFeedAnchorYmdByPublicId', () => {
  beforeEach(() => {
    apiPublicRequestMock.mockReset();
  });

  it('should return normalized anchor date when publicId is provided', async () => {
    apiPublicRequestMock.mockResolvedValueOnce({ date: '2026-04-21T19:00:00.000Z' });

    const result = await fetchFeedAnchorYmdByPublicId({ publicId: 'abc/def' });

    expect(result).toBe('2026-04-21');
    expect(apiPublicRequestMock).toHaveBeenCalledWith(
      'v1/gigs/abc%2Fdef/date',
      'GET',
      undefined,
      undefined,
    );
  });
});
