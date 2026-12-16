// @vitest-environment jsdom

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import SuggestGigForm from './SuggestGigForm';
import { createQueryClientWrapper, createTestQueryClient } from '@/test/react-query-client';
import { stubResizeObserver } from '@/test/moderator-telegram-session-mock';
import { ApiNetworkError } from '@/lib/api-errors';

const { apiPublicRequestMock, createGigCandidateMock } = vi.hoisted(() => ({
  apiPublicRequestMock: vi.fn(),
  createGigCandidateMock: vi.fn(),
}));

vi.mock('@/lib/api-public', () => ({
  apiPublicRequest: apiPublicRequestMock,
}));

vi.mock('../_lib/gig-candidate-api', () => ({
  createGigCandidate: createGigCandidateMock,
}));

const BARCELONA = {
  id: 'locality-id',
  countryIso: 'ES',
  name: 'Barcelona',
  qualifier: 'Catalonia',
  timeZone: 'Europe/Madrid',
};
const MADRID = {
  id: 'madrid-locality',
  countryIso: 'ES',
  name: 'Madrid',
  timeZone: 'Europe/Madrid',
};
const COMMUNITY_OPTIONS = [
  {
    value: 'barcelona',
    label: 'Barcelona',
    defaultLocality: BARCELONA,
    coverageLocalityIds: ['locality-id'],
  },
  {
    value: 'madrid',
    label: 'Madrid',
    defaultLocality: MADRID,
    coverageLocalityIds: ['madrid-locality'],
  },
];

function renderForm(communityOptions = COMMUNITY_OPTIONS) {
  const result = render(
    <SuggestGigForm
      initialCommunityId="barcelona"
      communityOptions={communityOptions}
      countries={[
        { iso: 'ES', name: 'Spain' },
        { iso: 'FR', name: 'France' },
      ]}
    />,
    { wrapper: createQueryClientWrapper(createTestQueryClient()) },
  );
  return result;
}

async function fillRequiredFields(): Promise<void> {
  fireEvent.change(screen.getByLabelText('Title:*'), { target: { value: 'Muse' } });
  const localitySelect = screen.getByRole('combobox', { name: 'City / area:' });
  await waitFor(() => expect(localitySelect).toBeEnabled());
  fireEvent.click(localitySelect);
  fireEvent.click(screen.getByRole('option', { name: 'Barcelona (Catalonia)' }));
}

async function selectFirstVenue(): Promise<void> {
  await fillRequiredFields();
  fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
  const venueSelect = screen.getByRole('combobox', { name: 'Venue:' });
  await waitFor(() => expect(venueSelect).toBeEnabled());
  fireEvent.click(venueSelect);
  fireEvent.click(await screen.findByRole('option', { name: 'Razzmatazz' }));
}

describe('SuggestGigForm', () => {
  it('should focus a new venue row when another venue is added', async () => {
    renderForm();
    await selectFirstVenue();

    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));

    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Venue 2' })).toHaveFocus());
  });

  it('should follow Community defaults when only an empty venue row remains', async () => {
    renderForm();
    await selectFirstVenue();
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove venue 1' }));

    fireEvent.click(screen.getByRole('combobox', { name: 'Community' }));
    fireEvent.click(screen.getByRole('option', { name: 'Madrid community' }));

    expect(screen.getByRole('combobox', { name: 'City / area:' })).toHaveTextContent('Madrid');
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveValue('');
    expect(screen.queryByRole('combobox', { name: 'Venue 2' })).not.toBeInTheDocument();
  });

  it('should show a duplicate error beside a venue when custom names repeat', async () => {
    renderForm();
    await fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Venue:' }), {
      target: { value: 'Sala Nueva' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Venue 2' }), {
      target: { value: 'sala nueva' },
    });

    fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));

    expect(await screen.findByText('Venues must not contain duplicates.')).toBeVisible();
    expect(createGigCandidateMock).not.toHaveBeenCalled();
  });

  it('should clear duplicate venue errors when another row is corrected', async () => {
    renderForm();
    await fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    const firstInput = screen.getByRole('combobox', { name: 'Venue:' });
    fireEvent.change(firstInput, { target: { value: 'Sala Nueva' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Venue 2' }), {
      target: { value: 'sala nueva' },
    });
    fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));
    await screen.findByText('Venues must not contain duplicates.');

    fireEvent.change(firstInput, { target: { value: 'Different Hall' } });

    await waitFor(() =>
      expect(screen.queryByText('Venues must not contain duplicates.')).not.toBeInTheDocument(),
    );
  });

  it('should submit no venues when the last selected venue is removed', async () => {
    renderForm();
    await selectFirstVenue();

    fireEvent.click(screen.getByRole('button', { name: 'Remove venue 1' }));

    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Remove venue 1' })).not.toBeInTheDocument();
    fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));
    await waitFor(() =>
      expect(createGigCandidateMock).toHaveBeenCalledWith({
        gig: { communityId: 'barcelona', localityId: 'locality-id', title: 'Muse' },
        poster: { mode: 'url', file: null, url: '' },
      }),
    );
  });

  it('should preserve the remaining input when an earlier custom venue row is removed', async () => {
    renderForm();
    await fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Venue:' }), {
      target: { value: 'First Hall' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));
    const secondInput = screen.getByRole('combobox', { name: 'Venue 2' });
    fireEvent.change(secondInput, { target: { value: 'Second Hall' } });

    fireEvent.click(screen.getByRole('button', { name: 'Remove venue 1' }));

    expect(screen.getByRole('combobox', { name: 'Venue:' })).toBe(secondInput);
    expect(secondInput).toHaveValue('Second Hall');
    fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));
    await waitFor(() =>
      expect(createGigCandidateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          gig: expect.objectContaining({ suggestedVenueNames: ['Second Hall'] }),
        }),
      ),
    );
  });

  it('should submit custom venue text when the field is still focused', async () => {
    renderForm();
    await fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    const input = screen.getByRole('combobox', { name: 'Venue:' });
    fireEvent.change(input, { target: { value: ' Sala Nueva ' } });

    fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));

    await waitFor(() =>
      expect(createGigCandidateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          gig: {
            communityId: 'barcelona',
            localityId: 'locality-id',
            title: 'Muse',
            suggestedVenueNames: ['Sala Nueva'],
          },
        }),
      ),
    );
  });

  it('should submit IDs and suggested names separately when venues are mixed', async () => {
    renderForm();
    await selectFirstVenue();
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Venue 2' }), {
      target: { value: 'Sala Nueva' },
    });

    fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));

    await waitFor(() =>
      expect(createGigCandidateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          gig: {
            communityId: 'barcelona',
            localityId: 'locality-id',
            title: 'Muse',
            venueIds: ['venue-id-1'],
            suggestedVenueNames: ['Sala Nueva'],
          },
        }),
      ),
    );
  });

  it('should discard the selected ID when an existing venue name is edited', async () => {
    renderForm();
    await selectFirstVenue();
    fireEvent.change(screen.getByRole('combobox', { name: 'Venue:' }), {
      target: { value: 'Different Hall' },
    });

    fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));

    await waitFor(() =>
      expect(createGigCandidateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          gig: {
            communityId: 'barcelona',
            localityId: 'locality-id',
            title: 'Muse',
            suggestedVenueNames: ['Different Hall'],
          },
        }),
      ),
    );
  });

  it('should allow custom names when the venue catalog cannot be loaded', async () => {
    apiPublicRequestMock.mockImplementation((endpoint: string) =>
      endpoint.startsWith('/v1/venues')
        ? Promise.reject(new Error('Unavailable'))
        : Promise.resolve({ localities: [BARCELONA] }),
    );
    renderForm();
    await fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    const input = screen.getByRole('combobox', { name: 'Venue:' });
    fireEvent.change(input, { target: { value: 'Sala Nueva' } });

    fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));

    await waitFor(() =>
      expect(createGigCandidateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          gig: expect.objectContaining({ suggestedVenueNames: ['Sala Nueva'] }),
        }),
      ),
    );
  });

  it('should find a venue by its alias when filtering the public catalog', async () => {
    renderForm();
    await fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    const trigger = screen.getByRole('combobox', { name: 'Venue:' });
    await waitFor(() => expect(trigger).toBeEnabled());
    fireEvent.click(trigger);

    fireEvent.change(screen.getByRole('combobox', { name: 'Venue:' }), {
      target: { value: '4' },
    });

    await screen.findByRole('option', { name: 'Razzmatazz' });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Razzmatazz',
    ]);
    fireEvent.click(await screen.findByRole('option', { name: 'Razzmatazz' }));
    expect(trigger).toHaveValue('Razzmatazz');
  });

  it('should keep the submit action visible outside the scrolling content when the form is rendered', () => {
    renderForm();
    const form = screen.getByRole('form', { name: 'Suggest a gig' });
    const button = screen.getByRole('button', { name: 'Submit suggestion' });
    const scrollArea = screen.getByLabelText('Title:*').closest('[data-slot="gig-form-scroll"]');

    expect(scrollArea).toHaveClass('min-h-0', 'overflow-y-auto', 'overscroll-contain');
    expect(scrollArea?.parentElement).toBe(form);
    expect(scrollArea).not.toContainElement(button);
    expect(button.parentElement).toHaveClass('shrink-0', 'border-t');
    expect(button.parentElement?.parentElement).toBe(form);
    expect(form.parentElement).toHaveClass(
      'min-h-0',
      'max-h-full',
      'border-0',
      'shadow-none',
      'rounded-none',
      'sm:rounded-xl',
      'sm:shadow',
    );
  });

  beforeEach(() => {
    stubResizeObserver();
    createGigCandidateMock.mockReset().mockResolvedValue({ id: 'candidate-id' });
    apiPublicRequestMock.mockReset();
    apiPublicRequestMock.mockImplementation((endpoint: string) => {
      if (endpoint === '/v1/localities?countryIso=FR') {
        return Promise.resolve({ localities: [] });
      }
      if (endpoint === '/v1/localities?countryIso=ES') {
        return Promise.resolve({
          localities: [BARCELONA, MADRID],
        });
      }

      return Promise.resolve({
        locality: {
          id: 'locality-id',
          countryIso: 'ES',
          name: 'Barcelona',
          qualifier: 'Catalonia',
          timeZone: 'Europe/Madrid',
        },
        venues: [
          { id: 'venue-id-1', name: 'Razzmatazz', aliases: ['The Loft 4'] },
          { id: 'venue-id-2', name: 'Sala Apolo', aliases: [] },
        ],
      });
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should include the community suffix in the clickable label while retaining the selected ID', async () => {
    renderForm();
    const community = screen.getByRole('combobox', { name: 'Community' });
    expect(community).toHaveTextContent('Barcelona community');

    fireEvent.click(within(community).getByText('Barcelona community'));
    fireEvent.click(screen.getByRole('option', { name: 'Madrid community' }));
    expect(community).toHaveTextContent('Madrid community');
    fireEvent.change(screen.getByLabelText('Title:*'), { target: { value: 'Muse' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));

    await waitFor(() =>
      expect(createGigCandidateMock).toHaveBeenCalledWith({
        gig: { communityId: 'madrid', localityId: 'madrid-locality', title: 'Muse' },
        poster: { mode: 'url', file: null, url: '' },
      }),
    );
  });

  it('should initialize the community when an initial ID is provided', () => {
    render(
      <SuggestGigForm
        initialCommunityId="madrid"
        communityOptions={COMMUNITY_OPTIONS}
        countries={[]}
      />,
      { wrapper: createQueryClientWrapper(createTestQueryClient()) },
    );

    expect(screen.getByRole('combobox', { name: 'Community' })).toHaveTextContent('Madrid');
  });

  it('should display Country and Locality together as editable location text', async () => {
    renderForm();
    const location = screen.getByRole('group', { name: 'Gig location' });
    const country = within(location).getByRole('combobox', { name: 'Country:' });
    const locality = within(location).getByRole('combobox', { name: 'City / area:' });

    expect(country).toHaveTextContent('Spain');
    expect(locality).toHaveTextContent('Barcelona (Catalonia)');
    expect(within(location).getByText(',')).toBeVisible();
    expect(country).toHaveAttribute('title', 'Change country');
    expect(locality).toHaveAttribute('title', 'Change city or area');

    await waitFor(() => expect(locality).toBeEnabled());
    fireEvent.click(locality);
    fireEvent.click(screen.getByRole('option', { name: 'Madrid' }));
    expect(locality).toHaveTextContent('Madrid');

    fireEvent.click(country);
    fireEvent.click(screen.getByRole('option', { name: 'France' }));
    expect(country).toHaveTextContent('France');
    await waitFor(() => expect(locality).toHaveTextContent('Select a city or area'));
  });

  it('should show the Community default when the form is opened', () => {
    render(
      <SuggestGigForm
        initialCommunityId="barcelona"
        communityOptions={COMMUNITY_OPTIONS}
        countries={[{ iso: 'ES', name: 'Spain' }]}
      />,
      { wrapper: createQueryClientWrapper(createTestQueryClient()) },
    );

    expect(screen.getByRole('combobox', { name: 'Country:' })).toHaveTextContent('Spain');
    expect(screen.getByRole('combobox', { name: 'City / area:' })).toHaveTextContent(
      'Barcelona (Catalonia)',
    );
  });

  it('should preserve the selected location and Venues when the Community changes', async () => {
    renderForm();
    await selectFirstVenue();

    fireEvent.click(screen.getByRole('combobox', { name: 'Community' }));
    fireEvent.click(screen.getByRole('option', { name: 'Madrid community' }));

    expect(screen.getByRole('combobox', { name: 'Country:' })).toHaveTextContent('Spain');
    expect(screen.getByRole('combobox', { name: 'City / area:' })).toHaveTextContent(
      'Barcelona (Catalonia)',
    );
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveValue('Razzmatazz');
  });

  it('should follow successive Community defaults when only other fields or clicks have changed', async () => {
    renderForm();
    fireEvent.change(screen.getByLabelText('Title:*'), { target: { value: 'Muse' } });
    const localitySelect = screen.getByRole('combobox', { name: 'City / area:' });
    await waitFor(() => expect(localitySelect).toBeEnabled());
    fireEvent.focus(localitySelect);
    fireEvent.blur(localitySelect);
    fireEvent.click(localitySelect);
    fireEvent.click(screen.getByRole('option', { name: 'Barcelona (Catalonia)' }));
    fireEvent.click(screen.getByRole('combobox', { name: 'Country:' }));
    fireEvent.click(screen.getByRole('option', { name: 'Spain' }));

    fireEvent.click(screen.getByRole('combobox', { name: 'Community' }));
    fireEvent.click(screen.getByRole('option', { name: 'Madrid community' }));
    expect(localitySelect).toHaveTextContent('Madrid');
    fireEvent.click(screen.getByRole('combobox', { name: 'Community' }));
    fireEvent.click(screen.getByRole('option', { name: 'Barcelona community' }));

    expect(localitySelect).toHaveTextContent('Barcelona (Catalonia)');
    expect(screen.getByLabelText('Title:*')).toHaveValue('Muse');
  });

  it('should retain a manual Locality choice when the Community has another default', async () => {
    const girona = { id: 'girona', countryIso: 'ES', name: 'Girona', timeZone: 'Europe/Madrid' };
    apiPublicRequestMock.mockResolvedValue({ localities: [BARCELONA, MADRID, girona] });
    renderForm();
    const localitySelect = screen.getByRole('combobox', { name: 'City / area:' });
    await waitFor(() => expect(localitySelect).toBeEnabled());
    fireEvent.click(localitySelect);
    fireEvent.click(screen.getByRole('option', { name: 'Girona' }));

    fireEvent.click(screen.getByRole('combobox', { name: 'Community' }));
    fireEvent.click(screen.getByRole('option', { name: 'Madrid community' }));

    expect(localitySelect).toHaveTextContent('Girona');
  });

  it('should retain a manual Country choice when no new Locality has been selected', async () => {
    renderForm();
    fireEvent.click(screen.getByRole('combobox', { name: 'Country:' }));
    fireEvent.click(screen.getByRole('option', { name: 'France' }));
    const localitySelect = screen.getByRole('combobox', { name: 'City / area:' });
    await waitFor(() => expect(localitySelect).toBeEnabled());

    fireEvent.click(screen.getByRole('combobox', { name: 'Community' }));
    fireEvent.click(screen.getByRole('option', { name: 'Madrid community' }));

    expect(screen.getByRole('combobox', { name: 'Country:' })).toHaveTextContent('France');
    expect(localitySelect).toHaveTextContent('Select a city or area');
  });

  it('should preserve selected Venues when the current Country and Locality are selected again', async () => {
    renderForm();
    await selectFirstVenue();

    fireEvent.click(screen.getByRole('combobox', { name: 'Country:' }));
    fireEvent.click(screen.getByRole('option', { name: 'Spain' }));
    fireEvent.click(screen.getByRole('combobox', { name: 'City / area:' }));
    fireEvent.click(screen.getByRole('option', { name: 'Barcelona (Catalonia)' }));

    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveValue('Razzmatazz');
  });

  it('should use the latest automatic default as the baseline when a previous Locality is chosen manually', async () => {
    renderForm();
    const localitySelect = screen.getByRole('combobox', { name: 'City / area:' });
    await waitFor(() => expect(localitySelect).toBeEnabled());
    fireEvent.click(screen.getByRole('combobox', { name: 'Community' }));
    fireEvent.click(screen.getByRole('option', { name: 'Madrid community' }));
    fireEvent.click(localitySelect);
    fireEvent.click(screen.getByRole('option', { name: 'Barcelona (Catalonia)' }));

    fireEvent.click(screen.getByRole('combobox', { name: 'Community' }));
    fireEvent.click(screen.getByRole('option', { name: 'Barcelona community' }));
    fireEvent.click(screen.getByRole('combobox', { name: 'Community' }));
    fireEvent.click(screen.getByRole('option', { name: 'Madrid community' }));

    expect(localitySelect).toHaveTextContent('Barcelona (Catalonia)');
  });

  it('should resume automatic defaults when the Locality is returned to its baseline value', async () => {
    renderForm();
    const localitySelect = screen.getByRole('combobox', { name: 'City / area:' });
    await waitFor(() => expect(localitySelect).toBeEnabled());
    fireEvent.click(localitySelect);
    fireEvent.click(screen.getByRole('option', { name: 'Madrid' }));
    fireEvent.click(localitySelect);
    fireEvent.click(screen.getByRole('option', { name: 'Barcelona (Catalonia)' }));

    fireEvent.click(screen.getByRole('combobox', { name: 'Community' }));
    fireEvent.click(screen.getByRole('option', { name: 'Madrid community' }));

    expect(localitySelect).toHaveTextContent('Madrid');
  });

  it('should update Country and Locality when an unchanged form switches to a Community with a foreign default', async () => {
    const paris = { id: 'paris', countryIso: 'FR', name: 'Paris', timeZone: 'Europe/Paris' };
    apiPublicRequestMock.mockImplementation((endpoint: string) => {
      if (endpoint === '/v1/localities?countryIso=ES') {
        return Promise.resolve({ localities: [BARCELONA, MADRID] });
      }
      if (endpoint === '/v1/localities?countryIso=FR') {
        return Promise.resolve({ localities: [paris] });
      }
      throw new Error(`Unexpected endpoint: ${endpoint}`);
    });
    renderForm([
      COMMUNITY_OPTIONS[0],
      { ...COMMUNITY_OPTIONS[1], defaultLocality: paris, coverageLocalityIds: ['paris'] },
    ]);

    fireEvent.click(screen.getByRole('combobox', { name: 'Community' }));
    fireEvent.click(screen.getByRole('option', { name: 'Madrid community' }));

    expect(screen.getByRole('combobox', { name: 'Country:' })).toHaveTextContent('France');
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'City / area:' })).toBeEnabled(),
    );
    expect(screen.getByRole('combobox', { name: 'City / area:' })).toHaveTextContent('Paris');
  });

  it('should reorder searchable options without changing the selected place when Community coverage changes', async () => {
    const localities = ['Balaguer', 'Badalona', 'Barbera', 'Barcelona'].map((name) => ({
      id: name === 'Barcelona' ? 'locality-id' : name,
      countryIso: 'ES',
      name,
      timeZone: 'Europe/Madrid',
    }));
    apiPublicRequestMock.mockResolvedValue({ localities });
    renderForm([
      { ...COMMUNITY_OPTIONS[0], coverageLocalityIds: ['locality-id', 'Barbera', 'Balaguer'] },
      {
        ...COMMUNITY_OPTIONS[1],
        defaultLocality: localities[1],
        coverageLocalityIds: ['Badalona'],
      },
    ]);
    const localitySelect = screen.getByRole('combobox', { name: 'City / area:' });
    await waitFor(() => expect(localitySelect).toBeEnabled());
    fireEvent.click(localitySelect);
    fireEvent.change(screen.getByRole('textbox', { name: 'Search cities and areas' }), {
      target: { value: 'Ba' },
    });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Balaguer',
      'Barbera',
      'Barcelona',
      'Badalona',
    ]);
    fireEvent.click(screen.getByRole('option', { name: 'Badalona' }));

    fireEvent.click(screen.getByRole('combobox', { name: 'Community' }));
    fireEvent.click(screen.getByRole('option', { name: 'Madrid community' }));

    expect(localitySelect).toHaveTextContent('Badalona');
    fireEvent.click(localitySelect);
    fireEvent.change(screen.getByRole('textbox', { name: 'Search cities and areas' }), {
      target: { value: 'Ba' },
    });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Badalona',
      'Balaguer',
      'Barbera',
      'Barcelona',
    ]);
  });

  it('should preserve entered gig fields when the community changes in the header', () => {
    render(
      <SuggestGigForm
        initialCommunityId="barcelona"
        communityOptions={COMMUNITY_OPTIONS}
        countries={[]}
      />,
      { wrapper: createQueryClientWrapper(createTestQueryClient()) },
    );
    fireEvent.change(screen.getByLabelText('Title:*'), { target: { value: 'Muse' } });

    fireEvent.click(screen.getByRole('combobox', { name: 'Community' }));
    fireEvent.click(screen.getByRole('option', { name: 'Madrid community' }));

    expect(screen.getByRole('combobox', { name: 'Community' })).toHaveTextContent('Madrid');
    expect(screen.getByLabelText('Title:*')).toHaveValue('Muse');
  });

  it('should preserve form state when the initial community prop changes after mounting', () => {
    const { rerender } = render(
      <SuggestGigForm
        initialCommunityId="barcelona"
        communityOptions={COMMUNITY_OPTIONS}
        countries={[]}
      />,
      { wrapper: createQueryClientWrapper(createTestQueryClient()) },
    );
    fireEvent.change(screen.getByLabelText('Title:*'), { target: { value: 'Muse' } });

    rerender(
      <SuggestGigForm
        initialCommunityId="madrid"
        communityOptions={COMMUNITY_OPTIONS}
        countries={[]}
      />,
    );

    expect(screen.getByRole('combobox', { name: 'Community' })).toHaveTextContent('Barcelona');
    expect(screen.getByLabelText('Title:*')).toHaveValue('Muse');
  });

  it('should reveal optional errors when a collapsed optional field is invalid', async () => {
    render(
      <SuggestGigForm
        initialCommunityId="barcelona"
        communityOptions={COMMUNITY_OPTIONS}
        countries={[]}
      />,
      { wrapper: createQueryClientWrapper(createTestQueryClient()) },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    fireEvent.change(screen.getByLabelText('Tickets URL:'), { target: { value: 'invalid-url' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hide details' }));

    fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));

    expect(await screen.findByText('Please enter a valid ticket URL.')).toBeVisible();
  });

  it('should reveal the poster field when extra gig details are expanded', () => {
    render(
      <SuggestGigForm
        initialCommunityId="barcelona"
        communityOptions={COMMUNITY_OPTIONS}
        countries={[]}
      />,
      { wrapper: createQueryClientWrapper(createTestQueryClient()) },
    );
    expect(screen.getByText('Poster:')).not.toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));

    expect(screen.getByText('Poster:')).toBeVisible();
  });

  it('should display the resolved country name', () => {
    renderForm();

    expect(screen.getByRole('combobox', { name: 'Country:' })).toHaveTextContent('Spain');
  });

  it('should search and select a country', () => {
    renderForm();

    const countrySelect = screen.getByRole('combobox', { name: 'Country:' });

    fireEvent.click(countrySelect);
    fireEvent.change(screen.getByRole('textbox', { name: 'Search countries' }), {
      target: { value: 'France' },
    });

    expect(screen.queryByRole('option', { name: 'Spain' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: 'France' }));

    expect(countrySelect).toHaveTextContent('France');
  });

  it('should limit the title input to 300 characters', () => {
    renderForm();

    expect(screen.getByLabelText('Title:*')).toHaveAttribute('maxlength', '300');
  });

  it('should mark required fields', () => {
    renderForm();

    expect(screen.getByLabelText('Title:*')).toBeRequired();
    expect(screen.getByRole('combobox', { name: 'Country:' })).toBeRequired();
    expect(screen.getByRole('combobox', { name: 'City / area:' })).toBeRequired();

    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));

    expect(screen.getByLabelText('Date:')).not.toBeRequired();
    fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
    expect(screen.getByLabelText('End Date:')).not.toBeRequired();
    expect(screen.getByLabelText('Venue:')).not.toBeRequired();
    expect(screen.getByLabelText('Tickets URL:')).not.toBeRequired();
  });

  it('should align date fields horizontally on all screen sizes when multiple days are enabled', () => {
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));

    const dateInput = screen.getByLabelText('Date:');
    const dateField = dateInput.closest('[data-slot="field"]');
    const endDateField = screen.getByLabelText('End Date:').closest('[data-slot="field"]');

    expect(dateField?.parentElement).toBe(endDateField?.parentElement);
    expect(dateField?.parentElement).toHaveClass('grid-cols-2');
    expect(dateInput.closest('[data-slot="date-input-frame"]')).toHaveClass(
      'h-9',
      'max-w-full',
      'overflow-hidden',
    );
  });

  describe('calendar date limits', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 6, 1, 23, 30));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should allow today and future start dates when the form opens', () => {
      renderForm();
      fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
      const dateInput = screen.getByLabelText('Date:');

      fireEvent.change(dateInput, { target: { value: '2026-06-30' } });
      expect(dateInput).toBeInvalid();
      fireEvent.change(dateInput, { target: { value: '2026-07-01' } });
      expect(dateInput).toBeValid();
      fireEvent.change(dateInput, { target: { value: '2026-07-02' } });
      expect(dateInput).toBeValid();
    });

    it('should allow end dates from tomorrow when the start date is empty', () => {
      renderForm();
      fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
      fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
      const endDateInput = screen.getByLabelText('End Date:');

      fireEvent.change(endDateInput, { target: { value: '2026-07-01' } });
      expect(endDateInput).toBeInvalid();
      fireEvent.change(endDateInput, { target: { value: '2026-07-02' } });
      expect(endDateInput).toBeValid();
    });

    it('should update calendar limits when the local date changes at midnight', async () => {
      vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
      vi.setSystemTime(new Date(2026, 6, 1, 23, 30));
      renderForm();
      fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
      fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));

      await act(async () => {
        // Thirty minutes from the initial local time reaches midnight.
        await vi.advanceTimersByTimeAsync(30 * 60 * 1000);
      });

      expect(screen.getByLabelText('Date:')).toHaveAttribute('min', '2026-07-02');
      expect(screen.getByLabelText('End Date:')).toHaveAttribute('min', '2026-07-03');
    });

    it('should update calendar limits when the tab regains focus on another day', () => {
      renderForm();
      fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
      fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));

      act(() => {
        vi.setSystemTime(new Date(2026, 6, 2, 9));
        window.dispatchEvent(new Event('focus'));
      });

      expect(screen.getByLabelText('Date:')).toHaveAttribute('min', '2026-07-02');
      expect(screen.getByLabelText('End Date:')).toHaveAttribute('min', '2026-07-03');
    });

    it.each([
      { start: '2026-07-10', earliestEnd: '2026-07-11' },
      { start: '2026-07-31', earliestEnd: '2026-08-01' },
      { start: '2026-12-31', earliestEnd: '2027-01-01' },
      { start: '2028-02-28', earliestEnd: '2028-02-29' },
      { start: '2028-02-29', earliestEnd: '2028-03-01' },
    ])(
      'should allow end dates from $earliestEnd when the start is $start',
      ({ start, earliestEnd }) => {
        renderForm();
        fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
        fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
        fireEvent.change(screen.getByLabelText('Date:'), { target: { value: start } });
        const endDateInput = screen.getByLabelText('End Date:');

        expect(endDateInput).toHaveAttribute('min', earliestEnd);
        fireEvent.change(endDateInput, { target: { value: start } });
        expect(endDateInput).toBeInvalid();
        fireEvent.change(endDateInput, { target: { value: earliestEnd } });
        expect(endDateInput).toBeValid();
      },
    );

    it('should restore tomorrow as the earliest end date when the start date is cleared', () => {
      renderForm();
      fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
      fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
      fireEvent.change(screen.getByLabelText('Date:'), { target: { value: '2026-07-10' } });

      fireEvent.click(screen.getByRole('button', { name: 'Clear Date' }));

      expect(screen.getByLabelText('End Date:')).toHaveAttribute('min', '2026-07-02');
    });

    it('should restrict the start date to before the selected end date', () => {
      renderForm();
      fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
      fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
      fireEvent.change(screen.getByLabelText('End Date:'), { target: { value: '2026-08-01' } });
      const dateInput = screen.getByLabelText('Date:');

      expect(dateInput).toHaveAttribute('max', '2026-07-31');
      fireEvent.change(dateInput, { target: { value: '2026-07-31' } });
      expect(dateInput).toBeValid();
      fireEvent.change(dateInput, { target: { value: '2026-08-01' } });
      expect(dateInput).toBeInvalid();
    });

    it.each(['clear', 'disable'])(
      'should remove the latest start date when the end date is %s',
      (action) => {
        renderForm();
        fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
        fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
        fireEvent.change(screen.getByLabelText('End Date:'), { target: { value: '2026-07-10' } });

        if (action === 'clear') {
          fireEvent.click(screen.getByRole('button', { name: 'Clear End Date' }));
        } else {
          fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
        }

        expect(screen.getByLabelText('Date:')).not.toHaveAttribute('max');
      },
    );
  });

  it('should hide optional inputs when the form first opens', () => {
    renderForm();

    expect(screen.getByLabelText('Tickets URL:')).not.toBeVisible();
    expect(screen.getByLabelText('Date:')).not.toBeVisible();
    expect(screen.getByRole('button', { name: 'Add details' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('should preserve optional values when extra details are collapsed and reopened', () => {
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    fireEvent.change(screen.getByLabelText('Tickets URL:'), {
      target: { value: 'https://tickets.example/gig' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Hide details' }));
    expect(screen.getByLabelText('Tickets URL:')).not.toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));

    expect(screen.getByLabelText('Tickets URL:')).toHaveValue('https://tickets.example/gig');
  });

  it('should show the Locality qualifier and enable only matching Venues', async () => {
    renderForm();
    await fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));

    const localitySelect = screen.getByRole('combobox', { name: 'City / area:' });
    await waitFor(() => expect(localitySelect).toHaveTextContent('Barcelona (Catalonia)'));

    expect(apiPublicRequestMock).toHaveBeenCalledWith('/v1/venues?localityId=locality-id', 'GET');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Venue:' })).toBeEnabled());

    fireEvent.click(screen.getByRole('combobox', { name: 'Venue:' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Razzmatazz' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));
    expect(screen.queryByRole('option', { name: 'Razzmatazz' })).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('combobox', { name: 'Venue 2' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Sala Apolo' }));

    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveValue('Razzmatazz');
    expect(screen.getByRole('combobox', { name: 'Venue 2' })).toHaveValue('Sala Apolo');
    expect(screen.getByRole('button', { name: 'Add another venue' })).toBeEnabled();
  });

  it('should show only one date input when additional details are opened', () => {
    renderForm();

    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));

    expect(screen.getByLabelText('Date:')).toBeVisible();
    expect(screen.queryByLabelText('End Date:')).not.toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Multi-day event' })).not.toBeChecked();
  });

  it('should preserve both dates when additional details are collapsed and reopened', () => {
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
    fireEvent.change(screen.getByLabelText('Date:'), { target: { value: '2026-08-01' } });
    fireEvent.change(screen.getByLabelText('End Date:'), { target: { value: '2026-08-03' } });

    fireEvent.click(screen.getByRole('button', { name: 'Hide details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));

    expect(screen.getByLabelText('Date:')).toHaveValue('2026-08-01');
    expect(screen.getByLabelText('End Date:')).toHaveValue('2026-08-03');
    expect(screen.getByRole('switch', { name: 'Multi-day event' })).toBeChecked();
  });

  it('should defer date validation when multiple days are disabled without existing date errors', async () => {
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
    fireEvent.change(screen.getByLabelText('Date:'), { target: { value: '10000-08-01' } });
    expect(screen.getByLabelText('Date:')).toHaveValue('10000-08-01');

    await act(async () => {
      fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
    });

    expect(screen.getByLabelText('Date:')).toHaveAttribute('aria-invalid', 'false');
    expect(screen.queryByText('Date must be in YYYY-MM-DD format.')).not.toBeInTheDocument();
  });

  it('should clear an end date error when multiple days are disabled', async () => {
    renderForm();
    await fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
    fireEvent.change(screen.getByLabelText('Date:'), { target: { value: '2026-08-03' } });
    fireEvent.change(screen.getByLabelText('End Date:'), { target: { value: '2026-08-01' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));
    expect(await screen.findByText('End Date must be on or after Date.')).toBeVisible();

    fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));

    await waitFor(() =>
      expect(screen.queryByText('End Date must be on or after Date.')).not.toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
    expect(screen.getByLabelText('End Date:')).toHaveValue('');
    expect(screen.getByLabelText('End Date:')).toHaveAttribute('aria-invalid', 'false');
  });

  it('should clear the dependent date error when multiple days are disabled', async () => {
    renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
    fireEvent.change(screen.getByLabelText('End Date:'), { target: { value: '2026-08-03' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));
    expect(await screen.findByText('Date is required when End Date is provided.')).toBeVisible();

    fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));

    await waitFor(() =>
      expect(
        screen.queryByText('Date is required when End Date is provided.'),
      ).not.toBeInTheDocument(),
    );
    expect(screen.queryByLabelText('End Date:')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
    expect(screen.getByLabelText('End Date:')).toHaveValue('');
  });

  it.each([false, true])(
    'should submit the expected date range when multiple days are %s',
    async (isEndDateEnabled) => {
      renderForm();
      await fillRequiredFields();
      fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
      fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
      fireEvent.change(screen.getByLabelText('Date:'), { target: { value: '2026-08-01' } });
      fireEvent.change(screen.getByLabelText('End Date:'), { target: { value: '2026-08-03' } });
      if (!isEndDateEnabled) {
        fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
      }

      fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));
      await screen.findByText('Suggestion received');

      const gig = {
        communityId: 'barcelona',
        localityId: 'locality-id',
        title: 'Muse',
        date: '2026-08-01',
      };
      const expectedGig = isEndDateEnabled ? { ...gig, endDate: '2026-08-03' } : gig;
      expect(createGigCandidateMock).toHaveBeenCalledWith({
        gig: expectedGig,
        poster: { mode: 'url', file: null, url: '' },
      });
    },
  );

  it('should disable the end date when another suggestion is started after a successful submission', async () => {
    renderForm();
    await fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
    fireEvent.change(screen.getByLabelText('Date:'), { target: { value: '2026-08-01' } });
    fireEvent.change(screen.getByLabelText('End Date:'), { target: { value: '2026-08-03' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));
    await screen.findByText('Suggestion received');

    fireEvent.click(screen.getByRole('button', { name: 'Suggest another' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));

    expect(screen.getByRole('switch', { name: 'Multi-day event' })).not.toBeChecked();
    expect(screen.getByLabelText('Date:')).toHaveValue('');
    expect(screen.queryByLabelText('End Date:')).not.toBeInTheDocument();
  });

  it('should show one venue selector when additional details are opened', () => {
    renderForm();

    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));

    expect(screen.getByRole('combobox', { name: 'Venue:' })).toBeVisible();
    expect(screen.queryByRole('combobox', { name: 'Venue 2' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add another venue' })).not.toBeInTheDocument();
  });

  it('should disable editable controls during submission and restore them after a failure', async () => {
    const submission = Promise.withResolvers<{ id: string }>();
    createGigCandidateMock.mockReturnValueOnce(submission.promise);
    renderForm();
    await selectFirstVenue();
    fireEvent.click(screen.getByRole('switch', { name: 'Multi-day event' }));
    fireEvent.change(screen.getByLabelText('Date:'), { target: { value: '2028-07-01' } });
    fireEvent.change(screen.getByLabelText('End Date:'), { target: { value: '2028-07-02' } });
    fireEvent.change(screen.getByLabelText('Tickets URL:'), {
      target: { value: 'https://tickets.example/gig' },
    });
    const controls = [
      screen.getByLabelText('Title:*'),
      screen.getByRole('combobox', { name: 'Community' }),
      screen.getByRole('combobox', { name: 'Country:' }),
      screen.getByRole('combobox', { name: 'City / area:' }),
      screen.getByLabelText('Date:'),
      screen.getByLabelText('End Date:'),
      screen.getByRole('switch', { name: 'Multi-day event' }),
      screen.getByRole('combobox', { name: 'Venue:' }),
      screen.getByRole('button', { name: 'Remove venue 1' }),
      screen.getByRole('button', { name: 'Add another venue' }),
      screen.getByLabelText('Tickets URL:'),
      screen.getByLabelText('Poster:'),
      screen.getByRole('button', { name: 'Hide details' }),
    ];
    for (const control of controls) expect(control).toBeEnabled();
    fireEvent.click(screen.getByRole('combobox', { name: 'Community' }));
    expect(screen.getByRole('textbox', { name: 'Search communities' })).toBeVisible();

    fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));

    expect(await screen.findByRole('button', { name: 'Submitting…' })).toBeDisabled();
    for (const control of controls) expect(control).toBeDisabled();
    expect(screen.queryByRole('textbox', { name: 'Search communities' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear Date' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear End Date' })).not.toBeInTheDocument();

    await act(async () => {
      submission.reject(
        new ApiNetworkError({
          method: 'POST',
          url: 'https://api.example.com/v1/gig-candidates',
          cause: new TypeError('Network unavailable'),
        }),
      );
    });

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Submit suggestion' })).toBeEnabled(),
    );
    for (const control of controls) expect(control).toBeEnabled();
    expect(screen.getByLabelText('Title:*')).toHaveValue('Muse');
    expect(screen.getByLabelText('Date:')).toHaveValue('2028-07-01');
    expect(screen.getByLabelText('End Date:')).toHaveValue('2028-07-02');
    expect(screen.getByLabelText('Tickets URL:')).toHaveValue('https://tickets.example/gig');
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveValue('Razzmatazz');
  });

  it('should submit only selected venues when an additional selector is left empty', async () => {
    renderForm();
    await selectFirstVenue();
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));
    expect(await screen.findByRole('combobox', { name: 'Venue 2' })).toHaveValue('');

    fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));
    await screen.findByText('Suggestion received');

    expect(createGigCandidateMock).toHaveBeenCalledWith({
      gig: {
        communityId: 'barcelona',
        localityId: 'locality-id',
        title: 'Muse',
        venueIds: ['venue-id-1'],
      },
      poster: { mode: 'url', file: null, url: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Suggest another' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    expect(screen.queryByRole('combobox', { name: 'Venue 2' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove venue 1' })).not.toBeInTheDocument();
  });

  it('should submit the remaining venue when the first selected venue is removed', async () => {
    renderForm();
    await selectFirstVenue();
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));
    fireEvent.click(await screen.findByRole('combobox', { name: 'Venue 2' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Sala Apolo' }));

    fireEvent.click(screen.getByRole('button', { name: 'Remove venue 1' }));
    fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));
    await screen.findByText('Suggestion received');

    expect(createGigCandidateMock).toHaveBeenCalledWith({
      gig: {
        communityId: 'barcelona',
        localityId: 'locality-id',
        title: 'Muse',
        venueIds: ['venue-id-2'],
      },
      poster: { mode: 'url', file: null, url: '' },
    });
  });

  it('should dismiss an empty additional venue selector when its remove button is clicked', async () => {
    renderForm();
    await selectFirstVenue();
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Remove venue 2' }));

    expect(screen.queryByRole('combobox', { name: 'Venue 2' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveValue('Razzmatazz');
    expect(screen.getByRole('button', { name: 'Add another venue' })).toBeVisible();
  });

  it('should clear venue selections and the additional selector when the country changes', async () => {
    renderForm();
    await selectFirstVenue();
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));

    fireEvent.click(screen.getByRole('combobox', { name: 'Country:' }));
    fireEvent.click(screen.getByRole('option', { name: 'France' }));

    expect(screen.queryByRole('combobox', { name: 'Venue 2' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Venue:' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Remove venue 1' })).not.toBeInTheDocument();
  });

  it('should retain selected venues when additional details are collapsed and reopened', async () => {
    renderForm();
    await selectFirstVenue();
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));
    fireEvent.click(await screen.findByRole('combobox', { name: 'Venue 2' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Sala Apolo' }));

    fireEvent.click(screen.getByRole('button', { name: 'Hide details' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));

    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveValue('Razzmatazz');
    expect(screen.getByRole('combobox', { name: 'Venue 2' })).toHaveValue('Sala Apolo');
  });

  it('should retain the default locality when its catalog contains one option', async () => {
    apiPublicRequestMock.mockResolvedValueOnce({ localities: [BARCELONA] });
    renderForm();

    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'City / area:' })).toBeEnabled(),
    );
    expect(screen.getByRole('combobox', { name: 'City / area:' })).toHaveTextContent(
      'Barcelona (Catalonia)',
    );
  });

  it('should retain the default locality when its catalog contains several options', async () => {
    apiPublicRequestMock.mockResolvedValueOnce({ localities: [MADRID, BARCELONA] });
    renderForm();
    const localitySelect = screen.getByRole('combobox', { name: 'City / area:' });

    await waitFor(() => expect(localitySelect).toBeEnabled());

    expect(localitySelect).toHaveTextContent('Barcelona (Catalonia)');
  });

  it('should retain the known default and show an error when its catalog fails to load', async () => {
    apiPublicRequestMock.mockRejectedValueOnce(new Error('Locality catalog unavailable'));
    renderForm();

    await screen.findByText('Could not load cities and areas.');

    expect(screen.getByRole('combobox', { name: 'City / area:' })).toHaveTextContent(
      'Barcelona (Catalonia)',
    );
  });

  it('should leave the locality unselected when the new country contains one option', async () => {
    renderForm();
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'City / area:' })).toBeEnabled(),
    );
    apiPublicRequestMock.mockResolvedValueOnce({
      localities: [{ id: 'lyon', countryIso: 'FR', name: 'Lyon', timeZone: 'Europe/Paris' }],
    });

    fireEvent.click(screen.getByRole('combobox', { name: 'Country:' }));
    fireEvent.click(screen.getByRole('option', { name: 'France' }));

    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'City / area:' })).toBeEnabled(),
    );
    expect(screen.getByRole('combobox', { name: 'City / area:' })).toHaveTextContent(
      'Select a city or area',
    );
  });

  it('should leave the locality unselected when returning to a cached country', async () => {
    renderForm();
    const localitySelect = screen.getByRole('combobox', { name: 'City / area:' });
    await waitFor(() => expect(localitySelect).toBeEnabled());
    fireEvent.click(screen.getByRole('combobox', { name: 'Country:' }));
    fireEvent.click(screen.getByRole('option', { name: 'France' }));
    await waitFor(() => expect(localitySelect).toBeEnabled());
    expect(localitySelect).toHaveTextContent('Select a city or area');

    fireEvent.click(screen.getByRole('combobox', { name: 'Country:' }));
    fireEvent.click(screen.getByRole('option', { name: 'Spain' }));

    await waitFor(() => expect(localitySelect).toBeEnabled());
    expect(localitySelect).toHaveTextContent('Select a city or area');
  });
});
