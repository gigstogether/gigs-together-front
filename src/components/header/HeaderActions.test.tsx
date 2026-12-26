import { format as formatUrl } from 'node:url';
import type { UrlObject } from 'node:url';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { usePathname } from 'next/navigation';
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
    href: string | UrlObject;
    children?: ReactNode;
  } & Omit<ComponentPropsWithoutRef<'a'>, 'children' | 'href'>) => (
    <a
      data-next-link="true"
      href={typeof href === 'string' ? href : formatUrl(href)}
      {...props}
    >
      {children}
    </a>
  ),
}));

vi.mock('@/env/client-env', () => ({
  clientEnv: mockClientEnv,
}));

vi.mock('next/navigation', () => ({ usePathname: vi.fn() }));

vi.mock('@/hooks/use-telegram-auth', () => ({
  useTelegramAuth: vi.fn(),
}));

import { useTelegramAuth } from '@/hooks/use-telegram-auth';

describe('HeaderActions', () => {
  beforeEach(() => {
    vi.mocked(usePathname).mockReturnValue('/');
    mockClientEnv.telegramUrl = undefined;
    mockClientEnv.githubUrl = undefined;
    mockClientEnv.isPublicSuggestGigEnabled = false;
    vi.mocked(useTelegramAuth).mockReturnValue({
      miniAppEnv: 'browser',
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

  it('should show the page description when opening the community popover from the header', () => {
    const communityDescription = 'This feed is curated for the Barcelona community.';
    render(
      <HeaderActions
        communityName="Barcelona"
        communityDescription={communityDescription}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Community' }));

    expect(screen.getByRole('dialog', { name: 'Barcelona' })).toHaveTextContent(
      communityDescription,
    );
  });

  it('should show the community name as plain text when no description is provided', () => {
    render(<HeaderActions communityName="Barcelona" />);

    expect(screen.getByText('Barcelona').closest('a, button')).toBeNull();
  });

  it('should list the community first below the divider when opening the mobile menu', () => {
    mockClientEnv.githubUrl = 'https://github.com/gigstogether';
    render(
      <HeaderActions
        communityName="Madrid"
        communityDescription="Madrid community."
      />,
    );

    fireEvent.click(screen.getAllByRole('button', { name: 'Menu' })[1]);

    const menu = within(screen.getByRole('dialog'));
    const community = menu.getByRole('button', { name: 'Community' });
    expect(community.previousElementSibling).toHaveAttribute('aria-hidden', 'true');
    expect(community.nextElementSibling).toBe(menu.getByRole('link', { name: 'GitHub' }));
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

  it.each([
    { menu: 'desktop', triggerIndex: 0 },
    { menu: 'mobile', triggerIndex: 1 },
  ])(
    'should list GitHub then About below the divider when opening the $menu menu',
    ({ triggerIndex }) => {
      mockClientEnv.githubUrl = 'https://github.com/gigstogether';
      render(<HeaderActions />);

      fireEvent.click(screen.getAllByRole('button', { name: 'Menu' })[triggerIndex]);

      const menu = within(screen.getByRole('dialog'));
      const githubLink = menu.getByRole('link', { name: 'GitHub' });
      const aboutLink = menu.getByRole('link', { name: 'About' });
      const divider = githubLink.previousElementSibling;
      expect(divider).toHaveAttribute('aria-hidden', 'true');
      expect(githubLink.nextElementSibling).toBe(aboutLink);
    },
  );

  it('should show Admin panel in menu below auth when user is admin', async () => {
    vi.mocked(useTelegramAuth).mockReturnValue({
      miniAppEnv: 'browser',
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
      miniAppEnv: 'browser',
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
      miniAppEnv: 'browser',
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

  it('should link to the public company search when the user is an admin', () => {
    vi.mocked(useTelegramAuth).mockReturnValue({
      miniAppEnv: 'browser',
      authState: { displayLabel: '@admin', isAdmin: true },
      isLoadingAuthState: false,
      isSigningIn: false,
      isTelegramSignInAvailable: true,
      signIn: vi.fn(),
      signOut: vi.fn(),
    });

    render(<HeaderActions communityName="Barcelona" />);

    expect(screen.getByRole('link', { name: 'Find company' })).toHaveAttribute(
      'href',
      '/find-company',
    );
  });

  it.each([false, true])(
    'should link guests to the company search when the suggestion flag is %s',
    (isPublicSuggestGigEnabled) => {
      mockClientEnv.isPublicSuggestGigEnabled = isPublicSuggestGigEnabled;

      render(<HeaderActions />);

      expect(screen.getByRole('link', { name: 'Find company' })).toHaveAttribute(
        'href',
        '/find-company',
      );
    },
  );

  it('should link to the current community search when viewing its feed', () => {
    render(<HeaderActions communityRoute={{ countryIso: 'pt', communitySlug: 'porto' }} />);

    expect(screen.getByRole('link', { name: 'Find company' })).toHaveAttribute(
      'href',
      '/find-company?country=pt&communitySlug=porto',
    );
  });

  it('should hide the Find company link when navigating to the search page', () => {
    const { rerender } = render(<HeaderActions />);

    vi.mocked(usePathname).mockReturnValue('/find-company');
    rerender(<HeaderActions />);

    expect(screen.queryByRole('link', { name: 'Find company' })).not.toBeInTheDocument();
  });

  it('should use the filled search action when viewing a community feed', () => {
    render(<HeaderActions communityRoute={{ countryIso: 'es', communitySlug: 'barcelona' }} />);

    const searchLink = screen.getByRole('link', { name: 'Find company' });
    expect(searchLink).toHaveClass('bg-black', 'text-white');
    expect(searchLink).not.toHaveClass('shadow-sm');
  });
});
