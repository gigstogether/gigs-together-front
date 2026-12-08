import { z } from 'zod';

const gigFormDateFormatSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, {
  message: 'Date must be in YYYY-MM-DD format.',
});

function isValidCalendarDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00.000Z`);

  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const gigFormDateSchema = gigFormDateFormatSchema.refine(isValidCalendarDate, {
  message: 'Date must be a valid calendar date.',
});

export const optionalGigFormDateSchema = z
  .string()
  .refine((value) => value === '' || gigFormDateFormatSchema.safeParse(value).success, {
    message: 'Date must be in YYYY-MM-DD format.',
  })
  .refine(
    (value) =>
      value === '' ||
      !gigFormDateFormatSchema.safeParse(value).success ||
      isValidCalendarDate(value),
    { message: 'Date must be a valid calendar date.' },
  );
