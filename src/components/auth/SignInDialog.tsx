'use client';

import { useEffect, useState } from 'react';
import TelegramSignInButton from '@/components/auth/TelegramSignInButton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useTelegramAuth } from '@/hooks/use-telegram-auth';
import { subscribeTelegramSignInRequest } from '@/lib/telegram/telegram-auth';

export default function SignInDialog() {
  const [isOpen, setIsOpen] = useState(false);
  // Keep the pending Mini App sign-in state across dialog closes and reopens.
  const auth = useTelegramAuth();
  const isMiniApp = auth.miniAppEnv === 'mini';

  useEffect(() => {
    return subscribeTelegramSignInRequest(() => {
      setIsOpen(true);
    });
  }, []);

  if (!isOpen || !auth.isTelegramSignInAvailable) {
    return null;
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      <DialogContent
        className="max-w-sm"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>{isMiniApp ? 'Continue with Telegram' : 'Sign in'}</DialogTitle>
          <DialogDescription>
            {isMiniApp
              ? 'Gigs Together will use your current Telegram profile.'
              : 'Continue with the button below to sign in to your account.'}
          </DialogDescription>
        </DialogHeader>
        <div className="pt-2">
          <TelegramSignInButton
            auth={auth}
            onSignedIn={() => setIsOpen(false)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
