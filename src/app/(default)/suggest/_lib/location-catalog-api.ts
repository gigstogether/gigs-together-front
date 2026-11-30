import { z } from 'zod';

import { apiPublicRequest } from '@/lib/api-public';
import { publicLocalitySchema } from '@/lib/api-boundary-schemas';

const localityListResponseSchema = z
  .object({
    localities: z.array(publicLocalitySchema),
  })
  .strict();

const venueSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
  })
  .strict();

const venueListResponseSchema = z
  .object({
    locality: publicLocalitySchema,
    venues: z.array(venueSchema),
  })
  .strict();

export type PublicLocality = z.infer<typeof publicLocalitySchema>;
export type PublicVenue = z.infer<typeof venueSchema>;

export interface PublicLocalityCatalog {
  localities: PublicLocality[];
}

export interface PublicVenueCatalog {
  locality: PublicLocality;
  venues: PublicVenue[];
}

export async function fetchPublicLocalities(countryIso: string): Promise<PublicLocalityCatalog> {
  const search = new URLSearchParams({ countryIso });
  const raw = await apiPublicRequest<unknown>(`/v1/localities?${search.toString()}`, 'GET');

  return localityListResponseSchema.parse(raw);
}

export async function fetchPublicVenues(localityId: string): Promise<PublicVenueCatalog> {
  const search = new URLSearchParams({ localityId });
  const raw = await apiPublicRequest<unknown>(`/v1/venues?${search.toString()}`, 'GET');

  return venueListResponseSchema.parse(raw);
}

export function formatLocalityName(locality: PublicLocality): string {
  return locality.qualifier === undefined
    ? locality.name
    : `${locality.name} (${locality.qualifier})`;
}
