'use client';

import { FaTelegramPlane } from 'react-icons/fa';
import { Button } from '@/components/ui/button';
import { clientEnv } from '@/env/client-env';
import type { UseTelegramAuthResult } from '@/hooks/use-telegram-auth';
import { useTelegramMiniAppEnv } from '@/hooks/use-telegram-mini-app-env';
import { TelegramOidcError, useTelegramOidc } from '@/hooks/use-telegram-oidc';
import { toast } from '@/hooks/use-toast';
import { ApiError } from '@/lib/api-errors';

interface TelegramSignInButtonProps {
  auth: Pick<UseTelegramAuthResult, 'signIn' | 'isSigningIn'>;
  describedBy?: string;
  onSignedIn?: () => void;
}

export default function TelegramSignInButton(props: TelegramSignInButtonProps) {
  const { auth, describedBy, onSignedIn } = props;

  const miniAppEnv = useTelegramMiniAppEnv();
  const oidc = useTelegramOidc(
    miniAppEnv === 'browser' ? clientEnv.telegramOidcClientId : undefined,
  );
  const isMiniApp = miniAppEnv === 'mini';
  const isSigningIn = isMiniApp ? auth.isSigningIn : oidc.isSigningIn;

  async function handleSignIn(): Promise<void> {
    try {
      if (isMiniApp) {
        await auth.signIn();
        toast({ title: 'Signed in' });
      } else {
        const { profile } = await oidc.signIn();
        toast({ title: 'Signed in', description: profile.displayLabel });
      }
    } catch (e) {
      toast({
        title: 'Sign in failed',
        description:
          e instanceof ApiError ||
          e instanceof TelegramOidcError ||
          (isMiniApp && e instanceof Error)
            ? e.message
            : 'Could not complete sign in. Please try again.',
        variant: 'destructive',
      });
      return;
    }
    onSignedIn?.();
  }

  return (
    <Button
      type="button"
      className="w-full"
      aria-describedby={describedBy}
      disabled={isSigningIn || (!isMiniApp && !oidc.isReady)}
      onClick={() => {
        void handleSignIn();
      }}
    >
      <FaTelegramPlane aria-hidden />
      {isSigningIn ? 'Signing in…' : 'Sign in with Telegram'}
    </Button>
  );
}
