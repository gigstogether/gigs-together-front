import { ZodError } from 'zod';

import {
  createDefaultGigCandidateFormValues,
  createGigCandidateFormSchema,
  gigCandidateFormSchema,
  mapGigCandidateFormValuesToDraft,
  mapGigCandidateToFormValues,
} from '@/app/admin/gig-candidates/_lib/admin-gig-candidate-form';
import { GigCandidateStatusAPI } from '@/app/admin/gig-candidates/_lib/admin-gig-candidate';

const communityOption = {
  value: 'community-id',
  label: 'Barcelona',
  defaultLocality: {
    id: '507f1f77bcf86cd799439011',
    countryIso: 'ES',
    name: 'Barcelona',
    timeZone: 'Europe/Madrid',
  },
  coverageLocalityIds: ['507f1f77bcf86cd799439011'],
};
const communityOptions = [communityOption];

const emptyDraft = {
  communityIds: ['community-id'],
  countryIso: '',
  localityId: '',
  venueIds: [],
  title: '',
  date: '',
  endDate: '',
  ticketsUrl: '',
};

describe('admin-gig-candidate-form', () => {
  describe.each([
    { name: 'createGigCandidateFormSchema', schema: createGigCandidateFormSchema },
    { name: 'gigCandidateFormSchema', schema: gigCandidateFormSchema },
  ])('$name', ({ schema }) => {
    const validDraft = {
      ...emptyDraft,
      countryIso: 'ES',
      localityId: 'locality-id',
      title: 'Band',
      date: '2026-01-01',
    };

    it.each(['', 'https://tickets.example/gig'])(
      'should preserve ticketsUrl as a string when it is "%s"',
      (value) => {
        const ticketsUrl: string = schema.parse({ ...validDraft, ticketsUrl: value }).ticketsUrl;

        expect(ticketsUrl).toBe(value);
      },
    );

    it.each([
      { value: undefined, code: 'invalid_type' },
      { value: null, code: 'invalid_type' },
      { value: 'not-a-url', code: 'custom' },
      { value: '   ', code: 'custom' },
    ])('should reject ticketsUrl when it is $value', ({ value, code }) => {
      const result = schema.safeParse({ ...validDraft, ticketsUrl: value });

      if (result.success) throw new Error('Expected ticket URL validation to fail');
      expect(result.error).toBeInstanceOf(ZodError);
      expect(result.error.issues).toContainEqual(
        expect.objectContaining({ path: ['ticketsUrl'], code }),
      );
    });

    it.each([
      { field: 'date', value: '2026-02-31' },
      { field: 'endDate', value: '2026-02-31' },
      { field: 'date', value: '2026-02-29' },
      { field: 'endDate', value: '2026-02-29' },
      { field: 'date', value: '1900-02-29' },
      { field: 'endDate', value: '1900-02-29' },
    ])('should reject a nonexistent calendar date $value in $field', ({ field, value }) => {
      const result = schema.safeParse({ ...validDraft, [field]: value });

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

    it.each(['2028-02-29', '2000-02-29'])(
      'should accept a leap day when the date is %s',
      (date) => {
        const parsed = schema.parse({ ...validDraft, date, endDate: date });

        expect({ date: parsed.date, endDate: parsed.endDate }).toEqual({ date, endDate: date });
      },
    );
  });

  it.each(['', '2026-10-01'])('should preserve endDate as a string when it is "%s"', (value) => {
    const endDate: string = gigCandidateFormSchema.parse({ ...emptyDraft, endDate: value }).endDate;

    expect(endDate).toBe(value);
  });

  it.each([
    { value: undefined, code: 'invalid_type' },
    { value: null, code: 'invalid_type' },
    { value: '01/10/2026', code: 'custom' },
  ])('should reject an invalid endDate value "$value"', ({ value, code }) => {
    const result = gigCandidateFormSchema.safeParse({ ...emptyDraft, endDate: value });

    if (result.success) throw new Error('Expected endDate validation to fail');
    expect(result.error).toBeInstanceOf(ZodError);
    expect(result.error.issues).toEqual([expect.objectContaining({ path: ['endDate'], code })]);
  });

  it('should allow an empty location in an existing draft', () => {
    expect(gigCandidateFormSchema.safeParse(emptyDraft).success).toBe(true);
  });

  it('should reject a title longer than 300 characters', () => {
    expect(
      gigCandidateFormSchema.safeParse({
        ...emptyDraft,
        title: 'A'.repeat(301),
      }).success,
    ).toBe(false);
  });

  it('should require a Community, Country, Locality, title, and date when creating', () => {
    expect(createGigCandidateFormSchema.safeParse(emptyDraft).success).toBe(false);
    expect(
      createGigCandidateFormSchema.safeParse({
        ...emptyDraft,
        countryIso: 'ES',
        localityId: 'locality-id',
        title: 'Band',
        date: '2026-09-30',
      }).success,
    ).toBe(true);
  });

  it('should select the only Community in new draft defaults', () => {
    expect(createDefaultGigCandidateFormValues(communityOptions)).toEqual({
      ...emptyDraft,
      countryIso: 'ES',
      localityId: '507f1f77bcf86cd799439011',
    });
    expect(
      createDefaultGigCandidateFormValues([
        communityOption,
        { ...communityOption, value: 'second' },
      ]),
    ).toEqual({ ...emptyDraft, communityIds: [] });
  });

  it('should map the candidate location and Venue assignments to form values', () => {
    expect(
      mapGigCandidateToFormValues({
        id: 'candidate-id',
        source: {
          type: 'user',
          userId: 'user-id',
          isCurrentlyAdmin: false,
          origin: { type: 'admin' },
        },
        locality: {
          id: 'locality-id',
          countryIso: 'ES',
          name: 'Barcelona',
        },
        gigDraft: {
          communityIds: ['community-id'],
          venueIds: ['venue-id'],
          title: 'Band',
        },
        status: GigCandidateStatusAPI.Reviewing,
        version: 1,
        createdAt: '2026-08-01T10:00:00.000Z',
        updatedAt: '2026-08-02T10:00:00.000Z',
      }),
    ).toEqual({
      ...emptyDraft,
      countryIso: 'ES',
      localityId: 'locality-id',
      venueIds: ['venue-id'],
      title: 'Band',
    });
  });

  it('should omit empty optional fields from the editable gigDraft', () => {
    expect(
      mapGigCandidateFormValuesToDraft({
        ...emptyDraft,
        communityIds: ['community-id'],
        venueIds: ['venue-id'],
        title: ' Band ',
      }),
    ).toEqual({
      communityIds: ['community-id'],
      venueIds: ['venue-id'],
      title: 'Band',
    });
  });
});
