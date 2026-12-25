import { render, screen } from '@testing-library/react';
import { getCommunityByRoute } from '@/lib/community/community.server';
import { fetchFeedPage } from '@/lib/feed/feed.api';
import { getTranslations } from '@/lib/i18n/translations.server';
import { createQueryClientWrapper, createTestQueryClient } from '@/test/react-query-client';
import FindCompanyPage from './page';

vi.mock('@/lib/community/community.server', () => ({ getCommunityByRoute: vi.fn() }));
vi.mock('@/lib/feed/feed.api', () => ({ fetchFeedPage: vi.fn() }));
vi.mock('@/lib/i18n/translations.server', () => ({ getTranslations: vi.fn() }));

describe('FindCompanyPage', () => {
  it.each([
    { searchParams: {}, slug: 'barcelona', name: 'Barcelona', hasDescription: true },
    {
      searchParams: { country: 'es', communitySlug: 'madrid' },
      slug: 'madrid',
      name: 'Madrid',
      hasDescription: false,
    },
  ])(
    'should show search for $name when opened with $searchParams',
    async ({ searchParams, slug, name, hasDescription }) => {
      vi.mocked(fetchFeedPage).mockResolvedValueOnce({ gigs: [] });
      vi.mocked(getCommunityByRoute).mockResolvedValueOnce({
        community: {
          id: slug,
          countryIso: 'ES',
          slug,
          nameTranslationKey: slug,
          timeZone: 'Europe/Madrid',
          defaultLocality: { id: slug, countryIso: 'ES', name, timeZone: 'Europe/Madrid' },
          coverageLocalityIds: [slug],
        },
        nameTranslationNamespace: 'community',
      });
      vi.mocked(getTranslations).mockResolvedValueOnce({
        locale: 'en',
        translations: { community: { [slug]: { format: 'plain', kind: 'text', value: name } } },
      });

      const page = await FindCompanyPage({ searchParams: Promise.resolve(searchParams) });
      render(page, { wrapper: createQueryClientWrapper(createTestQueryClient()) });

      expect(getCommunityByRoute).toHaveBeenCalledWith({ countryIso: 'es', communitySlug: slug });
      expect(screen.getByRole('searchbox', { name: `Search gigs in ${name}` })).toBeVisible();
      expect(screen.getByText(name).closest('button') !== null).toBe(hasDescription);
      expect(await screen.findByText(`No upcoming gigs in ${name} yet.`)).toBeVisible();
    },
  );
});
