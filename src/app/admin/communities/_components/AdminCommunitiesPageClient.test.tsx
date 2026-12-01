import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import AdminCommunitiesPageClient from './AdminCommunitiesPageClient';
import { stubResizeObserver } from '@/test/moderator-telegram-session-mock';
import { buildTestQueryClientDefaultOptions } from '@/lib/react-query-client-defaults';

const api = vi.hoisted(() => ({
  fetch: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  countries: vi.fn(),
  translations: vi.fn(),
  localities: vi.fn(),
}));
vi.mock('../_lib/admin-communities-api', () => ({
  fetchAdminCommunities: api.fetch,
  createAdminCommunity: api.create,
  updateAdminCommunity: api.update,
}));
vi.mock('@/app/admin/locations/_lib/admin-locations-api', () => ({
  fetchAdminLocalities: api.localities,
}));
vi.mock('@/lib/countries', () => ({ fetchCountries: api.countries }));
vi.mock('@/app/admin/_lib/admin-api', () => ({ fetchAdminTranslations: api.translations }));

const COMMUNITY = {
  id: 'community-1',
  countryIso: 'ES',
  slug: 'barcelona',
  nameTranslationKey: 'barcelona.name',
  defaultLocalityId: 'locality-1',
  coverageLocalityIds: ['locality-1'],
  timeZone: 'Europe/Madrid',
  isActive: true,
};

const LOCALITIES = [
  { id: 'locality-1', countryIso: 'ES', name: 'Barcelona', aliases: [], timeZone: 'Europe/Madrid' },
  {
    id: 'locality-2',
    countryIso: 'ES',
    name: 'Girona',
    qualifier: 'Girona province',
    aliases: [],
    timeZone: 'Europe/Madrid',
  },
  { id: 'locality-3', countryIso: 'FR', name: 'Paris', aliases: [], timeZone: 'Europe/Paris' },
];
const NAME_RECORDS = [
  { key: 'barcelona.name', value: 'Barcelona', format: 'plain', kind: 'text', isActive: true },
  { key: 'girona.name', value: 'Girona', format: 'plain', kind: 'text', isActive: true },
];
const MADRID_NAME = {
  key: 'madrid.name',
  value: 'Madrid',
  format: 'plain',
  kind: 'text',
  isActive: true,
};

describe('AdminCommunitiesPageClient', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.resetAllMocks();
    stubResizeObserver();
    queryClient = new QueryClient({
      defaultOptions: buildTestQueryClientDefaultOptions(),
    });
    api.fetch.mockResolvedValue([
      COMMUNITY,
      {
        ...COMMUNITY,
        id: 'community-2',
        slug: 'girona',
        nameTranslationKey: 'girona.name',
        defaultLocalityId: 'locality-1',
        coverageLocalityIds: ['locality-1'],
        isActive: false,
      },
    ]);
    api.countries.mockResolvedValue([{ iso: 'ES' }]);
    api.translations.mockResolvedValue(NAME_RECORDS);
    api.update.mockResolvedValue(COMMUNITY);
    api.localities.mockResolvedValue(LOCALITIES);
  });

  afterEach(() => {
    queryClient.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function renderPage(): void {
    render(
      <QueryClientProvider client={queryClient}>
        <AdminCommunitiesPageClient />
      </QueryClientProvider>,
    );
  }

  it('should show active and inactive Communities when loading succeeds', async () => {
    renderPage();
    expect(
      await screen.findByRole('button', { name: 'Edit community Barcelona' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit community Girona' })).toBeInTheDocument();
    expect(screen.getByText('Inactive')).toBeInTheDocument();
  });

  it('should filter Communities when searching by translated name', async () => {
    renderPage();
    await screen.findByRole('button', { name: 'Edit community Barcelona' });
    fireEvent.change(screen.getByRole('textbox', { name: 'Search communities' }), {
      target: { value: 'Girona' },
    });
    expect(
      screen.queryByRole('button', { name: 'Edit community Barcelona' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit community Girona' })).toBeInTheDocument();
  });

  it('should require a Locality in Locations before adding a Community', async () => {
    api.localities.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByRole('button', { name: 'New community' })).toBeDisabled();
    expect(
      screen.getByText('Create a Locality in Locations before adding a community.'),
    ).toBeInTheDocument();
  });

  it('should report a load failure when Localities cannot be loaded', async () => {
    api.localities.mockRejectedValue(new Error('Unavailable'));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load communities');
  });

  it('should open a creation modal when adding a Community', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New community' }));
    expect(screen.getByRole('dialog', { name: 'New community' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create community' })).toBeDisabled();
  });

  it('should save through the edit modal and reload the list when saving succeeds', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit community Barcelona' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit community' });
    fireEvent.change(within(dialog).getByLabelText('Slug:*'), {
      target: { value: 'new-barcelona' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith(COMMUNITY.id, {
        countryIso: 'ES',
        slug: 'new-barcelona',
        nameTranslationKey: 'barcelona.name',
        defaultLocalityId: 'locality-1',
        coverageLocalityIds: ['locality-1'],
        timeZone: 'Europe/Madrid',
        isActive: true,
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.fetch.mock.calls.length).toBeGreaterThan(1);
  });

  it.each(['creation', 'editing'])(
    'should show a loading placeholder during a translation refresh in %s',
    async (mode) => {
      renderPage();
      fireEvent.click(
        await screen.findByRole('button', {
          name: mode === 'creation' ? 'New community' : 'Edit community Barcelona',
        }),
      );
      const { promise, resolve: finishLoading } = Promise.withResolvers<typeof NAME_RECORDS>();
      api.translations.mockReturnValue(promise);
      const nameSelector = screen.getByRole('combobox', { name: 'Name:' });

      fireEvent.click(nameSelector);

      const searchInput = await screen.findByPlaceholderText('Loading translations…');
      expect(nameSelector).toHaveTextContent(
        mode === 'creation' ? 'Loading translations…' : 'Barcelona',
      );
      fireEvent.change(searchInput, { target: { value: 'Madrid' } });
      finishLoading([...NAME_RECORDS, MADRID_NAME]);

      await waitFor(() =>
        expect(searchInput).toHaveAttribute('placeholder', 'Search community names'),
      );
      expect(searchInput).toHaveValue('Madrid');
      expect(screen.getByRole('option', { name: 'Madrid' })).toBeInTheDocument();
      expect(nameSelector).toHaveTextContent(
        mode === 'creation' ? 'Select translated name' : 'Barcelona',
      );
    },
  );

  it('should fetch current names on every opening of the selector without resetting the draft', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New community' }));
    const dialog = screen.getByRole('dialog', { name: 'New community' });
    fireEvent.change(within(dialog).getByLabelText('Slug:*'), { target: { value: 'madrid' } });
    api.translations.mockResolvedValue([...NAME_RECORDS, MADRID_NAME]);

    fireEvent.click(within(dialog).getByRole('combobox', { name: 'Name:' }));

    expect(await screen.findByRole('option', { name: 'Madrid' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Search community names' }), {
      key: 'Escape',
    });
    api.translations.mockResolvedValue([
      ...NAME_RECORDS,
      { ...MADRID_NAME, value: 'Madrid updated' },
    ]);

    fireEvent.click(within(dialog).getByRole('combobox', { name: 'Name:' }));

    expect(await screen.findByRole('option', { name: 'Madrid updated' })).toBeInTheDocument();
    expect(api.translations).toHaveBeenCalledTimes(3);
    expect(within(dialog).getByLabelText('Slug:*')).toHaveValue('madrid');
    expect(api.fetch).toHaveBeenCalledTimes(1);
    expect(api.countries).toHaveBeenCalledTimes(1);
  });

  it('should preserve the draft and cached names when loading names on opening fails', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New community' }));
    const dialog = screen.getByRole('dialog', { name: 'New community' });
    fireEvent.change(within(dialog).getByLabelText('Slug:*'), {
      target: { value: 'madrid-draft' },
    });
    api.translations.mockRejectedValue(new Error('Unavailable'));

    fireEvent.click(within(dialog).getByRole('combobox', { name: 'Name:' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Could not refresh community names',
    );
    expect(screen.getByRole('dialog', { name: 'New community' })).toBe(dialog);
    expect(within(dialog).getByLabelText('Slug:*')).toHaveValue('madrid-draft');
    expect(screen.getByRole('option', { name: 'Barcelona' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Search community names' }), {
      key: 'Escape',
    });
    api.translations.mockResolvedValue([...NAME_RECORDS, MADRID_NAME]);

    fireEvent.click(within(dialog).getByRole('combobox', { name: 'Name:' }));

    await waitFor(() => expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument());
    expect(await screen.findByRole('option', { name: 'Madrid' })).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Slug:*')).toHaveValue('madrid-draft');
  });

  it('should report a load failure when names cannot be loaded initially', async () => {
    api.translations.mockRejectedValue(new Error('Unavailable'));
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load communities');
    expect(screen.queryByRole('button', { name: 'New community' })).not.toBeInTheDocument();
  });

  it('should report a load failure instead of an empty catalog when the request fails', async () => {
    api.fetch.mockRejectedValue(new Error('Unavailable'));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load communities');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByText('No communities found.')).not.toBeInTheDocument();
  });
});
