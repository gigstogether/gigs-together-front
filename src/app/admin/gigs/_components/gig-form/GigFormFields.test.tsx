// @vitest-environment jsdom

import { zodResolver } from '@hookform/resolvers/zod';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useForm } from 'react-hook-form';

import GigFormFields from '@/app/admin/gigs/_components/gig-form/GigFormFields';
import { defaultGigFormValues, gigFormSchema } from '@/app/admin/gigs/_lib/gig-form.shared';
import type { GigFormValues } from '@/app/admin/gigs/_lib/gig-form.shared';
import type { CommunityGeographyOption } from '@/lib/community/community-display-option';
import type {
  fetchAdminLocalities,
  fetchAdminVenues,
} from '@/app/admin/locations/_lib/admin-locations-api';
import { createQueryClientWrapper, createTestQueryClient } from '@/test/react-query-client';
import { stubResizeObserver } from '@/test/moderator-telegram-session-mock';

const { fetchLocalitiesMock, fetchVenuesMock } = vi.hoisted(() => ({
  fetchLocalitiesMock: vi.fn<typeof fetchAdminLocalities>(),
  fetchVenuesMock: vi.fn<typeof fetchAdminVenues>(),
}));

vi.mock('@/app/admin/locations/_lib/admin-locations-api', () => ({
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
  const select = screen.getByRole('combobox', { name: selectName });
  await waitFor(() => expect(select).not.toBeDisabled());
  fireEvent.click(select);
  fireEvent.click(await screen.findByRole('option', { name: optionName }));
  const search = screen.queryByRole('textbox', { name: /Search/ });
  if (search !== null) fireEvent.keyDown(search, { key: 'Escape' });
}

describe('GigFormFields', () => {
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

  it('should omit the saved end date when multiple days are disabled before saving', async () => {
    renderFields({ ...validValues, endDate: '2026-09-22' });
    const toggle = screen.getByRole('switch', { name: 'Multi-day event' });

    fireEvent.click(toggle);
    fireEvent.click(toggle);
    expect(screen.getByLabelText('End Date:')).toHaveValue('');
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(submitMock).toHaveBeenCalledWith(
        expect.objectContaining({ date: '2026-09-20', endDate: undefined }),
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
    fireEvent.click(screen.getByRole('combobox', { name: 'Venue 2' }));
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
        aliases: [],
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
