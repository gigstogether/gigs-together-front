const { getTranslationsApiPublicRequestMock } = vi.hoisted(() => ({
  getTranslationsApiPublicRequestMock: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('@/lib/api-public', () => ({
  apiPublicRequest: getTranslationsApiPublicRequestMock,
}));

vi.mock('@/env/server-env', () => ({
  serverEnv: {
    translationsRevalidateSeconds: 3_600, // 1 hour (60 minutes)
  },
}));

describe('getTranslations', () => {
  beforeEach(() => {
    getTranslationsApiPublicRequestMock.mockReset();
    getTranslationsApiPublicRequestMock.mockResolvedValue({
      locale: 'en',
      translations: {},
    });
  });

  it('should send the application default locale when the locale argument is omitted', async () => {
    const { getTranslations } = await import('@/lib/i18n/translations.server');

    await getTranslations(undefined, 'about');

    expect(getTranslationsApiPublicRequestMock).toHaveBeenCalledWith(
      '/v1/translations?namespaces=about',
      'GET',
      undefined,
      expect.objectContaining({ headers: { 'accept-language': 'en' } }),
    );
  });

  it('should retain the requested locale when an explicit locale is supplied', async () => {
    const { getTranslations } = await import('@/lib/i18n/translations.server');

    await getTranslations('es', 'about');

    expect(getTranslationsApiPublicRequestMock).toHaveBeenCalledWith(
      '/v1/translations?namespaces=about',
      'GET',
      undefined,
      expect.objectContaining({ headers: { 'accept-language': 'es' } }),
    );
  });

  it('should throw GetTranslationsError when namespaces are omitted', async () => {
    const { GetTranslationsError, getTranslations } = await import(
      '@/lib/i18n/translations.server'
    );

    await expect(getTranslations('en', [])).rejects.toSatisfy(
      (error: unknown) =>
        error instanceof GetTranslationsError &&
        error.message === 'getTranslations requires at least one namespace.',
    );
    expect(getTranslationsApiPublicRequestMock).not.toHaveBeenCalled();
  });

  it('should throw GetTranslationsError when namespace is invalid', async () => {
    const { GetTranslationsError, getTranslations } = await import(
      '@/lib/i18n/translations.server'
    );

    await expect(getTranslations('en', ['$invalid'])).rejects.toSatisfy(
      (error: unknown) =>
        error instanceof GetTranslationsError &&
        error.message === 'Invalid translation namespace "$invalid".',
    );
    expect(getTranslationsApiPublicRequestMock).not.toHaveBeenCalled();
  });

  it('should tag fetch with per-namespace tags when namespaces are requested', async () => {
    const { getTranslations } = await import('@/lib/i18n/translations.server');

    await getTranslations('en', ['about', 'common']);

    expect(getTranslationsApiPublicRequestMock).toHaveBeenCalledWith(
      '/v1/translations?namespaces=about%2Ccommon',
      'GET',
      undefined,
      expect.objectContaining({
        next: {
          revalidate: 3_600,
          tags: ['translations:ns:about', 'translations:ns:common'],
        },
      }),
    );
  });

  it('should bypass the HTTP cache when the caller caches validated translations', async () => {
    const { getTranslations } = await import('@/lib/i18n/translations.server');

    await getTranslations('en', 'home', { cache: 'no-store' });

    expect(getTranslationsApiPublicRequestMock).toHaveBeenCalledWith(
      '/v1/translations?namespaces=home',
      'GET',
      undefined,
      {
        headers: { 'accept-language': 'en' },
        cache: 'no-store',
      },
    );
  });

  it('should dedupe repeated namespaces before fetch', async () => {
    const { getTranslations } = await import('@/lib/i18n/translations.server');

    await getTranslations('en', ['about', 'about']);

    expect(getTranslationsApiPublicRequestMock).toHaveBeenCalledWith(
      '/v1/translations?namespaces=about',
      'GET',
      undefined,
      expect.objectContaining({
        next: {
          revalidate: 3_600,
          tags: ['translations:ns:about'],
        },
      }),
    );
  });
});
