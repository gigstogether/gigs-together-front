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

  it.each(['', '2026-04-22'])('should preserve endDate as a string when it is "%s"', (value) => {
    const endDate: string = gigFormSchema.parse({ ...validGig, endDate: value }).endDate;

    expect(endDate).toBe(value);
  });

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
