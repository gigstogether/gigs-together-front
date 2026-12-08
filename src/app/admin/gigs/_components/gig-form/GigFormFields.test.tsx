// @vitest-environment jsdom

import { zodResolver } from '@hookform/resolvers/zod';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useForm } from 'react-hook-form';

import GigFormFields from '@/app/admin/gigs/_components/gig-form/GigFormFields';
import { defaultGigFormValues, gigFormSchema } from '@/app/admin/gigs/_lib/gig-form.shared';
import type { GigFormValues } from '@/app/admin/gigs/_lib/gig-form.shared';
import type { CommunityGeographyOption } from '@/lib/community/community-display-option';
import type {
  AdminLocality,
  AdminVenue,
  createAdminLocality,
  createAdminVenue,
  fetchAdminLocalities,
  fetchAdminVenues,
} from '@/app/admin/locations/_lib/admin-locations-api';
import { createQueryClientWrapper, createTestQueryClient } from '@/test/react-query-client';
import { stubResizeObserver } from '@/test/moderator-telegram-session-mock';
import { ApiError } from '@/lib/api-errors';

const { createLocalityMock, createVenueMock, fetchLocalitiesMock, fetchVenuesMock } = vi.hoisted(
  () => ({
    createLocalityMock: vi.fn<typeof createAdminLocality>(),
    createVenueMock: vi.fn<typeof createAdminVenue>(),
    fetchLocalitiesMock: vi.fn<typeof fetchAdminLocalities>(),
    fetchVenuesMock: vi.fn<typeof fetchAdminVenues>(),
  }),
);

vi.mock('@/app/admin/locations/_lib/admin-locations-api', () => ({
  createAdminLocality: createLocalityMock,
  createAdminVenue: createVenueMock,
  fetchAdminLocalities: fetchLocalitiesMock,
  fetchAdminVenues: fetchVenuesMock,
}));

const BARCELONA_LOCALITY_ID = '507f1f77bcf86cd799439011';
const RAZZMATAZZ_VENUE_ID = '507f1f77bcf86cd799439012';
const SALA_APOLO_VENUE_ID = '507f1f77bcf86cd799439013';
const submitMock = vi.fn<(values: GigFormValues) => void>();
const validValues: Partial<GigFormValues> = {
  title: 'Band',
  date: '2026-09-20',
  ticketsUrl: 'https://tickets.example/gig',
};

const communityOptions: CommunityGeographyOption[] = [
  {
    value: 'community-id',
    label: 'Barcelona',
    defaultLocality: {
      id: BARCELONA_LOCALITY_ID,
      countryIso: 'ES',
      name: 'Barcelona',
      timeZone: 'Europe/Madrid',
    },
    coverageLocalityIds: [BARCELONA_LOCALITY_ID],
  },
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

interface GigFormFieldsTestSubjectProps {
  initialValues?: Partial<GigFormValues>;
  isSubmitting?: boolean;
}

function GigFormFieldsTestSubject(props: GigFormFieldsTestSubjectProps) {
  const { initialValues, isSubmitting = false } = props;

  const form = useForm<GigFormValues>({
    resolver: zodResolver(gigFormSchema),
    defaultValues: {
      ...defaultGigFormValues,
      communityIds: ['community-id'],
      countryIso: 'ES',
      localityId: BARCELONA_LOCALITY_ID,
      venueIds: [RAZZMATAZZ_VENUE_ID],
      ...initialValues,
    },
  });

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) => submitMock(values))}
    >
      <GigFormFields
        form={form}
        countries={[
          { iso: 'ES', name: 'Spain' },
          { iso: 'FR', name: 'France' },
          { iso: 'GE', name: 'Georgia' },
        ]}
        communityOptions={communityOptions}
        isSubmitting={isSubmitting}
      />
      <button type="submit">Save</button>
    </form>
  );
}

function renderFields(initialValues?: Partial<GigFormValues>, isSubmitting = false) {
  const queryClient = createTestQueryClient();
  return render(
    <GigFormFieldsTestSubject
      initialValues={initialValues}
      isSubmitting={isSubmitting}
    />,
    {
      wrapper: createQueryClientWrapper(queryClient),
    },
  );
}

async function selectOption(selectName: RegExp, optionName: string): Promise<void> {
  const select = await screen.findByRole('combobox', { name: selectName });
  await waitFor(() => expect(select).not.toBeDisabled());
  if (select.getAttribute('aria-expanded') !== 'true') fireEvent.click(select);
  fireEvent.click(await screen.findByRole('option', { name: optionName }));
  const search = screen.queryByRole('textbox', { name: /Search/ });
  if (search !== null) fireEvent.keyDown(search, { key: 'Escape' });
}

const createdVenue: AdminVenue = {
  id: 'new-venue',
  localityId: BARCELONA_LOCALITY_ID,
  name: 'New Hall',
  aliases: [],
  isActive: true,
};

async function openVenueCreation(search: string): Promise<HTMLElement> {
  const trigger = screen.getByRole('combobox', { name: 'Venue:' });
  await waitFor(() => expect(trigger).toBeEnabled());
  fireEvent.click(trigger);
  fireEvent.change(screen.getByRole('textbox', { name: 'Search venues' }), {
    target: { value: search },
  });
  fireEvent.click(screen.getByRole('button', { name: /^New venue/ }));
  return screen.findByRole('dialog', { name: 'New venue' });
}

const createdLocality: AdminLocality = {
  id: 'new-locality',
  countryIso: 'ES',
  name: 'New City',
  qualifier: 'County',
  aliases: ['Nova'],
  timeZone: 'Europe/Madrid',
};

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

describe('GigFormFields', () => {
  it('should open locality creation when the selected country has no localities', async () => {
    fetchLocalitiesMock.mockResolvedValueOnce([]);
    renderFields({ localityId: '', venueIds: [] });

    const dialog = await openLocalityCreation('New City');

    expect(within(dialog).getByLabelText('Canonical name:*')).toHaveValue('New City');
    expect(within(dialog).getByRole('combobox', { name: 'Country:' })).toHaveTextContent('Spain');
  });

  it.each(['', 'Barce', '  New City  '])(
    'should prefill locality creation when the search is "%s"',
    async (search) => {
      renderFields(validValues);

      const dialog = await openLocalityCreation(search);

      expect(within(dialog).getByLabelText('Canonical name:*')).toHaveValue(search.trim());
      expect(within(dialog).getByRole('combobox', { name: 'Country:' })).toBeDisabled();
      expect(within(dialog).getByRole('combobox', { name: 'Country:' })).toHaveTextContent('Spain');
      await waitFor(() => expect(within(dialog).getByLabelText('Canonical name:*')).toHaveFocus());
      expect(within(dialog).getByText(/even if you do not save this gig/)).toBeVisible();
    },
  );

  it('should select a created locality and allow venue creation there without submitting the gig', async () => {
    createLocalityMock.mockResolvedValueOnce(createdLocality);
    createVenueMock.mockResolvedValueOnce({ ...createdVenue, localityId: createdLocality.id });
    renderFields(validValues);
    const dialog = await openLocalityCreation('New City');
    fireEvent.change(within(dialog).getByLabelText('Qualifier:'), {
      target: { value: ' County ' },
    });
    fireEvent.change(within(dialog).getByLabelText('Aliases:'), { target: { value: ' Nova ' } });
    selectMadridTimeZone(dialog);

    fireEvent.click(within(dialog).getByRole('button', { name: 'Create and select' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'New locality' })).not.toBeInTheDocument(),
    );
    expect(createLocalityMock).toHaveBeenCalledExactlyOnceWith({
      countryIso: 'ES',
      name: 'New City',
      qualifier: 'County',
      aliases: ['Nova'],
      timeZone: 'Europe/Madrid',
    });
    const localityTrigger = screen.getByRole('combobox', { name: 'Locality:' });
    expect(localityTrigger).toHaveTextContent('New City (County)');
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent('Select a venue');
    expect(screen.getByLabelText('Title:*')).toHaveValue('Band');
    expect(submitMock).not.toHaveBeenCalled();
    await waitFor(() => expect(localityTrigger).toHaveFocus());
    fireEvent.click(localityTrigger);
    expect(screen.getByRole('option', { name: 'Barcelona' })).toBeEnabled();
    expect(screen.getByRole('option', { name: 'New City (County)' })).toBeEnabled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search localities' }), {
      target: { value: 'Nova' },
    });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'New City (County)',
    ]);
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Search localities' }), {
      key: 'Escape',
    });
    await waitFor(() => expect(localityTrigger).toHaveFocus());

    const venueDialog = await openVenueCreation('New Hall');
    expect(within(venueDialog).getByRole('combobox', { name: 'Locality:' })).toHaveTextContent(
      'New City (County)',
    );
    fireEvent.click(within(venueDialog).getByRole('button', { name: 'Create and select' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'New venue' })).not.toBeInTheDocument(),
    );
    expect(createVenueMock).toHaveBeenCalledExactlyOnceWith({
      localityId: createdLocality.id,
      name: 'New Hall',
      aliases: [],
      isActive: true,
    });
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent('New Hall');
    expect(submitMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(submitMock).toHaveBeenCalledWith(
        expect.objectContaining({ localityId: createdLocality.id, venueIds: [createdVenue.id] }),
      ),
    );
  });

  it('should preserve the gig and restore focus when locality creation is cancelled', async () => {
    renderFields(validValues);
    const dialog = await openLocalityCreation('New City');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'New locality' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('combobox', { name: 'Locality:' })).toHaveTextContent('Barcelona');
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent('Razzmatazz');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Locality:' })).toHaveFocus());
    expect(createLocalityMock).not.toHaveBeenCalled();
    expect(submitMock).not.toHaveBeenCalled();
  });

  it.each([
    { status: 409, message: /already exists in this country/ },
    { status: 503, message: /Service unavailable/ },
  ])(
    'should retain the locality draft when creation fails with status $status',
    async ({ status, message }) => {
      createLocalityMock.mockRejectedValueOnce(new ApiError('Service unavailable', status));
      renderFields(validValues);
      const dialog = await openLocalityCreation('New City');
      fireEvent.change(within(dialog).getByLabelText('Qualifier:'), {
        target: { value: 'County' },
      });
      selectMadridTimeZone(dialog);

      fireEvent.click(within(dialog).getByRole('button', { name: 'Create and select' }));

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(message);
      expect(within(dialog).getByLabelText('Canonical name:*')).toHaveValue('New City');
      expect(within(dialog).getByLabelText('Qualifier:')).toHaveValue('County');
      expect(within(dialog).getByRole('combobox', { name: 'Time zone:' })).toHaveTextContent(
        'Europe/Madrid',
      );
      expect(submitMock).not.toHaveBeenCalled();
    },
  );

  it('should prevent duplicate submits and closing while locality creation is pending', async () => {
    let completeCreation: ((locality: AdminLocality) => void) | undefined;
    createLocalityMock.mockImplementationOnce(
      () =>
        new Promise<AdminLocality>((complete) => {
          completeCreation = complete;
        }),
    );
    renderFields(validValues);
    const dialog = await openLocalityCreation('New City');
    selectMadridTimeZone(dialog);
    const dialogForm = within(dialog)
      .getByRole('button', { name: 'Create and select' })
      .closest('form');
    if (dialogForm === null) throw new Error('The locality form must be mounted.');

    fireEvent.submit(dialogForm);
    fireEvent.submit(dialogForm);

    await waitFor(() => expect(createLocalityMock).toHaveBeenCalledOnce());
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(dialog).toBeVisible();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(within(dialog).getByLabelText('Canonical name:*')).toBeDisabled();
    act(() => {
      if (completeCreation === undefined) throw new Error('Locality creation must have started.');
      completeCreation(createdLocality);
    });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'New locality' })).not.toBeInTheDocument(),
    );
    expect(submitMock).not.toHaveBeenCalled();
  });

  it('should open venue creation from another row when the only existing venue is selected', async () => {
    fetchVenuesMock.mockResolvedValueOnce([
      {
        id: RAZZMATAZZ_VENUE_ID,
        localityId: BARCELONA_LOCALITY_ID,
        name: 'Razzmatazz',
        aliases: [],
        isActive: true,
      },
    ]);
    renderFields(validValues);
    const addButton = await screen.findByRole('button', { name: 'Add another venue' });
    await waitFor(() => expect(addButton).toBeEnabled());

    fireEvent.click(addButton);
    fireEvent.change(screen.getByRole('textbox', { name: 'Search venues' }), {
      target: { value: 'New Hall' },
    });
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent('Razzmatazz');
    fireEvent.click(screen.getByRole('button', { name: 'New venue "New Hall"' }));

    const dialog = await screen.findByRole('dialog', { name: 'New venue' });
    expect(within(dialog).getByLabelText('Canonical name:*')).toHaveValue('New Hall');
  });

  it('should find a venue by its alias when filtering the catalog', async () => {
    renderFields({ venueIds: [] });
    const trigger = screen.getByRole('combobox', { name: 'Venue:' });
    await waitFor(() => expect(trigger).toBeEnabled());
    fireEvent.click(trigger);

    fireEvent.change(screen.getByRole('textbox', { name: 'Search venues' }), {
      target: { value: '4' },
    });

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Razzmatazz',
    ]);
    fireEvent.click(screen.getByRole('option', { name: 'Razzmatazz' }));
    expect(trigger).toHaveTextContent('Razzmatazz');
  });

  it.each(['', 'Razz', '  New Hall  '])(
    'should prefill venue creation when the search is "%s"',
    async (search) => {
      renderFields(validValues);

      const dialog = await openVenueCreation(search);

      expect(within(dialog).getByLabelText('Canonical name:*')).toHaveValue(search.trim());
      await waitFor(() => expect(within(dialog).getByLabelText('Canonical name:*')).toHaveFocus());
      expect(within(dialog).getByRole('combobox', { name: 'Locality:' })).toBeDisabled();
      expect(within(dialog).getByRole('combobox', { name: 'Locality:' })).toHaveTextContent(
        'Barcelona',
      );
      expect(within(dialog).queryByRole('switch')).not.toBeInTheDocument();
      expect(within(dialog).getByText(/even if you do not save this gig/)).toBeVisible();
    },
  );

  it('should append the created venue without submitting or clearing the gig', async () => {
    createVenueMock.mockResolvedValueOnce({ ...createdVenue, aliases: ['Hall'] });
    renderFields(validValues);
    const dialog = await openVenueCreation('New Hall');
    fireEvent.change(within(dialog).getByLabelText('Aliases:'), { target: { value: ' Hall ' } });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Create and select' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'New venue' })).not.toBeInTheDocument(),
    );
    expect(createVenueMock).toHaveBeenCalledExactlyOnceWith({
      localityId: BARCELONA_LOCALITY_ID,
      name: 'New Hall',
      aliases: ['Hall'],
      isActive: true,
    });
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent('Razzmatazz');
    expect(screen.getByRole('combobox', { name: 'Venue 2' })).toHaveTextContent('New Hall');
    expect(screen.getByLabelText('Title:*')).toHaveValue('Band');
    expect(submitMock).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveFocus());

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(submitMock).toHaveBeenCalledWith(
        expect.objectContaining({ venueIds: [RAZZMATAZZ_VENUE_ID, createdVenue.id] }),
      ),
    );
  });

  it.each([
    { status: 409, message: /already exists in this locality/ },
    { status: 503, message: /Service unavailable/ },
  ])(
    'should retain the venue draft when creation fails with status $status',
    async ({ status, message }) => {
      createVenueMock.mockRejectedValueOnce(new ApiError('Service unavailable', status));
      renderFields(validValues);
      const dialog = await openVenueCreation('New Hall');
      fireEvent.change(within(dialog).getByLabelText('Aliases:'), { target: { value: 'Hall' } });

      fireEvent.click(within(dialog).getByRole('button', { name: 'Create and select' }));

      expect(await within(dialog).findByText(message)).toBeVisible();
      expect(within(dialog).getByLabelText('Canonical name:*')).toHaveValue('New Hall');
      expect(within(dialog).getByLabelText('Aliases:')).toHaveValue('Hall');
      expect(within(dialog).getByRole('button', { name: 'Create and select' })).toBeEnabled();
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent('Razzmatazz');
      expect(screen.queryByRole('combobox', { name: 'Venue 2' })).not.toBeInTheDocument();
    },
  );

  it('should prevent another request or dismissal while venue creation is pending', async () => {
    let completeCreation: ((venue: AdminVenue) => void) | undefined;
    const response = new Promise<AdminVenue>((fulfill) => {
      completeCreation = fulfill;
    });
    createVenueMock.mockReturnValueOnce(response);
    renderFields(validValues);
    const dialog = await openVenueCreation('New Hall');
    const submit = within(dialog).getByRole('button', { name: 'Create and select' });
    const venueForm = submit.closest('form');
    if (venueForm === null) throw new Error('The venue form must exist');

    fireEvent.submit(venueForm);
    fireEvent.submit(venueForm);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));

    await waitFor(() => expect(submit).toBeDisabled());
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(createVenueMock).toHaveBeenCalledTimes(1);
    await act(async () => {
      if (completeCreation === undefined) throw new Error('Venue creation must have started');
      completeCreation(createdVenue);
      await response;
    });
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
  });

  it('should preserve the gig and restore focus when venue creation is cancelled', async () => {
    renderFields(validValues);
    const trigger = screen.getByRole('combobox', { name: 'Venue:' });
    const dialog = await openVenueCreation('New Hall');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(createVenueMock).not.toHaveBeenCalled();
    expect(trigger).toHaveTextContent('Razzmatazz');
    expect(screen.getByLabelText('Title:*')).toHaveValue('Band');
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('should reject duplicate aliases before creating a venue', async () => {
    renderFields(validValues);
    const dialog = await openVenueCreation('New Hall');

    fireEvent.change(within(dialog).getByLabelText('Aliases:'), {
      target: { value: 'Hall, hall' },
    });

    expect(within(dialog).getByText('Aliases must be unique.')).toBeVisible();
    expect(within(dialog).getByRole('button', { name: 'Create and select' })).toBeDisabled();
    expect(createVenueMock).not.toHaveBeenCalled();
  });

  it('should disable every editable field while saving and enable them again afterwards', async () => {
    const initialValues = { ...validValues, endDate: '2026-09-21' };
    const { rerender } = renderFields(initialValues, true);
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Venue:/ })).toHaveTextContent('Razzmatazz'),
    );

    expect(screen.getByLabelText('Title:*')).toBeDisabled();
    expect(screen.getByLabelText('Date:*')).toBeDisabled();
    expect(screen.getByLabelText('End Date:')).toBeDisabled();
    expect(screen.getByLabelText('Tickets URL:*')).toBeDisabled();
    expect(screen.getByRole('switch', { name: 'Multi-day event' })).toBeDisabled();
    for (const select of screen.getAllByRole('combobox')) expect(select).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Clear Date' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear End Date' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove venue 1' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add another venue' })).toBeDisabled();

    rerender(
      <GigFormFieldsTestSubject
        initialValues={initialValues}
        isSubmitting={false}
      />,
    );

    expect(screen.getByLabelText('Title:*')).toBeEnabled();
    expect(screen.getByLabelText('Date:*')).toBeEnabled();
    expect(screen.getByLabelText('End Date:')).toBeEnabled();
    expect(screen.getByLabelText('Tickets URL:*')).toBeEnabled();
    expect(screen.getByRole('switch', { name: 'Multi-day event' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Clear Date' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Clear End Date' })).toBeEnabled();
    for (const select of screen.getAllByRole('combobox')) expect(select).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Remove venue 1' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Add another venue' })).toBeEnabled();
    expect(screen.getByLabelText('Title:*')).toHaveValue('Band');
    expect(screen.getByLabelText('End Date:')).toHaveValue('2026-09-21');
  });

  it('should hide the end date when the saved gig has no end date', () => {
    renderFields({ endDate: '' });

    expect(screen.getByRole('switch', { name: 'Multi-day event' })).not.toBeChecked();
    expect(screen.queryByLabelText('End Date:')).not.toBeInTheDocument();
  });

  it('should submit an empty end date when multiple days are disabled before saving', async () => {
    renderFields({ ...validValues, endDate: '2026-09-22' });
    const toggle = screen.getByRole('switch', { name: 'Multi-day event' });

    fireEvent.click(toggle);
    fireEvent.click(toggle);
    expect(screen.getByLabelText('End Date:')).toHaveValue('');
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(submitMock).toHaveBeenCalledWith(
        expect.objectContaining({ date: '2026-09-20', endDate: '' }),
      ),
    );
  });

  it('should leave an untouched date without errors when multiple days are toggled repeatedly', async () => {
    renderFields();
    const toggle = screen.getByRole('switch', { name: 'Multi-day event' });

    for (const isEnabled of [true, false, true, false]) {
      await act(() => {
        fireEvent.click(toggle);
      });

      expect(toggle).toHaveAttribute('aria-checked', String(isEnabled));
      expect(screen.queryByText('Date must be in YYYY-MM-DD format.')).not.toBeInTheDocument();
    }
  });

  it.each<'date' | 'venueIds' | 'ticketsUrl'>(['date', 'venueIds', 'ticketsUrl'])(
    'should reject saving when the required %s field is empty',
    async (fieldName) => {
      const values = { ...validValues };
      if (fieldName === 'venueIds') values.venueIds = [];
      else values[fieldName] = '';
      renderFields(values);

      fireEvent.click(screen.getByRole('button', { name: 'Save' }));

      expect(await screen.findByRole('alert')).toBeVisible();
      expect(submitMock).not.toHaveBeenCalled();
    },
  );

  it('should save separate venue selections without offering the already selected venue again', async () => {
    renderFields(validValues);
    fireEvent.click(await screen.findByRole('button', { name: 'Add another venue' }));
    expect(screen.queryByRole('option', { name: 'Razzmatazz' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('option', { name: 'Sala Apolo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(submitMock).toHaveBeenCalledWith(
        expect.objectContaining({ venueIds: [RAZZMATAZZ_VENUE_ID, SALA_APOLO_VENUE_ID] }),
      ),
    );
  });

  it('should reset the unfinished venue row when the locality changes', async () => {
    renderFields();
    fireEvent.click(await screen.findByRole('button', { name: 'Add another venue' }));

    await selectOption(/Locality/, 'Girona');

    expect(screen.queryByRole('combobox', { name: 'Venue 2' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent('Select a venue');
    expect(screen.queryByRole('button', { name: 'Remove venue 1' })).not.toBeInTheDocument();
  });

  it('should disable dates and the multi-day toggle when the gig is being saved', () => {
    renderFields({ ...validValues, endDate: '2026-09-22' }, true);

    expect(screen.getByRole('switch', { name: 'Multi-day event' })).toBeDisabled();
    expect(screen.getByLabelText('Date:*')).toBeDisabled();
    expect(screen.getByLabelText('End Date:')).toBeDisabled();
  });

  it('should disable venue changes when the gig is being saved', async () => {
    renderFields({ ...validValues, endDate: '2026-09-22' }, true);

    expect(await screen.findByRole('button', { name: 'Add another venue' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remove venue 1' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toBeDisabled();
  });

  it('should combine coverage when another Community is selected', async () => {
    renderFields({ venueIds: [] });
    await selectOption(/Communities/, 'Madrid');
    expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Barcelona');
    await selectOption(/Locality/, 'Barcelona');
    fireEvent.click(screen.getByRole('combobox', { name: /Locality/ }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Barcelona',
      'Girona',
      'Madrid',
      'Alicante',
    ]);
  });

  it('should preserve the saved location and Venues when the first Community changes', async () => {
    renderFields();
    fireEvent.change(screen.getByLabelText('Title:*'), { target: { value: 'Band' } });

    await selectOption(/Communities/, 'Tbilisi');
    await selectOption(/Communities/, 'Barcelona');

    expect(screen.getByRole('combobox', { name: /Communities/ })).toHaveTextContent('Tbilisi');
    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Spain');
    expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Barcelona');
    expect(screen.getByRole('combobox', { name: /Venue:/ })).toHaveTextContent('Razzmatazz');
    expect(screen.getByLabelText('Title:*')).toHaveValue('Band');
  });

  it('should preserve an edited locality when the primary Community changes', async () => {
    renderFields({ venueIds: [] });
    await selectOption(/Locality/, 'Girona');
    await selectOption(/Communities/, 'Tbilisi');
    await selectOption(/Communities/, 'Barcelona');
    expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Girona');
    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Spain');
  });

  it('should update coverage ordering when the first Community is removed', async () => {
    renderFields({ communityIds: ['community-id', 'madrid-community'] });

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
    expect(screen.getByRole('combobox', { name: /Venue:/ })).toHaveTextContent('Razzmatazz');
  });

  it('should preserve the saved location when all Communities are cleared and another is selected', async () => {
    renderFields();

    await selectOption(/Communities/, 'Barcelona');
    await selectOption(/Communities/, 'Tbilisi');

    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Spain');
    expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Barcelona');
    expect(screen.getByRole('combobox', { name: /Venue:/ })).toHaveTextContent('Razzmatazz');
  });

  it('should preserve selected Venues when the primary Community changes', async () => {
    renderFields({ venueIds: [] });
    await selectOption(/Venue:/, 'Razzmatazz');
    await selectOption(/Communities/, 'Tbilisi');
    await selectOption(/Communities/, 'Barcelona');
    expect(screen.getByRole('combobox', { name: /Venue:/ })).toHaveTextContent('Razzmatazz');
    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Spain');
  });

  beforeEach(() => {
    vi.clearAllMocks();
    createLocalityMock.mockReset();
    createVenueMock.mockReset();
    stubResizeObserver();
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
        id: RAZZMATAZZ_VENUE_ID,
        localityId: BARCELONA_LOCALITY_ID,
        name: 'Razzmatazz',
        aliases: ['The Loft 4'],
        isActive: true,
      },
      {
        id: SALA_APOLO_VENUE_ID,
        localityId: BARCELONA_LOCALITY_ID,
        name: 'Sala Apolo',
        aliases: [],
        isActive: true,
      },
    ]);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should display catalog assignments', async () => {
    renderFields();

    expect(screen.getByRole('combobox', { name: 'Communities:' })).toHaveTextContent('Barcelona');
    expect(screen.getByRole('combobox', { name: 'Country:' })).toHaveTextContent('Spain');
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: 'Locality:' })).toHaveTextContent('Barcelona');
      expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent('Razzmatazz');
    });
  });

  it('should limit the title input to 300 characters', () => {
    renderFields();

    expect(screen.getByLabelText('Title:*')).toHaveAttribute('maxlength', '300');
  });

  it('should mark complete Gig fields as required', () => {
    renderFields();

    expect(screen.getByLabelText('Title:*')).toBeRequired();
    expect(screen.getByLabelText('Communities:*')).toBeRequired();
    expect(screen.getByLabelText('Country:*')).toBeRequired();
    expect(screen.getByLabelText('Locality:*')).toBeRequired();
    expect(screen.getByLabelText('Date:*')).toBeRequired();
    expect(screen.getByLabelText('Venue:*')).toBeRequired();
    expect(screen.getByLabelText('Tickets URL:*')).toBeRequired();
    fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
    expect(screen.getByLabelText('End Date:')).not.toBeRequired();
  });

  it('should search countries', () => {
    renderFields();

    const countrySelect = screen.getByRole('combobox', { name: 'Country:' });
    fireEvent.click(countrySelect);
    fireEvent.change(screen.getByRole('textbox', { name: 'Search countries' }), {
      target: { value: 'France' },
    });

    expect(screen.queryByRole('option', { name: 'Spain' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: 'France' }));
    expect(countrySelect).toHaveTextContent('France');
  });

  it('should align both dates horizontally when the saved gig has an end date', () => {
    renderFields({ date: '2026-09-20', endDate: '2026-09-22' });

    const dateInput = screen.getByLabelText('Date:*');
    const dateField = dateInput.closest('[data-slot="field"]');
    const endDateField = screen.getByLabelText('End Date:').closest('[data-slot="field"]');

    expect(dateField?.parentElement).toBe(endDateField?.parentElement);
    expect(screen.getByRole('switch', { name: 'Multi-day event' })).toBeChecked();
    expect(dateInput).toHaveValue('2026-09-20');
    expect(screen.getByLabelText('End Date:')).toHaveValue('2026-09-22');
    expect(dateField?.parentElement).toHaveClass('grid-cols-2');
    expect(dateInput.closest('[data-slot="date-input-frame"]')).toHaveClass(
      'h-9',
      'max-w-full',
      'overflow-hidden',
    );
  });
});
