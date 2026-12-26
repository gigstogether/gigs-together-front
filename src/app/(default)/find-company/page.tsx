import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCommunityByRoute } from '@/lib/community/community.server';
import { DEFAULT_FEED_COMMUNITY_SLUG, DEFAULT_FEED_COUNTRY_ISO } from '@/lib/feed/feed.routes';
import { DEFAULT_LOCALE_ISO } from '@/lib/i18n/locale.constants';
import { getTranslations } from '@/lib/i18n/translations.server';
import { resolveTranslationValue } from '@/lib/i18n/translation-value';
import FindCompanySearch from './_components/FindCompanySearch';

export const metadata: Metadata = {
  title: 'Find company',
};

interface FindCompanySearchParams {
  country?: string | string[];
  communitySlug?: string | string[];
}

interface FindCompanyPageProps {
  searchParams: Promise<FindCompanySearchParams>;
}

export default async function FindCompanyPage(props: FindCompanyPageProps) {
  const { searchParams } = props;

  const { country = DEFAULT_FEED_COUNTRY_ISO, communitySlug = DEFAULT_FEED_COMMUNITY_SLUG } =
    await searchParams;
  if (typeof country !== 'string' || typeof communitySlug !== 'string') {
    notFound();
  }

  const communityRoute = await getCommunityByRoute({ countryIso: country, communitySlug });
  if (communityRoute === undefined) {
    notFound();
  }

  const { community, nameTranslationNamespace } = communityRoute;
  const { translations } = await getTranslations(DEFAULT_LOCALE_ISO, [nameTranslationNamespace]);
  const communityName = resolveTranslationValue({
    entry: translations[nameTranslationNamespace]?.[community.nameTranslationKey],
    namespace: nameTranslationNamespace,
    key: community.nameTranslationKey,
  });

  return (
    <main className="mx-auto w-full max-w-[706px] px-4 pb-10 pt-6 sm:px-6 sm:pb-14 sm:pt-9">
      <FindCompanySearch
        communityId={community.id}
        countryIso={community.countryIso}
        communitySlug={community.slug}
        communityName={communityName}
      />
    </main>
  );
}
