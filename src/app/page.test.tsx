import { fireEvent, render, screen, within } from '@testing-library/react';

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
  serverEnv: { isDevelopment: false, isStaging: false },
}));

describe('HomePage', () => {
  beforeEach(() => {
    clientEnv.isPublicSuggestGigEnabled = true;
    clientEnv.isAuthEnabled = true;
    clientEnv.telegramUrl = telegramChannelUrl;
  });

  it('should show Barcelona in the header when opening the homepage', () => {
    render(<HomePage />);

    expect(
      within(screen.getByRole('banner')).getByRole('button', { name: 'Community' }),
    ).toHaveTextContent('Barcelona');
    expect(
      within(screen.getByRole('main')).queryByText(/Barcelona community/i),
    ).not.toBeInTheDocument();
  });

  it('should describe finding concert buddies when opening the homepage community popover', () => {
    render(<HomePage />);

    fireEvent.click(screen.getByRole('button', { name: 'Community' }));

    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Find concert buddies in the Barcelona community.',
    );
  });

  it('should link to the Barcelona feed when the visitor browses gigs', () => {
    render(<HomePage />);

    expect(screen.getByRole('link', { name: 'Browse all gigs' })).toHaveAttribute(
      'href',
      '/feed/es/barcelona',
    );
  });

  it('should link to the suggestion form when public suggestions and sign-in are enabled', () => {
    render(<HomePage />);

    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'Suggest a gig' }),
    ).toHaveAttribute('href', '/suggest');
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

    render(<HomePage />);

    expect(
      within(screen.getByRole('main')).queryByRole('link', { name: 'Suggest a gig' }),
    ).not.toBeInTheDocument();
  });

  it.each([true, false])(
    'should link to the configured Telegram channel when the public suggestion flag is %s',
    (isPublicSuggestGigEnabled) => {
      clientEnv.isPublicSuggestGigEnabled = isPublicSuggestGigEnabled;

      render(<HomePage />);

      expect(screen.getByRole('link', { name: 'Open the Telegram channel' })).toHaveAttribute(
        'href',
        telegramChannelUrl,
      );
    },
  );

  it('should hide the Telegram channel link when its URL is missing', () => {
    clientEnv.telegramUrl = undefined;

    render(<HomePage />);

    expect(
      screen.queryByRole('link', { name: 'Open the Telegram channel' }),
    ).not.toBeInTheDocument();
  });
});
