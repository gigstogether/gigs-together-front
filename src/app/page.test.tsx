import { render, screen, within } from '@testing-library/react';

import type { V1TranslationsByNamespace } from '@/lib/api-boundary-schemas';
import HomePage from './page';

const apiPublicRequestMock = vi.hoisted(() => vi.fn());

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

async function renderPage(translations: V1TranslationsByNamespace = {}) {
  apiPublicRequestMock.mockResolvedValue({ locale: 'en', translations });
  return render(await HomePage());
}

describe('HomePage', () => {
  beforeEach(() => {
    apiPublicRequestMock.mockReset();
    clientEnv.isPublicSuggestGigEnabled = true;
    clientEnv.isAuthEnabled = true;
    clientEnv.telegramUrl = telegramChannelUrl;
  });

  it('should show the translated description when the home namespace contains it', async () => {
    const description = 'Find someone to go to a gig with.';

    await renderPage({
      home: { description: { value: description, format: 'plain', kind: 'text' } },
    });

    expect(screen.getByRole('heading', { level: 1, name: description })).toBeInTheDocument();
  });

  it('should show the default description when the translation is missing', async () => {
    await renderPage();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Welcome to Gigs Together!' }),
    ).toBeInTheDocument();
  });

  it('should show the example when the trySaying translation is present', async () => {
    const example = '“Anyone going to the show?”';

    await renderPage({ home: { trySaying: { value: example, format: 'plain', kind: 'text' } } });

    expect(screen.getByRole('figure')).toHaveTextContent(example);
  });

  it('should omit the entire example when the trySaying translation is missing', async () => {
    await renderPage({
      home: { description: { value: 'Find gig buddies.', format: 'plain', kind: 'text' } },
    });

    expect(screen.queryByRole('figure')).not.toBeInTheDocument();
  });

  it('should link to the Barcelona feed from the community name when opening the homepage', async () => {
    await renderPage();

    expect(
      within(screen.getByRole('banner')).getByRole('link', { name: 'Barcelona' }),
    ).toHaveAttribute('href', '/feed/es/barcelona');
    expect(
      within(screen.getByRole('main')).queryByText(/Barcelona community/i),
    ).not.toBeInTheDocument();
  });

  it('should describe the feed destination when showing the homepage community link', async () => {
    await renderPage();

    expect(screen.getByRole('link', { name: 'Barcelona' })).toHaveAttribute(
      'title',
      'Browse upcoming gigs for the Barcelona community.',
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

  it('should show an outlined suggestion action with a shadow in the homepage header', async () => {
    await renderPage();

    expect(
      within(screen.getByRole('banner')).getByRole('link', { name: 'Suggest a gig' }),
    ).toHaveClass('border-input', 'shadow-sm');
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

      expect(screen.getByRole('link', { name: 'Open Telegram channel' })).toHaveAttribute(
        'href',
        telegramChannelUrl,
      );
    },
  );

  it('should hide the Telegram channel link when its URL is missing', async () => {
    clientEnv.telegramUrl = undefined;

    await renderPage();

    expect(screen.queryByRole('link', { name: 'Open Telegram channel' })).not.toBeInTheDocument();
  });
});
