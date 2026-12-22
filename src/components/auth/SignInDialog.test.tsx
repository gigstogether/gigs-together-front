import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import SignInDialog from '@/components/auth/SignInDialog';
import { toast } from '@/hooks/use-toast';
import { ApiError, TELEGRAM_INIT_DATA_EXPIRED_CODE } from '@/lib/api-errors';
import { requestTelegramSignIn } from '@/lib/telegram/telegram-auth';
import type { TelegramAuthExchangeResponse } from '@/lib/telegram/telegram-auth';

const { clientEnv, fetchApiJsonMock, isTelegramMiniAppMock } = vi.hoisted(() => ({
  clientEnv: {
    isAuthEnabled: true,
    telegramOidcClientId: 123456,
    telegramClientProfileStorageKey: 'gt_test_profile',
  },
  fetchApiJsonMock: vi.fn(),
  isTelegramMiniAppMock: vi.fn<() => boolean>(),
}));

vi.mock('@/env/client-env', () => ({ clientEnv }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/lib/api-core', () => ({ fetchApiJson: fetchApiJsonMock }));
vi.mock('@/lib/telegram/telegram-webapp', () => ({
  isTelegramMiniApp: isTelegramMiniAppMock,
  getTelegramLaunchParamsSnapshot: () => ({ initData: 'init-data' }),
  getTelegramInitData: () => 'init-data',
}));

describe('SignInDialog', () => {
  beforeEach(() => {
    clientEnv.isAuthEnabled = true;
    isTelegramMiniAppMock.mockReturnValue(true);
    fetchApiJsonMock.mockResolvedValue({
      profile: { displayLabel: '@user', isAdmin: false },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
    localStorage.clear();
  });

  it('should open the global dialog when sign-in is requested', () => {
    render(<SignInDialog />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    act(requestTelegramSignIn);

    expect(
      screen.getByRole('dialog', { name: 'Continue with Telegram' }),
    ).toHaveAccessibleDescription('Gigs Together will use your current Telegram profile.');
    expect(fetchApiJsonMock).not.toHaveBeenCalled();
  });

  it('should stay closed when Telegram sign-in is unavailable', () => {
    clientEnv.isAuthEnabled = false;
    render(<SignInDialog />);

    act(requestTelegramSignIn);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('should dismiss the dialog without signing in when the user closes it', () => {
    render(<SignInDialog />);
    act(requestTelegramSignIn);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(fetchApiJsonMock).not.toHaveBeenCalled();
  });

  it('should close the dialog when Mini App sign-in succeeds', async () => {
    render(<SignInDialog />);
    act(requestTelegramSignIn);

    fireEvent.click(screen.getByRole('button', { name: 'Continue with Telegram' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(toast).toHaveBeenCalledWith({ title: 'Signed in' });
  });

  it('should keep Mini App sign-in pending when the dialog is reopened', async () => {
    const exchange = Promise.withResolvers<TelegramAuthExchangeResponse>();
    fetchApiJsonMock.mockReturnValueOnce(exchange.promise);
    render(<SignInDialog />);
    act(requestTelegramSignIn);
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Telegram' }));

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    act(requestTelegramSignIn);

    try {
      expect(screen.getByRole('button', { name: 'Connecting…' })).toBeDisabled();
    } finally {
      await act(async () => {
        exchange.resolve({ profile: { displayLabel: '@user', isAdmin: false } });
        await exchange.promise;
      });
    }
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('should close the dialog when browser sign-in succeeds', async () => {
    isTelegramMiniAppMock.mockReturnValue(false);
    const login: NonNullable<NonNullable<Window['Telegram']>['Login']> = {
      auth: (_options, callback) => callback({ id_token: 'browser-id-token' }),
    };
    vi.stubGlobal('Telegram', { Login: login });
    render(<SignInDialog />);
    act(requestTelegramSignIn);

    expect(screen.getByRole('dialog', { name: 'Sign in' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with Telegram' }));
    expect(screen.getByRole('button', { name: 'Signing in…' })).toBeDisabled();

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(toast).toHaveBeenCalledWith({ title: 'Signed in', description: '@user' });
  });

  it('should keep the dialog open and explain how to retry when Mini App data expires', async () => {
    fetchApiJsonMock.mockRejectedValueOnce(
      new ApiError('Expired Telegram data', 403, TELEGRAM_INIT_DATA_EXPIRED_CODE),
    );
    render(<SignInDialog />);
    act(requestTelegramSignIn);

    fireEvent.click(screen.getByRole('button', { name: 'Continue with Telegram' }));

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({
        title: 'Sign in failed',
        description: 'Telegram data has expired. Close and reopen the Mini App, then try again.',
        variant: 'destructive',
      }),
    );
    expect(screen.getByRole('dialog', { name: 'Continue with Telegram' })).toBeVisible();
  });
});
