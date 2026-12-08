import { useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';

import { adminKeys } from '@/app/admin/_lib/adminKeys';
import {
  fetchAdminLocalities,
  fetchAdminVenues,
} from '@/app/admin/locations/_lib/admin-locations-api';
import type { AdminLocality, AdminVenue } from '@/app/admin/locations/_lib/admin-locations-api';
import type { SelectOption } from '@/components/Select';
import type { SearchableSelectOption } from '@/components/SearchableSelect';
import type { CountryDisplayOption } from '@/lib/i18n/country-display-name';
import {
  formatLocalityName,
  sortLocalitiesForCommunity,
} from '@/lib/community/community-locality-options';

export interface UseAdminLocationCatalogParams {
  countries: CountryDisplayOption[];
  countryIso: string;
  localityId: string;
  selectedVenueIds: string[];
  coverageLocalityIds: string[];
}

export interface UseAdminLocationCatalogResult {
  localitiesQuery: UseQueryResult<AdminLocality[], Error>;
  venuesQuery: UseQueryResult<AdminVenue[], Error>;
  localities: AdminLocality[];
  venues: AdminVenue[];
  countryOptions: SelectOption[];
  localityOptions: SearchableSelectOption[];
  venueOptions: SearchableSelectOption[];
}

export function useAdminLocationCatalog(
  params: UseAdminLocationCatalogParams,
): UseAdminLocationCatalogResult {
  const { countries, countryIso, localityId, selectedVenueIds, coverageLocalityIds } = params;

  const localitiesQuery = useQuery({
    queryKey: adminKeys.localities(),
    queryFn: fetchAdminLocalities,
  });
  const venuesQuery = useQuery({
    queryKey: adminKeys.venues(),
    queryFn: fetchAdminVenues,
  });
  const localities = localitiesQuery.data ?? [];
  const venues = venuesQuery.data ?? [];
  const countryOptions = countries.map((country) => ({
    value: country.iso,
    label: country.name,
  }));
  const localityOptions = sortLocalitiesForCommunity({
    localities: localities.filter((locality) => locality.countryIso === countryIso),
    coverageLocalityIds,
  }).map((locality) => ({
    value: locality.id,
    label: formatLocalityName(locality),
    searchTerms: locality.aliases,
  }));
  const venueOptions = venues
    .filter(
      (venue) =>
        venue.localityId === localityId && (venue.isActive || selectedVenueIds.includes(venue.id)),
    )
    .map((venue) => ({ value: venue.id, label: venue.name, searchTerms: venue.aliases }));

  return {
    localitiesQuery,
    venuesQuery,
    localities,
    venues,
    countryOptions,
    localityOptions,
    venueOptions,
  };
}
