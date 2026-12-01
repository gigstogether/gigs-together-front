// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useForm } from 'react-hook-form';

import GigFormFields from '@/app/admin/gigs/_components/gig-form/GigFormFields';
import { defaultGigFormValues } from '@/app/admin/gigs/_lib/gig-form.shared';
import type { GigFormValues } from '@/app/admin/gigs/_lib/gig-form.shared';
import type { CommunityGeographyOption } from '@/lib/community/community-display-option';
import type {
  fetchAdminLocalities,
  fetchAdminVenues,
} from '@/app/admin/locations/_lib/admin-locations-api';
import { createQueryClientWrapper, createTestQueryClient } from '@/test/react-query-client';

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
}

function GigFormFieldsTestSubject(props: GigFormFieldsTestSubjectProps) {
  const { initialValues } = props;

  const form = useForm<GigFormValues>({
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
    <GigFormFields
      form={form}
      countries={[
        { iso: 'ES', name: 'Spain' },
        { iso: 'FR', name: 'France' },
        { iso: 'GE', name: 'Georgia' },
      ]}
      communityOptions={communityOptions}
      isSubmitting={false}
    />
  );
}

function renderFields(initialValues?: Partial<GigFormValues>) {
  const queryClient = createTestQueryClient();
  return render(<GigFormFieldsTestSubject initialValues={initialValues} />, {
    wrapper: createQueryClientWrapper(queryClient),
  });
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
    expect(screen.getByRole('combobox', { name: /Venues/ })).toHaveTextContent('Razzmatazz');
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
    expect(screen.getByRole('combobox', { name: /Venues/ })).toHaveTextContent('Razzmatazz');
  });

  it('should preserve the saved location when all Communities are cleared and another is selected', async () => {
    renderFields();

    await selectOption(/Communities/, 'Barcelona');
    await selectOption(/Communities/, 'Tbilisi');

    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Spain');
    expect(screen.getByRole('combobox', { name: /Locality/ })).toHaveTextContent('Barcelona');
    expect(screen.getByRole('combobox', { name: /Venues/ })).toHaveTextContent('Razzmatazz');
  });

  it('should preserve selected Venues when the primary Community changes', async () => {
    renderFields({ venueIds: [] });
    await selectOption(/Venues/, 'Razzmatazz');
    await selectOption(/Communities/, 'Tbilisi');
    await selectOption(/Communities/, 'Barcelona');
    expect(screen.getByRole('combobox', { name: /Venues/ })).toHaveTextContent('Razzmatazz');
    expect(screen.getByRole('combobox', { name: /Country/ })).toHaveTextContent('Spain');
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
        id: RAZZMATAZZ_VENUE_ID,
        localityId: BARCELONA_LOCALITY_ID,
        name: 'Razzmatazz',
        aliases: [],
        isActive: true,
      },
    ]);
  });

  it('should display catalog assignments', async () => {
    renderFields();

    expect(screen.getByRole('combobox', { name: 'Communities:' })).toHaveTextContent('Barcelona');
    expect(screen.getByRole('combobox', { name: 'Country:' })).toHaveTextContent('Spain');
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: 'Locality:' })).toHaveTextContent('Barcelona');
      expect(screen.getByRole('combobox', { name: 'Venues:' })).toHaveTextContent('Razzmatazz');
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
    expect(screen.getByLabelText('Venues:*')).toBeRequired();
    expect(screen.getByLabelText('Tickets URL:*')).toBeRequired();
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

  it('should stack date fields on mobile and align them horizontally on larger screens', () => {
    renderFields();

    const dateInput = screen.getByLabelText('Date:*');
    const dateField = dateInput.closest('[data-slot="field"]');
    const endDateField = screen.getByLabelText('End Date:').closest('[data-slot="field"]');

    expect(dateField?.parentElement).toBe(endDateField?.parentElement);
    expect(dateField?.parentElement).toHaveClass('grid-cols-1', 'sm:grid-cols-2');
    expect(dateInput.closest('[data-slot="date-input-frame"]')).toHaveClass(
      'h-9',
      'max-w-full',
      'overflow-hidden',
    );
  });
});
