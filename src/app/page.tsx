import { ArrowRight, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';

import Header from '@/components/header/Header';
import { Button } from '@/components/ui/button';
import { clientEnv } from '@/env/client-env';
import { DEFAULT_FEED_PATH } from '@/lib/feed/feed.routes';
import { SUGGEST_ROUTE } from '@/lib/suggest-paths';

const messageClassName =
  'relative max-w-[90%] text-balance rounded-2xl px-4 py-3 after:absolute after:bottom-0 after:h-[18px] after:w-[19px] after:bg-inherit after:[clip-path:path("M6_0H19V15C13_18_7_19_0_17Q6_13_6_0Z")]';

export default function HomePage() {
  const canSuggestOnSite = clientEnv.isPublicSuggestGigEnabled && clientEnv.isAuthEnabled;
  const telegramUrl = clientEnv.telegramUrl;

  return (
    <>
      <Header
        communityName="Barcelona"
        communityDescription="Browse upcoming gigs for the Barcelona community."
        communityFeedHref={DEFAULT_FEED_PATH}
        suggestGigButtonVariant="outline"
      />
      <main className="grid min-h-[calc(100dvh-var(--header-h))] grid-rows-[1fr_auto_3fr] justify-items-center bg-background px-4 py-10 sm:px-6 sm:pt-12 md:flex md:items-center md:justify-center md:pb-20">
        {/* On mobile, flexible rows sit outside the content so the gap stays fixed. */}
        <div className="row-start-2 grid w-full max-w-5xl items-center gap-20 md:grid-cols-2 md:gap-12">
          <div className="text-center md:text-left">
            <h1 className="text-[clamp(2.375rem,12vw,3.25rem)] font-bold leading-none tracking-[-0.055em] md:text-[clamp(3rem,6.65vw,4.875rem)]">
              Go to gigs{' '}
              <span className="relative mx-auto block w-fit md:mx-0">
                together.
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-[0.21em] left-0 h-[0.16em] w-full fill-black"
                  preserveAspectRatio="none"
                  viewBox="0 0 300 20"
                >
                  <path d="M2 14C68 0 206-4 294 7Q305 10 294 13C189 8 103 11 5 19Q-2 19 2 14Z" />
                </svg>
              </span>
            </h1>
            <p className="mx-auto mt-5 max-w-[24em] text-pretty leading-relaxed text-muted-foreground sm:mt-6 sm:text-lg md:mx-0">
              Meet people who love the same music as you. Pick a gig, say hi, and make plans.
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-2 sm:mt-7 sm:gap-3 md:justify-start">
              <Button
                asChild
                className="min-h-11 px-3 lg:px-5"
              >
                <Link href={DEFAULT_FEED_PATH}>
                  Browse gigs
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>

              {telegramUrl ? (
                <Button
                  asChild
                  variant="outline"
                  className="min-h-11 px-3 lg:px-5"
                >
                  <a href={telegramUrl}>
                    Telegram channel
                    <ArrowUpRight aria-hidden="true" />
                  </a>
                </Button>
              ) : null}
            </div>

            {canSuggestOnSite ? (
              <p className="mt-4 text-sm text-muted-foreground">
                Already have a gig in mind?{' '}
                <Link
                  href={SUGGEST_ROUTE}
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  Suggest a gig
                </Link>
              </p>
            ) : null}
          </div>

          <figure
            aria-label="Example conversation"
            className="mx-auto flex w-full max-w-[28rem] flex-col gap-3 px-1.5 text-left text-[0.9375rem] sm:text-base lg:text-lg"
          >
            <blockquote
              className={`${messageClassName} self-start bg-muted after:-left-1.5 lg:max-w-[79%]`}
            >
              I’m going to the show. Anyone want to meet up beforehand?
            </blockquote>
            <blockquote
              className={`${messageClassName} self-end bg-border after:-right-1.5 after:-scale-x-100 dark:bg-zinc-700`}
            >
              I’m in! Meet by the entrance?
            </blockquote>
          </figure>
        </div>
      </main>
    </>
  );
}
