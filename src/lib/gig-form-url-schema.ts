import { z } from 'zod';

export const gigFormTicketsUrlSchema = z.string().url({
  message: 'Please enter a valid ticket URL.',
});

export const optionalGigFormTicketsUrlSchema = z
  .string()
  .refine((value) => value === '' || gigFormTicketsUrlSchema.safeParse(value).success, {
    message: 'Please enter a valid ticket URL.',
  });
