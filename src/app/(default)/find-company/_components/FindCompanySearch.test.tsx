import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { fetchFeedPage } from '@/lib/feed/feed.api';
import type { V1GigGetResponseBodyGig } from '@/lib/types';
import { createQueryClientWrapper, createTestQueryClient } from '@/test/react-query-client';
import FindCompanySearch from './FindCompanySearch';

interface FindCompanyTestConfig {
  isPublicSuggestGigEnabled: boolean;
  telegramUrl?: string;
}

const findCompanyConfig = vi.hoisted(
  (): FindCompanyTestConfig => ({
    isPublicSuggestGigEnabled: false,
    telegramUrl: 'https://t.me/gigs',
  }),
);

vi.mock('@/lib/feed/feed.api', () => ({ fetchFeedPage: vi.fn() }));
vi.mock('@/env/client-env', () => ({ clientEnv: findCompanyConfig }));

const fetchFeedPageMock = vi.mocked(fetchFeedPage);
const radiohead = {
  id: 'radiohead-barcelona',
  title: 'Radiohead',
  date: '2026-10-10',
  locality: { id: 'barcelona', name: 'Barcelona', countryIso: 'ES' },
  venues: [{ id: 'sant-jordi', name: 'Palau Sant Jordi' }],
  ticketsUrl: 'https://tickets.example/radiohead',
  postUrl: 'https://t.me/gigs/123',
} satisfies V1GigGetResponseBodyGig;

function renderSearch() {
  const queryClient = createTestQueryClient();
  queryClient.setQueryDefaults(['find-company'], { gcTime: 60_000 }); // 1 minute.
  render(
    <FindCompanySearch
      communityId="community-barcelona"
      countryIso="ES"
      communitySlug="barcelona"
      communityName="Barcelona"
    />,
    {
      wrapper: createQueryClientWrapper(queryClient),
    },
  );
  return queryClient;
}

function changeTitle(value: string) {
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search gigs in Barcelona' }), {
    target: { value },
  });
}

async function advanceTimers(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function finishDebounce() {
  await advanceTimers(300);
  await advanceTimers(1);
}

describe('FindCompanySearch', () => {
  let queryClient: ReturnType<typeof renderSearch>;

  beforeEach(() => {
    vi.useFakeTimers();
    findCompanyConfig.isPublicSuggestGigEnabled = false;
    findCompanyConfig.telegramUrl = 'https://t.me/gigs';
    fetchFeedPageMock.mockReset().mockResolvedValueOnce({ gigs: [radiohead] });
    queryClient = renderSearch();
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    vi.useRealTimers();
  });

  it('should load upcoming gigs without a title filter when the page opens', async () => {
    await advanceTimers(1);

    expect(fetchFeedPageMock.mock.calls[0]?.[0].titleQuery).toBeUndefined();
    expect(screen.getByRole('list', { name: 'Upcoming gigs' })).toHaveTextContent('Radiohead');
  });

  it('should restore upcoming gigs immediately when the search is cleared', async () => {
    fetchFeedPageMock.mockResolvedValueOnce({ gigs: [] });
    changeTitle('unknown gig');
    await finishDebounce();

    changeTitle('   ');

    expect(screen.getByRole('list', { name: 'Upcoming gigs' })).toHaveTextContent('Radiohead');
  });

  it('should clear and refocus the search field when the clear button is clicked', async () => {
    await advanceTimers(1);
    const field = screen.getByRole('searchbox');
    changeTitle('radio');

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));

    expect(field).toHaveValue('');
    expect(field).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
  });

  it('should show the homepage description when the default community is clicked', async () => {
    await advanceTimers(1);

    fireEvent.click(screen.getByRole('button', { name: 'Community' }));

    expect(screen.getByRole('dialog', { name: 'Barcelona' })).toHaveTextContent(
      'Barcelona is our only community for now.',
    );
  });

  it('should show the gig locality even when it matches the community name', async () => {
    await advanceTimers(1);

    expect(screen.getByRole('listitem')).toHaveTextContent('Palau Sant Jordi · Barcelona');
  });

  it('should search once for the latest trimmed title when the user types quickly', async () => {
    fetchFeedPageMock.mockClear();
    fetchFeedPageMock.mockResolvedValue({ gigs: [radiohead] });

    changeTitle('ra');
    await advanceTimers(200);
    changeTitle('  radio  ');
    await advanceTimers(299);
    expect(fetchFeedPageMock).not.toHaveBeenCalled();
    await advanceTimers(1);

    expect(fetchFeedPageMock.mock.calls).toEqual([
      [
        expect.objectContaining({
          countryIso: 'ES',
          communitySlug: 'barcelona',
          titleQuery: 'radio',
        }),
      ],
    ]);
  });

  it('should cancel the previous request when the user changes the title', async () => {
    fetchFeedPageMock.mockImplementationOnce(
      ({ signal }) =>
        new Promise((_, reject) => {
          signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
        }),
    );
    changeTitle('radio');
    await finishDebounce();
    const request = fetchFeedPageMock.mock.lastCall?.[0];

    changeTitle('another gig');

    expect(request?.signal?.aborted).toBe(true);
  });

  it('should show a date without a thumbnail when a gig has a poster', async () => {
    const posterUrl = 'https://images.example/radiohead.jpg';
    fetchFeedPageMock.mockResolvedValue({ gigs: [{ ...radiohead, posterUrl }] });

    changeTitle('radio');
    await finishDebounce();

    expect(screen.getByText('Oct 2026')).toBeVisible();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it.each([undefined, radiohead.date])(
    'should omit the footnote when the gig lasts one day (end: %s)',
    async (endDate) => {
      fetchFeedPageMock.mockResolvedValueOnce({ gigs: [{ ...radiohead, endDate }] });

      changeTitle('radio');
      await finishDebounce();

      expect(screen.queryByText('*')).not.toBeInTheDocument();
      expect(screen.queryByText(/^Until/)).not.toBeInTheDocument();
    },
  );

  it.each([
    ['2026-10-12', 'Until Mon, 12 Oct'],
    ['2027-01-02', 'Until Sat, 2 Jan 2027'],
  ])(
    'should mark both dates and show the end year only when the range crosses years (%s)',
    async (endDate, label) => {
      fetchFeedPageMock.mockResolvedValueOnce({ gigs: [{ ...radiohead, endDate }] });

      changeTitle('radio');
      await finishDebounce();

      expect(screen.getByText('10')).toHaveTextContent('10*');
      expect(screen.getByText(/^Until/).textContent).toBe(`* ${label}`);
    },
  );

  it('should open additional venues outside the gig card when clicking +3 more', async () => {
    const venues = [
      ...radiohead.venues,
      { id: 'apolo', name: 'Sala Apolo' },
      { id: 'razzmatazz', name: 'Razzmatazz' },
      { id: 'estadi', name: 'Estadi Olímpic Lluís Companys' },
    ];
    fetchFeedPageMock.mockResolvedValueOnce({ gigs: [{ ...radiohead, venues }] });
    changeTitle('radio');
    await finishDebounce();
    const card = screen.getByRole('listitem');
    const trigger = screen.getByRole('button', { name: '+3 more venues for Radiohead' });

    fireEvent.click(trigger);

    const popover = screen.getByRole('dialog', { name: 'Additional venues for Radiohead' });
    expect(card).not.toContainElement(popover);
    for (const venue of venues.slice(1)) {
      expect(popover).toHaveTextContent(venue.name);
    }

    fireEvent.click(trigger);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('should show the locality when the gig has no venue', async () => {
    fetchFeedPageMock.mockResolvedValue({ gigs: [{ ...radiohead, venues: [] }] });

    changeTitle('radio');
    await finishDebounce();

    expect(screen.getByRole('listitem')).toHaveTextContent('Barcelona');
  });

  it('should include the town when a venue is outside the community city', async () => {
    const locality = { id: 'badalona', name: 'Badalona', countryIso: 'ES' };
    const venues = [{ id: 'olimpic', name: 'Palau Olímpic' }];
    fetchFeedPageMock.mockResolvedValueOnce({ gigs: [{ ...radiohead, locality, venues }] });

    changeTitle('radio');
    await finishDebounce();

    expect(screen.getByText('Palau Olímpic · Badalona')).toBeVisible();
  });

  it('should link to the concert discussion when the gig has a Telegram post', async () => {
    fetchFeedPageMock.mockResolvedValue({ gigs: [radiohead] });

    changeTitle('radio');
    await finishDebounce();

    expect(screen.getByRole('link', { name: 'Find company for Radiohead' })).toHaveAttribute(
      'href',
      radiohead.postUrl,
    );
  });

  it('should link to the configured Telegram channel when the gig has no post', async () => {
    fetchFeedPageMock.mockResolvedValue({ gigs: [{ ...radiohead, postUrl: undefined }] });

    changeTitle('radio');
    await finishDebounce();

    expect(screen.getByRole('link', { name: 'Find company for Radiohead' })).toHaveAttribute(
      'href',
      'https://t.me/gigs',
    );
  });

  it('should reuse fresh cached results when the same title is entered again', async () => {
    fetchFeedPageMock.mockResolvedValue({ gigs: [radiohead] });

    changeTitle('radio');
    await finishDebounce();
    changeTitle('');
    await finishDebounce();
    changeTitle(' radio ');
    await finishDebounce();

    expect(fetchFeedPageMock).toHaveBeenCalledTimes(2);
  });

  it('should offer Telegram in the empty state when suggestions are disabled', async () => {
    fetchFeedPageMock.mockResolvedValue({ gigs: [] });

    changeTitle('unknown gig');
    await finishDebounce();

    expect(screen.getByRole('status')).toHaveTextContent(
      'we couldn’t find that gig in our Barcelona feed',
    );
    expect(screen.queryByRole('link', { name: 'Suggest a gig' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Telegram channel' })).toHaveAttribute(
      'href',
      'https://t.me/gigs',
    );
  });

  it.each([
    { gigs: [], hasMatches: false },
    { gigs: [radiohead], hasMatches: true },
  ])(
    'should pass the search term and community to the suggestion form when matches are $hasMatches',
    async ({ gigs }) => {
      findCompanyConfig.isPublicSuggestGigEnabled = true;
      fetchFeedPageMock.mockResolvedValue({ gigs });
      changeTitle('  AC/DC & Friends  ');
      await finishDebounce();

      const suggestionLink = screen.getByRole('link', { name: 'Suggest a gig' });
      const destination = new URL(
        suggestionLink.getAttribute('href') ?? '',
        'https://example.test',
      );
      expect({
        path: destination.pathname,
        params: Object.fromEntries(destination.searchParams),
      }).toEqual({
        path: '/suggest',
        params: { title: 'AC/DC & Friends', communityId: 'community-barcelona' },
      });
      expect(screen.getByRole('link', { name: 'Telegram channel' })).toHaveAttribute(
        'href',
        'https://t.me/gigs',
      );
    },
  );

  it('should offer Telegram below matching gigs when suggestions are disabled', async () => {
    fetchFeedPageMock.mockResolvedValue({ gigs: [radiohead] });

    changeTitle('radio');
    await finishDebounce();

    expect(screen.queryByRole('link', { name: 'Suggest a gig' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Telegram channel' })).toHaveAttribute(
      'href',
      'https://t.me/gigs',
    );
  });

  it('should omit the Telegram link when no channel is configured', async () => {
    findCompanyConfig.isPublicSuggestGigEnabled = true;
    findCompanyConfig.telegramUrl = undefined;
    fetchFeedPageMock.mockResolvedValue({ gigs: [] });

    changeTitle('unknown gig');
    await finishDebounce();

    expect(screen.getByRole('link', { name: 'Suggest a gig' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Telegram channel' })).not.toBeInTheDocument();
  });

  it('should only offer suggestions after the user searches for a title', async () => {
    findCompanyConfig.isPublicSuggestGigEnabled = true;

    await advanceTimers(1);

    expect(screen.queryByRole('link', { name: 'Suggest a gig' })).not.toBeInTheDocument();
  });

  it('should hide stale empty results when refreshing the same search', async () => {
    fetchFeedPageMock.mockResolvedValueOnce({ gigs: [] });
    fetchFeedPageMock.mockImplementationOnce(
      ({ signal }) =>
        new Promise((_, reject) => {
          signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
        }),
    );
    changeTitle('radio');
    await finishDebounce();
    changeTitle('');
    await advanceTimers(30_000); // 30 seconds, the search cache freshness period.

    changeTitle('radio');
    await finishDebounce();

    expect(screen.getByRole('status')).toHaveTextContent('Searching gigs');
  });

  it('should retry the current search when the request fails', async () => {
    findCompanyConfig.isPublicSuggestGigEnabled = true;
    fetchFeedPageMock.mockRejectedValueOnce(new Error('Network failed'));
    fetchFeedPageMock.mockResolvedValueOnce({ gigs: [radiohead] });
    changeTitle('radio');
    await finishDebounce();
    expect(screen.queryByRole('link', { name: 'Suggest a gig' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await finishDebounce();

    expect(screen.getByRole('heading', { name: 'Radiohead' })).toBeVisible();
  });

  it('should show a final gig count only when all matching pages are loaded', async () => {
    fetchFeedPageMock.mockResolvedValueOnce({ gigs: [radiohead], nextCursor: 'next' });
    fetchFeedPageMock.mockResolvedValueOnce({
      gigs: [{ ...radiohead, id: 'radiohead-apolo', title: 'Radiohead at Sala Apolo' }],
    });
    changeTitle('radio');
    await finishDebounce();
    expect(screen.getByRole('status')).toHaveTextContent('1 shown');

    fireEvent.click(screen.getByRole('button', { name: 'Load more gigs' }));
    await finishDebounce();

    expect(screen.getByRole('status')).toHaveTextContent('(2)');
  });

  it('should keep the title filter when loading the next page', async () => {
    fetchFeedPageMock.mockResolvedValueOnce({ gigs: [radiohead], nextCursor: 'next' });
    fetchFeedPageMock.mockResolvedValueOnce({ gigs: [] });
    changeTitle('radio');
    await finishDebounce();

    fireEvent.click(screen.getByRole('button', { name: 'Load more gigs' }));
    await finishDebounce();

    expect(fetchFeedPageMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ titleQuery: 'radio', cursor: 'next' }),
    );
  });
});
