import { z } from 'zod';

export const gigFormDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, {
  message: 'Date must be in YYYY-MM-DD format.',
});

export const optionalGigFormDateSchema = z
  .string()
  .refine((value) => value === '' || gigFormDateSchema.safeParse(value).success, {
    message: 'Date must be in YYYY-MM-DD format.',
  });
