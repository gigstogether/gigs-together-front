import type { AdminGigCandidateLocality } from '../_lib/admin-gig-candidate';
import { VenueMapLinks } from '@/components/VenueMapLinks';
import { DEFAULT_LOCALE_ISO } from '@/lib/i18n/locale.constants';

interface AdminGigCandidateVenueSuggestionsProps {
  suggestedVenueNames?: string[];
  locality?: AdminGigCandidateLocality;
}

export default function AdminGigCandidateVenueSuggestions(
  props: AdminGigCandidateVenueSuggestionsProps,
) {
  const { suggestedVenueNames, locality } = props;

  if (suggestedVenueNames === undefined) return null;

  return (
    <span
      role="group"
      aria-label="Suggested venues"
      title="Suggested venues"
      className="text-amber-700 dark:text-amber-300"
    >
      <VenueMapLinks
        venues={suggestedVenueNames.map((name) => ({ name }))}
        locality={locality}
        locale={DEFAULT_LOCALE_ISO}
        className="whitespace-normal"
        linkClassName="text-inherit"
      />
    </span>
  );
}
