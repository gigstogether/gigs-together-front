import { ZodError } from 'zod';

import { dateToYMD, gigFormSchema } from '@/app/admin/gigs/_lib/gig-form.shared';
import { toLocalYMD } from '@/lib/utils';

describe('dateToYMD', () => {
  it('should return value when date is valid YYYY-MM-DD', () => {
    expect(dateToYMD('2026-04-21')).toBe('2026-04-21');
  });

  it('should return YYYY-MM-DD when date is valid ISO date-time', () => {
    expect(dateToYMD('2026-04-21T19:00:00.000Z')).toBe('2026-04-21');
  });

  it('should return local YYYY-MM-DD when date is unix seconds timestamp string', () => {
    const timestampSeconds = '1700000000';
    expect(dateToYMD(timestampSeconds)).toBe(toLocalYMD(new Date(Number(timestampSeconds) * 1000)));
  });

  it('should return undefined when date is invalid', () => {
    expect(dateToYMD('21/04/2026')).toBeUndefined();
  });

  it('should return undefined when date is empty', () => {
    expect(dateToYMD('   ')).toBeUndefined();
  });
});

describe('gigFormSchema', () => {
  const validGig = {
    communityIds: ['community-id'],
    countryIso: 'ES',
    localityId: 'locality-id',
    venueIds: ['venue-id'],
    title: 'Band',
    date: '2026-04-21',
    endDate: '',
    ticketsUrl: 'https://tickets.example/gig',
  };

  it('should accept a one-character title', () => {
    expect(gigFormSchema.parse({ ...validGig, title: 'B' }).title).toBe('B');
  });

  it('should reject an empty ticketsUrl when the gig requires a ticket URL', () => {
    const result = gigFormSchema.safeParse({ ...validGig, ticketsUrl: '' });

    if (result.success) throw new Error('Expected ticket URL validation to fail');
    expect(result.error).toBeInstanceOf(ZodError);
    expect(result.error.issues).toContainEqual(
      expect.objectContaining({
        path: ['ticketsUrl'],
        message: 'Please enter a valid ticket URL.',
      }),
    );
  });

  it.each(['date', 'endDate'])('should reject a nonexistent calendar date in %s', (field) => {
    const result = gigFormSchema.safeParse({ ...validGig, [field]: '2026-02-31' });

    if (result.success) throw new Error('Expected calendar date validation to fail');
    expect(result.error).toBeInstanceOf(ZodError);
    expect(result.error.issues).toContainEqual(
      expect.objectContaining({
        path: [field],
        code: 'custom',
        message: 'Date must be a valid calendar date.',
      }),
    );
  });

  it.each(['2028-02-29', '2000-02-29'])('should accept a leap day when the date is %s', (date) => {
    const parsed = gigFormSchema.parse({ ...validGig, date, endDate: date });

    expect({ date: parsed.date, endDate: parsed.endDate }).toEqual({ date, endDate: date });
  });

  it('should reject an end date before the start date', () => {
    const result = gigFormSchema.safeParse({ ...validGig, endDate: '2026-04-20' });

    if (result.success) throw new Error('Expected date range validation to fail');
    expect(result.error).toBeInstanceOf(ZodError);
    expect(result.error.issues).toEqual([
      expect.objectContaining({
        path: ['endDate'],
        code: 'custom',
        message: 'End Date must be on or after Date.',
      }),
    ]);
  });

  it.each(['', '2026-04-21', '2026-04-22'])(
    'should preserve endDate as a string when it is "%s"',
    (value) => {
      const endDate: string = gigFormSchema.parse({ ...validGig, endDate: value }).endDate;

      expect(endDate).toBe(value);
    },
  );

  it.each([
    { value: undefined, code: 'invalid_type' },
    { value: null, code: 'invalid_type' },
    { value: '22/04/2026', code: 'custom' },
  ])('should reject an invalid endDate value "$value"', ({ value, code }) => {
    const result = gigFormSchema.safeParse({ ...validGig, endDate: value });

    if (result.success) throw new Error('Expected endDate validation to fail');
    expect(result.error).toBeInstanceOf(ZodError);
    expect(result.error.issues).toEqual([expect.objectContaining({ path: ['endDate'], code })]);
  });

  it('should reject a title longer than 300 characters', () => {
    expect(gigFormSchema.safeParse({ ...validGig, title: 'A'.repeat(301) }).success).toBe(false);
  });
});
