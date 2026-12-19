import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import HeaderActions from '@/components/header/HeaderActions';

const { mockClientEnv } = vi.hoisted(() => {
  const mockClientEnv: {
    telegramUrl?: string;
    githubUrl?: string;
    isPublicSuggestGigEnabled: boolean;
    telegramOidcClientId: number;
  } = {
    telegramUrl: undefined,
    githubUrl: undefined,
    isPublicSuggestGigEnabled: false,
    telegramOidcClientId: 123456,
  };

  return { mockClientEnv };
});

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children?: ReactNode;
  } & Omit<ComponentPropsWithoutRef<'a'>, 'children' | 'href'>) => (
    <a
      data-next-link="true"
      href={href}
      {...props}
    >
      {children}
    </a>
  ),
}));

vi.mock('@/env/client-env', () => ({
  clientEnv: mockClientEnv,
}));

vi.mock('@/hooks/use-telegram-auth', () => ({
  useTelegramAuth: vi.fn(),
}));

import { useTelegramAuth } from '@/hooks/use-telegram-auth';

describe('HeaderActions', () => {
  beforeEach(() => {
    mockClientEnv.telegramUrl = undefined;
    mockClientEnv.githubUrl = undefined;
    mockClientEnv.isPublicSuggestGigEnabled = false;
    vi.mocked(useTelegramAuth).mockReturnValue({
      authState: null,
      isLoadingAuthState: false,
      isSigningIn: false,
      isTelegramSignInAvailable: true,
      signIn: vi.fn(),
      signOut: vi.fn(),
    });
  });

  function clickFirstMenuTrigger(): void {
    fireEvent.click(screen.getAllByRole('button', { name: 'Menu' })[0]!);
  }

  it('should use the page description as the community link title when provided', () => {
    const communityDescription = 'This feed is curated for the Barcelona community.';
    render(
      <HeaderActions
        communityName="Barcelona"
        communityDescription={communityDescription}
        communityFeedHref="/feed/es/barcelona"
      />,
    );

    expect(screen.getByRole('link', { name: 'Barcelona' })).toHaveAttribute(
      'title',
      communityDescription,
    );
  });

  it('should show the community name as plain text when no feed link is provided', () => {
    render(<HeaderActions communityName="Barcelona" />);

    expect(screen.getByText('Barcelona').closest('a')).toBeNull();
  });

  it('should link to the current community feed when opening the mobile menu', () => {
    render(
      <HeaderActions
        communityName="Madrid"
        communityFeedHref="/feed/es/madrid"
      />,
    );

    fireEvent.click(screen.getAllByRole('button', { name: 'Menu' })[1]);

    expect(
      within(screen.getByRole('dialog')).getByRole('link', { name: 'Madrid' }),
    ).toHaveAttribute('href', '/feed/es/madrid');
  });

  it('should hide the GitHub link when both menus are closed', () => {
    mockClientEnv.githubUrl = 'https://github.com/gigstogether';

    render(<HeaderActions />);

    expect(screen.queryByRole('link', { name: 'GitHub' })).not.toBeInTheDocument();
  });

  it('should describe the Telegram channel destination when the header link is configured', () => {
    mockClientEnv.telegramUrl = 'https://t.me/example_channel';

    render(<HeaderActions />);

    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute(
      'title',
      'Open Telegram channel',
    );
  });

  it.each([
    { menu: 'desktop', triggerIndex: 0 },
    { menu: 'mobile', triggerIndex: 1 },
  ])('should show the configured GitHub link when opening the $menu menu', ({ triggerIndex }) => {
    const githubUrl = 'https://github.com/gigstogether';
    mockClientEnv.githubUrl = githubUrl;
    render(<HeaderActions />);

    fireEvent.click(screen.getAllByRole('button', { name: 'Menu' })[triggerIndex]);

    expect(
      within(screen.getByRole('dialog')).getByRole('link', { name: 'GitHub' }),
    ).toHaveAttribute('href', githubUrl);
  });

  it('should separate GitHub from About in the desktop menu when sign-in is unavailable', () => {
    mockClientEnv.githubUrl = 'https://github.com/gigstogether';
    vi.mocked(useTelegramAuth).mockReturnValue({
      authState: null,
      isLoadingAuthState: false,
      isSigningIn: false,
      isTelegramSignInAvailable: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    });
    render(<HeaderActions />);

    clickFirstMenuTrigger();

    const menu = within(screen.getByRole('dialog'));
    const githubLink = menu.getByRole('link', { name: 'GitHub' });
    const aboutLink = menu.getByRole('link', { name: 'About' });
    const divider = githubLink.nextElementSibling;
    expect(divider).toHaveAttribute('aria-hidden', 'true');
    expect(divider?.nextElementSibling).toBe(aboutLink);
  });

  it('should show Admin panel in menu below auth when user is admin', async () => {
    vi.mocked(useTelegramAuth).mockReturnValue({
      authState: { displayLabel: '@admin', isAdmin: true },
      isLoadingAuthState: false,
      isSigningIn: false,
      isTelegramSignInAvailable: true,
      signIn: vi.fn(),
      signOut: vi.fn(),
    });

    render(<HeaderActions communityName="Barcelona" />);

    clickFirstMenuTrigger();

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Admin panel' })).toHaveAttribute('href', '/admin');
      expect(screen.getByRole('link', { name: 'Admin panel' })).toHaveAttribute(
        'data-next-link',
        'true',
      );
      expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('data-next-link', 'true');
    });
  });

  it('should omit Admin panel in menu when user is not admin', async () => {
    vi.mocked(useTelegramAuth).mockReturnValue({
      authState: { displayLabel: '@only', isAdmin: false },
      isLoadingAuthState: false,
      isSigningIn: false,
      isTelegramSignInAvailable: true,
      signIn: vi.fn(),
      signOut: vi.fn(),
    });

    render(<HeaderActions communityName="Barcelona" />);

    clickFirstMenuTrigger();

    await waitFor(() => {
      expect(screen.queryByRole('link', { name: 'Admin panel' })).toBeNull();
      expect(screen.getByRole('link', { name: 'About' })).toBeInTheDocument();
    });
  });

  it('should hide Sign in in menu when sign-in is unavailable for guests', async () => {
    vi.mocked(useTelegramAuth).mockReturnValue({
      authState: null,
      isLoadingAuthState: false,
      isSigningIn: false,
      isTelegramSignInAvailable: false,
      signIn: vi.fn(),
      signOut: vi.fn(),
    });

    render(<HeaderActions communityName="Barcelona" />);

    clickFirstMenuTrigger();

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
      expect(screen.getByRole('link', { name: 'About' })).toBeInTheDocument();
    });
  });

  it('should show suggest gig for admins when public suggest gig is disabled', () => {
    vi.mocked(useTelegramAuth).mockReturnValue({
      authState: { displayLabel: '@admin', isAdmin: true },
      isLoadingAuthState: false,
      isSigningIn: false,
      isTelegramSignInAvailable: true,
      signIn: vi.fn(),
      signOut: vi.fn(),
    });

    render(<HeaderActions communityName="Barcelona" />);

    expect(screen.getByRole('link', { name: 'Suggest a gig' })).toHaveAttribute(
      'href',
      '/admin/gig-candidates/new',
    );
  });

  it('should hide suggest gig for guests when public suggest gig is disabled', () => {
    render(<HeaderActions communityName="Barcelona" />);

    expect(screen.queryByRole('link', { name: 'Suggest a gig' })).toBeNull();
  });

  it('should show suggest route for guests when public suggest gig is enabled', () => {
    mockClientEnv.isPublicSuggestGigEnabled = true;

    render(<HeaderActions communityName="Barcelona" />);

    expect(screen.getByRole('link', { name: 'Suggest a gig' })).toHaveAttribute('href', '/suggest');
  });

  it('should use the filled suggestion action without a shadow when no style is requested', () => {
    mockClientEnv.isPublicSuggestGigEnabled = true;

    render(<HeaderActions communityName="Barcelona" />);

    const suggestionLink = screen.getByRole('link', { name: 'Suggest a gig' });
    expect(suggestionLink).toHaveClass('bg-black');
    expect(suggestionLink).not.toHaveClass('shadow-sm');
  });
});
