'use client';

import { MicVocal, Plus } from 'lucide-react';
import type { ReactNode } from 'react';

import TelegramSignInButton from '@/components/auth/TelegramSignInButton';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { clientEnv } from '@/env/client-env';
import { useTelegramAuth } from '@/hooks/use-telegram-auth';

interface SuggestAuthGateProps {
  communityName?: string;
  children: ReactNode;
}

export default function SuggestAuthGate(props: SuggestAuthGateProps) {
  const { communityName, children } = props;

  const auth = useTelegramAuth();
  const { authState, isLoadingAuthState, isTelegramSignInAvailable } = auth;
  const { telegramUrl } = clientEnv;

  if (isLoadingAuthState) {
    return (
      <div className="flex min-h-[50vh] w-full items-center justify-center py-6">
        <span className="text-base text-muted-foreground">Loading…</span>
      </div>
    );
  }

  if (authState) {
    return <>{children}</>;
  }

  return (
    <Card className="mx-auto min-h-0 w-full overflow-y-auto rounded-none border-0 shadow-none sm:max-w-md sm:rounded-xl sm:shadow">
      <CardHeader>
        <CardTitle>
          <h1 className="text-base font-semibold leading-normal">
            Suggest a gig
            {communityName ? (
              <>
                {' '}
                for the{' '}
                <span className="decoration-foreground/30 underline-offset-4">
                  {communityName} community
                </span>
              </>
            ) : null}
          </h1>
        </CardTitle>
        <CardDescription>Know a gig we’re missing? Help others discover it.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="flex items-start gap-2.5">
          <MicVocal
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            aria-hidden
          />
          <div>
            <p>Who’s playing and where?</p>
            <p className="text-muted-foreground">Just the artist name and city are enough.</p>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <Plus
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            aria-hidden
          />
          <div>
            <p>Got more details?</p>
            <p className="text-muted-foreground">Add a date, venue, ticket link or poster.</p>
          </div>
        </div>
      </CardContent>
      <div className="space-y-3 border-t px-6 pt-4 pb-6 text-center text-sm text-muted-foreground">
        {isTelegramSignInAvailable ? (
          <>
            <p
              id="suggest-sign-in-reason"
              className="text-balance"
            >
              {auth.miniAppEnv === 'mini'
                ? 'Use your Telegram profile to suggest a gig.'
                : 'Any signed-in user can suggest a gig.'}
            </p>
            <TelegramSignInButton
              auth={auth}
              describedBy="suggest-sign-in-reason"
            />
            <p className="text-[13px]">We review every suggestion before it goes live.</p>
          </>
        ) : (
          <p>
            Telegram sign-in is not available in this session, so suggestions cannot be submitted.
          </p>
        )}
        {telegramUrl ? (
          <p className="text-balance">
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-foreground underline underline-offset-4"
            >
              Gigs Together on Telegram
            </a>
          </p>
        ) : null}
      </div>
    </Card>
  );
}
