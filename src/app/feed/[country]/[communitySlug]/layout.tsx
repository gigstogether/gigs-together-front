import { DEFAULT_LOCALE_ISO } from '@/lib/i18n/locale.constants';
import type { ReactNode } from 'react';

import Header from '@/components/header/Header';
import { HeaderConfigProvider } from '@/app/feed/_providers/HeaderConfigProvider';
import HeaderCalendar from '@/app/feed/_components/HeaderCalendar';
import { normalizeSegment } from '@/lib/feed/feed.routes';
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
  const { country, communitySlug } = await params;

  const communityRoute = {
    countryIso: normalizeSegment(country),
    communitySlug: normalizeSegment(communitySlug),
  };
  const resolved = await getCommunityByRoute(communityRoute);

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

  return (
    <HeaderConfigProvider>
      <Header
        communityName={communityName}
        communityDescription={`This feed is curated for the ${communityName} community.`}
        communityRoute={communityRoute}
        isLogoCompactOnMobile
      >
        <HeaderCalendar
          countryIso={communityRoute.countryIso}
          communitySlug={communityRoute.communitySlug}
        />
      </Header>
      {children}
    </HeaderConfigProvider>
  );
}
