import { useState, useSyncExternalStore } from 'react';
import { toast } from '@/hooks/use-toast';
import { exchangeTelegramAuthFromOidc } from '@/lib/telegram/telegram-auth';
import type { TelegramAuthExchangeResponse } from '@/lib/telegram/telegram-auth';
import type { TelegramLoginResult } from '@/lib/types';

const TELEGRAM_LOGIN_SCRIPT_SRC = 'https://oauth.telegram.org/js/telegram-login.js?6';

export class TelegramOidcError extends Error {}

interface UseTelegramOidcResult {
  isReady: boolean;
  isSigningIn: boolean;
  signIn: () => Promise<TelegramAuthExchangeResponse>;
}

function subscribeNoop(): () => void {
  return () => undefined;
}

function subscribeToLoginSdk(onReady: () => void): () => void {
  if (window.Telegram?.Login) {
    return subscribeNoop();
  }

  const existingScript = document.querySelector<HTMLScriptElement>(
    `script[src="${TELEGRAM_LOGIN_SCRIPT_SRC}"]`,
  );
  const script = existingScript ?? document.createElement('script');
  const handleLoad = (): void => {
    if (!window.Telegram?.Login) {
      toast({
        title: 'Sign in unavailable',
        description: 'Telegram Login loaded without its expected API.',
        variant: 'destructive',
      });
      return;
    }
    onReady();
  };
  const handleError = (): void => {
    script.remove();
    toast({
      title: 'Sign in unavailable',
      description: 'Could not load Telegram Login. Please try again.',
      variant: 'destructive',
    });
  };
  script.addEventListener('load', handleLoad);
  script.addEventListener('error', handleError);
  if (!existingScript) {
    script.src = TELEGRAM_LOGIN_SCRIPT_SRC;
    script.async = true;
    document.head.appendChild(script);
  }
  return () => {
    script.removeEventListener('load', handleLoad);
    script.removeEventListener('error', handleError);
  };
}

export function useTelegramOidc(clientId: number | undefined): UseTelegramOidcResult {
  const isReady = useSyncExternalStore(
    clientId === undefined ? subscribeNoop : subscribeToLoginSdk,
    () => clientId !== undefined && Boolean(window.Telegram?.Login),
    () => false,
  );
  const [isSigningIn, setIsSigningIn] = useState(false);

  async function signIn(): Promise<TelegramAuthExchangeResponse> {
    const login = window.Telegram?.Login;
    if (clientId === undefined || !login) {
      throw new TelegramOidcError('Telegram Login is not ready.');
    }

    setIsSigningIn(true);
    try {
      const result = await new Promise<TelegramLoginResult>((resolve) => {
        login.auth({ client_id: clientId, scope: ['profile', 'write'] }, resolve);
      });
      if (result.error || !result.id_token) {
        throw new TelegramOidcError(result.error?.trim() || 'Telegram did not return an ID token.');
      }

      return await exchangeTelegramAuthFromOidc({ idToken: result.id_token });
    } finally {
      setIsSigningIn(false);
    }
  }

  return { isReady, isSigningIn, signIn };
}
