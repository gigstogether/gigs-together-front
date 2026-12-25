import { ArrowRight, ArrowUpRight } from 'lucide-react';
import type { Metadata } from 'next';
import { unstable_cache } from 'next/cache';
import Link from 'next/link';
import { ZodError } from 'zod';

import Header from '@/components/header/Header';
import { Button } from '@/components/ui/button';
import { clientEnv } from '@/env/client-env';
import { serverEnv } from '@/env/server-env';
import { ApiRequestError } from '@/lib/api-errors';
import { HOME_COMMUNITY_DESCRIPTION } from '@/lib/community/community-description';
import { DEFAULT_FEED_ROUTE } from '@/lib/feed/feed.routes';
import { DEFAULT_LOCALE_ISO } from '@/lib/i18n/locale.constants';
import { buildTranslationNamespaceCacheTag } from '@/lib/i18n/translation-identifiers';
import {
  resolveTranslationValue,
  TranslationValueResolutionError,
} from '@/lib/i18n/translation-value';
import { getTranslations } from '@/lib/i18n/translations.server';
import { logger } from '@/lib/logger';
import { SUGGEST_ROUTE } from '@/lib/suggest-paths';
import { cn } from '@/lib/utils';
import type { V1TranslationValue } from '@/lib/api-boundary-schemas';

const TRANSLATION_NAMESPACE = 'home';

// Retry a prerender without translations on the next visit after 1 minute (60 seconds).
export const revalidate = 60;

export const metadata: Metadata = {
  alternates: {
    canonical: '/',
  },
};

const messageClassName =
  'relative max-w-[90%] text-balance rounded-2xl px-4 py-3 after:absolute after:bottom-0 after:h-[18px] after:w-[19px] after:bg-inherit after:[clip-path:path("M6_0H19V15C13_18_7_19_0_17Q6_13_6_0Z")]';

function getHomeText(key: string, entry: V1TranslationValue | undefined): string | undefined {
  if (entry === undefined) {
    return undefined;
  }

  const value = resolveTranslationValue({ entry, namespace: TRANSLATION_NAMESPACE, key }).trim();
  return value === '' ? undefined : value;
}

function getChatMessages(translations: Record<string, V1TranslationValue>) {
  const messages: [key: string, text: string][] = [];

  for (let messageNumber = 1; ; messageNumber += 1) {
    const key = `chat.message${messageNumber}`;
    const text = getHomeText(key, translations[key]);
    if (text === undefined) {
      return messages;
    }

    messages.push([key, text]);
  }
}

const getCachedHomeContent = unstable_cache(
  async () => {
    const { translations } = await getTranslations(DEFAULT_LOCALE_ISO, TRANSLATION_NAMESPACE, {
      cache: 'no-store',
    });
    const homeTranslations = translations[TRANSLATION_NAMESPACE] ?? {};
    return {
      introduction: getHomeText('intro', homeTranslations.intro),
      messages: getChatMessages(homeTranslations),
    };
  },
  ['home-translated-content', DEFAULT_LOCALE_ISO],
  {
    revalidate: serverEnv.translationsRevalidateSeconds,
    tags: [buildTranslationNamespaceCacheTag(TRANSLATION_NAMESPACE)],
  },
);

function getHomeTranslationFailureReason(e: unknown) {
  if (e instanceof ZodError || e instanceof TranslationValueResolutionError) {
    return 'invalid_response';
  }

  if (e instanceof ApiRequestError) {
    if (e.hasInvalidResponseBody) {
      return 'invalid_response';
    }
    if (e.isNetworkError) {
      return 'network_error';
    }
    if (e.statusCode !== undefined && e.statusCode >= 500 && e.statusCode < 600) {
      return 'server_error';
    }
  }

  return undefined;
}

async function getHomeContent() {
  try {
    return await getCachedHomeContent();
  } catch (e) {
    // Keep the empty fallback out of the translation cache so a later render can retry.
    const reason = getHomeTranslationFailureReason(e);
    if (reason === undefined) {
      throw e;
    }

    logger.warn('home_translations_unavailable', {
      namespace: TRANSLATION_NAMESPACE,
      locale: DEFAULT_LOCALE_ISO,
      reason,
      statusCode: e instanceof ApiRequestError ? e.statusCode : undefined,
    });
    return { introduction: undefined, messages: [] };
  }
}

export default async function HomePage() {
  const { introduction, messages } = await getHomeContent();
  const hasChatMessages = messages.length > 0;
  const canSuggestOnSite = clientEnv.isPublicSuggestGigEnabled && clientEnv.isAuthEnabled;
  const telegramUrl = clientEnv.telegramUrl;

  return (
    <>
      <Header
        communityName="Barcelona"
        communityDescription={HOME_COMMUNITY_DESCRIPTION}
        suggestGigButtonVariant="outline"
      />
      <main className="grid min-h-[calc(100dvh-var(--header-h))] grid-rows-[1fr_auto_3fr] justify-items-center bg-background px-4 py-10 sm:px-6 sm:pt-12 md:flex md:items-center md:justify-center md:pb-20">
        {/* On mobile, flexible rows sit outside the content so the gap stays fixed. */}
        <div
          className={cn(
            'row-start-2 grid w-full max-w-5xl items-center',
            hasChatMessages && 'gap-20 md:grid-cols-2 md:gap-12',
          )}
        >
          <div className={cn('text-center', hasChatMessages && 'md:text-left')}>
            <h1 className="text-[clamp(2.375rem,12vw,3.25rem)] font-bold leading-none tracking-[-0.055em] md:text-[clamp(3rem,6.65vw,4.875rem)]">
              Go to gigs{' '}
              <span className={cn('relative mx-auto block w-fit', hasChatMessages && 'md:mx-0')}>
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
            {introduction !== undefined ? (
              <p
                className={cn(
                  'mx-auto mt-5 max-w-[24em] text-pretty leading-relaxed text-muted-foreground sm:mt-6 sm:text-lg',
                  hasChatMessages && 'md:mx-0',
                )}
              >
                {introduction}
              </p>
            ) : null}

            <div
              className={cn(
                'mt-6 flex flex-wrap justify-center gap-2 sm:mt-7 sm:gap-3',
                hasChatMessages && 'md:justify-start',
              )}
            >
              <Button
                asChild
                className="min-h-11 px-3 lg:px-5"
              >
                <Link href={DEFAULT_FEED_ROUTE}>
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

          {hasChatMessages ? (
            <figure
              aria-label="Example conversation"
              className="mx-auto flex w-full max-w-[28rem] flex-col gap-3 px-1.5 text-left text-[0.9375rem] sm:text-base lg:text-lg"
            >
              {messages.map(([key, text], index) => {
                const alignmentClassName =
                  index % 2 === 0
                    ? 'self-start bg-muted after:-left-1.5 lg:max-w-[79%]'
                    : 'self-end bg-border after:-right-1.5 after:-scale-x-100 dark:bg-zinc-700';

                return (
                  <blockquote
                    key={key}
                    className={`${messageClassName} ${alignmentClassName}`}
                  >
                    {text}
                  </blockquote>
                );
              })}
            </figure>
          ) : null}
        </div>
      </main>
    </>
  );
}
