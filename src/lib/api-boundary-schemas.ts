import { z } from 'zod';
import type {
  V1GigAroundGetResponseBody,
  V1GigByPublicIdGetResponseBody,
  V1GigDatesGetResponseBody,
  V1GigGetResponseBody,
} from '@/lib/types';

const translationValueSchema = z.object({
  value: z.string(),
  format: z.enum(['plain', 'icu']),
  kind: z.enum(['text', 'template']),
});

const translationsByNamespaceSchema = z.record(
  z.string(),
  z.record(z.string(), translationValueSchema),
);

const localeGetTranslationsResponseBodySchema = z.object({
  locale: z.string().min(1),
  translations: translationsByNamespaceSchema,
});

export type V1TranslationValue = z.infer<typeof translationValueSchema>;
export type V1TranslationsByNamespace = z.infer<typeof translationsByNamespaceSchema>;
export type V1LocaleGetTranslationsResponseBody = z.infer<
  typeof localeGetTranslationsResponseBodySchema
>;
export type TranslationFormat = V1TranslationValue['format'];
export type TranslationKind = V1TranslationValue['kind'];

const countrySchema = z
  .object({
    iso: z.string().regex(/^[A-Z]{2}$/),
  })
  .strict();

export type Country = z.infer<typeof countrySchema>;

const countriesSchema = z.array(countrySchema);

export const publicLocalitySchema = z
  .object({
    id: z.string().min(1),
    countryIso: z.string().regex(/^[A-Z]{2}$/),
    name: z.string().min(1),
    qualifier: z.string().min(1).optional(),
    timeZone: z.string().min(1),
  })
  .strict();

const communitySchema = z
  .object({
    id: z.string().min(1),
    countryIso: z.string().regex(/^[A-Z]{2}$/),
    slug: z.string().min(1),
    nameTranslationKey: z.string().min(1),
    timeZone: z.string().min(1),
    defaultLocality: publicLocalitySchema,
    coverageLocalityIds: z.array(z.string().min(1)).min(1),
  })
  .strict()
  .refine(
    (community) =>
      community.coverageLocalityIds.includes(community.defaultLocality.id) &&
      new Set(community.coverageLocalityIds).size === community.coverageLocalityIds.length,
    'Community coverage must be unique and include its default Locality',
  );

const communitiesResponseSchema = z
  .object({
    nameTranslationNamespace: z.string().min(1),
    communities: z.array(communitySchema),
  })
  .strict();

export type Community = z.infer<typeof communitySchema>;
export type CommunitiesResponse = z.infer<typeof communitiesResponseSchema>;

const gigDateSchema = z.union([z.string().min(1), z.number().int().finite()]);

const gigLocalitySchema = z
  .object({
    id: z.string().min(1),
    countryIso: z.string().regex(/^[A-Z]{2}$/),
    name: z.string().min(1),
    qualifier: z.string().min(1).optional(),
  })
  .strict();

const gigVenueSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
  })
  .strict();

const gigSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    date: gigDateSchema,
    endDate: gigDateSchema.optional(),
    locality: gigLocalitySchema,
    venues: z.array(gigVenueSchema).min(1),
    ticketsUrl: z.string().min(1),
    posterUrl: z.string().min(1).optional(),
    calendarUrl: z.string().min(1).optional(),
    postUrl: z.string().min(1).optional(),
  })
  .strict();

const v1GigGetResponseBodySchema = z
  .object({
    gigs: z.array(gigSchema),
    prevCursor: z.string().min(1).optional(),
    nextCursor: z.string().min(1).optional(),
  })
  .strict();

const v1GigDatesGetResponseBodySchema = z
  .object({
    dates: z.array(gigDateSchema),
  })
  .strict();

const v1GigAroundGetResponseBodySchema = z
  .object({
    before: z.array(gigSchema),
    after: z.array(gigSchema),
    prevCursor: z.string().min(1).optional(),
    nextCursor: z.string().min(1).optional(),
  })
  .strict();

const v1GigByPublicIdGetResponseBodySchema = z
  .object({
    date: gigDateSchema,
  })
  .strict();

export function parseLocaleGetTranslationsResponseBody(raw: unknown) {
  return localeGetTranslationsResponseBodySchema.parse(raw);
}

export function parseCountries(raw: unknown) {
  return countriesSchema.parse(raw);
}

export function parseCommunitiesResponse(raw: unknown): CommunitiesResponse {
  return communitiesResponseSchema.parse(raw);
}

export function parseV1GigGetResponseBody(raw: unknown): V1GigGetResponseBody {
  return v1GigGetResponseBodySchema.parse(raw);
}

export function parseV1GigDatesGetResponseBody(raw: unknown): V1GigDatesGetResponseBody {
  return v1GigDatesGetResponseBodySchema.parse(raw);
}

export function parseV1GigAroundGetResponseBody(raw: unknown): V1GigAroundGetResponseBody {
  return v1GigAroundGetResponseBodySchema.parse(raw);
}

export function parseV1GigByPublicIdGetResponseBody(raw: unknown): V1GigByPublicIdGetResponseBody {
  return v1GigByPublicIdGetResponseBodySchema.parse(raw);
}
