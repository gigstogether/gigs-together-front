import { fireEvent, render, screen } from '@testing-library/react';
import { createContext, useContext } from 'react';

import SuggestPage from './page';
import { fetchPublicLocalities, fetchPublicVenues } from './_lib/location-catalog-api';
import type { V1TranslationsByNamespace } from '@/lib/api-boundary-schemas';
import type { CommunityGeographyOption } from '@/lib/community/community-display-option';
import { getCommunityDisplayOptions } from '@/lib/community/community-display-options.server';
import { getCommunityByRoute } from '@/lib/community/community.server';
import { stubResizeObserver } from '@/test/moderator-telegram-session-mock';
import { createQueryClientWrapper, createTestQueryClient } from '@/test/react-query-client';

interface MissingTranslationCase {
  condition: string;
  translations: V1TranslationsByNamespace;
}

type SuggestSearchParams = Awaited<Parameters<typeof SuggestPage>[0]['searchParams']>;

const SignedInContext = createContext(true);
const barcelona = {
  value: 'community-barcelona',
  label: 'Barcelona',
  defaultLocality: {
    id: 'barcelona',
    name: 'Barcelona',
    countryIso: 'ES',
    timeZone: 'Europe/Madrid',
  },
  coverageLocalityIds: ['barcelona'],
} satisfies CommunityGeographyOption;
const madrid = {
  value: 'community-madrid',
  label: 'Madrid',
  defaultLocality: { id: 'madrid', name: 'Madrid', countryIso: 'ES', timeZone: 'Europe/Madrid' },
  coverageLocalityIds: ['madrid'],
} satisfies CommunityGeographyOption;

const { apiPublicRequestMock } = vi.hoisted(() => ({
  apiPublicRequestMock: vi.fn(),
}));

vi.mock('@/lib/api-public', () => ({
  apiPublicRequest: apiPublicRequestMock,
}));

vi.mock('@/env/server-env', () => ({
  serverEnv: { translationsRevalidateSeconds: 3_600 }, // 1 hour
}));

vi.mock('@/lib/countries.server', () => ({
  getCountries: vi.fn<() => Promise<[]>>().mockResolvedValue([]),
}));

vi.mock('@/lib/community/community-display-options.server', () => ({
  getCommunityDisplayOptions: vi.fn(),
}));

vi.mock('@/lib/community/community.server', () => ({
  getCommunityByRoute: vi.fn(),
}));

vi.mock('./_lib/location-catalog-api', () => ({
  fetchPublicLocalities: vi.fn(),
  fetchPublicVenues: vi.fn(),
}));

vi.mock('@/hooks/use-telegram-auth', () => ({
  useTelegramAuth: () => ({
    authState: useContext(SignedInContext) ? { displayLabel: '@user', isAdmin: false } : null,
    isLoadingAuthState: false,
    isTelegramSignInAvailable: true,
  }),
}));

async function renderPage(
  translations: V1TranslationsByNamespace,
  searchParams: SuggestSearchParams = {},
) {
  apiPublicRequestMock.mockResolvedValue({ locale: 'en', translations });
  const page = await SuggestPage({ searchParams: Promise.resolve(searchParams) });

  return render(page, {
    wrapper: createQueryClientWrapper(createTestQueryClient()),
  });
}

describe('SuggestPage', () => {
  beforeEach(() => {
    stubResizeObserver();
    apiPublicRequestMock.mockReset();
    vi.mocked(getCommunityDisplayOptions).mockReset().mockResolvedValue([]);
    vi.mocked(getCommunityByRoute).mockReset().mockResolvedValue(undefined);
    vi.mocked(fetchPublicLocalities)
      .mockReset()
      .mockResolvedValue({ localities: [madrid.defaultLocality] });
    vi.mocked(fetchPublicVenues)
      .mockReset()
      .mockResolvedValue({ locality: madrid.defaultLocality, venues: [] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should prefill the editable title and community when a guest signs in', async () => {
    vi.mocked(getCommunityDisplayOptions).mockResolvedValue([barcelona, madrid]);
    vi.mocked(getCommunityByRoute).mockResolvedValue({
      community: {
        id: madrid.value,
        countryIso: 'ES',
        slug: 'madrid',
        nameTranslationKey: 'madrid',
        timeZone: 'Europe/Madrid',
        defaultLocality: madrid.defaultLocality,
        coverageLocalityIds: madrid.coverageLocalityIds,
      },
      nameTranslationNamespace: 'community',
    });
    apiPublicRequestMock.mockResolvedValue({ locale: 'en', translations: {} });
    const page = await SuggestPage({
      searchParams: Promise.resolve({
        country: 'es',
        communitySlug: 'madrid',
        title: '  AC/DC & Friends  ',
      }),
    });
    const { rerender } = render(
      <SignedInContext.Provider value={false}>{page}</SignedInContext.Provider>,
      {
        wrapper: createQueryClientWrapper(createTestQueryClient()),
      },
    );
    expect(
      screen.getByRole('heading', { name: 'Suggest a gig for the Madrid community' }),
    ).toBeVisible();

    rerender(<SignedInContext.Provider value>{page}</SignedInContext.Provider>);

    const title = await screen.findByLabelText('Title:*');
    expect(getCommunityByRoute).toHaveBeenCalledWith({ countryIso: 'es', communitySlug: 'madrid' });
    expect(screen.getByRole('combobox', { name: 'Community' })).toHaveTextContent('Madrid');
    expect(title).toHaveValue('AC/DC & Friends');
    fireEvent.change(title, { target: { value: 'AC/DC Live' } });
    expect(title).toHaveValue('AC/DC Live');
  });

  it('should ask for a community when the suggested community is unavailable', async () => {
    vi.mocked(getCommunityDisplayOptions).mockResolvedValue([barcelona, madrid]);

    await renderPage({}, { country: 'es', communitySlug: 'old-community', title: 'Muse' });

    expect(screen.getByRole('combobox', { name: 'Choose a community' })).toBeVisible();
  });

  it('should ask for a community when the URL contains only a slug', async () => {
    vi.mocked(getCommunityDisplayOptions).mockResolvedValue([barcelona, madrid]);

    await renderPage({}, { communitySlug: 'madrid', title: 'Muse' });

    expect(getCommunityByRoute).not.toHaveBeenCalled();
    expect(screen.getByRole('combobox', { name: 'Choose a community' })).toBeVisible();
  });

  it('should leave the title blank when the URL contains multiple title values', async () => {
    vi.mocked(getCommunityDisplayOptions).mockResolvedValue([madrid]);

    await renderPage({}, { title: ['Muse', 'Radiohead'] });

    expect(screen.getByLabelText('Title:*')).toHaveValue('');
  });

  it('should display the backend description below the title when the translation exists', async () => {
    const description = 'Tell us about a gig missing from our feed.';

    await renderPage({
      suggest: {
        description: { value: description, format: 'plain', kind: 'text' },
      },
    });

    expect(screen.getByRole('form', { name: 'Suggest a gig' })).toHaveAccessibleDescription(
      description,
    );
    expect(apiPublicRequestMock).toHaveBeenCalledWith(
      '/v1/translations?namespaces=suggest',
      'GET',
      undefined,
      expect.objectContaining({ headers: { 'accept-language': 'en' } }),
    );
  });

  it.each<MissingTranslationCase>([
    { condition: 'the namespace is absent', translations: {} },
    { condition: 'the key is absent', translations: { suggest: {} } },
    {
      condition: 'the translation is empty',
      translations: {
        suggest: {
          description: { value: '', format: 'plain', kind: 'text' },
        },
      },
    },
  ])('should omit the description when $condition', async ({ translations }) => {
    await renderPage(translations);

    expect(screen.getByRole('form', { name: 'Suggest a gig' })).not.toHaveAttribute(
      'aria-describedby',
    );
  });

  it('should display community information from the backend when the hint translation exists', async () => {
    const hint = 'Choose the community you would like to share this gig with.';

    await renderPage({
      suggest: {
        communitySelectionHint: { value: hint, format: 'plain', kind: 'text' },
      },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Community information' }));

    expect(screen.getByRole('dialog', { name: 'Community information' })).toHaveTextContent(hint);
    expect(screen.getByRole('combobox', { name: 'Choose a community' })).not.toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it.each<MissingTranslationCase>([
    { condition: 'the namespace is absent', translations: {} },
    { condition: 'the key is absent', translations: { suggest: {} } },
    {
      condition: 'the translation is empty',
      translations: {
        suggest: {
          communitySelectionHint: { value: '', format: 'plain', kind: 'text' },
        },
      },
    },
  ])('should omit the information icon when $condition', async ({ translations }) => {
    await renderPage(translations);

    expect(screen.queryByRole('button', { name: 'Community information' })).not.toBeInTheDocument();
  });
});
