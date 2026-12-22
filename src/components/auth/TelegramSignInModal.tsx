'use client';

import SignInModal from '@/components/auth/SignInModal';
import TelegramSignInButton from '@/components/auth/TelegramSignInButton';
import { useTelegramAuth } from '@/hooks/use-telegram-auth';

export interface TelegramSignInModalProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

export default function TelegramSignInModal(props: TelegramSignInModalProps) {
  const { isOpen, onOpenChange } = props;

  const auth = useTelegramAuth();

  if (!auth.isTelegramSignInAvailable) {
    return null;
  }

  return (
    <SignInModal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
    >
      <TelegramSignInButton
        auth={auth}
        onSignedIn={() => onOpenChange(false)}
      />
    </SignInModal>
  );
}
