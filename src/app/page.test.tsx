import { fireEvent, render, screen, within } from '@testing-library/react';

import type { V1TranslationsByNamespace } from '@/lib/api-boundary-schemas';
import { ApiError, ApiNetworkError, ApiRequestError, ApiResponseBodyError } from '@/lib/api-errors';
import HomePage, { metadata } from './page';

const { apiPublicRequestMock, loggerWarnMock } = vi.hoisted(() => ({
  apiPublicRequestMock: vi.fn(),
  loggerWarnMock: vi.fn(),
}));

const translationsEndpoint = '/v1/translations?namespaces=home';

const { clientEnv, telegramChannelUrl } = vi.hoisted(() => {
  const telegramChannelUrl = 'https://t.me/example_channel';

  const clientEnv: {
    isPublicSuggestGigEnabled: boolean;
    isAuthEnabled: boolean;
    telegramUrl: string | undefined;
  } = {
    isPublicSuggestGigEnabled: true,
    isAuthEnabled: true,
    telegramUrl: telegramChannelUrl,
  };

  return { clientEnv, telegramChannelUrl };
});

vi.mock('@/env/client-env', () => ({ clientEnv }));
vi.mock('@/env/server-env', () => ({
  serverEnv: {
    isDevelopment: false,
    isStaging: false,
    translationsRevalidateSeconds: 3_600, // 1 hour (60 minutes)
  },
}));

vi.mock('@/lib/api-public', () => ({ apiPublicRequest: apiPublicRequestMock }));
vi.mock('@/lib/logger', () => ({ logger: { warn: loggerWarnMock } }));
vi.mock('next/cache', () => ({ unstable_cache: (callback: unknown) => callback }));

async function renderPage(translations: V1TranslationsByNamespace = {}) {
  apiPublicRequestMock.mockResolvedValue({ locale: 'en', translations });
  render(await HomePage());
}

describe('HomePage', () => {
  beforeEach(() => {
    apiPublicRequestMock.mockReset();
    loggerWarnMock.mockReset();
    clientEnv.isPublicSuggestGigEnabled = true;
    clientEnv.isAuthEnabled = true;
    clientEnv.telegramUrl = telegramChannelUrl;
  });

  it('should declare the root path as canonical for the homepage', () => {
    expect(metadata.alternates?.canonical).toBe('/');
  });

  it('should show the title when opening the homepage', async () => {
    await renderPage();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Go to gigs together.' }),
    ).toBeInTheDocument();
  });

  it.each([
    {
      error: new ApiNetworkError({
        method: 'GET',
        url: `https://api.example.com${translationsEndpoint}`,
        cause: new TypeError('fetch failed'),
      }),
      reason: 'network_error',
      statusCode: undefined,
    },
    {
      error: new ApiError('Service unavailable', 503),
      reason: 'server_error',
      statusCode: 503,
    },
    {
      error: new ApiResponseBodyError(200, new SyntaxError('Unexpected end of JSON input')),
      reason: 'invalid_response',
      statusCode: 200,
    },
  ])('should show the main actions without translated content on $reason', async (failure) => {
    apiPublicRequestMock.mockRejectedValue(
      new ApiRequestError({
        endpointOrUrl: translationsEndpoint,
        method: 'GET',
        error: failure.error,
      }),
    );

    render(await HomePage());

    const main = within(screen.getByRole('main'));
    expect(main.getByRole('heading', { level: 1, name: 'Go to gigs together.' })).toBeVisible();
    expect(main.getByRole('link', { name: 'Browse gigs' })).toBeVisible();
    expect(main.getByRole('link', { name: 'Telegram channel' })).toBeVisible();
    expect(main.getByRole('link', { name: 'Suggest a gig' })).toBeVisible();
    expect(main.getAllByRole('paragraph')).toHaveLength(1);
    expect(main.queryByRole('figure')).not.toBeInTheDocument();
    expect(loggerWarnMock).toHaveBeenCalledExactlyOnceWith('home_translations_unavailable', {
      namespace: 'home',
      locale: 'en',
      reason: failure.reason,
      statusCode: failure.statusCode,
    });
  });

  it('should show translated content on a new render when the API returns valid content again', async () => {
    const introduction = 'Find someone to go to a gig with.';
    const message = 'Anyone up for meeting before the gig?';
    apiPublicRequestMock
      .mockResolvedValueOnce({ locale: 'en', translations: [] })
      .mockResolvedValueOnce({
        locale: 'en',
        translations: {
          home: {
            intro: { value: introduction, format: 'plain', kind: 'text' },
            'chat.message1': { value: message, format: 'plain', kind: 'text' },
          },
        },
      });

    const { rerender } = render(await HomePage());
    rerender(await HomePage());

    expect(screen.getByText(introduction)).toBeVisible();
    expect(screen.getByRole('figure', { name: 'Example conversation' })).toHaveTextContent(message);
  });

  it('should propagate the request error when the API returns a client error', async () => {
    const error = new ApiRequestError({
      endpointOrUrl: translationsEndpoint,
      method: 'GET',
      error: new ApiError('Not found', 404),
    });
    apiPublicRequestMock.mockRejectedValue(error);

    await expect(HomePage()).rejects.toBe(error);
    expect(loggerWarnMock).not.toHaveBeenCalled();
  });

  it.each([
    { condition: 'an invalid response shape', translations: [] },
    {
      condition: 'an unsupported format',
      translations: {
        home: { intro: { value: 'Find gig friends.', format: 'icu', kind: 'text' } },
      },
    },
  ])('should show the main actions when the API returns $condition', async ({ translations }) => {
    apiPublicRequestMock.mockResolvedValue({ locale: 'en', translations });

    render(await HomePage());

    const main = within(screen.getByRole('main'));
    expect(main.getByRole('heading', { level: 1, name: 'Go to gigs together.' })).toBeVisible();
    expect(main.getByRole('link', { name: 'Browse gigs' })).toBeVisible();
    expect(main.getAllByRole('paragraph')).toHaveLength(1);
    expect(main.queryByRole('figure')).not.toBeInTheDocument();
    expect(loggerWarnMock).toHaveBeenCalledExactlyOnceWith('home_translations_unavailable', {
      namespace: 'home',
      locale: 'en',
      reason: 'invalid_response',
      statusCode: undefined,
    });
  });

  it.each<{ condition: string; translations: V1TranslationsByNamespace }>([
    { condition: 'missing', translations: {} },
    {
      condition: 'blank',
      translations: { home: { intro: { value: '  ', format: 'plain', kind: 'text' } } },
    },
  ])(
    'should hide the introduction when its translation is $condition',
    async ({ translations }) => {
      clientEnv.isPublicSuggestGigEnabled = false;

      await renderPage(translations);

      expect(within(screen.getByRole('main')).queryByRole('paragraph')).not.toBeInTheDocument();
    },
  );

  it('should show the translated introduction when the home namespace contains it', async () => {
    const intro = 'Find someone to go to a gig with.';

    await renderPage({ home: { intro: { value: intro, format: 'plain', kind: 'text' } } });

    expect(screen.getByText(intro)).toBeInTheDocument();
  });

  it.each<{ condition: string; translations: V1TranslationsByNamespace }>([
    { condition: 'there are no translations', translations: {} },
    {
      condition: 'the first message is missing',
      translations: {
        home: { 'chat.message2': { value: 'See you there!', format: 'plain', kind: 'text' } },
      },
    },
  ])('should hide the dialogue when $condition', async ({ translations }) => {
    await renderPage(translations);

    expect(screen.queryByRole('figure', { name: 'Example conversation' })).not.toBeInTheDocument();
  });

  it('should show all consecutive messages in order when the catalogue returns them out of order', async () => {
    const invitation = 'Anyone up for meeting before the gig?';
    const reply = 'Yes! See you by the door.';
    const meetupTime = 'How about seven?';
    const confirmation = 'See you there!';

    await renderPage({
      home: {
        'chat.message3': { value: meetupTime, format: 'plain', kind: 'text' },
        'chat.message4': { value: confirmation, format: 'plain', kind: 'text' },
        'chat.message2': { value: reply, format: 'plain', kind: 'text' },
        'chat.message1': { value: invitation, format: 'plain', kind: 'text' },
      },
    });

    const conversation = screen.getByRole('figure', { name: 'Example conversation' });
    const messages = within(conversation).getAllByRole('blockquote');

    expect(messages.map((message) => message.textContent)).toEqual([
      invitation,
      reply,
      meetupTime,
      confirmation,
    ]);
  });

  it('should stop at the missing message when a later translation exists', async () => {
    await renderPage({
      home: {
        'chat.message1': { value: 'Want to meet before the gig?', format: 'plain', kind: 'text' },
        'chat.message2': { value: 'Yes, see you at the door.', format: 'plain', kind: 'text' },
        'chat.message4': { value: 'See you there!', format: 'plain', kind: 'text' },
      },
    });

    const conversation = screen.getByRole('figure', { name: 'Example conversation' });
    const messages = within(conversation).getAllByRole('blockquote');

    expect(messages.map((message) => message.textContent)).toEqual([
      'Want to meet before the gig?',
      'Yes, see you at the door.',
    ]);
  });

  it('should stop at the blank message when a later translation exists', async () => {
    await renderPage({
      home: {
        'chat.message1': { value: 'Want to meet before the gig?', format: 'plain', kind: 'text' },
        'chat.message2': { value: '  ', format: 'plain', kind: 'text' },
        'chat.message3': { value: 'See you there!', format: 'plain', kind: 'text' },
      },
    });

    const conversation = screen.getByRole('figure', { name: 'Example conversation' });
    const messages = within(conversation).getAllByRole('blockquote');

    expect(messages.map((message) => message.textContent)).toEqual([
      'Want to meet before the gig?',
    ]);
  });

  it('should show Barcelona in the header when opening the homepage', async () => {
    await renderPage();

    expect(
      within(screen.getByRole('banner')).getByRole('button', { name: 'Community' }),
    ).toHaveTextContent('Barcelona');
    expect(
      within(screen.getByRole('main')).queryByText(/Barcelona community/i),
    ).not.toBeInTheDocument();
  });

  it('should show the community description when opening the homepage community popover', async () => {
    await renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Community' }));

    expect(screen.getByRole('dialog', { name: 'Barcelona' })).toHaveTextContent(
      'Barcelona is our only community for now.',
    );
  });

  it('should link to the Barcelona feed when the visitor browses gigs', async () => {
    await renderPage();

    expect(screen.getByRole('link', { name: 'Browse gigs' })).toHaveAttribute(
      'href',
      '/feed/es/barcelona',
    );
  });

  it('should link to the suggestion form when public suggestions and sign-in are enabled', async () => {
    await renderPage();

    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'Suggest a gig' }),
    ).toHaveAttribute('href', '/suggest');
  });

  it('should show the filled Find company link in the homepage header', async () => {
    await renderPage();

    const searchLink = within(screen.getByRole('banner')).getByRole('link', {
      name: 'Find company',
    });
    expect(searchLink).toHaveAttribute('href', '/find-company');
    expect(searchLink).toHaveClass('bg-black', 'text-white');
  });

  it.each([
    {
      condition: 'public suggestions are disabled',
      isPublicSuggestGigEnabled: false,
      isAuthEnabled: true,
    },
    { condition: 'sign-in is disabled', isPublicSuggestGigEnabled: true, isAuthEnabled: false },
  ])('should hide the suggestion form link when $condition', async (settings) => {
    const { isPublicSuggestGigEnabled, isAuthEnabled } = settings;
    clientEnv.isPublicSuggestGigEnabled = isPublicSuggestGigEnabled;
    clientEnv.isAuthEnabled = isAuthEnabled;

    await renderPage();

    expect(
      within(screen.getByRole('main')).queryByRole('link', { name: 'Suggest a gig' }),
    ).not.toBeInTheDocument();
  });

  it.each([true, false])(
    'should link to the configured Telegram channel when the public suggestion flag is %s',
    async (isPublicSuggestGigEnabled) => {
      clientEnv.isPublicSuggestGigEnabled = isPublicSuggestGigEnabled;

      await renderPage();

      expect(screen.getByRole('link', { name: 'Telegram channel' })).toHaveAttribute(
        'href',
        telegramChannelUrl,
      );
    },
  );

  it('should hide the Telegram channel link when its URL is missing', async () => {
    clientEnv.telegramUrl = undefined;

    await renderPage();

    expect(screen.queryByRole('link', { name: 'Telegram channel' })).not.toBeInTheDocument();
  });
});
