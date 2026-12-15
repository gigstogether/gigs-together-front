import {
  fetchAdminDashboard,
  fetchAdminGigByPublicId,
  fetchAdminGigs,
  fetchAdminLocales,
  fetchAdminTranslationNamespaces,
  fetchAdminTranslations,
  patchAdminLocale,
  patchAdminGigVisibility,
  patchAdminLocalesOrder,
  patchAdminTranslationActive,
  createAdminGigMainPost,
  createAdminDigestPost,
  putAdminTranslation,
  isAdminTranslationKind,
  fetchAdminGigCandidates,
  fetchAdminGigCandidateById,
  createAdminGigCandidate,
  approveAdminGigCandidate,
  lookupAdminGigDetails,
  rejectAdminGigCandidate,
  sendAdminGigCandidateToModeration,
  updateAdminGigCandidateGigDraft,
} from '@/app/admin/_lib/admin-api';
import { AdminGigsSortBy, AdminGigsSortOrder } from '@/app/admin/gigs/_lib/admin-gigs-sort';
import {
  AdminGigCandidatesSortBy,
  AdminGigCandidatesSortOrder,
  GigCandidateStatusFilter,
} from '@/app/admin/gig-candidates/_lib/admin-gig-candidate';

function createGigCandidateApiPayload(overrides: Record<string, unknown> = {}) {
  return {
    id: '507f1f77bcf86cd799439099',
    source: {
      type: 'user',
      userId: '42',
      isCurrentlyAdmin: false,
      origin: { type: 'admin' },
    },
    gigDraft: {
      communityIds: ['community-id'],
      venueIds: ['venue-id'],
      title: 'Band',
      date: '2026-08-20',
    },
    locality: {
      id: 'locality-id',
      countryIso: 'ES',
      name: 'Barcelona',
    },
    venues: [{ id: 'venue-id', name: 'Razzmatazz' }],
    status: 'Reviewing',
    version: 0,
    createdAt: '2026-08-01T10:00:00.000Z',
    updatedAt: '2026-08-02T10:00:00.000Z',
    ...overrides,
  };
}

const mockApiRequest = vi.fn();
const adminGigCatalogFields = {
  communityIds: ['community-id'],
  venueIds: ['venue-id'],
  locality: {
    id: 'locality-id',
    countryIso: 'ES',
    name: 'Barcelona',
  },
  venues: [{ id: 'venue-id', name: 'Venue' }],
};

vi.mock('@/lib/api-session-client', () => ({
  apiClientRequest: (...args: unknown[]) => mockApiRequest(...args),
}));

describe('fetchAdminDashboard', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('should parse admin dashboard response when payload is valid', async () => {
    mockApiRequest.mockResolvedValue({
      summary: {
        gigsCount: 12,
        visibleGigsCount: 10,
      },
    });

    await expect(fetchAdminDashboard()).resolves.toEqual({
      summary: {
        gigsCount: 12,
        visibleGigsCount: 10,
      },
    });
    expect(mockApiRequest).toHaveBeenCalledWith('v1/admin/dashboard', 'GET');
  });

  it('should throw when admin dashboard response is invalid', async () => {
    mockApiRequest.mockResolvedValue({ summary: {} });

    await expect(fetchAdminDashboard()).rejects.toThrow('Invalid admin dashboard response');
  });
});

describe('fetchAdminGigs', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('should parse admin gigs response when payload is valid', async () => {
    mockApiRequest.mockResolvedValue({
      gigs: [
        {
          publicId: 'my-gig',
          ...adminGigCatalogFields,
          title: 'My Gig',
          isVisible: false,
          version: 3,
          source: {
            type: 'user',
            userId: '42',
            displayName: 'Test Admin',
            isCurrentlyAdmin: true,
            telegramUsername: 'test_admin',
            origin: { type: 'admin' },
          },
          date: '2026-06-12',
        },
      ],
    });

    const result = await fetchAdminGigs({});

    expect(result).toEqual({
      gigs: [
        {
          publicId: 'my-gig',
          ...adminGigCatalogFields,
          title: 'My Gig',
          isVisible: false,
          version: 3,
          source: {
            type: 'user',
            userId: '42',
            displayName: 'Test Admin',
            isCurrentlyAdmin: true,
            telegramUsername: 'test_admin',
            origin: { type: 'admin' },
          },
          date: '2026-06-12',
        },
      ],
    });
    expect(mockApiRequest).toHaveBeenCalledWith('v1/admin/gigs', 'GET');
  });

  it('should parse an arbitrary non-empty Gig provider name', async () => {
    mockApiRequest.mockResolvedValue({
      gigs: [
        {
          publicId: 'provider-gig',
          ...adminGigCatalogFields,
          title: 'Provider Gig',
          isVisible: true,
          version: 0,
          source: {
            type: 'provider',
            provider: {
              name: 'exampleProvider',
              externalEventId: 'event-42',
              sourceUrl: 'https://provider.example/events/event-42',
              fetchedAt: '2026-09-01T12:00:00.000Z',
            },
          },
          date: '2026-09-20',
        },
      ],
    });

    const result = await fetchAdminGigs({});

    expect(result.gigs[0]?.source).toEqual({
      type: 'provider',
      provider: {
        name: 'exampleProvider',
        externalEventId: 'event-42',
        sourceUrl: 'https://provider.example/events/event-42',
        fetchedAt: '2026-09-01T12:00:00.000Z',
      },
    });
  });

  it('should parse an anonymous messenger Gig source with its origin', async () => {
    mockApiRequest.mockResolvedValue({
      gigs: [
        {
          publicId: 'messenger-gig',
          ...adminGigCatalogFields,
          title: 'Messenger Gig',
          isVisible: false,
          version: 0,
          source: {
            type: 'user',
            isCurrentlyAdmin: false,
            origin: {
              type: 'messenger',
              messenger: 'Telegram',
            },
          },
          date: '2026-09-20',
        },
      ],
    });

    const result = await fetchAdminGigs({});

    expect(result.gigs[0]?.source).toEqual({
      type: 'user',
      isCurrentlyAdmin: false,
      origin: {
        type: 'messenger',
        messenger: 'Telegram',
      },
    });
  });

  it('should parse post dates when mainPostDate and moderationPostDate are present', async () => {
    mockApiRequest.mockResolvedValue({
      gigs: [
        {
          publicId: 'visible-gig',
          ...adminGigCatalogFields,
          title: 'Visible Gig',
          isVisible: true,
          version: 5,
          source: {
            type: 'user',
            userId: '42',
            isCurrentlyAdmin: false,
            origin: { type: 'admin' },
          },
          date: '2026-06-12',
          mainPostDate: 1_748_784_000_000,
          moderationPostDate: 1_748_697_600_000,
        },
      ],
    });

    await expect(
      fetchAdminGigs({
        sortBy: AdminGigsSortBy.CreatedAt,
        sortOrder: AdminGigsSortOrder.Desc,
      }),
    ).resolves.toEqual({
      gigs: [
        expect.objectContaining({
          publicId: 'visible-gig',
          mainPostDate: 1_748_784_000_000,
          moderationPostDate: 1_748_697_600_000,
        }),
      ],
    });
  });

  it('should include sort query params when sort options are provided', async () => {
    mockApiRequest.mockResolvedValue({ gigs: [] });

    await fetchAdminGigs({
      sortBy: AdminGigsSortBy.EventDate,
      sortOrder: AdminGigsSortOrder.Desc,
    });

    expect(mockApiRequest).toHaveBeenCalledWith(
      'v1/admin/gigs?sortBy=eventDate&sortOrder=desc',
      'GET',
    );
  });

  it('should throw when admin gigs response is invalid', async () => {
    mockApiRequest.mockResolvedValue({ gigs: [{}] });

    await expect(fetchAdminGigs({})).rejects.toThrow('Invalid admin gigs response');
  });
});

describe('fetchAdminGigByPublicId', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('should parse admin gig form data when payload is valid', async () => {
    mockApiRequest.mockResolvedValue({
      publicId: 'radiohead-barcelona-2026-06-12',
      ...adminGigCatalogFields,
      title: 'Radiohead',
      isVisible: false,
      version: 3,
      source: {
        type: 'user',
        userId: '9001',
        isCurrentlyAdmin: false,
        origin: { type: 'admin' },
      },
      date: '2026-06-12',
      ticketsUrl: 'https://example.com/tickets',
      mainPostUrl: 'https://t.me/channel/1',
      moderationPostDate: 1_748_697_600_000,
    });

    const result = await fetchAdminGigByPublicId({ publicId: 'radiohead-barcelona-2026-06-12' });

    expect(result).toEqual({
      publicId: 'radiohead-barcelona-2026-06-12',
      ...adminGigCatalogFields,
      title: 'Radiohead',
      isVisible: false,
      version: 3,
      source: {
        type: 'user',
        userId: '9001',
        isCurrentlyAdmin: false,
        origin: { type: 'admin' },
      },
      date: '2026-06-12',
      ticketsUrl: 'https://example.com/tickets',
      mainPostUrl: 'https://t.me/channel/1',
      moderationPostDate: 1_748_697_600_000,
    });
    expect(mockApiRequest).toHaveBeenCalledWith(
      'v1/admin/gigs/radiohead-barcelona-2026-06-12',
      'GET',
      undefined,
      { signal: undefined },
    );
  });

  it('should throw when admin gig response is invalid', async () => {
    mockApiRequest.mockResolvedValue({ publicId: 'gig-42' });

    await expect(fetchAdminGigByPublicId({ publicId: 'gig-42' })).rejects.toThrow(
      'Invalid admin gig response',
    );
  });
});

describe('fetchAdminGigCandidates', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('should parse and request sorted gig candidates', async () => {
    mockApiRequest.mockResolvedValue({
      gigCandidates: [
        createGigCandidateApiPayload({
          status: 'New',
          intakePostUrl: 'https://t.me/c/123/77',
          intakePostDate: 1_700_000_000_000,
        }),
      ],
    });

    await expect(
      fetchAdminGigCandidates({
        status: GigCandidateStatusFilter.New,
        sortBy: AdminGigCandidatesSortBy.EventDate,
        sortOrder: AdminGigCandidatesSortOrder.Asc,
      }),
    ).resolves.toEqual({
      gigCandidates: [
        expect.objectContaining({
          id: '507f1f77bcf86cd799439099',
          venues: [{ id: 'venue-id', name: 'Razzmatazz' }],
          intakePostUrl: 'https://t.me/c/123/77',
          intakePostDate: 1_700_000_000_000,
        }),
      ],
    });
    expect(mockApiRequest).toHaveBeenCalledWith(
      'v1/admin/gig-candidates?status=new&sortBy=eventDate&sortOrder=asc',
      'GET',
    );
  });

  it('should throw when gig candidates list response is invalid', async () => {
    mockApiRequest.mockResolvedValue({ gigCandidates: [{ id: 'gigCandidate' }] });

    await expect(fetchAdminGigCandidates({ status: GigCandidateStatusFilter.New })).rejects.toThrow(
      'Invalid admin Gig Candidates response',
    );
  });

  it('should parse an anonymous messenger source with its original message', async () => {
    mockApiRequest.mockResolvedValue({
      gigCandidates: [
        createGigCandidateApiPayload({
          source: {
            type: 'user',
            isCurrentlyAdmin: false,
            origin: {
              type: 'messenger',
              messenger: 'Telegram',
            },
          },
          originalMessage: {
            text: 'Radiohead in Barcelona',
            imageUrl: 'https://storage.example/suggestions/radiohead.jpg',
            url: 'https://t.me/c/123/42',
          },
        }),
      ],
    });

    const response = await fetchAdminGigCandidates({
      status: GigCandidateStatusFilter.New,
    });

    expect(response.gigCandidates[0]?.source).toEqual({
      type: 'user',
      isCurrentlyAdmin: false,
      origin: {
        type: 'messenger',
        messenger: 'Telegram',
      },
    });
    expect(response.gigCandidates[0]?.originalMessage).toEqual({
      text: 'Radiohead in Barcelona',
      imageUrl: 'https://storage.example/suggestions/radiohead.jpg',
      url: 'https://t.me/c/123/42',
    });
  });

  it('should parse an image-only original message', async () => {
    mockApiRequest.mockResolvedValue({
      gigCandidates: [
        createGigCandidateApiPayload({
          originalMessage: {
            imageUrl: 'https://storage.example/suggestions/radiohead.jpg',
            url: 'https://t.me/c/123/42',
          },
        }),
      ],
    });

    const response = await fetchAdminGigCandidates({
      status: GigCandidateStatusFilter.New,
    });

    expect(response.gigCandidates[0]?.originalMessage).toEqual({
      imageUrl: 'https://storage.example/suggestions/radiohead.jpg',
      url: 'https://t.me/c/123/42',
    });
  });

  it('should reject an original message without text or an image', async () => {
    mockApiRequest.mockResolvedValue({
      gigCandidates: [
        createGigCandidateApiPayload({
          originalMessage: {
            url: 'https://t.me/c/123/42',
          },
        }),
      ],
    });

    await expect(fetchAdminGigCandidates({ status: GigCandidateStatusFilter.New })).rejects.toThrow(
      'Invalid admin Gig Candidates response',
    );
  });

  it('should reject a GigCandidate with an invalid original message URL', async () => {
    mockApiRequest.mockResolvedValue({
      gigCandidates: [
        createGigCandidateApiPayload({
          originalMessage: {
            text: 'Radiohead in Barcelona',
            url: 'not-a-url',
          },
        }),
      ],
    });

    await expect(fetchAdminGigCandidates({ status: GigCandidateStatusFilter.New })).rejects.toThrow(
      'Invalid admin Gig Candidates response',
    );
  });

  it('should reject a GigCandidate with an invalid original message image URL', async () => {
    mockApiRequest.mockResolvedValue({
      gigCandidates: [
        createGigCandidateApiPayload({
          originalMessage: {
            imageUrl: 'not-a-url',
            url: 'https://t.me/c/123/42',
          },
        }),
      ],
    });

    await expect(fetchAdminGigCandidates({ status: GigCandidateStatusFilter.New })).rejects.toThrow(
      'Invalid admin Gig Candidates response',
    );
  });

  it('should parse an arbitrary non-empty GigCandidate provider name', async () => {
    mockApiRequest.mockResolvedValue({
      gigCandidates: [
        createGigCandidateApiPayload({
          source: {
            type: 'provider',
            provider: {
              name: 'exampleProvider',
              externalEventId: 'event-42',
              sourceUrl: 'https://provider.example/events/event-42',
              fetchedAt: '2026-09-01T12:00:00.000Z',
            },
          },
        }),
      ],
    });

    const response = await fetchAdminGigCandidates({
      status: GigCandidateStatusFilter.New,
    });

    expect(response.gigCandidates[0]?.source).toEqual({
      type: 'provider',
      provider: {
        name: 'exampleProvider',
        externalEventId: 'event-42',
        sourceUrl: 'https://provider.example/events/event-42',
        fetchedAt: '2026-09-01T12:00:00.000Z',
      },
    });
  });

  it('should reject an empty GigCandidate provider name', async () => {
    mockApiRequest.mockResolvedValue({
      gigCandidates: [
        createGigCandidateApiPayload({
          source: {
            type: 'provider',
            provider: {
              name: '',
              externalEventId: 'event-42',
              sourceUrl: 'https://provider.example/events/event-42',
              fetchedAt: '2026-09-01T12:00:00.000Z',
            },
          },
        }),
      ],
    });

    await expect(fetchAdminGigCandidates({ status: GigCandidateStatusFilter.New })).rejects.toThrow(
      'Invalid admin Gig Candidates response',
    );
  });

  it('should reject obsolete messenger origin message identifiers', async () => {
    mockApiRequest.mockResolvedValue({
      gigCandidates: [
        createGigCandidateApiPayload({
          source: {
            type: 'user',
            userId: '42',
            isCurrentlyAdmin: false,
            origin: {
              type: 'messenger',
              messenger: 'Telegram',
              chatId: 'chat-1',
              messageId: 'message-1',
            },
          },
        }),
      ],
    });

    await expect(fetchAdminGigCandidates({ status: GigCandidateStatusFilter.New })).rejects.toThrow(
      'Invalid admin Gig Candidates response',
    );
  });
});

describe('fetchAdminGigCandidateById', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('should preserve venue suggestions separately from selected Venues', async () => {
    mockApiRequest.mockResolvedValue({
      ...createGigCandidateApiPayload(),
      suggestedVenueNames: ['Sala Nueva'],
    });

    const gigCandidate = await fetchAdminGigCandidateById({ gigCandidateId: 'gigCandidate-id' });

    expect(gigCandidate.suggestedVenueNames).toEqual(['Sala Nueva']);
    expect(gigCandidate.venues).toEqual([{ id: 'venue-id', name: 'Razzmatazz' }]);
    expect(gigCandidate.gigDraft).not.toHaveProperty('suggestedVenueNames');
  });

  it.each([null, [], [1]])(
    'should reject malformed venue suggestions in the response when they are %j',
    async (suggestedVenueNames) => {
      mockApiRequest.mockResolvedValue({ ...createGigCandidateApiPayload(), suggestedVenueNames });

      await expect(
        fetchAdminGigCandidateById({ gigCandidateId: 'gigCandidate-id' }),
      ).rejects.toThrow('Invalid admin Gig Candidate response');
    },
  );

  it('should request and parse a GigCandidate by encoded id', async () => {
    mockApiRequest.mockResolvedValue({
      ...createGigCandidateApiPayload({ id: 'gigCandidate/id', status: 'Approved' }),
      intakePostUrl: 'https://t.me/c/123/77',
      intakePostDate: 1_700_000_000_000,
      moderationPostUrl: 'https://t.me/c/124/78',
      moderationPostDate: 1_700_000_001_000,
      linkedGigPublicId: 'band-2026-08-20',
    });

    await expect(
      fetchAdminGigCandidateById({ gigCandidateId: 'gigCandidate/id' }),
    ).resolves.toEqual(
      expect.objectContaining({
        intakePostUrl: 'https://t.me/c/123/77',
        intakePostDate: 1_700_000_000_000,
        moderationPostUrl: 'https://t.me/c/124/78',
        moderationPostDate: 1_700_000_001_000,
        linkedGigPublicId: 'band-2026-08-20',
      }),
    );
    expect(mockApiRequest).toHaveBeenCalledWith(
      'v1/admin/gig-candidates/gigCandidate%2Fid',
      'GET',
      undefined,
      { signal: undefined },
    );
  });

  it('should throw when GigCandidate response is invalid', async () => {
    mockApiRequest.mockResolvedValue({ id: 'gigCandidate' });

    await expect(fetchAdminGigCandidateById({ gigCandidateId: 'gigCandidate' })).rejects.toThrow(
      'Invalid admin Gig Candidate response',
    );
  });
});

describe('admin GigCandidate commands', () => {
  it.each(['json', 'multipart'])(
    'should send venue suggestion changes with the draft and version using %s',
    async (format) => {
      mockApiRequest.mockResolvedValue(createGigCandidateApiPayload());
      const replacements = [{ suggestedVenueName: 'New Hall', venueId: 'venue-id' }];

      await updateAdminGigCandidateGigDraft({
        gigCandidateId: 'gigCandidate-id',
        expectedVersion: 4,
        localityId: 'locality-id',
        gigDraft: { communityIds: ['community-id'], venueIds: ['venue-id'] },
        poster: {
          file:
            format === 'multipart'
              ? new File(['image'], 'poster.png', { type: 'image/png' })
              : null,
          url: '',
        },
        venueSuggestionReplacements: replacements,
        removedVenueSuggestionNames: ['Old Hall'],
      });

      const body: unknown = mockApiRequest.mock.calls[0]?.[2];
      if (format === 'multipart') {
        if (!(body instanceof FormData)) throw new Error('Expected a multipart request');
        expect(body.get('venueSuggestionReplacements')).toBe(JSON.stringify(replacements));
        expect(body.get('removedVenueSuggestionNames')).toBe('["Old Hall"]');
        expect(body.get('expectedVersion')).toBe('4');
      } else {
        expect(body).toMatchObject({
          expectedVersion: 4,
          venueSuggestionReplacements: replacements,
          removedVenueSuggestionNames: ['Old Hall'],
        });
      }
    },
  );

  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('should create an admin GigCandidate from gigDraft fields', async () => {
    mockApiRequest.mockResolvedValue(createGigCandidateApiPayload());

    await createAdminGigCandidate({
      localityId: 'locality-id',
      gigDraft: {
        communityIds: ['community-id'],
        venueIds: ['venue-id'],
        title: 'Band',
      },
      poster: { file: null, url: '' },
    });

    expect(mockApiRequest).toHaveBeenCalledWith('v1/admin/gig-candidates', 'POST', {
      localityId: 'locality-id',
      gigDraft: {
        communityIds: ['community-id'],
        venueIds: ['venue-id'],
        title: 'Band',
      },
    });
  });

  it('should update only gigDraft with expectedVersion', async () => {
    mockApiRequest.mockResolvedValue(createGigCandidateApiPayload({ version: 4 }));

    await updateAdminGigCandidateGigDraft({
      gigCandidateId: ' gigCandidate/id ',
      expectedVersion: 3,
      localityId: 'locality-id',
      gigDraft: { communityIds: ['community-id'], venueIds: ['venue-id'] },
      poster: { file: null, url: '' },
    });

    expect(mockApiRequest).toHaveBeenCalledWith(
      'v1/admin/gig-candidates/gigCandidate%2Fid/gig-draft',
      'PATCH',
      {
        localityId: 'locality-id',
        gigDraft: { communityIds: ['community-id'], venueIds: ['venue-id'] },
        expectedVersion: 3,
      },
    );
  });

  it('should reject with the expected GigCandidate version', async () => {
    mockApiRequest.mockResolvedValue(createGigCandidateApiPayload({ status: 'Rejected' }));

    await rejectAdminGigCandidate({ gigCandidateId: 'gigCandidate-42', expectedVersion: 7 });

    expect(mockApiRequest).toHaveBeenCalledWith(
      'v1/admin/gig-candidates/gigCandidate-42/reject',
      'POST',
      { expectedVersion: 7 },
    );
  });

  it('should approve with the expected GigCandidate version', async () => {
    mockApiRequest.mockResolvedValue(
      createGigCandidateApiPayload({ status: 'Approved', version: 8 }),
    );

    await approveAdminGigCandidate({
      gigCandidateId: 'gigCandidate-42',
      expectedVersion: 7,
    });

    expect(mockApiRequest).toHaveBeenCalledWith(
      'v1/admin/gig-candidates/gigCandidate-42/approve',
      'POST',
      { expectedVersion: 7 },
    );
  });

  it('should send to moderation with the expected GigCandidate version', async () => {
    mockApiRequest.mockResolvedValue(
      createGigCandidateApiPayload({ status: 'Reviewing', version: 8 }),
    );

    await sendAdminGigCandidateToModeration({
      gigCandidateId: 'gigCandidate-42',
      expectedVersion: 7,
    });

    expect(mockApiRequest).toHaveBeenCalledWith(
      'v1/admin/gig-candidates/gigCandidate-42/send-to-moderation',
      'POST',
      { expectedVersion: 7 },
    );
  });

  it('should send only title and location to lookup and normalize returned dates', async () => {
    mockApiRequest.mockResolvedValue({
      gigDraft: {
        title: 'Band',
        date: '2026-08-20T00:00:00.000Z',
        ticketsUrl: 'https://tickets.example/band',
      },
      locationHint: {
        locality: 'Barcelona',
        country: 'ES',
        venue: 'Sala Apolo',
      },
      locationMatch: {
        countryIso: 'ES',
        localityId: '507f1f77bcf86cd799439011',
        venueId: '507f1f77bcf86cd799439012',
      },
    });

    await expect(
      lookupAdminGigDetails({ title: ' Band ', location: ' Barcelona, ES ' }),
    ).resolves.toEqual({
      gigDraft: {
        title: 'Band',
        date: '2026-08-20',
        ticketsUrl: 'https://tickets.example/band',
      },
      locationHint: {
        locality: 'Barcelona',
        country: 'ES',
        venue: 'Sala Apolo',
      },
      locationMatch: {
        countryIso: 'ES',
        localityId: '507f1f77bcf86cd799439011',
        venueId: '507f1f77bcf86cd799439012',
      },
    });
    expect(mockApiRequest).toHaveBeenCalledWith(
      'v1/admin/gig-candidates/lookup',
      'POST',
      { title: 'Band', location: 'Barcelona, ES' },
      { signal: undefined },
    );
  });

  it('should return null when lookup has no match', async () => {
    mockApiRequest.mockResolvedValue({ gigDraft: null });

    await expect(
      lookupAdminGigDetails({ title: 'Band', location: 'Barcelona, ES' }),
    ).resolves.toBeNull();
  });

  it.each([null, { countryIso: 'ES', localityId: '507f1f77bcf86cd799439011' }])(
    'should preserve an incomplete catalog match when the response contains %j',
    async (locationMatch) => {
      mockApiRequest.mockResolvedValue({
        gigDraft: { title: 'Band', date: '2026-09-20', ticketsUrl: '' },
        locationHint: { locality: 'Barcelona', country: 'ES', venue: 'Unknown venue' },
        locationMatch,
      });

      const lookup = await lookupAdminGigDetails({ title: 'Band', location: 'Barcelona' });

      expect(lookup?.locationMatch).toEqual(locationMatch);
    },
  );

  it.each([
    undefined,
    { countryIso: 'ES', venueId: '507f1f77bcf86cd799439012' },
    { countryIso: 'es', localityId: '507f1f77bcf86cd799439011' },
    { countryIso: 'ES', localityId: 'not-an-id' },
    { countryIso: 'ES', localityId: '507f1f77bcf86cd799439011', venueId: '' },
  ])(
    'should reject a malformed catalog match when the response contains %j',
    async (locationMatch) => {
      mockApiRequest.mockResolvedValue({
        gigDraft: { title: 'Band', date: '2026-09-20', ticketsUrl: '' },
        locationHint: { locality: 'Barcelona', country: 'ES', venue: 'Sala Apolo' },
        locationMatch,
      });

      await expect(lookupAdminGigDetails({ title: 'Band', location: 'Barcelona' })).rejects.toThrow(
        'Invalid admin Gig Candidate lookup response',
      );
    },
  );

  it('should reject a lookup response without the required date', async () => {
    mockApiRequest.mockResolvedValue({
      gigDraft: {
        title: 'Band',
        date: '',
        ticketsUrl: 'https://tickets.example/band',
      },
      locationHint: {
        locality: 'Barcelona',
        country: 'ES',
        venue: 'Sala Apolo',
      },
      locationMatch: null,
    });

    await expect(
      lookupAdminGigDetails({ title: 'Band', location: 'Barcelona, ES' }),
    ).rejects.toThrow('Gig Candidate lookup did not return a date');
  });
});

describe('fetchAdminLocales', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('should parse admin locales response when payload is valid', async () => {
    mockApiRequest.mockResolvedValue([
      { iso: 'en', nativeName: 'English', isActive: true, order: 0 },
    ]);

    await expect(fetchAdminLocales()).resolves.toEqual([
      { iso: 'en', nativeName: 'English', isActive: true, order: 0 },
    ]);
    expect(mockApiRequest).toHaveBeenCalledWith('v1/admin/locales', 'GET');
  });

  it('should throw when admin locales response uses legacy name field', async () => {
    mockApiRequest.mockResolvedValue([{ iso: 'en', name: 'English', isActive: true, order: 0 }]);

    await expect(fetchAdminLocales()).rejects.toThrow('Invalid admin locales response');
  });

  it('should throw when admin locales response is invalid', async () => {
    mockApiRequest.mockResolvedValue([{ iso: 'en' }]);

    await expect(fetchAdminLocales()).rejects.toThrow('Invalid admin locales response');
  });
});

describe('patchAdminLocale', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('should parse admin locale patch response when payload is valid', async () => {
    mockApiRequest.mockResolvedValue({
      iso: 'en',
      nativeName: 'English',
      isActive: false,
      order: 0,
    });

    await expect(patchAdminLocale('en', { isActive: false })).resolves.toEqual({
      iso: 'en',
      nativeName: 'English',
      isActive: false,
      order: 0,
    });
    expect(mockApiRequest).toHaveBeenCalledWith('v1/admin/locales/en', 'PATCH', {
      isActive: false,
    });
  });

  it('should throw when admin locale patch response includes unknown fields', async () => {
    mockApiRequest.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      iso: 'en',
      nativeName: 'English',
      isActive: false,
      order: 0,
    });

    await expect(patchAdminLocale('en', { isActive: false })).rejects.toThrow(
      'Invalid admin locale response',
    );
  });
});

describe('patchAdminLocalesOrder', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('should parse admin locales order patch response when payload is valid', async () => {
    mockApiRequest.mockResolvedValue([
      { iso: 'es', nativeName: 'Español', isActive: true, order: 0 },
      { iso: 'en', nativeName: 'English', isActive: true, order: 1 },
    ]);

    await expect(
      patchAdminLocalesOrder([
        { iso: 'es', order: 0 },
        { iso: 'en', order: 1 },
      ]),
    ).resolves.toEqual([
      { iso: 'es', nativeName: 'Español', isActive: true, order: 0 },
      { iso: 'en', nativeName: 'English', isActive: true, order: 1 },
    ]);
    expect(mockApiRequest).toHaveBeenCalledWith('v1/admin/locales/order', 'PATCH', {
      locales: [
        { iso: 'es', order: 0 },
        { iso: 'en', order: 1 },
      ],
    });
  });
});

describe('fetchAdminTranslationNamespaces', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('should parse admin translation namespaces response when payload is valid', async () => {
    mockApiRequest.mockResolvedValue({
      namespaces: ['about', 'common'],
    });

    await expect(fetchAdminTranslationNamespaces()).resolves.toEqual(['about', 'common']);
    expect(mockApiRequest).toHaveBeenCalledWith('v1/admin/translations/namespaces', 'GET');
  });
});

describe('fetchAdminTranslations', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('should parse admin translations response when payload is valid', async () => {
    mockApiRequest.mockResolvedValue({
      records: [
        {
          id: '64f1a2b3c4d5e6f7a8b9c0d1',
          namespace: 'about',
          locale: 'en',
          key: 'title',
          value: 'About',
          format: 'plain',
          kind: 'text',
          isActive: true,
        },
      ],
    });

    await expect(fetchAdminTranslations({ namespace: 'about', locale: 'en' })).resolves.toEqual([
      {
        id: '64f1a2b3c4d5e6f7a8b9c0d1',
        namespace: 'about',
        locale: 'en',
        key: 'title',
        value: 'About',
        format: 'plain',
        kind: 'text',
        isActive: true,
      },
    ]);
    expect(mockApiRequest).toHaveBeenCalledWith(
      'v1/admin/translations?namespace=about&locale=en',
      'GET',
    );
  });

  it('should request all locales for namespace when locale is omitted', async () => {
    mockApiRequest.mockResolvedValue({ records: [] });

    await expect(fetchAdminTranslations({ namespace: 'about' })).resolves.toEqual([]);
    expect(mockApiRequest).toHaveBeenCalledWith('v1/admin/translations?namespace=about', 'GET');
  });

  it('should request all namespaces when namespace is omitted', async () => {
    mockApiRequest.mockResolvedValue({ records: [] });

    await expect(fetchAdminTranslations({})).resolves.toEqual([]);
    expect(mockApiRequest).toHaveBeenCalledWith('v1/admin/translations', 'GET');
  });

  it('should throw when admin translations response is invalid', async () => {
    mockApiRequest.mockResolvedValue({ records: [{}] });

    await expect(fetchAdminTranslations({ namespace: 'about' })).rejects.toThrow(
      'Invalid admin translations response',
    );
  });

  it('should parse common translation records', async () => {
    mockApiRequest.mockResolvedValue({
      records: [
        {
          id: '64f1a2b3c4d5e6f7a8b9c0d2',
          namespace: 'common',
          locale: 'en',
          key: 'button.save',
          value: 'Save',
          format: 'plain',
          kind: 'text',
          isActive: true,
        },
      ],
    });

    await expect(fetchAdminTranslations({ namespace: 'common' })).resolves.toEqual([
      {
        id: '64f1a2b3c4d5e6f7a8b9c0d2',
        namespace: 'common',
        locale: 'en',
        key: 'button.save',
        value: 'Save',
        format: 'plain',
        kind: 'text',
        isActive: true,
      },
    ]);
  });

  it('should throw when required translation fields are missing', async () => {
    mockApiRequest.mockResolvedValue({
      records: [
        {
          id: '64f1a2b3c4d5e6f7a8b9c0d3',
          namespace: 'common',
          locale: 'en',
          key: 'button.save',
          value: 'Save',
        },
      ],
    });

    await expect(fetchAdminTranslations({ namespace: 'common' })).rejects.toThrow(
      'Invalid admin translations response',
    );
  });

  it('should ignore extra translation record fields from the API', async () => {
    mockApiRequest.mockResolvedValue({
      records: [
        {
          id: '64f1a2b3c4d5e6f7a8b9c0d1',
          namespace: 'about',
          locale: 'en',
          key: 'title',
          value: 'About',
          format: 'plain',
          kind: 'text',
          isActive: true,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-02T00:00:00.000Z',
        },
      ],
    });

    await expect(fetchAdminTranslations({ namespace: 'about' })).resolves.toEqual([
      {
        id: '64f1a2b3c4d5e6f7a8b9c0d1',
        namespace: 'about',
        locale: 'en',
        key: 'title',
        value: 'About',
        format: 'plain',
        kind: 'text',
        isActive: true,
      },
    ]);
  });

  it('should throw when locale translations payload is received instead of admin payload', async () => {
    mockApiRequest.mockResolvedValue({
      locale: 'en',
      translations: {
        common: {
          'button.save': {
            value: 'Save',
            format: 'plain',
            kind: 'text',
          },
        },
      },
    });

    await expect(fetchAdminTranslations({ namespace: 'common' })).rejects.toThrow(
      'received locale translations payload',
    );
  });
});

describe('putAdminTranslation', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('should send translation content to its resource URI', async () => {
    mockApiRequest.mockResolvedValue(undefined);

    await expect(
      putAdminTranslation({
        namespace: 'about',
        locale: 'en',
        key: 'title',
        value: 'About us',
        format: 'plain',
        kind: 'text',
        isActive: true,
      }),
    ).resolves.toBeUndefined();
    expect(mockApiRequest).toHaveBeenCalledWith('v1/admin/translations/about/en/title', 'PUT', {
      value: 'About us',
      format: 'plain',
      kind: 'text',
      isActive: true,
    });
  });

  it('should normalize the translation identity in the resource URI', async () => {
    mockApiRequest.mockResolvedValue(undefined);

    await putAdminTranslation({
      namespace: ' aboutPage ',
      locale: ' EN ',
      key: ' hero.title ',
      value: 'About us',
      format: 'plain',
      kind: 'text',
      isActive: true,
    });

    expect(mockApiRequest).toHaveBeenCalledWith(
      'v1/admin/translations/aboutPage/en/hero.title',
      'PUT',
      {
        value: 'About us',
        format: 'plain',
        kind: 'text',
        isActive: true,
      },
    );
  });
});

describe('patchAdminTranslationActive', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('should parse admin translation active patch response when payload is valid', async () => {
    mockApiRequest.mockResolvedValue({
      id: '64f1a2b3c4d5e6f7a8b9c0d1',
      namespace: 'about',
      locale: 'en',
      key: 'title',
      value: 'About',
      format: 'plain',
      kind: 'text',
      isActive: false,
    });

    await expect(
      patchAdminTranslationActive('64f1a2b3c4d5e6f7a8b9c0d1', { isActive: false }),
    ).resolves.toEqual({
      id: '64f1a2b3c4d5e6f7a8b9c0d1',
      namespace: 'about',
      locale: 'en',
      key: 'title',
      value: 'About',
      format: 'plain',
      kind: 'text',
      isActive: false,
    });
    expect(mockApiRequest).toHaveBeenCalledWith(
      'v1/admin/translations/64f1a2b3c4d5e6f7a8b9c0d1/active',
      'PATCH',
      { isActive: false },
    );
  });
});

describe('isAdminTranslationKind', () => {
  it('should return true for supported translation kinds', () => {
    expect(isAdminTranslationKind('text')).toBe(true);
    expect(isAdminTranslationKind('template')).toBe(true);
  });

  it('should return false for unsupported translation kinds', () => {
    expect(isAdminTranslationKind('html')).toBe(false);
  });
});

describe('createAdminGigMainPost', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('should create a Main post with the expected Gig version', async () => {
    mockApiRequest.mockResolvedValue(undefined);

    await expect(
      createAdminGigMainPost('radiohead-barcelona-2026-06-12', 4),
    ).resolves.toBeUndefined();
    expect(mockApiRequest).toHaveBeenCalledWith(
      'v1/admin/gigs/radiohead-barcelona-2026-06-12/main-post',
      'POST',
      { expectedVersion: 4 },
    );
  });
});

describe('createAdminDigestPost', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
  });

  it('should call the digest post endpoint', async () => {
    mockApiRequest.mockResolvedValue(undefined);

    await expect(createAdminDigestPost()).resolves.toBeUndefined();

    expect(mockApiRequest).toHaveBeenCalledWith('v1/admin/digest/post', 'POST');
  });
});

describe('patchAdminGigVisibility', () => {
  it('should send a conditional visibility update', async () => {
    mockApiRequest.mockResolvedValue({ publicId: 'gig-id', version: 5, isVisible: false });

    const result = await patchAdminGigVisibility({
      publicId: 'gig-id',
      expectedVersion: 4,
      isVisible: false,
    });

    expect(mockApiRequest).toHaveBeenCalledWith('v1/admin/gigs/gig-id/visibility', 'PATCH', {
      expectedVersion: 4,
      isVisible: false,
    });
    expect(result).toEqual({ publicId: 'gig-id', version: 5, isVisible: false });
  });

  it('should reject an invalid visibility response', async () => {
    mockApiRequest.mockResolvedValue({ publicId: 'gig-id', isVisible: false });

    const result = patchAdminGigVisibility({
      publicId: 'gig-id',
      expectedVersion: 4,
      isVisible: false,
    });

    await expect(result).rejects.toThrow('Invalid admin Gig visibility response');
  });
});
