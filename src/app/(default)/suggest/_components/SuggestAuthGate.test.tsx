// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import SuggestAuthGate from '@/app/(default)/suggest/_components/SuggestAuthGate';
import type { UseTelegramAuthResult } from '@/hooks/use-telegram-auth';
import { toast } from '@/hooks/use-toast';

const { clientEnv, exchangeMock, useTelegramAuthMock } = vi.hoisted(() => ({
  clientEnv: { telegramUrl: '', telegramOidcClientId: 123456 },
  exchangeMock: vi.fn(),
  useTelegramAuthMock: vi.fn<() => UseTelegramAuthResult>(),
}));

vi.mock('@/env/client-env', () => ({ clientEnv }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));

vi.mock('@/hooks/use-telegram-auth', () => ({
  useTelegramAuth: useTelegramAuthMock,
}));

vi.mock('@/lib/telegram/telegram-auth', () => ({
  exchangeTelegramAuthFromOidc: exchangeMock,
}));

describe('SuggestAuthGate', () => {
  let guest: UseTelegramAuthResult;

  beforeEach(() => {
    clientEnv.telegramUrl = 'https://t.me/example_chat';
    exchangeMock.mockReset();
    guest = {
      miniAppEnv: 'mini',
      authState: null,
      isLoadingAuthState: false,
      isSigningIn: false,
      isTelegramSignInAvailable: true,
      signIn: vi.fn<() => Promise<void>>().mockResolvedValue(),
      signOut: vi.fn<() => Promise<void>>(),
    };
    useTelegramAuthMock.mockReset().mockReturnValue(guest);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('should center the loading state across the available route width', () => {
    useTelegramAuthMock.mockReturnValue({
      ...guest,
      miniAppEnv: 'unknown',
      isLoadingAuthState: true,
      isTelegramSignInAvailable: false,
    });

    render(
      <SuggestAuthGate>
        <div>Form</div>
      </SuggestAuthGate>,
    );

    expect(screen.getByText('Loading…').parentElement).toHaveClass('w-full', 'justify-center');
  });

  it('should introduce the community and hide the form when a guest visits', () => {
    render(<SuggestAuthGate communityName="Barcelona">Form</SuggestAuthGate>);

    expect(
      screen.getByRole('heading', { name: 'Suggest a gig for the Barcelona community' }),
    ).toBeVisible();
    expect(screen.getByText('Just the artist name and city are enough.')).toBeVisible();
    expect(screen.queryByText('Form')).not.toBeInTheDocument();
  });

  it('should explain how the Telegram profile is used when a guest opens the Mini App', () => {
    render(<SuggestAuthGate>Form</SuggestAuthGate>);

    expect(
      screen.getByRole('button', { name: 'Continue with Telegram' }),
    ).toHaveAccessibleDescription('Use your Telegram profile to suggest a gig.');
  });

  it('should explain who can suggest a gig when a guest opens the page in a browser', () => {
    useTelegramAuthMock.mockReturnValue({ ...guest, miniAppEnv: 'browser' });
    vi.stubGlobal('Telegram', { Login: { auth: vi.fn() } });

    render(<SuggestAuthGate>Form</SuggestAuthGate>);

    expect(
      screen.getByRole('button', { name: 'Sign in with Telegram' }),
    ).toHaveAccessibleDescription('Any signed-in user can suggest a gig.');
  });

  it('should offer the configured chat when a guest wants to find someone to go with', () => {
    render(<SuggestAuthGate>Form</SuggestAuthGate>);

    const link = screen.getByRole('link', { name: 'Gigs Together on Telegram' });
    expect(link).toHaveAttribute('href', clientEnv.telegramUrl);
    expect(link.parentElement).toHaveTextContent('Gigs Together on Telegram');
  });

  it('should omit the chat invitation when the Telegram link is unset', () => {
    clientEnv.telegramUrl = '';

    render(<SuggestAuthGate>Form</SuggestAuthGate>);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('should still offer the chat when Telegram sign-in is unavailable', () => {
    useTelegramAuthMock.mockReturnValue({ ...guest, isTelegramSignInAvailable: false });

    render(<SuggestAuthGate>Form</SuggestAuthGate>);

    expect(screen.getByRole('link', { name: 'Gigs Together on Telegram' })).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByText('Form')).not.toBeInTheDocument();
  });

  it('should sign in directly when a Mini App guest clicks the invitation button', async () => {
    render(<SuggestAuthGate>Form</SuggestAuthGate>);

    expect(guest.signIn).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Telegram' }));

    await waitFor(() => expect(guest.signIn).toHaveBeenCalledTimes(1));
  });

  it('should keep the invitation visible when browser sign-in fails', async () => {
    useTelegramAuthMock.mockReturnValue({ ...guest, miniAppEnv: 'browser' });
    const login: NonNullable<NonNullable<Window['Telegram']>['Login']> = {
      auth: (_options, callback) => callback({ id_token: 'test-id-token' }),
    };
    vi.stubGlobal('Telegram', { Login: login });
    exchangeMock.mockRejectedValue(new Error('Exchange failed'));
    render(<SuggestAuthGate>Form</SuggestAuthGate>);

    fireEvent.click(screen.getByRole('button', { name: 'Sign in with Telegram' }));

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Sign in failed', variant: 'destructive' }),
      ),
    );
    expect(screen.getByRole('button', { name: 'Sign in with Telegram' })).toBeEnabled();
    expect(screen.queryByText('Form')).not.toBeInTheDocument();
  });

  it('should render the form after authentication', () => {
    useTelegramAuthMock.mockReturnValue({
      ...guest,
      authState: { displayLabel: '@user', isAdmin: false },
    });

    render(
      <SuggestAuthGate>
        <div>Form</div>
      </SuggestAuthGate>,
    );

    expect(screen.getByText('Form')).toBeInTheDocument();
  });
});
