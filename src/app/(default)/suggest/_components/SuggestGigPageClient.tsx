'use client';

import { useState } from 'react';

import SuggestGigCommunitySelection from './SuggestGigCommunitySelection';
import SuggestGigForm from './SuggestGigForm';
import type { CommunityGeographyOption } from '@/lib/community/community-display-option';
import type { CountryDisplayOption } from '@/lib/i18n/country-display-name';

interface SuggestGigPageClientProps {
  communityOptions: CommunityGeographyOption[];
  countries: CountryDisplayOption[];
  preselectedCommunity?: CommunityGeographyOption;
  initialTitle?: string;
  description?: string;
  communitySelectionHint?: string;
}

export default function SuggestGigPageClient(props: SuggestGigPageClientProps) {
  const {
    communityOptions,
    countries,
    description,
    communitySelectionHint,
    preselectedCommunity,
    initialTitle,
  } = props;

  const [selectedCommunityId, setSelectedCommunityId] = useState<string | null>(
    () =>
      preselectedCommunity?.value ??
      (communityOptions.length === 1 ? communityOptions[0].value : null),
  );

  if (!selectedCommunityId) {
    return (
      <SuggestGigCommunitySelection
        communityOptions={communityOptions}
        description={description}
        communitySelectionHint={communitySelectionHint}
        onSelect={setSelectedCommunityId}
      />
    );
  }

  return (
    <SuggestGigForm
      initialCommunityId={selectedCommunityId}
      initialTitle={initialTitle}
      communityOptions={communityOptions}
      countries={countries}
      description={description}
      communitySelectionHint={communitySelectionHint}
    />
  );
}
