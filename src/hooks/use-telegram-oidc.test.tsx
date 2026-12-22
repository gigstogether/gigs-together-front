import { act, renderHook } from '@testing-library/react';
import { TelegramOidcError, useTelegramOidc } from '@/hooks/use-telegram-oidc';
import { exchangeTelegramAuthFromOidc } from '@/lib/telegram/telegram-auth';
import type { TelegramLoginOptions, TelegramLoginResult } from '@/lib/types';

vi.mock('@/lib/telegram/telegram-auth', () => ({
  exchangeTelegramAuthFromOidc: vi.fn(),
}));

function installLoginSdk(result: TelegramLoginResult) {
  const auth = vi.fn(
    (_options: TelegramLoginOptions, callback: (response: TelegramLoginResult) => void) => {
      callback(result);
    },
  );
  vi.stubGlobal('Telegram', { Login: { auth } });
  return auth;
}

describe('useTelegramOidc', () => {
  beforeEach(() => {
    vi.mocked(exchangeTelegramAuthFromOidc).mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.head
      .querySelectorAll('script[src^="https://oauth.telegram.org/"]')
      .forEach((script) => script.remove());
  });

  it('should skip the browser SDK when no client ID is provided', () => {
    renderHook(() => useTelegramOidc(undefined));

    expect(document.querySelector('script[src^="https://oauth.telegram.org/"]')).toBeNull();
  });

  it('should enable both sign-in surfaces when the shared SDK loads', () => {
    const first = renderHook(() => useTelegramOidc(123456));
    const second = renderHook(() => useTelegramOidc(123456));
    const scripts = document.querySelectorAll('script[src^="https://oauth.telegram.org/"]');
    expect(scripts).toHaveLength(1);
    expect(first.result.current.isReady).toBe(false);

    installLoginSdk({ id_token: 'test-token' });
    act(() => {
      scripts[0].dispatchEvent(new Event('load'));
    });

    expect(first.result.current.isReady).toBe(true);
    expect(second.result.current.isReady).toBe(true);
  });

  it('should request bot write access and exchange the token when Telegram login succeeds', async () => {
    const auth = installLoginSdk({ id_token: 'signed-id-token' });
    vi.mocked(exchangeTelegramAuthFromOidc).mockResolvedValue({
      profile: { displayLabel: '@user', isAdmin: false },
    });
    const { result } = renderHook(() => useTelegramOidc(123456));

    await act(async () => {
      await result.current.signIn();
    });

    expect(auth).toHaveBeenCalledWith(
      { client_id: 123456, scope: ['profile', 'write'] },
      expect.any(Function),
    );
    expect(exchangeTelegramAuthFromOidc).toHaveBeenCalledWith({ idToken: 'signed-id-token' });
  });

  it('should allow another attempt when Telegram rejects login', async () => {
    installLoginSdk({ error: 'Access denied' });
    const { result } = renderHook(() => useTelegramOidc(123456));

    await act(async () => {
      const attempt = result.current.signIn();
      await expect(attempt).rejects.toBeInstanceOf(TelegramOidcError);
      await expect(attempt).rejects.toThrow('Access denied');
    });

    expect(result.current.isSigningIn).toBe(false);
    expect(exchangeTelegramAuthFromOidc).not.toHaveBeenCalled();
  });
});
