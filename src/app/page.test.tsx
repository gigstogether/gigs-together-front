import { render, screen, within } from '@testing-library/react';

import HomePage from './page';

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
  },
}));

function renderPage() {
  render(<HomePage />);
}

describe('HomePage', () => {
  beforeEach(() => {
    clientEnv.isPublicSuggestGigEnabled = true;
    clientEnv.isAuthEnabled = true;
    clientEnv.telegramUrl = telegramChannelUrl;
  });

  it('should show the title and description when opening the homepage', () => {
    renderPage();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Go to gigs together.' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Meet people in Barcelona who love the same music as you.', {
        exact: false,
      }),
    ).toBeInTheDocument();
  });

  it('should show both messages in conversation order when opening the homepage', () => {
    renderPage();

    const conversation = screen.getByRole('figure', { name: 'Example conversation' });
    const messages = within(conversation).getAllByRole('blockquote');

    expect(messages.map((message) => message.textContent)).toEqual([
      'I’m going to the show. Anyone want to meet up beforehand?',
      'I’m in! Meet by the entrance?',
    ]);
  });

  it('should link to the Barcelona feed from the community name when opening the homepage', () => {
    renderPage();

    expect(
      within(screen.getByRole('banner')).getByRole('link', { name: 'Barcelona' }),
    ).toHaveAttribute('href', '/feed/es/barcelona');
    expect(
      within(screen.getByRole('main')).queryByText(/Barcelona community/i),
    ).not.toBeInTheDocument();
  });

  it('should describe the feed destination when showing the homepage community link', () => {
    renderPage();

    expect(screen.getByRole('link', { name: 'Barcelona' })).toHaveAttribute(
      'title',
      'Browse upcoming gigs for the Barcelona community.',
    );
  });

  it('should link to the Barcelona feed when the visitor browses gigs', () => {
    renderPage();

    expect(screen.getByRole('link', { name: 'Browse gigs' })).toHaveAttribute(
      'href',
      '/feed/es/barcelona',
    );
  });

  it('should link to the suggestion form when public suggestions and sign-in are enabled', () => {
    renderPage();

    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'Suggest a gig' }),
    ).toHaveAttribute('href', '/suggest');
  });

  it('should show an outlined suggestion action with a shadow in the homepage header', () => {
    renderPage();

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
  ])('should hide the suggestion form link when $condition', (settings) => {
    const { isPublicSuggestGigEnabled, isAuthEnabled } = settings;
    clientEnv.isPublicSuggestGigEnabled = isPublicSuggestGigEnabled;
    clientEnv.isAuthEnabled = isAuthEnabled;

    renderPage();

    expect(
      within(screen.getByRole('main')).queryByRole('link', { name: 'Suggest a gig' }),
    ).not.toBeInTheDocument();
  });

  it.each([true, false])(
    'should link to the configured Telegram channel when the public suggestion flag is %s',
    (isPublicSuggestGigEnabled) => {
      clientEnv.isPublicSuggestGigEnabled = isPublicSuggestGigEnabled;

      renderPage();

      expect(screen.getByRole('link', { name: 'Telegram channel' })).toHaveAttribute(
        'href',
        telegramChannelUrl,
      );
    },
  );

  it('should hide the Telegram channel link when its URL is missing', () => {
    clientEnv.telegramUrl = undefined;

    renderPage();

    expect(screen.queryByRole('link', { name: 'Telegram channel' })).not.toBeInTheDocument();
  });
});
