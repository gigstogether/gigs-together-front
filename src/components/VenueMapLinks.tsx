import { ExternalLink } from 'lucide-react';

import { buildGoogleMapsSearchUrl } from '@/lib/google-maps';
import { getCountryDisplayName } from '@/lib/i18n/country-display-name';
import { cn } from '@/lib/utils';

interface VenueMapLink {
  // Suggested venues have names before catalog IDs are assigned.
  id?: string;
  name: string;
}

interface VenueMapLinkLocality {
  countryIso: string;
  name: string;
  qualifier?: string;
}

interface VenueMapLinksProps {
  venues: VenueMapLink[];
  locality?: VenueMapLinkLocality;
  locale: string;
  className?: string;
  linkClassName?: string;
  isIconOnly?: boolean;
}

export function VenueMapLinks(props: VenueMapLinksProps) {
  const { venues, locality, locale, className, linkClassName, isIconOnly = false } = props;

  const localityName = locality?.qualifier
    ? `${locality.name} (${locality.qualifier})`
    : locality?.name;
  const countryName =
    locality === undefined ? undefined : getCountryDisplayName(locality.countryIso, locale);
  const venueNames = venues.map((venue) => venue.name).join(', ');

  return (
    <span
      className={cn('min-w-0 truncate', className)}
      title={venueNames}
    >
      {venues.map((venue, index) => {
        const mapsHref = buildGoogleMapsSearchUrl(
          [venue.name, localityName, countryName].filter((part) => part !== undefined).join(' '),
        );

        return (
          <span key={venue.id ?? venue.name}>
            {index > 0 ? ', ' : null}
            <a
              href={mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                'text-primary underline-offset-4 transition-colors hover:underline',
                linkClassName,
              )}
              aria-label={`Open ${venue.name} in Google Maps`}
              title="Google Maps"
            >
              {isIconOnly ? (
                <ExternalLink
                  className="size-4"
                  aria-hidden
                />
              ) : (
                venue.name
              )}
            </a>
          </span>
        );
      })}
    </span>
  );
}
