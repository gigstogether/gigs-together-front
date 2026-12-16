// @vitest-environment jsdom

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';

import type {
  createAdminGigCandidate,
  lookupAdminGigDetails,
  updateAdminGigCandidateGigDraft,
} from '@/app/admin/_lib/admin-api';
import type {
  AdminLocality,
  createAdminLocality,
  createAdminVenue,
  fetchAdminLocalities,
  fetchAdminVenues,
} from '@/app/admin/locations/_lib/admin-locations-api';
import AdminGigCandidateForm from '@/app/admin/gig-candidates/_components/AdminGigCandidateForm';
import type { AdminGigCandidate } from '@/app/admin/gig-candidates/_lib/admin-gig-candidate';
import { GigCandidateStatusAPI } from '@/app/admin/gig-candidates/_lib/admin-gig-candidate';
import { ApiError } from '@/lib/api-errors';
import { adminKeys } from '@/app/admin/_lib/adminKeys';
import type { CommunityGeographyOption } from '@/lib/community/community-display-option';
import { createQueryClientWrapper, createTestQueryClient } from '@/test/react-query-client';
import { stubResizeObserver } from '@/test/moderator-telegram-session-mock';

const {
  createGigCandidateMock,
  createLocalityMock,
  createVenueMock,
  fetchLocalitiesMock,
  fetchVenuesMock,
  lookupGigDetailsMock,
  pushMock,
  toastMock,
  updateGigCandidateGigDraftMock,
} = vi.hoisted(() => ({
  createGigCandidateMock: vi.fn<typeof createAdminGigCandidate>(),
  createLocalityMock: vi.fn<typeof createAdminLocality>(),
  createVenueMock: vi.fn<typeof createAdminVenue>(),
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
  createAdminLocality: createLocalityMock,
  createAdminVenue: createVenueMock,
  fetchAdminLocalities: fetchLocalitiesMock,
  fetchAdminVenues: fetchVenuesMock,
}));

const BARCELONA_LOCALITY_ID = '507f1f77bcf86cd799439011';
const SALA_APOLO_VENUE_ID = '507f1f77bcf86cd799439012';
const RAZZMATAZZ_VENUE_ID = '507f1f77bcf86cd799439013';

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
  const select = await screen.findByRole('combobox', { name: selectName });
  await waitFor(() => expect(select).not.toBeDisabled());
  if (select.getAttribute('aria-expanded') !== 'true') fireEvent.click(select);
  fireEvent.click(await screen.findByRole('option', { name: optionName }));
  const search = screen.queryByRole('textbox', { name: /Search/ });
  if (search !== null) fireEvent.keyDown(search, { key: 'Escape' });
}

async function openLocalityCreation(search: string): Promise<HTMLElement> {
  const trigger = screen.getByRole('combobox', { name: 'Locality:' });
  await waitFor(() => expect(trigger).toBeEnabled());
  fireEvent.click(trigger);
  fireEvent.change(screen.getByRole('textbox', { name: 'Search localities' }), {
    target: { value: search },
  });
  fireEvent.click(screen.getByRole('button', { name: /^New locality/ }));
  return screen.findByRole('dialog', { name: 'New locality' });
}

function selectMadridTimeZone(dialog: HTMLElement): void {
  fireEvent.click(within(dialog).getByRole('combobox', { name: 'Time zone:' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Search time zones' }), {
    target: { value: 'Madrid' },
  });
  fireEvent.click(screen.getByRole('option', { name: 'Europe/Madrid' }));
}

describe('AdminGigCandidateForm', () => {
  it('should keep a replacement in its original suggestion row and preserve it when ordinary Venues change', async () => {
    const gigCandidate = createReviewingGigCandidate();
    gigCandidate.gigDraft.venueIds = [SALA_APOLO_VENUE_ID];
    gigCandidate.suggestedVenueNames = ['First Hall', 'Last Hall'];
    updateGigCandidateGigDraftMock.mockResolvedValueOnce({ ...gigCandidate, version: 5 });
    renderForm(gigCandidate);

    await chooseSuggestedVenue('Last Hall', 'Razzmatazz');

    const inputs = within(screen.getByRole('group', { name: 'Suggested venues' })).getAllByRole(
      'combobox',
    );
    expect(inputs[0]).toHaveValue('First Hall');
    expect(inputs[1]).toHaveTextContent('Razzmatazz');
    expect(inputs[1]).toHaveClass('border-green-500');
    await waitFor(() => expect(inputs[1]).toHaveFocus());
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent('Sala Apolo');
    expect(screen.queryByRole('combobox', { name: 'Venue 2' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove venue 1' }));
    await selectOption(/^Venue:$/, 'Sala Apolo');
    expect(
      screen.getByRole('combobox', { name: 'Replace suggested venue Last Hall' }),
    ).toHaveTextContent('Razzmatazz');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(updateGigCandidateGigDraftMock).toHaveBeenCalledWith(
        expect.objectContaining({
          gigDraft: expect.objectContaining({
            venueIds: [RAZZMATAZZ_VENUE_ID, SALA_APOLO_VENUE_ID],
          }),
          venueSuggestionReplacements: [
            { suggestedVenueName: 'Last Hall', venueId: RAZZMATAZZ_VENUE_ID },
          ],
        }),
      ),
    );
  });

  async function chooseSuggestedVenue(
    name: string,
    venueName: string,
    isKeyboard = false,
  ): Promise<void> {
    const trigger = screen.getByRole('combobox', { name: `Replace suggested venue ${name}` });
    await waitFor(() => expect(trigger).toBeEnabled());
    fireEvent.change(trigger, { target: { value: venueName } });
    if (isKeyboard) {
      fireEvent.keyDown(trigger, { key: 'ArrowDown' });
      fireEvent.keyDown(trigger, { key: 'Enter' });
    } else {
      fireEvent.click(await screen.findByRole('option', { name: venueName }));
    }
  }

  it('should replace the previous target without moving it into ordinary selections when a green row changes', async () => {
    const gigCandidate = createReviewingGigCandidate();
    gigCandidate.suggestedVenueNames = ['New Hall'];
    updateGigCandidateGigDraftMock.mockResolvedValueOnce({ ...gigCandidate, version: 5 });
    renderForm(gigCandidate);
    await chooseSuggestedVenue('New Hall', 'Sala Apolo');

    await selectOption(/^Replace suggested venue New Hall$/, 'Razzmatazz');

    const replacement = screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' });
    expect(replacement).toHaveTextContent('Razzmatazz');
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent('Select a venue');
    fireEvent.click(screen.getByRole('combobox', { name: 'Venue:' }));
    expect(await screen.findByRole('option', { name: 'Sala Apolo' })).toBeVisible();
    expect(screen.queryByRole('option', { name: 'Razzmatazz' })).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Search venues' }), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(updateGigCandidateGigDraftMock).toHaveBeenCalledWith(
        expect.objectContaining({
          gigDraft: expect.objectContaining({ venueIds: [RAZZMATAZZ_VENUE_ID] }),
          venueSuggestionReplacements: [
            { suggestedVenueName: 'New Hall', venueId: RAZZMATAZZ_VENUE_ID },
          ],
        }),
      ),
    );
  });

  it('should save replacements and removals while preserving unmatched suggestions', async () => {
    const gigCandidate = createReviewingGigCandidate();
    gigCandidate.gigDraft.venueIds = [RAZZMATAZZ_VENUE_ID];
    gigCandidate.suggestedVenueNames = ['New Hall', 'Other Hall', 'Old Hall'];
    updateGigCandidateGigDraftMock.mockResolvedValueOnce({
      ...gigCandidate,
      version: 5,
      suggestedVenueNames: ['Other Hall'],
    });
    renderForm(gigCandidate);
    const otherSuggestion = screen.getByRole('combobox', {
      name: 'Replace suggested venue Other Hall',
    });
    await waitFor(() => expect(otherSuggestion).toBeEnabled());
    fireEvent.change(otherSuggestion, { target: { value: 'Razz' } });
    fireEvent.blur(otherSuggestion);
    fireEvent.click(screen.getByRole('button', { name: 'Remove suggested venue Old Hall' }));

    await chooseSuggestedVenue('New Hall', 'Sala Apolo');

    expect(
      screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' }),
    ).toHaveTextContent('Sala Apolo');
    expect(
      screen.getByRole('combobox', { name: 'Replace suggested venue Other Hall' }),
    ).toHaveValue('Other Hall');
    expect(screen.getByRole('combobox', { name: 'Venue:' })).not.toHaveClass('border-green-500');
    expect(screen.getByRole('button', { name: 'Remove venue 1' })).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Restore suggested venue New Hall' }),
    ).toHaveAttribute('title', 'Restore suggested venue');
    expect(screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' })).toHaveClass(
      'border-green-500',
      'text-green-700',
    );
    expect(
      screen.getByRole('combobox', { name: 'Replace suggested venue Other Hall' }),
    ).toHaveClass('border-amber-500');
    await waitFor(() =>
      expect(
        screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' }),
      ).toHaveFocus(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(updateGigCandidateGigDraftMock).toHaveBeenCalledWith(
        expect.objectContaining({
          expectedVersion: 4,
          gigDraft: expect.objectContaining({
            venueIds: [RAZZMATAZZ_VENUE_ID, SALA_APOLO_VENUE_ID],
          }),
          venueSuggestionReplacements: [
            { suggestedVenueName: 'New Hall', venueId: SALA_APOLO_VENUE_ID },
          ],
          removedVenueSuggestionNames: ['Old Hall'],
        }),
      ),
    );
  });

  it.each([{ names: ['New Hall', 'Other Hall'] }, { names: ['New Hall'] }])(
    'should remove a suggestion without selecting a Venue and apply the deletion only on save for $names',
    async ({ names }) => {
      const gigCandidate = createReviewingGigCandidate();
      gigCandidate.suggestedVenueNames = names;
      updateGigCandidateGigDraftMock.mockResolvedValueOnce({ ...gigCandidate, version: 5 });
      renderForm(gigCandidate);
      const input = screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' });
      await waitFor(() => expect(input).toBeEnabled());
      fireEvent.change(input, { target: { value: 'Edited search' } });

      fireEvent.click(screen.getByRole('button', { name: 'Remove suggested venue New Hall' }));

      expect(
        screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' }),
      ).toBeDisabled();
      expect(input).toHaveValue('New Hall');
      expect(input).toHaveClass('text-muted-foreground', 'line-through');
      expect(screen.getByRole('button', { name: 'Restore removed venue New Hall' })).toBeEnabled();
      if (names.includes('Other Hall')) {
        expect(
          screen.getByRole('combobox', { name: 'Replace suggested venue Other Hall' }),
        ).toHaveValue('Other Hall');
      }
      expect(updateGigCandidateGigDraftMock).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      await waitFor(() => expect(updateGigCandidateGigDraftMock).toHaveBeenCalled());
      const request = updateGigCandidateGigDraftMock.mock.calls[0]?.[0];
      expect(request?.removedVenueSuggestionNames).toEqual(['New Hall']);
      expect(request).not.toHaveProperty('venueSuggestionReplacements');
    },
  );

  it.each([{ otherNames: [] }, { otherNames: ['Other Hall'] }])(
    'should undo a suggestion removal without undoing other removals for $otherNames',
    async ({ otherNames }) => {
      const gigCandidate = createReviewingGigCandidate();
      gigCandidate.suggestedVenueNames = ['New Hall', ...otherNames];
      updateGigCandidateGigDraftMock.mockResolvedValueOnce({ ...gigCandidate, version: 5 });
      renderForm(gigCandidate);
      const input = screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' });
      await waitFor(() => expect(input).toBeEnabled());
      fireEvent.change(input, { target: { value: 'Edited search' } });
      for (const name of gigCandidate.suggestedVenueNames) {
        fireEvent.click(screen.getByRole('button', { name: `Remove suggested venue ${name}` }));
      }

      fireEvent.click(screen.getByRole('button', { name: 'Restore removed venue New Hall' }));

      expect(input).toBeEnabled();
      expect(input).toHaveValue('New Hall');
      expect(input).toHaveClass('border-amber-500');
      expect(input).not.toHaveClass('line-through');
      await waitFor(() => expect(input).toHaveFocus());
      for (const name of otherNames) {
        expect(
          screen.getByRole('combobox', { name: `Replace suggested venue ${name}` }),
        ).toBeDisabled();
      }
      expect(updateGigCandidateGigDraftMock).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      await waitFor(() => expect(updateGigCandidateGigDraftMock).toHaveBeenCalled());
      const request = updateGigCandidateGigDraftMock.mock.calls[0]?.[0];
      if (otherNames.length > 0) {
        expect(request?.removedVenueSuggestionNames).toEqual(otherNames);
      } else {
        expect(request).not.toHaveProperty('removedVenueSuggestionNames');
      }
      expect(request).not.toHaveProperty('venueSuggestionReplacements');
    },
  );

  it.each(['Edited Hall', 'Sala Apolo', ''])(
    'should restore the original name and save other fields when search text "%s" loses focus without a selection',
    async (searchText) => {
      const gigCandidate = createReviewingGigCandidate();
      gigCandidate.gigDraft.venueIds = [RAZZMATAZZ_VENUE_ID];
      gigCandidate.suggestedVenueNames = ['New Hall'];
      updateGigCandidateGigDraftMock.mockResolvedValueOnce({ ...gigCandidate, version: 5 });
      renderForm(gigCandidate);
      const input = screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' });
      await waitFor(() => expect(input).toBeEnabled());
      expect(input).toHaveValue('New Hall');

      fireEvent.change(input, { target: { value: searchText } });
      fireEvent.blur(input, { relatedTarget: screen.getByLabelText('Title:') });
      expect(input).toHaveValue('New Hall');
      fireEvent.change(screen.getByLabelText('Title:'), { target: { value: 'Edited Band' } });
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

      await waitFor(() => expect(updateGigCandidateGigDraftMock).toHaveBeenCalled());
      const request = updateGigCandidateGigDraftMock.mock.calls[0]?.[0];
      expect(request?.gigDraft.title).toBe('Edited Band');
      expect(request?.gigDraft.venueIds).toEqual([RAZZMATAZZ_VENUE_ID]);
      expect(request).not.toHaveProperty('venueSuggestionReplacements');
    },
  );

  it('should retain green suggestion rows and submit all replacements when every suggestion is matched', async () => {
    const gigCandidate = createReviewingGigCandidate();
    gigCandidate.suggestedVenueNames = ['New Hall', 'Other Hall'];
    const savedGigCandidate = { ...gigCandidate, version: 5 };
    delete savedGigCandidate.suggestedVenueNames;
    updateGigCandidateGigDraftMock.mockResolvedValueOnce(savedGigCandidate);
    renderForm(gigCandidate);

    await chooseSuggestedVenue('New Hall', 'Sala Apolo');
    fireEvent.change(screen.getByRole('combobox', { name: 'Replace suggested venue Other Hall' }), {
      target: { value: '' },
    });
    expect(screen.queryByRole('option', { name: 'Sala Apolo' })).not.toBeInTheDocument();
    await chooseSuggestedVenue('Other Hall', 'Razzmatazz');

    expect(screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' })).toHaveClass(
      'border-green-500',
    );
    expect(
      screen.getByRole('combobox', { name: 'Replace suggested venue Other Hall' }),
    ).toHaveClass('border-green-500');
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent('Select a venue');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(updateGigCandidateGigDraftMock).toHaveBeenCalledWith(
        expect.objectContaining({
          gigDraft: expect.objectContaining({
            venueIds: [SALA_APOLO_VENUE_ID, RAZZMATAZZ_VENUE_ID],
          }),
          venueSuggestionReplacements: [
            { suggestedVenueName: 'New Hall', venueId: SALA_APOLO_VENUE_ID },
            { suggestedVenueName: 'Other Hall', venueId: RAZZMATAZZ_VENUE_ID },
          ],
        }),
      ),
    );
  });

  it('should exclude already selected Venues from suggestion options and offer them after removal', async () => {
    const gigCandidate = createReviewingGigCandidate();
    gigCandidate.gigDraft.venueIds = [SALA_APOLO_VENUE_ID];
    gigCandidate.suggestedVenueNames = ['New Hall'];
    updateGigCandidateGigDraftMock.mockResolvedValueOnce({ ...gigCandidate, version: 5 });
    renderForm(gigCandidate);
    const input = screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' });
    await waitFor(() => expect(input).toBeEnabled());

    fireEvent.change(input, { target: { value: '' } });

    expect(screen.getByRole('option', { name: 'Razzmatazz' })).toBeVisible();
    expect(screen.queryByRole('option', { name: 'Sala Apolo' })).not.toBeInTheDocument();
    fireEvent.keyDown(input, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Remove venue 1' }));

    await chooseSuggestedVenue('New Hall', 'Sala Apolo');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(updateGigCandidateGigDraftMock).toHaveBeenCalledWith(
        expect.objectContaining({
          gigDraft: expect.objectContaining({ venueIds: [SALA_APOLO_VENUE_ID] }),
          venueSuggestionReplacements: [
            { suggestedVenueName: 'New Hall', venueId: SALA_APOLO_VENUE_ID },
          ],
        }),
      ),
    );
  });

  it.each([
    { selection: 'pointer', isKeyboard: false },
    { selection: 'keyboard', isKeyboard: true },
  ])(
    'should restore the original suggestion name when its replacement is removed after $selection selection',
    async ({ isKeyboard }) => {
      const gigCandidate = createReviewingGigCandidate();
      gigCandidate.suggestedVenueNames = ['New Hall'];
      updateGigCandidateGigDraftMock.mockResolvedValueOnce({ ...gigCandidate, version: 5 });
      renderForm(gigCandidate);
      await chooseSuggestedVenue('New Hall', 'Sala Apolo', isKeyboard);

      fireEvent.click(screen.getByRole('button', { name: 'Restore suggested venue New Hall' }));

      expect(
        screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' }),
      ).toHaveValue('New Hall');
      await waitFor(() =>
        expect(
          screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' }),
        ).toHaveFocus(),
      );
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      await waitFor(() => expect(updateGigCandidateGigDraftMock).toHaveBeenCalled());
      expect(updateGigCandidateGigDraftMock.mock.calls[0]?.[0]).not.toHaveProperty(
        'venueSuggestionReplacements',
      );
    },
  );

  it('should keep a suggestion pending when returning to its locality and re-adding its removed replacement', async () => {
    const gigCandidate = createReviewingGigCandidate();
    gigCandidate.suggestedVenueNames = ['New Hall'];
    renderForm(gigCandidate);
    await chooseSuggestedVenue('New Hall', 'Sala Apolo');

    await selectOption(/Locality/, 'Girona');

    expect(
      screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' }),
    ).toBeVisible();
    await selectOption(/Locality/, 'Barcelona');
    await selectOption(/^Venue:$/, 'Sala Apolo');
    expect(
      screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' }),
    ).toBeVisible();
  });

  it('should keep a suggestion pending when its removed replacement is added through the ordinary venue field', async () => {
    const gigCandidate = createReviewingGigCandidate();
    gigCandidate.suggestedVenueNames = ['New Hall'];
    updateGigCandidateGigDraftMock.mockResolvedValueOnce({ ...gigCandidate, version: 5 });
    renderForm(gigCandidate);
    await chooseSuggestedVenue('New Hall', 'Sala Apolo');

    fireEvent.click(screen.getByRole('button', { name: 'Restore suggested venue New Hall' }));
    await selectOption(/^Venue:$/, 'Sala Apolo');

    expect(
      screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(updateGigCandidateGigDraftMock).toHaveBeenCalled());
    const request = updateGigCandidateGigDraftMock.mock.calls[0]?.[0];
    expect(request?.gigDraft.venueIds).toEqual([SALA_APOLO_VENUE_ID]);
    expect(request).not.toHaveProperty('venueSuggestionReplacements');
    expect(screen.getByRole('combobox', { name: 'Venue:' })).not.toHaveClass('border-green-500');
    expect(screen.getByRole('button', { name: 'Remove venue 1' })).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Restore suggested venue New Hall' }),
    ).not.toBeInTheDocument();
  });

  it('should replace the originating suggestion when a new Venue is created from its row', async () => {
    const gigCandidate = createReviewingGigCandidate();
    gigCandidate.suggestedVenueNames = ['New Hall', 'Other Hall'];
    createVenueMock.mockResolvedValueOnce({
      id: 'new-venue',
      localityId: BARCELONA_LOCALITY_ID,
      name: 'Corrected Hall',
      aliases: [],
      isActive: true,
    });
    updateGigCandidateGigDraftMock.mockResolvedValueOnce({
      ...gigCandidate,
      version: 5,
      suggestedVenueNames: ['Other Hall'],
    });
    renderForm(gigCandidate);
    const trigger = screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' });
    await waitFor(() => expect(trigger).toBeEnabled());
    fireEvent.change(trigger, { target: { value: 'Corrected Hall' } });
    fireEvent.click(screen.getByRole('option', { name: 'New venue "Corrected Hall"' }));
    const dialog = await screen.findByRole('dialog', { name: 'New venue' });
    expect(within(dialog).getByLabelText('Canonical name:*')).toHaveValue('Corrected Hall');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Create and select' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'New venue' })).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' }),
    ).toHaveTextContent('Corrected Hall');
    expect(
      screen.getByRole('combobox', { name: 'Replace suggested venue Other Hall' }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(updateGigCandidateGigDraftMock).toHaveBeenCalledWith(
        expect.objectContaining({
          gigDraft: expect.objectContaining({ venueIds: ['new-venue'] }),
          venueSuggestionReplacements: [{ suggestedVenueName: 'New Hall', venueId: 'new-venue' }],
        }),
      ),
    );
  });

  it('should keep a suggestion pending when Venue creation is cancelled', async () => {
    const gigCandidate = createReviewingGigCandidate();
    gigCandidate.suggestedVenueNames = ['New Hall'];
    renderForm(gigCandidate);
    const trigger = screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' });
    await waitFor(() => expect(trigger).toBeEnabled());
    fireEvent.change(trigger, { target: { value: 'Corrected Hall' } });
    fireEvent.click(screen.getByRole('option', { name: 'New venue "Corrected Hall"' }));
    const dialog = await screen.findByRole('dialog', { name: 'New venue' });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'New venue' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('combobox', { name: 'Replace suggested venue New Hall' })).toHaveValue(
      'New Hall',
    );
    expect(createVenueMock).not.toHaveBeenCalled();
  });

  it('should show the original venue suggestions when editing a GigCandidate', async () => {
    const gigCandidate = createReviewingGigCandidate();
    gigCandidate.suggestedVenueNames = ['Sala Nueva'];
    gigCandidate.gigDraft.venueIds = [SALA_APOLO_VENUE_ID];

    renderForm(gigCandidate);

    const input = screen.getByRole('combobox', { name: 'Replace suggested venue Sala Nueva' });
    expect(input).toHaveValue('Sala Nueva');
    expect(input).toHaveClass('border-amber-500', 'text-amber-700');
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Barcelona'),
    );
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Open Sala Nueva in Google Maps' })).toHaveAttribute(
        'href',
        'https://www.google.com/maps/search/?api=1&query=Sala%20Nueva%20Barcelona%20Spain',
      ),
    );
    expect(screen.getByRole('link', { name: 'Open Sala Apolo in Google Maps' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=Sala%20Apolo%20Barcelona%20Spain',
    );
    for (const link of screen.getAllByRole('link', { name: /in Google Maps$/ })) {
      expect(link).toHaveAttribute('title', 'Google Maps');
    }
  });

  it('should update suggested venue map searches when the selected locality changes', async () => {
    const gigCandidate = createReviewingGigCandidate();
    gigCandidate.suggestedVenueNames = ['Sala Nueva'];
    renderForm(gigCandidate);

    await selectOption(/Locality/, 'Girona');

    expect(screen.getByRole('link', { name: 'Open Sala Nueva in Google Maps' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=Sala%20Nueva%20Girona%20Spain',
    );
  });

  it('should preserve a created locality when an older catalog request completes', async () => {
    const locality: AdminLocality = {
      id: 'new-locality',
      countryIso: 'ES',
      name: 'New City',
      aliases: [],
      timeZone: 'Europe/Madrid',
    };
    createLocalityMock.mockResolvedValueOnce(locality);
    const { queryClient } = renderForm();
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Locality:' })).toBeEnabled());
    const originalCatalog = queryClient.getQueryData<AdminLocality[]>(adminKeys.localities());
    if (originalCatalog === undefined) throw new Error('The locality catalog must be loaded.');
    let completeFetch: ((catalog: AdminLocality[]) => void) | undefined;
    fetchLocalitiesMock.mockImplementationOnce(
      () =>
        new Promise<AdminLocality[]>((complete) => {
          completeFetch = complete;
        }),
    );
    let refresh: Promise<void> | undefined;
    act(() => {
      refresh = queryClient.refetchQueries({ queryKey: adminKeys.localities() });
    });
    await waitFor(() => expect(fetchLocalitiesMock).toHaveBeenCalledTimes(2));
    const dialog = await openLocalityCreation('New City');
    selectMadridTimeZone(dialog);

    fireEvent.click(within(dialog).getByRole('button', { name: 'Create and select' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'New locality' })).not.toBeInTheDocument(),
    );
    await act(async () => {
      if (completeFetch === undefined || refresh === undefined)
        throw new Error('The older catalog request must have started.');
      completeFetch(originalCatalog);
      await refresh;
    });

    const trigger = screen.getByRole('combobox', { name: 'Locality:' });
    expect(trigger).toHaveTextContent('New City');
    fireEvent.click(trigger);
    expect(screen.getByRole('option', { name: 'Barcelona' })).toBeEnabled();
    expect(screen.getByRole('option', { name: 'New City' })).toBeEnabled();
  });

  it.each(['create', 'edit'])(
    'should select a created locality and clear previous venues without saving the candidate in %s mode',
    async (mode) => {
      const candidate = createReviewingGigCandidate();
      candidate.gigDraft.venueIds = [SALA_APOLO_VENUE_ID];
      createLocalityMock.mockResolvedValueOnce({
        id: 'new-locality',
        countryIso: 'ES',
        name: 'New City',
        aliases: [],
        timeZone: 'Europe/Madrid',
      });
      renderForm(mode === 'edit' ? candidate : undefined);
      if (mode === 'create') await selectOption(/Venue:/, 'Sala Apolo');
      fireEvent.change(screen.getByLabelText(/Title:/), { target: { value: 'Unsaved band' } });
      const localityTrigger = screen.getByRole('combobox', { name: 'Locality:' });
      const dialog = await openLocalityCreation('New City');
      expect(within(dialog).getByRole('combobox', { name: 'Country:' })).toBeDisabled();
      expect(within(dialog).getByRole('combobox', { name: 'Country:' })).toHaveTextContent('Spain');
      selectMadridTimeZone(dialog);

      fireEvent.click(within(dialog).getByRole('button', { name: 'Create and select' }));

      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'New locality' })).not.toBeInTheDocument(),
      );
      expect(createLocalityMock).toHaveBeenCalledExactlyOnceWith({
        countryIso: 'ES',
        name: 'New City',
        aliases: [],
        timeZone: 'Europe/Madrid',
      });
      expect(localityTrigger).toHaveTextContent('New City');
      expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent('Select a venue');
      expect(screen.getByLabelText(/Title:/)).toHaveValue('Unsaved band');
      expect(createGigCandidateMock).not.toHaveBeenCalled();
      expect(updateGigCandidateGigDraftMock).not.toHaveBeenCalled();
      await waitFor(() => expect(localityTrigger).toHaveFocus());
    },
  );

  it.each(['create', 'edit'])(
    'should find a venue by its alias when filtering in %s mode',
    async (mode) => {
      renderForm(mode === 'edit' ? createReviewingGigCandidate() : undefined);
      const trigger = screen.getByRole('combobox', { name: 'Venue:' });
      await waitFor(() => expect(trigger).toBeEnabled());
      fireEvent.click(trigger);

      fireEvent.change(screen.getByRole('textbox', { name: 'Search venues' }), {
        target: { value: '4' },
      });

      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
        'Razzmatazz',
      ]);
      fireEvent.click(await screen.findByRole('option', { name: 'Razzmatazz' }));
      expect(trigger).toHaveTextContent('Razzmatazz');
    },
  );

  it.each(['create', 'edit'])(
    'should create and select a venue without saving the candidate in %s mode',
    async (mode) => {
      const candidate = createReviewingGigCandidate();
      candidate.gigDraft.venueIds = [SALA_APOLO_VENUE_ID];
      fetchVenuesMock.mockResolvedValueOnce([
        {
          id: SALA_APOLO_VENUE_ID,
          localityId: BARCELONA_LOCALITY_ID,
          name: 'Sala Apolo',
          aliases: [],
          isActive: true,
        },
      ]);
      createVenueMock.mockResolvedValueOnce({
        id: 'new-venue',
        localityId: BARCELONA_LOCALITY_ID,
        name: 'New Hall',
        aliases: [],
        isActive: true,
      });
      renderForm(mode === 'edit' ? candidate : undefined);
      const firstVenue = screen.getByRole('combobox', { name: 'Venue:' });
      await waitFor(() => expect(firstVenue).toBeEnabled());
      fireEvent.change(screen.getByLabelText(/Title:/), { target: { value: 'Unsaved band' } });
      if (mode === 'edit')
        fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));
      const trigger =
        mode === 'edit' ? screen.getByRole('combobox', { name: 'Venue 2' }) : firstVenue;
      if (trigger.getAttribute('aria-expanded') !== 'true') fireEvent.click(trigger);
      fireEvent.change(screen.getByRole('textbox', { name: 'Search venues' }), {
        target: { value: 'New Hall' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'New venue "New Hall"' }));
      const dialog = await screen.findByRole('dialog', { name: 'New venue' });

      fireEvent.click(within(dialog).getByRole('button', { name: 'Create and select' }));

      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'New venue' })).not.toBeInTheDocument(),
      );
      expect(trigger).toHaveTextContent('New Hall');
      if (mode === 'edit') expect(firstVenue).toHaveTextContent('Sala Apolo');
      expect(screen.queryByRole('combobox', { name: 'Venue 3' })).not.toBeInTheDocument();
      expect(screen.getByLabelText(/Title:/)).toHaveValue('Unsaved band');
      expect(createVenueMock).toHaveBeenCalledExactlyOnceWith({
        localityId: BARCELONA_LOCALITY_ID,
        name: 'New Hall',
        aliases: [],
        isActive: true,
      });
      expect(createGigCandidateMock).not.toHaveBeenCalled();
      expect(updateGigCandidateGigDraftMock).not.toHaveBeenCalled();
      await waitFor(() => expect(trigger).toHaveFocus());
    },
  );

  it.each(['create', 'edit'])(
    'should disable every editable field during saving and restore the draft after failure in %s mode',
    async (mode) => {
      let rejectSaving: ((e: Error) => void) | undefined;
      const request = new Promise<AdminGigCandidate>((_, reject) => {
        rejectSaving = reject;
      });
      if (mode === 'create') createGigCandidateMock.mockReturnValueOnce(request);
      else updateGigCandidateGigDraftMock.mockReturnValueOnce(request);
      renderForm(mode === 'edit' ? createReviewingGigCandidate() : undefined);
      fireEvent.change(screen.getByLabelText(/Title:/), { target: { value: 'Unsaved band' } });
      fireEvent.change(screen.getByLabelText(/Date:/), { target: { value: '2026-09-20' } });
      fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
      fireEvent.change(screen.getByLabelText('End Date:'), { target: { value: '2026-09-21' } });
      fireEvent.change(screen.getByLabelText('Tickets URL:'), {
        target: { value: 'https://tickets.example/gig' },
      });
      fireEvent.change(screen.getByLabelText('Poster URL'), {
        target: { value: 'https://images.example/poster.jpg' },
      });
      await selectOption(/Venue:/, 'Sala Apolo');

      fireEvent.click(
        screen.getByRole('button', {
          name: mode === 'create' ? 'Create Gig Candidate' : 'Save changes',
        }),
      );

      await waitFor(() => expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled());
      expect(screen.getByLabelText(/Title:/)).toBeDisabled();
      expect(screen.getByLabelText(/^Date:/)).toBeDisabled();
      expect(screen.getByLabelText('End Date:')).toBeDisabled();
      expect(screen.getByLabelText('Tickets URL:')).toBeDisabled();
      expect(screen.getByLabelText('Poster:')).toBeDisabled();
      expect(screen.getByLabelText('Poster URL')).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Clear' })).toBeDisabled();
      expect(screen.getByRole('switch', { name: 'Multi-day event' })).toBeDisabled();
      expect(screen.queryByRole('button', { name: 'Clear Date' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Clear End Date' })).not.toBeInTheDocument();
      for (const select of screen.getAllByRole('combobox')) expect(select).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Remove venue 1' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Add another venue' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Find info with AI' })).toBeDisabled();

      act(() => {
        if (rejectSaving === undefined) throw new Error('Saving must have started');
        rejectSaving(new Error('Save failed'));
      });

      await waitFor(() => expect(screen.getByLabelText(/Title:/)).toBeEnabled());
      expect(screen.getByLabelText(/Title:/)).toHaveValue('Unsaved band');
      expect(screen.getByLabelText('End Date:')).toHaveValue('2026-09-21');
      expect(screen.getByLabelText('Poster URL')).toHaveValue('https://images.example/poster.jpg');
      expect(screen.getByLabelText('Poster:')).toBeEnabled();
      expect(screen.getByLabelText('Poster URL')).toBeEnabled();
      expect(screen.getByLabelText(/^Date:/)).toBeEnabled();
      expect(screen.getByLabelText('End Date:')).toBeEnabled();
      expect(screen.getByLabelText('Tickets URL:')).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Clear' })).toBeEnabled();
      expect(screen.getByRole('switch', { name: 'Multi-day event' })).toBeEnabled();
      for (const select of screen.getAllByRole('combobox')) expect(select).toBeEnabled();
      expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent('Sala Apolo');
      expect(pushMock).not.toHaveBeenCalled();
    },
  );

  it('should contain the native switch input in the scroll area when editing a candidate', async () => {
    renderForm(createReviewingGigCandidate());
    const scrollArea = screen.getByRole('switch').closest('[data-slot="gig-form-scroll"]');
    const nativeInput = screen.getByRole('checkbox', { hidden: true });
    // JSDOM has no layout engine; compile position utilities to verify the containing block.
    const { css } = await postcss([
      tailwindcss({
        content: [{ raw: document.body.innerHTML, extension: 'html' }],
        corePlugins: ['position'],
      }),
    ]).process('@tailwind utilities;', { from: undefined });
    const stylesheet = document.createElement('style');
    stylesheet.textContent = css;
    document.head.append(stylesheet);

    try {
      let containingBlock = nativeInput.parentElement;
      while (
        containingBlock !== null &&
        !['relative', 'absolute', 'fixed', 'sticky'].includes(
          getComputedStyle(containingBlock).position,
        )
      ) {
        containingBlock = containingBlock.parentElement;
      }

      expect(containingBlock).toBe(scrollArea);
    } finally {
      stylesheet.remove();
    }
  });

  it.each([undefined, createReviewingGigCandidate()])(
    'should keep the submit button outside the scroll area when rendering %s',
    (gigCandidate) => {
      renderForm(gigCandidate);
      const heading = gigCandidate === undefined ? 'Create Gig Candidate' : 'Edit Gig Candidate';
      const form = screen.getByRole('form', { name: heading });
      const button = screen.getByRole('button', {
        name: gigCandidate === undefined ? 'Create Gig Candidate' : 'Save changes',
      });
      const scrollArea = screen.getByLabelText(/Title:/).closest('[data-slot="gig-form-scroll"]');

      expect(form).toContainElement(button);
      expect(scrollArea).toHaveClass('min-h-0', 'overflow-y-auto', 'overscroll-contain');
      expect(scrollArea?.parentElement).toBe(form);
      expect(scrollArea).not.toContainElement(button);
      expect(button.parentElement).toHaveClass('shrink-0', 'border-t');
      expect(button.parentElement?.parentElement).toBe(form);
      expect(form.parentElement).toHaveClass(
        '-mx-4',
        'w-[calc(100%+2rem)]',
        'sm:mx-auto',
        'sm:w-full',
        'min-h-0',
        'max-h-full',
        'border-0',
        'shadow-[0_-4px_6px_-4px_rgb(0_0_0_/_0.15)]',
        'rounded-none',
        'sm:rounded-xl',
        'sm:shadow',
      );
    },
  );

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
      expect(screen.getByRole('combobox', { name: /Venue:/ })).toHaveTextContent('Sala Apolo'),
    );

    await selectOption(/Communities/, 'Tbilisi');
    await selectOption(/Communities/, 'Barcelona');

    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Spain');
    expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Barcelona');
    expect(screen.getByRole('combobox', { name: /Venue:/ })).toHaveTextContent('Sala Apolo');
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
    await selectOption(/Venue:/, 'Sala Apolo');
    await selectOption(/Communities/, 'Tbilisi');
    await selectOption(/Communities/, 'Barcelona');
    expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Barcelona');
    expect(screen.getByRole('combobox', { name: /Venue:/ })).toHaveTextContent('Sala Apolo');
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
    stubResizeObserver();
    vi.clearAllMocks();
    updateGigCandidateGigDraftMock.mockReset();
    createLocalityMock.mockReset();
    createVenueMock.mockReset();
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
      {
        id: RAZZMATAZZ_VENUE_ID,
        localityId: BARCELONA_LOCALITY_ID,
        name: 'Razzmatazz',
        aliases: ['The Loft 4'],
        isActive: true,
      },
    ]);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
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
    await selectOption(/Venue:/, 'Sala Apolo');
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));
    await selectOption(/Venue 2/, 'Razzmatazz');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(updateGigCandidateGigDraftMock).toHaveBeenCalledWith({
        gigCandidateId: 'gigCandidate-42',
        expectedVersion: 4,
        localityId: BARCELONA_LOCALITY_ID,
        gigDraft: {
          communityIds: ['existing-community-id'],
          venueIds: [SALA_APOLO_VENUE_ID, RAZZMATAZZ_VENUE_ID],
          title: 'Existing Band',
        },
        poster: { file: null, url: '' },
      });
    });
    expect(pushMock).toHaveBeenCalledWith('/admin/gig-candidates/gigCandidate-42');
  });

  it('should show a single full-width date when multiple days are disabled', () => {
    renderForm();

    const dateField = screen.getByLabelText('Date:*').closest('[data-slot="field"]');

    expect(dateField?.parentElement).toHaveClass('grid-cols-1');
    expect(dateField?.parentElement).not.toHaveClass('grid-cols-2');
    expect(screen.queryByLabelText('End Date:')).not.toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Multi-day event' })).not.toBeChecked();
  });

  it('should align both dates horizontally when multiple days are enabled', () => {
    renderForm();

    fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));

    const dateField = screen.getByLabelText('Date:*').closest('[data-slot="field"]');
    const endDateField = screen.getByLabelText('End Date:').closest('[data-slot="field"]');
    expect(dateField?.parentElement).toBe(endDateField?.parentElement);
    expect(dateField?.parentElement).toHaveClass('grid-cols-2');
  });

  it('should leave an untouched date without errors when multiple days are toggled repeatedly', async () => {
    renderForm();
    const toggle = screen.getByRole('switch', { name: 'Multi-day event' });

    for (const isEnabled of [true, false, true, false]) {
      await act(() => {
        fireEvent.click(toggle);
      });

      expect(toggle).toHaveAttribute('aria-checked', String(isEnabled));
      expect(screen.queryByText('Date must be in YYYY-MM-DD format.')).not.toBeInTheDocument();
      expect(screen.getByLabelText('Date:*')).toHaveAttribute('aria-invalid', 'false');
    }
  });

  it('should enable multiple days when an existing draft has an end date', () => {
    const candidate = createReviewingGigCandidate();
    candidate.gigDraft.date = '2026-09-20';
    candidate.gigDraft.endDate = '2026-09-22';

    renderForm(candidate);

    expect(screen.getByRole('switch', { name: 'Multi-day event' })).toBeChecked();
    expect(screen.getByLabelText('Date:')).toHaveValue('2026-09-20');
    expect(screen.getByLabelText('End Date:')).toHaveValue('2026-09-22');
  });

  it('should keep multiple days enabled when a saved end date is cleared', () => {
    const candidate = createReviewingGigCandidate();
    candidate.gigDraft.date = '2026-09-20';
    candidate.gigDraft.endDate = '2026-09-22';
    renderForm(candidate);

    fireEvent.click(screen.getByRole('button', { name: 'Clear End Date' }));

    expect(screen.getByLabelText('End Date:')).toHaveValue('');
    expect(screen.getByRole('switch', { name: 'Multi-day event' })).toBeChecked();
  });

  it.each([false, true])(
    'should save the expected date range when multiple days are %s',
    async (isEndDateEnabled) => {
      const candidate = createReviewingGigCandidate();
      candidate.gigDraft.date = '2026-09-20';
      candidate.gigDraft.endDate = '2026-09-22';
      updateGigCandidateGigDraftMock.mockResolvedValueOnce({ ...candidate, version: 5 });
      renderForm(candidate);

      if (!isEndDateEnabled) {
        fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
        expect(screen.queryByLabelText('End Date:')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
        expect(screen.getByLabelText('End Date:')).toHaveValue('');
        fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
      }
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

      const expectedDraft = { ...candidate.gigDraft };
      if (!isEndDateEnabled) delete expectedDraft.endDate;
      await waitFor(() =>
        expect(updateGigCandidateGigDraftMock).toHaveBeenCalledWith(
          expect.objectContaining({ gigDraft: expectedDraft }),
        ),
      );
    },
  );

  it('should clear range validation errors when multiple days are disabled', async () => {
    const candidate = createReviewingGigCandidate();
    candidate.gigDraft.date = '2026-09-20';
    renderForm(candidate);

    fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
    fireEvent.change(screen.getByLabelText('End Date:'), { target: { value: '2026-09-19' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('End Date must be on or after Date.')).toBeVisible();
    expect(updateGigCandidateGigDraftMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));

    await waitFor(() =>
      expect(screen.queryByText('End Date must be on or after Date.')).not.toBeInTheDocument(),
    );
  });

  it('should exclude already selected venues when adding another venue', async () => {
    renderForm(createReviewingGigCandidate());

    await selectOption(/Venue:/, 'Sala Apolo');
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));

    expect(screen.queryByRole('option', { name: 'Sala Apolo' })).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('option', { name: 'Razzmatazz' }));
    expect(screen.getByRole('button', { name: 'Add another venue' })).toBeEnabled();
  });

  it('should save only the remaining venue when the first row is removed', async () => {
    const candidate = createReviewingGigCandidate();
    candidate.gigDraft.venueIds = [SALA_APOLO_VENUE_ID, RAZZMATAZZ_VENUE_ID];
    updateGigCandidateGigDraftMock.mockResolvedValueOnce({ ...candidate, version: 5 });
    renderForm(candidate);
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Venue 2' })).toHaveTextContent('Razzmatazz'),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Remove venue 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(updateGigCandidateGigDraftMock).toHaveBeenCalledWith(
        expect.objectContaining({
          gigDraft: { ...candidate.gigDraft, venueIds: [RAZZMATAZZ_VENUE_ID] },
        }),
      ),
    );
  });

  it('should save only selected venues when an additional row is left empty', async () => {
    const candidate = createReviewingGigCandidate();
    updateGigCandidateGigDraftMock.mockResolvedValueOnce({ ...candidate, version: 5 });
    renderForm(candidate);

    await selectOption(/Venue:/, 'Sala Apolo');
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(updateGigCandidateGigDraftMock).toHaveBeenCalledWith(
        expect.objectContaining({
          gigDraft: { ...candidate.gigDraft, venueIds: [SALA_APOLO_VENUE_ID] },
        }),
      ),
    );
  });

  it('should dismiss an empty additional venue row when its remove button is clicked', async () => {
    renderForm(createReviewingGigCandidate());
    await selectOption(/Venue:/, 'Sala Apolo');
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Remove venue 2' }));

    expect(screen.queryByRole('combobox', { name: 'Venue 2' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent('Sala Apolo');
  });

  it.each(['Country', 'Locality'])(
    'should clear selected venues and unfinished rows when the %s changes',
    async (fieldName) => {
      renderForm(createReviewingGigCandidate());
      await selectOption(/Venue:/, 'Sala Apolo');
      fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));

      await selectOption(new RegExp(fieldName), fieldName === 'Country' ? 'Georgia' : 'Girona');

      expect(screen.queryByRole('combobox', { name: 'Venue 2' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Remove venue 1' })).not.toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent(
        fieldName === 'Country' ? 'Select a city or area first' : 'Select a venue',
      );
    },
  );

  it('should show a loading failure when venues cannot be loaded', async () => {
    fetchVenuesMock.mockRejectedValueOnce(new Error('Venue catalog unavailable'));

    renderForm(createReviewingGigCandidate());

    expect(await screen.findByText('Could not load venues.')).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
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

  it('should apply catalog identifiers returned by the lookup without matching hint text', async () => {
    lookupGigDetailsMock.mockResolvedValueOnce({
      gigDraft: {
        title: 'Looked-up Band',
        date: '2026-09-20',
        endDate: '2026-09-22',
        ticketsUrl: 'https://tickets.example/looked-up-band',
      },
      locationHint: {
        locality: 'A name absent from the local catalog',
        country: 'es',
        venue: 'A venue name absent from the local catalog',
      },
      locationMatch: {
        countryIso: 'ES',
        localityId: BARCELONA_LOCALITY_ID,
        venueId: SALA_APOLO_VENUE_ID,
      },
    });
    renderForm();

    fireEvent.change(screen.getByLabelText('Title:*'), { target: { value: 'Band' } });
    await selectOption(/Locality/, 'Barcelona');
    fireEvent.click(screen.getByRole('button', { name: 'Find info with AI' }));

    expect(await screen.findByDisplayValue('Looked-up Band')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Multi-day event' })).toBeChecked();
    expect(screen.getByLabelText('End Date:')).toHaveValue('2026-09-22');
    expect(screen.getByRole('combobox', { name: /Venue:/ })).toHaveTextContent('Sala Apolo');
    expect(screen.queryByText(/AI suggested location:/)).not.toBeInTheDocument();
    expect(lookupGigDetailsMock).toHaveBeenCalledWith({
      title: 'Band',
      location: 'Barcelona, Spain',
    });
    expect(createGigCandidateMock).not.toHaveBeenCalled();
  });

  it.each([
    { locality: 'Unknown locality', country: 'ES', venue: 'Sala Apolo' },
    { locality: 'Barcelona', country: 'ES', venue: 'Unknown venue' },
    { locality: 'Madrid', country: 'ES', venue: 'Sala Apolo' },
    { locality: 'Barcelona', country: '', venue: 'Sala Apolo' },
  ])(
    'should retain the lookup hint when the location is not fully matched: %j',
    async (locationHint) => {
      lookupGigDetailsMock.mockResolvedValueOnce({
        gigDraft: { title: 'Band', date: '2026-09-20', ticketsUrl: '' },
        locationHint,
        locationMatch: null,
      });
      renderForm();
      fireEvent.change(screen.getByLabelText('Title:*'), { target: { value: 'Band' } });
      await selectOption(/Locality/, 'Barcelona');

      fireEvent.click(screen.getByRole('button', { name: 'Find info with AI' }));

      const hintText = [locationHint.venue, locationHint.locality, locationHint.country]
        .filter(Boolean)
        .join(' · ');
      expect(await screen.findByText(`AI suggested location: ${hintText}`)).toBeVisible();
    },
  );

  it('should clear a previous lookup hint when a subsequent lookup matches the catalog', async () => {
    lookupGigDetailsMock
      .mockResolvedValueOnce({
        gigDraft: { title: 'Band', date: '2026-09-20', ticketsUrl: '' },
        locationHint: { locality: 'Barcelona', country: 'ES', venue: 'Unknown venue' },
        locationMatch: null,
      })
      .mockResolvedValueOnce({
        gigDraft: { title: 'Band', date: '2026-09-20', ticketsUrl: '' },
        locationHint: { locality: 'Barcelona', country: 'ES', venue: 'The Loft 4' },
        locationMatch: {
          countryIso: 'ES',
          localityId: BARCELONA_LOCALITY_ID,
          venueId: RAZZMATAZZ_VENUE_ID,
        },
      });
    renderForm();
    fireEvent.change(screen.getByLabelText('Title:*'), { target: { value: 'Band' } });
    await selectOption(/Locality/, 'Barcelona');
    fireEvent.click(screen.getByRole('button', { name: 'Find info with AI' }));
    expect(
      await screen.findByText('AI suggested location: Unknown venue · Barcelona · ES'),
    ).toBeVisible();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Find info with AI' })).toBeEnabled(),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Find info with AI' }));

    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Venue:/ })).toHaveTextContent('Razzmatazz'),
    );
    expect(screen.queryByText(/AI suggested location:/)).not.toBeInTheDocument();
  });

  it('should keep the hint and clear old Venues when only the lookup Locality is matched', async () => {
    lookupGigDetailsMock.mockResolvedValueOnce({
      gigDraft: { title: 'Band', date: '2026-09-20', ticketsUrl: '' },
      locationHint: { locality: 'Madrid', country: 'ES', venue: 'Unknown venue' },
      locationMatch: { countryIso: 'ES', localityId: 'madrid' },
    });
    renderForm(createReviewingGigCandidate());
    await selectOption(/Venue:/, 'Sala Apolo');

    fireEvent.click(screen.getByRole('button', { name: 'Find info with AI' }));

    expect(
      await screen.findByText('AI suggested location: Unknown venue · Madrid · ES'),
    ).toBeVisible();
    expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Madrid');
    expect(screen.getByRole('combobox', { name: /Venue:/ })).toHaveTextContent('Select a venue');
  });

  it('should preserve the hint when the server declines a match even if names exist locally', async () => {
    lookupGigDetailsMock.mockResolvedValueOnce({
      gigDraft: { title: 'Band', date: '2026-09-20', ticketsUrl: '' },
      locationHint: { locality: 'Barcelona', country: 'ES', venue: 'Sala Apolo' },
      locationMatch: null,
    });
    renderForm();
    fireEvent.change(screen.getByLabelText('Title:*'), { target: { value: 'Band' } });
    await selectOption(/Locality/, 'Barcelona');

    fireEvent.click(screen.getByRole('button', { name: 'Find info with AI' }));

    expect(
      await screen.findByText('AI suggested location: Sala Apolo · Barcelona · ES'),
    ).toBeVisible();
    expect(screen.getByRole('combobox', { name: /Venue:/ })).toHaveTextContent('Select a venue');
  });
});
