// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import SuggestAuthGate from '@/app/(default)/suggest/_components/SuggestAuthGate';
import type { TelegramMiniAppEnv } from '@/hooks/use-telegram-mini-app-env';
import { toast } from '@/hooks/use-toast';

const { clientEnv, exchangeMock, miniAppEnvMock, useTelegramAuthMock } = vi.hoisted(() => ({
  clientEnv: { telegramUrl: '', telegramOidcClientId: 123456 },
  exchangeMock: vi.fn(),
  miniAppEnvMock: vi.fn<() => TelegramMiniAppEnv>(),
  useTelegramAuthMock: vi.fn(),
}));

vi.mock('@/env/client-env', () => ({ clientEnv }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/hooks/use-telegram-mini-app-env', () => ({ useTelegramMiniAppEnv: miniAppEnvMock }));

vi.mock('@/hooks/use-telegram-auth', () => ({
  useTelegramAuth: useTelegramAuthMock,
}));

vi.mock('@/lib/telegram/telegram-auth', () => ({
  exchangeTelegramAuthFromOidc: exchangeMock,
}));

describe('SuggestAuthGate', () => {
  beforeEach(() => {
    clientEnv.telegramUrl = 'https://t.me/example_chat';
    exchangeMock.mockReset();
    miniAppEnvMock.mockReset().mockReturnValue('mini');
    useTelegramAuthMock.mockReset().mockReturnValue({
      authState: null,
      isLoadingAuthState: false,
      isSigningIn: false,
      isTelegramSignInAvailable: true,
      signIn: vi.fn<() => Promise<void>>().mockResolvedValue(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('should center the loading state across the available route width', () => {
    useTelegramAuthMock.mockReturnValue({
      authState: null,
      isLoadingAuthState: true,
      isSigningIn: false,
      isTelegramSignInAvailable: false,
      signIn: vi.fn(),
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

  it('should explain who can suggest a gig when a guest can sign in', () => {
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
    useTelegramAuthMock.mockReturnValue({ authState: null, isTelegramSignInAvailable: false });

    render(<SuggestAuthGate>Form</SuggestAuthGate>);

    expect(screen.getByRole('link', { name: 'Gigs Together on Telegram' })).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByText('Form')).not.toBeInTheDocument();
  });

  it('should sign in directly when a Mini App guest clicks the invitation button', async () => {
    const signIn = vi.fn<() => Promise<void>>().mockResolvedValue();
    useTelegramAuthMock.mockReturnValue({
      authState: null,
      isLoadingAuthState: false,
      isSigningIn: false,
      isTelegramSignInAvailable: true,
      signIn,
    });

    render(
      <SuggestAuthGate>
        <div>Form</div>
      </SuggestAuthGate>,
    );

    expect(signIn).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with Telegram' }));

    await waitFor(() => expect(signIn).toHaveBeenCalledTimes(1));
  });

  it('should keep the invitation visible when browser sign-in fails', async () => {
    miniAppEnvMock.mockReturnValue('browser');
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
      authState: { displayLabel: '@user', isAdmin: false },
      isLoadingAuthState: false,
      isSigningIn: false,
      isTelegramSignInAvailable: true,
      signIn: vi.fn(),
    });

    render(
      <SuggestAuthGate>
        <div>Form</div>
      </SuggestAuthGate>,
    );

    expect(screen.getByText('Form')).toBeInTheDocument();
  });
});
