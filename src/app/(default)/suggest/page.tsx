import { DEFAULT_LOCALE_ISO } from '@/lib/i18n/locale.constants';
import SuggestAuthGate from '@/app/(default)/suggest/_components/SuggestAuthGate';
import SuggestGigPageClient from '@/app/(default)/suggest/_components/SuggestGigPageClient';
import { getCountries } from '@/lib/countries.server';
import { createCountryDisplayOptions } from '@/lib/i18n/country-display-name';
import { getCommunityDisplayOptions } from '@/lib/community/community-display-options.server';
import { getTranslations } from '@/lib/i18n/translations.server';
import { resolveTranslationValue } from '@/lib/i18n/translation-value';

const TRANSLATION_NAMESPACE = 'suggest';

export default async function SuggestPage() {
  const [countries, communityOptions, i18n] = await Promise.all([
    getCountries(),
    getCommunityDisplayOptions(DEFAULT_LOCALE_ISO),
    getTranslations(DEFAULT_LOCALE_ISO, TRANSLATION_NAMESPACE),
  ]);
  // TODO: maybe extract this logic of retrieving a translation
  const descriptionEntry = i18n.translations[TRANSLATION_NAMESPACE]?.description;
  const description =
    descriptionEntry === undefined
      ? undefined
      : resolveTranslationValue({
          entry: descriptionEntry,
          namespace: TRANSLATION_NAMESPACE,
          key: 'description',
        });
  const communitySelectionHintEntry =
    i18n.translations[TRANSLATION_NAMESPACE]?.communitySelectionHint;
  const communitySelectionHint =
    communitySelectionHintEntry === undefined
      ? undefined
      : resolveTranslationValue({
          entry: communitySelectionHintEntry,
          namespace: TRANSLATION_NAMESPACE,
          key: 'communitySelectionHint',
        });
  const countryOptions = createCountryDisplayOptions(
    countries.map((country) => country.iso),
    DEFAULT_LOCALE_ISO,
  );
  return (
    <div className="mx-auto flex h-[calc(100dvh-var(--header-h))] min-h-0 w-full flex-col overflow-clip sm:max-w-md sm:px-4 sm:py-6">
      <SuggestAuthGate
        communityName={communityOptions.length === 1 ? communityOptions[0].label : undefined}
      >
        <SuggestGigPageClient
          communityOptions={communityOptions}
          countries={countryOptions}
          description={description}
          communitySelectionHint={communitySelectionHint}
        />
      </SuggestAuthGate>
    </div>
  );
}
