'use client';

import { FaTelegramPlane } from 'react-icons/fa';
import { Button } from '@/components/ui/button';
import { clientEnv } from '@/env/client-env';
import type { UseTelegramAuthResult } from '@/hooks/use-telegram-auth';
import { TelegramOidcError, useTelegramOidc } from '@/hooks/use-telegram-oidc';
import { toast } from '@/hooks/use-toast';
import { ApiError } from '@/lib/api-errors';

interface TelegramSignInButtonProps {
  auth: Pick<UseTelegramAuthResult, 'miniAppEnv' | 'signIn' | 'isSigningIn'>;
  describedBy?: string;
  onSignedIn?: () => void;
}

export default function TelegramSignInButton(props: TelegramSignInButtonProps) {
  const { auth, describedBy, onSignedIn } = props;

  const oidc = useTelegramOidc(
    auth.miniAppEnv === 'browser' ? clientEnv.telegramOidcClientId : undefined,
  );
  const isMiniApp = auth.miniAppEnv === 'mini';
  const isSigningIn = isMiniApp ? auth.isSigningIn : oidc.isSigningIn;
  const label = isMiniApp ? 'Continue with Telegram' : 'Sign in with Telegram';
  const pendingLabel = isMiniApp ? 'Connecting…' : 'Signing in…';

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
      {isSigningIn ? pendingLabel : label}
    </Button>
  );
}
