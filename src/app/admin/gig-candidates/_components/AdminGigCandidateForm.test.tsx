// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import type {
  createAdminGigCandidate,
  lookupAdminGigDetails,
  updateAdminGigCandidateGigDraft,
} from '@/app/admin/_lib/admin-api';
import type {
  fetchAdminLocalities,
  fetchAdminVenues,
} from '@/app/admin/locations/_lib/admin-locations-api';
import AdminGigCandidateForm from '@/app/admin/gig-candidates/_components/AdminGigCandidateForm';
import type { AdminGigCandidate } from '@/app/admin/gig-candidates/_lib/admin-gig-candidate';
import { GigCandidateStatusAPI } from '@/app/admin/gig-candidates/_lib/admin-gig-candidate';
import { ApiError } from '@/lib/api-errors';
import type { CommunityGeographyOption } from '@/lib/community/community-display-option';
import { createQueryClientWrapper, createTestQueryClient } from '@/test/react-query-client';

const {
  createGigCandidateMock,
  fetchLocalitiesMock,
  fetchVenuesMock,
  lookupGigDetailsMock,
  pushMock,
  toastMock,
  updateGigCandidateGigDraftMock,
} = vi.hoisted(() => ({
  createGigCandidateMock: vi.fn<typeof createAdminGigCandidate>(),
  fetchLocalitiesMock: vi.fn<typeof fetchAdminLocalities>(),
  fetchVenuesMock: vi.fn<typeof fetchAdminVenues>(),
  lookupGigDetailsMock: vi.fn<typeof lookupAdminGigDetails>(),
  pushMock: vi.fn(),
  toastMock: vi.fn(),
  updateGigCandidateGigDraftMock: vi.fn<typeof updateAdminGigCandidateGigDraft>(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));
vi.mock('@/hooks/use-toast', () => ({ toast: toastMock }));
vi.mock('@/app/admin/_lib/admin-api', () => ({
  createAdminGigCandidate: createGigCandidateMock,
  lookupAdminGigDetails: lookupGigDetailsMock,
  updateAdminGigCandidateGigDraft: updateGigCandidateGigDraftMock,
}));
vi.mock('@/app/admin/locations/_lib/admin-locations-api', () => ({
  fetchAdminLocalities: fetchLocalitiesMock,
  fetchAdminVenues: fetchVenuesMock,
}));

const BARCELONA_LOCALITY_ID = '507f1f77bcf86cd799439011';
const SALA_APOLO_VENUE_ID = '507f1f77bcf86cd799439012';

function createReviewingGigCandidate(): AdminGigCandidate {
  return {
    id: 'gigCandidate-42',
    source: {
      type: 'user',
      userId: 'user-7',
      isCurrentlyAdmin: false,
      origin: { type: 'admin' },
    },
    locality: {
      id: BARCELONA_LOCALITY_ID,
      countryIso: 'ES',
      name: 'Barcelona',
    },
    gigDraft: {
      communityIds: ['existing-community-id'],
      title: 'Existing Band',
    },
    status: GigCandidateStatusAPI.Reviewing,
    version: 4,
    createdAt: '2026-08-01T10:00:00.000Z',
    updatedAt: '2026-08-02T10:00:00.000Z',
  };
}

const communityOptions: CommunityGeographyOption[] = [
  ...[
    {
      value: 'existing-community-id',
      label: 'Barcelona',
      defaultLocality: {
        id: '507f1f77bcf86cd799439011',
        countryIso: 'ES',
        name: 'Barcelona',
        timeZone: 'Europe/Madrid',
      },
      coverageLocalityIds: ['507f1f77bcf86cd799439011'],
    },
  ],
  {
    value: 'madrid-community',
    label: 'Madrid',
    defaultLocality: { id: 'madrid', countryIso: 'ES', name: 'Madrid', timeZone: 'Europe/Madrid' },
    coverageLocalityIds: ['madrid', 'girona'],
  },
  {
    value: 'tbilisi-community',
    label: 'Tbilisi',
    defaultLocality: { id: 'tbilisi', countryIso: 'GE', name: 'Tbilisi', timeZone: 'Asia/Tbilisi' },
    coverageLocalityIds: ['tbilisi'],
  },
];

function renderForm(gigCandidate?: AdminGigCandidate, options = communityOptions.slice(0, 1)) {
  const queryClient = createTestQueryClient();
  return {
    queryClient,
    ...render(
      <AdminGigCandidateForm
        communityOptions={options}
        countries={[
          { iso: 'ES', name: 'Spain' },
          { iso: 'GE', name: 'Georgia' },
        ]}
        gigCandidate={gigCandidate}
      />,
      { wrapper: createQueryClientWrapper(queryClient) },
    ),
  };
}

async function selectOption(selectName: RegExp, optionName: string): Promise<void> {
  const select = screen.getByRole('combobox', { name: selectName });
  await waitFor(() => expect(select).not.toBeDisabled());
  fireEvent.click(select);
  fireEvent.click(await screen.findByRole('option', { name: optionName }));
  const search = screen.queryByRole('textbox', { name: /Search/ });
  if (search !== null) fireEvent.keyDown(search, { key: 'Escape' });
}

describe('AdminGigCandidateForm', () => {
  it('should use the only Community default Country when creating outside Spain', async () => {
    renderForm(undefined, communityOptions.slice(2));
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Tbilisi'),
    );
    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Georgia');
  });

  it('should keep automatic defaults enabled after opening or reselecting the current location', async () => {
    renderForm(undefined, communityOptions);
    await selectOption(/Communities/, 'Barcelona');
    await selectOption(/Country/, 'Spain');
    await selectOption(/Locality/, 'Barcelona');
    await selectOption(/Communities/, 'Tbilisi');
    await selectOption(/Communities/, 'Barcelona');
    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Georgia');
  });

  it('should preselect the only Community and its default location when creating', async () => {
    renderForm();
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Barcelona'),
    );
    expect(screen.getByRole('combobox', { name: /Communities/ })).toHaveTextContent('Barcelona');
    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Spain');
  });

  it('should keep location empty when creating with several Communities', () => {
    renderForm(undefined, communityOptions);
    expect(screen.getByRole('combobox', { name: /Communities/ })).toHaveTextContent(
      'Select communities',
    );
    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Select country');
  });

  it('should leave an empty saved location unchanged when editing with a single Community', async () => {
    const candidate = createReviewingGigCandidate();
    delete candidate.locality;

    renderForm(candidate);

    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Select country');
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent(
        'Select locality',
      ),
    );
    expect(screen.getByRole('combobox', { name: /Locality/ })).toBeDisabled();
  });

  it('should keep an empty saved location when Communities change during editing', async () => {
    const candidate = createReviewingGigCandidate();
    delete candidate.locality;
    renderForm(candidate, communityOptions);

    await selectOption(/Communities/, 'Tbilisi');
    await selectOption(/Communities/, 'Barcelona');

    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Select country');
    expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Select locality');
    expect(screen.getByRole('combobox', { name: /Locality/ })).toBeDisabled();
  });

  it('should preserve saved location and Venues when Communities change during editing', async () => {
    const candidate = createReviewingGigCandidate();
    candidate.gigDraft.venueIds = [SALA_APOLO_VENUE_ID];
    renderForm(candidate, communityOptions);
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Venues/ })).toHaveTextContent('Sala Apolo'),
    );

    await selectOption(/Communities/, 'Tbilisi');
    await selectOption(/Communities/, 'Barcelona');

    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Spain');
    expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Barcelona');
    expect(screen.getByRole('combobox', { name: /Venues/ })).toHaveTextContent('Sala Apolo');
  });

  it('should update coverage priority when Communities change during editing', async () => {
    renderForm(createReviewingGigCandidate(), communityOptions);

    await selectOption(/Communities/, 'Madrid');
    await selectOption(/Communities/, 'Barcelona');
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Locality/ })).not.toBeDisabled(),
    );
    fireEvent.click(screen.getByRole('combobox', { name: /Locality/ }));

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Girona',
      'Madrid',
      'Alicante',
      'Barcelona',
    ]);
    expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Barcelona');
  });

  it('should preserve the saved location when opening an existing draft', async () => {
    const candidate = createReviewingGigCandidate();
    candidate.locality = { id: 'girona', countryIso: 'ES', name: 'Girona' };
    renderForm(candidate);
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Girona'),
    );
  });

  it('should use the first selected Community default and combine coverage when others are added', async () => {
    renderForm(undefined, communityOptions);
    fireEvent.change(screen.getByLabelText('Title:*'), { target: { value: 'Band' } });
    await selectOption(/Communities/, 'Madrid');
    await selectOption(/Communities/, 'Barcelona');
    expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Madrid');
    fireEvent.click(screen.getByRole('combobox', { name: /Locality/ }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Barcelona',
      'Girona',
      'Madrid',
      'Alicante',
    ]);
  });

  it('should follow new automatic defaults after the primary Community changes', async () => {
    renderForm(undefined, communityOptions);
    await selectOption(/Communities/, 'Barcelona');
    await selectOption(/Communities/, 'Tbilisi');
    await selectOption(/Communities/, 'Barcelona');
    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Georgia');
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Tbilisi'),
    );
    await selectOption(/Communities/, 'Madrid');
    await selectOption(/Communities/, 'Tbilisi');
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Madrid'),
    );
  });

  it('should preserve an edited locality when the primary Community changes', async () => {
    renderForm(undefined, communityOptions);
    await selectOption(/Communities/, 'Barcelona');
    await selectOption(/Locality/, 'Girona');
    await selectOption(/Communities/, 'Tbilisi');
    await selectOption(/Communities/, 'Barcelona');
    expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Girona');
    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Spain');
  });

  it('should resume automatic defaults when an edited locality returns to its baseline', async () => {
    renderForm(undefined, communityOptions);
    await selectOption(/Communities/, 'Barcelona');
    await selectOption(/Locality/, 'Girona');
    await selectOption(/Locality/, 'Barcelona');
    await selectOption(/Communities/, 'Tbilisi');
    await selectOption(/Communities/, 'Barcelona');
    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Georgia');
  });

  it('should preserve manually selected Venues when the primary Community changes', async () => {
    renderForm(undefined, communityOptions);
    await selectOption(/Communities/, 'Barcelona');
    await selectOption(/Venues/, 'Sala Apolo');
    await selectOption(/Communities/, 'Tbilisi');
    await selectOption(/Communities/, 'Barcelona');
    expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Barcelona');
    expect(screen.getByRole('combobox', { name: /Venues/ })).toHaveTextContent('Sala Apolo');
  });

  it('should preserve an explicitly changed Country when Communities change', async () => {
    renderForm(undefined, communityOptions);
    await selectOption(/Communities/, 'Barcelona');
    await selectOption(/Country/, 'Georgia');
    await selectOption(/Communities/, 'Madrid');
    await selectOption(/Communities/, 'Barcelona');
    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Georgia');
    expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Select locality');
  });

  beforeEach(() => {
    vi.clearAllMocks();
    fetchLocalitiesMock.mockResolvedValue([
      {
        id: BARCELONA_LOCALITY_ID,
        countryIso: 'ES',
        name: 'Barcelona',
        aliases: [],
        timeZone: 'Europe/Madrid',
      },
      ...['Madrid', 'Girona', 'Alicante'].map((name) => ({
        id: name.toLowerCase(),
        countryIso: 'ES',
        name,
        aliases: [],
        timeZone: 'Europe/Madrid',
      })),
      { id: 'tbilisi', countryIso: 'GE', name: 'Tbilisi', aliases: [], timeZone: 'Asia/Tbilisi' },
    ]);
    fetchVenuesMock.mockResolvedValue([
      {
        id: SALA_APOLO_VENUE_ID,
        localityId: BARCELONA_LOCALITY_ID,
        name: 'Sala Apolo',
        aliases: [],
        isActive: true,
      },
    ]);
  });

  it('should create a GigCandidate with its Community and Locality', async () => {
    createGigCandidateMock.mockResolvedValueOnce(createReviewingGigCandidate());
    renderForm();

    fireEvent.change(screen.getByLabelText('Title:*'), { target: { value: 'New Band' } });
    fireEvent.change(screen.getByLabelText('Date:*'), { target: { value: '2026-09-30' } });
    await selectOption(/Locality/, 'Barcelona');
    fireEvent.click(screen.getByRole('button', { name: 'Create Gig Candidate' }));

    await waitFor(() => {
      expect(createGigCandidateMock).toHaveBeenCalledWith({
        localityId: BARCELONA_LOCALITY_ID,
        gigDraft: {
          communityIds: ['existing-community-id'],
          title: 'New Band',
          date: '2026-09-30',
        },
        poster: { file: null, url: '' },
      });
    });
    expect(pushMock).toHaveBeenCalledWith('/admin/gig-candidates/gigCandidate-42');
  });

  it('should update a GigCandidate with multiple Venue assignments', async () => {
    const gigCandidate = createReviewingGigCandidate();
    updateGigCandidateGigDraftMock.mockResolvedValueOnce({ ...gigCandidate, version: 5 });
    renderForm(gigCandidate);

    expect(screen.getByText('Edit Gig Candidate')).toBeInTheDocument();
    await selectOption(/Venues/, 'Sala Apolo');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(updateGigCandidateGigDraftMock).toHaveBeenCalledWith({
        gigCandidateId: 'gigCandidate-42',
        expectedVersion: 4,
        localityId: BARCELONA_LOCALITY_ID,
        gigDraft: {
          communityIds: ['existing-community-id'],
          venueIds: [SALA_APOLO_VENUE_ID],
          title: 'Existing Band',
        },
        poster: { file: null, url: '' },
      });
    });
    expect(pushMock).toHaveBeenCalledWith('/admin/gig-candidates/gigCandidate-42');
  });

  it('should show the original message in edit mode when it is available', () => {
    const gigCandidate = createReviewingGigCandidate();
    gigCandidate.originalMessage = {
      text: 'Unstructured submission',
      url: 'https://t.me/c/123/42',
    };

    renderForm(gigCandidate);

    const originalMessage = screen.getByRole('region', { name: 'Original message' });
    expect(originalMessage).toHaveTextContent('Unstructured submission');
    expect(screen.getByRole('link', { name: 'Open original message in Telegram' })).toHaveAttribute(
      'href',
      'https://t.me/c/123/42',
    );
  });

  it('should version the existing poster URL in edit mode', () => {
    const gigCandidate = createReviewingGigCandidate();
    gigCandidate.gigDraft.posterUrl = 'https://posters.example/gig-candidate.jpg?size=large';

    renderForm(gigCandidate);

    const versionedPosterUrl = 'https://posters.example/gig-candidate.jpg?size=large&v=4';
    expect(screen.getByRole('img', { name: 'Poster preview' })).toHaveAttribute(
      'src',
      versionedPosterUrl,
    );
  });

  it('should report a stale GigCandidate version conflict', async () => {
    updateGigCandidateGigDraftMock.mockRejectedValueOnce(
      new ApiError('Version conflict', 409, 'GIG_CANDIDATE_CONFLICT'),
    );
    renderForm(createReviewingGigCandidate());

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith({
        title: 'Gig Candidate changed elsewhere',
        description: 'Reload the latest version before saving again.',
        variant: 'destructive',
      });
    });
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('should map lookup location text to catalog identifiers', async () => {
    lookupGigDetailsMock.mockResolvedValueOnce({
      gigDraft: {
        title: 'Looked-up Band',
        date: '2026-09-20',
        ticketsUrl: 'https://tickets.example/looked-up-band',
      },
      locationHint: {
        locality: 'Barcelona',
        country: 'es',
        venue: 'Sala Apolo',
      },
    });
    renderForm();

    fireEvent.change(screen.getByLabelText('Title:*'), { target: { value: 'Band' } });
    await selectOption(/Locality/, 'Barcelona');
    fireEvent.click(screen.getByRole('button', { name: 'Find info with AI' }));

    expect(await screen.findByDisplayValue('Looked-up Band')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /Venues/ })).toHaveTextContent('Sala Apolo');
    expect(
      screen.getByText('AI suggested location: Sala Apolo · Barcelona · es'),
    ).toBeInTheDocument();
    expect(lookupGigDetailsMock).toHaveBeenCalledWith({
      title: 'Band',
      location: 'Barcelona, Spain',
    });
    expect(createGigCandidateMock).not.toHaveBeenCalled();
  });
});
