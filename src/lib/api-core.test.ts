function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

const INCLUDE_CREDENTIALS = { credentials: 'include' as const };
const OMIT_CREDENTIALS = { credentials: 'omit' as const };

describe('buildUrl', () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_APP_API_BASE_URL = 'https://api.example.com';
    vi.resetModules();
  });

  it('should build URL from a relative v1 endpoint', async () => {
    const { buildUrl } = await import('@/lib/api-core');

    expect(buildUrl('v1/gig?limit=10')).toBe('https://api.example.com/v1/gig?limit=10');
  });

  it('should normalize a leading slash on v1 endpoint', async () => {
    const { buildUrl } = await import('@/lib/api-core');

    expect(buildUrl('/v1/countries')).toBe('https://api.example.com/v1/countries');
  });

  it('should preserve consecutive dots when they are part of a query value', async () => {
    const { buildUrl } = await import('@/lib/api-core');

    expect(buildUrl('v1/gigs?q=Wait...')).toBe('https://api.example.com/v1/gigs?q=Wait...');
  });

  it.each(['v2/communities', '/v2/communities', '/v12/communities'])(
    'should preserve the API version when the endpoint is %s',
    async (endpoint) => {
      const { buildUrl } = await import('@/lib/api-core');

      expect(buildUrl(endpoint)).toBe(`https://api.example.com/${endpoint.replace(/^\//, '')}`);
    },
  );

  it('should throw when endpoint is an absolute URL', async () => {
    const { buildUrl } = await import('@/lib/api-core');

    expect(() => buildUrl('https://evil.com/v1/gig')).toThrow(
      'API endpoint must be a relative versioned path, got: https://evil.com/v1/gig',
    );
  });

  it('should throw when endpoint uses a protocol-relative URL', async () => {
    const { buildUrl } = await import('@/lib/api-core');

    expect(() => buildUrl('//evil.com/v1/gig')).toThrow(
      'API endpoint must be a relative versioned path, got: //evil.com/v1/gig',
    );
  });

  it.each(['v1/../admin/dashboard', 'v2/../admin/dashboard'])(
    'should throw when endpoint %s contains path traversal',
    async (endpoint) => {
      const { buildUrl } = await import('@/lib/api-core');

      expect(() => buildUrl(endpoint)).toThrow(
        `API endpoint must not contain "..", got: ${endpoint}`,
      );
    },
  );

  it.each([
    'admin/dashboard',
    'v2',
    'v0/communities',
    'v01/communities',
    'V2/communities',
    'v2x/communities',
  ])('should throw when endpoint %s has no valid version prefix', async (endpoint) => {
    const { buildUrl } = await import('@/lib/api-core');

    expect(() => buildUrl(endpoint)).toThrow(
      `API endpoint must start with "v<number>/", got: ${endpoint}`,
    );
  });

  it('should throw when API base URL is missing', async () => {
    delete process.env.NEXT_PUBLIC_APP_API_BASE_URL;
    vi.resetModules();

    const { buildUrl } = await import('@/lib/api-core');

    expect(() => buildUrl('v1/gig')).toThrow(
      'Missing NEXT_PUBLIC_APP_API_BASE_URL for direct API calls',
    );
  });
});

describe('fetchApiJson', () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_APP_API_BASE_URL = 'https://api.example.com';
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('should throw ApiError on 401 without making a second request', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ message: 'unauthorized' }, 401));
    vi.stubGlobal('fetch', fetchMock);

    const { fetchApiJson } = await import('@/lib/api-core');

    await expect(
      fetchApiJson('v1/gig?limit=10', 'GET', undefined, OMIT_CREDENTIALS),
    ).rejects.toMatchObject({
      name: 'ApiError',
      statusCode: 401,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('should propagate machine-readable error code when backend provides it', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse(
        {
          message: 'expired',
          code: 'TELEGRAM_INIT_DATA_EXPIRED',
        },
        401,
      ),
    );

    vi.stubGlobal('fetch', fetchMock);
    const { fetchApiJson } = await import('@/lib/api-core');

    const action = fetchApiJson(
      'v1/auth/telegram/web-app',
      'POST',
      { initData: 'abc' },
      INCLUDE_CREDENTIALS,
    );

    await expect(action).rejects.toMatchObject({
      name: 'ApiError',
      message: 'expired',
      code: 'TELEGRAM_INIT_DATA_EXPIRED',
      statusCode: 401,
    });
  });

  it('should describe how to diagnose a request that receives no HTTP response', async () => {
    const cause = new TypeError('Failed to fetch');
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValueOnce(cause);
    vi.stubGlobal('fetch', fetchMock);
    const { fetchApiJson } = await import('@/lib/api-core');

    const action = fetchApiJson(
      'v1/admin/gig-candidates',
      'POST',
      { title: 'Test gig' },
      INCLUDE_CREDENTIALS,
    );

    await expect(action).rejects.toMatchObject({
      name: 'ApiNetworkError',
      message: 'Unable to reach the server. Please try again later.',
      diagnosticMessage:
        'No HTTP response received for POST https://api.example.com/v1/admin/gig-candidates. ' +
        'Check that the API is running and the URL is correct. ' +
        'If it is, inspect the browser Network or Console panels for CORS, TLS, or mixed-content errors.',
      method: 'POST',
      url: 'https://api.example.com/v1/admin/gig-candidates',
      cause,
    });
  });

  it('should preserve an aborted request without wrapping it as a network failure', async () => {
    const abortError = new DOMException('This operation was aborted', 'AbortError');
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValueOnce(abortError);
    vi.stubGlobal('fetch', fetchMock);
    const { fetchApiJson } = await import('@/lib/api-core');

    const action = fetchApiJson('v1/gig', 'GET', undefined, OMIT_CREDENTIALS);

    await expect(action).rejects.toBe(abortError);
  });

  it('should use plain text response body as error message when response is non-json', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response('bad gateway', {
        status: 502,
        headers: {
          'Content-Type': 'text/plain',
        },
      }),
    );

    vi.stubGlobal('fetch', fetchMock);
    const { fetchApiJson } = await import('@/lib/api-core');

    const action = fetchApiJson('v1/gig?limit=10', 'GET', undefined, OMIT_CREDENTIALS);

    await expect(action).rejects.toThrow('bad gateway');
  });

  it('should retain the server error status when the error body contains invalid JSON', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response('', {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { fetchApiJson } = await import('@/lib/api-core');

    const action = fetchApiJson('v1/translations', 'GET', undefined, OMIT_CREDENTIALS);

    await expect(action).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Unable to read the server error response.',
      statusCode: 502,
      cause: expect.any(SyntaxError),
    });
  });

  it('should identify an unreadable response body when a successful response contains invalid JSON', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response('{', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { fetchApiJson } = await import('@/lib/api-core');

    const action = fetchApiJson('v1/translations', 'GET', undefined, OMIT_CREDENTIALS);

    await expect(action).rejects.toMatchObject({
      name: 'ApiResponseBodyError',
      message: 'Unable to read the API response body.',
      statusCode: 200,
      cause: expect.any(SyntaxError),
    });
  });

  it('should remove content-type header when data is FormData', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ ok: true }, 200));
    vi.stubGlobal('fetch', fetchMock);

    const formData = new FormData();
    formData.append('file', 'demo');

    const { fetchApiJson } = await import('@/lib/api-core');

    await fetchApiJson<{ ok: boolean }>('v1/receiver/gig', 'POST', formData, {
      ...INCLUDE_CREDENTIALS,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const init = fetchMock.mock.calls[0]?.[1];
    const headers = new Headers(init?.headers);
    expect(headers.has('Content-Type')).toBe(false);
  });

  it('should send omit credentials when credentials option is omit', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ ok: true }, 200));
    vi.stubGlobal('fetch', fetchMock);
    const { fetchApiJson } = await import('@/lib/api-core');

    await fetchApiJson<{ ok: boolean }>('v1/gig', 'GET', undefined, OMIT_CREDENTIALS);

    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.credentials).toBe('omit');
  });

  it('should send include credentials when credentials option is include', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ ok: true }, 200));
    vi.stubGlobal('fetch', fetchMock);
    const { fetchApiJson } = await import('@/lib/api-core');

    await fetchApiJson<{ ok: boolean }>('v1/gig', 'GET', undefined, INCLUDE_CREDENTIALS);

    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.credentials).toBe('include');
  });

  it('should not send request body when method is GET', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ gigs: [] }, 200));
    vi.stubGlobal('fetch', fetchMock);
    const { fetchApiJson } = await import('@/lib/api-core');

    await fetchApiJson<{ gigs: unknown[] }>('v1/gig', 'GET', { ignored: true }, OMIT_CREDENTIALS);

    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.body).toBeUndefined();
  });

  it('should set json content-type when body is plain object and header is not provided', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ ok: true }, 200));
    vi.stubGlobal('fetch', fetchMock);
    const { fetchApiJson } = await import('@/lib/api-core');

    await fetchApiJson<{ ok: boolean }>(
      'v1/admin/gig-candidates/lookup',
      'POST',
      { name: 'test' },
      INCLUDE_CREDENTIALS,
    );

    const init = fetchMock.mock.calls[0]?.[1];
    const headers = new Headers(init?.headers);
    expect(headers.get('Content-Type')).toBe('application/json');
  });

  it('should keep existing content-type when header is provided explicitly', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ ok: true }, 200));
    vi.stubGlobal('fetch', fetchMock);
    const { fetchApiJson } = await import('@/lib/api-core');

    await fetchApiJson<{ ok: boolean }>(
      'v1/admin/gig-candidates/lookup',
      'POST',
      { name: 'test' },
      {
        ...INCLUDE_CREDENTIALS,
        headers: {
          'Content-Type': 'application/merge-patch+json',
        },
      },
    );

    const init = fetchMock.mock.calls[0]?.[1];
    const headers = new Headers(init?.headers);
    expect(headers.get('Content-Type')).toBe('application/merge-patch+json');
  });

  it('should retain HTTP status when json error payload has empty message', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ message: '' }, 400));
    vi.stubGlobal('fetch', fetchMock);
    const { fetchApiJson } = await import('@/lib/api-core');

    const action = fetchApiJson(
      'v1/admin/gig-candidates/lookup',
      'POST',
      { title: 'x', location: 'y' },
      INCLUDE_CREDENTIALS,
    );

    await expect(action).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Something went wrong',
      statusCode: 400,
    });
  });

  it('should retain HTTP status when json body is a primitive value', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response('42', {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { fetchApiJson } = await import('@/lib/api-core');

    const action = fetchApiJson('v1/gig', 'GET', undefined, OMIT_CREDENTIALS);

    await expect(action).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Something went wrong',
      statusCode: 500,
    });
  });

  it('should combine validation messages returned as an array', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse(
        {
          message: ['namespace must not be empty', 'namespace has invalid format'],
        },
        400,
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { fetchApiJson } = await import('@/lib/api-core');

    const action = fetchApiJson('v1/translations', 'GET', undefined, OMIT_CREDENTIALS);

    await expect(action).rejects.toMatchObject({
      name: 'ApiError',
      message: 'namespace must not be empty; namespace has invalid format',
      statusCode: 400,
    });
  });
});

export {};
