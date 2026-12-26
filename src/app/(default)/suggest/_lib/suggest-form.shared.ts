import * as z from 'zod';
import {
  GIG_TITLE_MAX_LENGTH,
  GIG_VENUE_NAME_MAX_LENGTH,
  GIG_CANDIDATE_VENUE_MAX_COUNT,
} from '@/lib/gig.constants';
import { toSearchKey } from '@/lib/search-text';
import { optionalGigFormDateSchema } from '@/lib/gig-form-date-schema';
import { optionalGigFormTicketsUrlSchema } from '@/lib/gig-form-url-schema';

export const suggestGigTitleSchema = z
  .string()
  .trim()
  .min(1, { message: 'Title is required.' })
  .max(GIG_TITLE_MAX_LENGTH, {
    message: `Title must be at most ${GIG_TITLE_MAX_LENGTH} characters.`,
  });

export const suggestGigFormSchema = z
  .object({
    communityId: z.string().min(1, { message: 'Community is required.' }),
    countryIso: z.string().min(1, { message: 'Country is required.' }),
    localityId: z.string().min(1, { message: 'Please select a city or area.' }),
    venues: z
      .array(
        z.discriminatedUnion('kind', [
          z.object({ kind: z.literal('existing'), id: z.string().min(1), name: z.string().min(1) }),
          z.object({
            kind: z.literal('custom'),
            text: z.string().trim(),
          }),
        ]),
      )
      .max(GIG_CANDIDATE_VENUE_MAX_COUNT)
      .default([]),
    title: suggestGigTitleSchema,
    date: optionalGigFormDateSchema,
    endDate: optionalGigFormDateSchema,
    ticketsUrl: optionalGigFormTicketsUrlSchema,
  })
  .superRefine((values, context) => {
    const ids = new Set<string>();
    const names = new Set<string>();
    for (const [index, venue] of values.venues.entries()) {
      const name = venue.kind === 'existing' ? venue.name : venue.text;
      if (venue.kind === 'custom' && name.length === 0) continue;
      if (venue.kind === 'custom' && name.length > GIG_VENUE_NAME_MAX_LENGTH) {
        context.addIssue({
          code: 'custom',
          path: ['venues', index],
          message: `Venue names must contain at most ${GIG_VENUE_NAME_MAX_LENGTH} characters.`,
        });
      }
      const nameKey = toSearchKey(name);
      const hasDuplicateId = venue.kind === 'existing' && ids.has(venue.id);
      if (hasDuplicateId || names.has(nameKey)) {
        context.addIssue({
          code: 'custom',
          path: ['venues', index],
          message: 'Venues must not contain duplicates.',
        });
      }
      if (venue.kind === 'existing') ids.add(venue.id);
      names.add(nameKey);
    }
  })
  .refine((values) => values.endDate === '' || values.date !== '', {
    message: 'Date is required when End Date is provided.',
    path: ['date'],
  })
  .refine(
    (values) => values.endDate === '' || values.date === '' || values.endDate >= values.date,
    {
      message: 'End Date must be on or after Date.',
      path: ['endDate'],
    },
  );

export type SuggestGigFormValues = z.infer<typeof suggestGigFormSchema>;
export type SuggestGigVenueValue = SuggestGigFormValues['venues'][number];

export function createEmptySuggestGigVenue(): SuggestGigVenueValue {
  return { kind: 'custom', text: '' };
}
