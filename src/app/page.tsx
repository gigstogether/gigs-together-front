import { ArrowRight, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';

import Header from '@/components/header/Header';
import { Button } from '@/components/ui/button';
import { clientEnv } from '@/env/client-env';
import { DEFAULT_FEED_PATH } from '@/lib/feed/feed.routes';
import { DEFAULT_LOCALE_ISO } from '@/lib/i18n/locale.constants';
import { resolveTranslationValue } from '@/lib/i18n/translation-value';
import { getTranslations } from '@/lib/i18n/translations.server';
import { SUGGEST_ROUTE } from '@/lib/suggest-paths';
import type { V1TranslationsByNamespace } from '@/lib/api-boundary-schemas';

const TRANSLATION_NAMESPACE = 'home';
const DEFAULT_DESCRIPTION = 'Welcome to Gigs Together!';

function getHomeText(
  translations: V1TranslationsByNamespace,
  key: 'description' | 'trySaying',
): string | undefined {
  const entry = translations[TRANSLATION_NAMESPACE]?.[key];
  if (entry === undefined) {
    return undefined;
  }

  const text = resolveTranslationValue({ entry, namespace: TRANSLATION_NAMESPACE, key }).trim();
  return text === '' ? undefined : text;
}

export default async function HomePage() {
  const { translations } = await getTranslations(DEFAULT_LOCALE_ISO, TRANSLATION_NAMESPACE);
  const description = getHomeText(translations, 'description') ?? DEFAULT_DESCRIPTION;
  const trySaying = getHomeText(translations, 'trySaying');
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
      <main className="min-h-[calc(100dvh-var(--header-h))] px-6 pb-12 pt-6 text-center sm:pt-8">
        <div className="mx-auto max-w-4xl">
          <h1 className="mx-auto max-w-2xl text-pretty text-xl font-medium leading-relaxed sm:text-2xl sm:leading-relaxed">
            {description}
          </h1>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button
              asChild
              className="min-h-11 px-5"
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
                className="min-h-11 px-5"
              >
                <a href={telegramUrl}>
                  Open Telegram channel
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

          {trySaying ? (
            <figure className="mx-auto mt-8 w-fit max-w-md text-left">
              <figcaption className="mb-2 text-sm font-semibold">Try saying</figcaption>
              <blockquote className="relative rounded-2xl bg-muted px-5 py-4 text-pretty text-lg leading-snug after:absolute after:-bottom-3 after:left-4 after:h-4 after:w-7 after:bg-muted after:[clip-path:polygon(12%_0,100%_0,0_100%)] after:content-[''] sm:px-6 sm:text-xl">
                {trySaying}
              </blockquote>
            </figure>
          ) : null}
        </div>
      </main>
    </>
  );
}
