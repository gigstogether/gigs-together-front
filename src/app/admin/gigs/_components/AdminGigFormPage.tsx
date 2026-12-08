import { DEFAULT_LOCALE_ISO } from '@/lib/i18n/locale.constants';
import EditGigFormClient from '@/app/admin/gigs/_components/EditGigFormClient';
import AdminGigDetailBackLink from '@/app/admin/gigs/_components/AdminGigDetailBackLink';
import { getCountries } from '@/lib/countries.server';
import { createCountryDisplayOptions } from '@/lib/i18n/country-display-name';
import { getCommunityDisplayOptions } from '@/lib/community/community-display-options.server';

interface AdminGigFormPageProps {
  gigPublicId: string;
}

export default async function AdminGigFormPage(props: AdminGigFormPageProps) {
  const { gigPublicId } = props;
  const [countries, communityOptions] = await Promise.all([
    getCountries(),
    getCommunityDisplayOptions(DEFAULT_LOCALE_ISO),
  ]);
  const countryOptions = createCountryDisplayOptions(
    countries.map((country) => country.iso),
    DEFAULT_LOCALE_ISO,
  );

  return (
    <div className="mx-auto -mb-4 flex h-[calc(100dvh-var(--header-h)-1rem)] min-h-0 w-full flex-col gap-4 sm:mb-0 sm:h-[calc(100dvh-var(--header-h)-2rem)] sm:max-w-md lg:h-[calc(100dvh-var(--header-h)-3rem)]">
      <AdminGigDetailBackLink />
      {/* TODO: create admin gig form context to prevent prop drilling? */}
      <EditGigFormClient
        countries={countryOptions}
        communityOptions={communityOptions}
        gigPublicId={gigPublicId}
      />
    </div>
  );
}
