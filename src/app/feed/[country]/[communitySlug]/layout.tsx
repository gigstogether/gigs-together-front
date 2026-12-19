import { DEFAULT_LOCALE_ISO } from '@/lib/i18n/locale.constants';
import type { ReactNode } from 'react';

import Header from '@/components/header/Header';
import { HeaderConfigProvider } from '@/app/feed/_providers/HeaderConfigProvider';
import HeaderCalendar from '@/app/feed/_components/HeaderCalendar';
import { buildFeedPath, normalizeSegment } from '@/lib/feed/feed.routes';
import { handleMissingFeedCommunity } from '@/app/feed/_lib/community-feed-navigation.server';
import { getCommunityByRoute } from '@/lib/community/community.server';
import { getTranslations } from '@/lib/i18n/translations.server';
import { resolveTranslationValue } from '@/lib/i18n/translation-value';

interface FeedLayoutRouteParams {
  country: string;
  communitySlug: string;
}

interface FeedLayoutProps {
  children: ReactNode;
  params: Promise<FeedLayoutRouteParams>;
}

export default async function FeedLayout(props: FeedLayoutProps) {
  const { children, params } = props;
  const { country: countryIso, communitySlug } = await params;

  const normalizedCountryIso = normalizeSegment(countryIso);
  const normalizedCommunitySlug = normalizeSegment(communitySlug);
  const resolved = await getCommunityByRoute({
    countryIso: normalizedCountryIso,
    communitySlug: normalizedCommunitySlug,
  });

  if (!resolved) {
    handleMissingFeedCommunity();
  }

  const i18n = await getTranslations(DEFAULT_LOCALE_ISO, [resolved.nameTranslationNamespace]);
  const communityName = resolveTranslationValue({
    entry:
      i18n.translations[resolved.nameTranslationNamespace]?.[resolved.community.nameTranslationKey],
    namespace: resolved.nameTranslationNamespace,
    key: resolved.community.nameTranslationKey,
  });
  const communityFeedHref = buildFeedPath({
    countryIso: resolved.community.countryIso,
    communitySlug: resolved.community.slug,
  });

  return (
    <HeaderConfigProvider>
      <Header
        communityName={communityName}
        communityDescription={`This feed is curated for the ${communityName} community.`}
        communityFeedHref={communityFeedHref}
        isLogoCompactOnMobile
      >
        <HeaderCalendar
          countryIso={normalizedCountryIso}
          communitySlug={normalizedCommunitySlug}
        />
      </Header>
      {children}
    </HeaderConfigProvider>
  );
}
