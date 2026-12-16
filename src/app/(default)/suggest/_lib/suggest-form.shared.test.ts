import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';

import { suggestGigFormSchema } from './suggest-form.shared';

describe('suggestGigFormSchema', () => {
  const requiredFields = {
    communityId: 'community-id',
    countryIso: 'ES',
    localityId: 'locality-id',
    date: '',
    endDate: '',
    ticketsUrl: '',
  };

  it('should accept mixed venues when IDs and custom names are distinct', () => {
    const result = suggestGigFormSchema.parse({
      ...requiredFields,
      title: 'Band',
      venues: [
        { kind: 'existing', id: 'venue-id', name: 'Razzmatazz' },
        { kind: 'custom', text: ' Sala Nueva ' },
      ],
    });

    expect(result.venues).toEqual([
      { kind: 'existing', id: 'venue-id', name: 'Razzmatazz' },
      { kind: 'custom', text: 'Sala Nueva' },
    ]);
  });

  it.each([
    { venues: [{ kind: 'custom', text: 'A'.repeat(161) }] },
    {
      venues: [
        { kind: 'custom', text: 'Sala' },
        { kind: 'custom', text: 'sala' },
      ],
    },
    {
      venues: [
        { kind: 'existing', id: 'id', name: 'Sala' },
        { kind: 'custom', text: 'Sala' },
      ],
    },
    {
      venues: Array.from({ length: 21 }, (_, index) => ({ kind: 'custom', text: `Hall ${index}` })),
    },
  ])('should reject invalid venues when the selection is $venues', ({ venues }) => {
    const result = suggestGigFormSchema.safeParse({ ...requiredFields, title: 'Band', venues });

    expect(result.success).toBe(false);
  });

  it('should accept a one-character title', () => {
    const parsed = suggestGigFormSchema.parse({
      ...requiredFields,
      title: 'B',
      date: '2026-08-01',
    });

    expect(parsed.title).toBe('B');
  });

  it('should reject a title longer than 300 characters', () => {
    const result = suggestGigFormSchema.safeParse({
      ...requiredFields,
      title: 'A'.repeat(301),
      date: '2026-08-01',
    });

    expect(result.success).toBe(false);
  });

  it('should accept required Community, Country, Locality, and title', () => {
    const parsed = suggestGigFormSchema.parse({
      ...requiredFields,
      title: 'Band',
      date: '2026-08-01',
      endDate: '',
      venues: [],
      ticketsUrl: '',
    });

    expect(parsed).toEqual({
      title: 'Band',
      ...requiredFields,
      date: '2026-08-01',
      endDate: '',
      venues: [],
      ticketsUrl: '',
    });
  });

  it.each(['', '2026-08-02', '2028-02-29'])(
    'should preserve endDate as a string when it is "%s"',
    (value) => {
      const parsed = suggestGigFormSchema.parse({
        ...requiredFields,
        title: 'Band',
        date: '2026-08-01',
        endDate: value,
      });
      const endDate: string = parsed.endDate;

      expect(endDate).toBe(value);
    },
  );

  it.each([
    { endDate: undefined, code: 'invalid_type' },
    { endDate: null, code: 'invalid_type' },
    { endDate: '08/02/2026', code: 'custom' },
    { endDate: '2026-02-31', code: 'custom' },
    { endDate: '2026-02-29', code: 'custom' },
    { endDate: '   ', code: 'custom' },
  ])('should reject endDate when it is $endDate', ({ endDate, code }) => {
    const result = suggestGigFormSchema.safeParse({
      ...requiredFields,
      title: 'Band',
      endDate,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBeInstanceOf(ZodError);
      expect(result.error.issues).toContainEqual(
        expect.objectContaining({ path: ['endDate'], code }),
      );
    }
  });

  it('should preserve an empty date as a string', () => {
    const parsed = suggestGigFormSchema.parse({
      ...requiredFields,
      title: 'Band',
      date: '',
    });

    const date: string = parsed.date;

    expect(date).toBe('');
  });

  it.each(['', 'https://tickets.example/gig'])(
    'should preserve ticketsUrl as a string when it is "%s"',
    (value) => {
      const ticketsUrl: string = suggestGigFormSchema.parse({
        ...requiredFields,
        title: 'Band',
        ticketsUrl: value,
      }).ticketsUrl;

      expect(ticketsUrl).toBe(value);
    },
  );

  it.each([
    { field: 'date', value: undefined },
    { field: 'date', value: null },
    { field: 'ticketsUrl', value: undefined },
    { field: 'ticketsUrl', value: null },
  ])('should reject $field when it is $value', ({ field, value }) => {
    const result = suggestGigFormSchema.safeParse({
      ...requiredFields,
      title: 'Band',
      [field]: value,
    });

    if (result.success) throw new Error('Expected form field validation to fail');
    expect(result.error).toBeInstanceOf(ZodError);
    expect(result.error.issues).toContainEqual(
      expect.objectContaining({ path: [field], code: 'invalid_type' }),
    );
  });

  it('should reject when End Date is provided without Date', () => {
    const result = suggestGigFormSchema.safeParse({
      ...requiredFields,
      title: 'Band',
      date: '',
      endDate: '2026-08-02',
    });

    expect(result.success).toBe(false);
  });

  it('should reject invalid optional ticketsUrl when provided', () => {
    const result = suggestGigFormSchema.safeParse({
      ...requiredFields,
      title: 'Band',
      date: '2026-08-01',
      ticketsUrl: 'not-a-url',
    });

    expect(result.success).toBe(false);
  });

  it('should reject a date that does not exist in the calendar', () => {
    const result = suggestGigFormSchema.safeParse({
      ...requiredFields,
      title: 'Band',
      date: '2026-02-31',
    });

    expect(result.success).toBe(false);
  });

  it('should reject an end date before the start date', () => {
    const result = suggestGigFormSchema.safeParse({
      ...requiredFields,
      title: 'Band',
      date: '2026-08-10',
      endDate: '2026-08-09',
    });

    expect(result.success).toBe(false);
  });
});
