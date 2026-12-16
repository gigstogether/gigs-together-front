import { ArrowRight, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';

import Header from '@/components/header/Header';
import { Button } from '@/components/ui/button';
import { clientEnv } from '@/env/client-env';
import { DEFAULT_FEED_PATH } from '@/lib/feed/feed.routes';
import { SUGGEST_ROUTE } from '@/lib/suggest-paths';

export default function HomePage() {
  const canSuggestOnSite = clientEnv.isPublicSuggestGigEnabled && clientEnv.isAuthEnabled;
  const telegramUrl = clientEnv.telegramUrl;

  return (
    <>
      <Header
        communityName="Barcelona"
        communityDescription="Browse upcoming gigs for the Barcelona community."
        communityFeedHref={DEFAULT_FEED_PATH}
      />
      <main className="min-h-[calc(100dvh-var(--header-h))] px-6 pb-12 pt-6 text-center sm:pt-8">
        <div className="mx-auto max-w-4xl">
          <h1 className="text-balance text-[clamp(2.5rem,8vw,5rem)] font-bold leading-[1.05] tracking-tight">
            Find a concert buddy.
          </h1>

          <p className="mx-auto mt-5 max-w-lg text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
            Pick a gig or suggest one. Find out who else is going and make plans together on
            Telegram.
          </p>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button
              asChild
              className="min-h-11 px-5"
            >
              <Link href={DEFAULT_FEED_PATH}>
                Browse all gigs
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>

            {canSuggestOnSite ? (
              <Button
                asChild
                variant="outline"
                className="min-h-11 px-5"
              >
                <Link href={SUGGEST_ROUTE}>Suggest a gig</Link>
              </Button>
            ) : null}
          </div>

          {telegramUrl ? (
            <Button
              asChild
              variant="link"
              className="mt-2 min-h-11 underline"
            >
              <a href={telegramUrl}>
                Open the Telegram channel
                <ArrowUpRight aria-hidden="true" />
              </a>
            </Button>
          ) : null}

          <figure className="mx-auto mt-8 w-fit max-w-md text-left">
            <figcaption className="mb-2 text-sm font-semibold">Try saying</figcaption>
            <blockquote className="relative rounded-2xl bg-muted px-5 py-4 text-pretty text-lg leading-snug after:absolute after:-bottom-3 after:left-4 after:h-4 after:w-7 after:bg-muted after:[clip-path:polygon(12%_0,100%_0,0_100%)] after:content-[''] sm:px-6 sm:text-xl">
              “I’m going to the show. Anyone want to meet up beforehand?”
            </blockquote>
          </figure>
        </div>
      </main>
    </>
  );
}
