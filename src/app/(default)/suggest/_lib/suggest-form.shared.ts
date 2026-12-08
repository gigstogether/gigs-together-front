import * as z from 'zod';
import { GIG_TITLE_MAX_LENGTH } from '@/lib/gig.constants';
import { optionalGigFormDateSchema } from '@/lib/gig-form-date-schema';
import { optionalGigFormTicketsUrlSchema } from '@/lib/gig-form-url-schema';

export const suggestGigFormSchema = z
  .object({
    communityId: z.string().min(1, { message: 'Community is required.' }),
    countryIso: z.string().min(1, { message: 'Country is required.' }),
    localityId: z.string().min(1, { message: 'Please select a city or area.' }),
    venueIds: z.array(z.string().min(1)).default([]),
    title: z
      .string()
      .trim()
      .min(1, { message: 'Title is required.' })
      .max(GIG_TITLE_MAX_LENGTH, {
        message: `Title must be at most ${GIG_TITLE_MAX_LENGTH} characters.`,
      }),
    date: optionalGigFormDateSchema,
    endDate: optionalGigFormDateSchema,
    ticketsUrl: optionalGigFormTicketsUrlSchema,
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
