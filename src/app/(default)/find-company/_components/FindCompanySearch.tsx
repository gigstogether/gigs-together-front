'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { ChevronDown, MapPin, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { FaTelegramPlane } from 'react-icons/fa';
import CommunityPopover from '@/components/header/CommunityPopover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { clientEnv } from '@/env/client-env';
import { HOME_COMMUNITY_DESCRIPTION } from '@/lib/community/community-description';
import { fetchFeedPage } from '@/lib/feed/feed.api';
import { gigToEvent } from '@/lib/feed/feed.mapper';
import { buildFeedPath, DEFAULT_FEED_PATH } from '@/lib/feed/feed.routes';
import type { CommunityRouteParams } from '@/lib/community/community-route.types';
import { formatGigDate, getGigDateParts } from '@/lib/feed/gig-date-format';
import { GIG_TITLE_MAX_LENGTH } from '@/lib/gig.constants';
import { SUGGEST_ROUTE } from '@/lib/suggest-paths';

const SEARCH_DELAY_MS = 300; // 0.3 seconds after the last edit.
const SEARCH_STALE_TIME_MS = 30_000; // 30 seconds.
const SEARCH_PAGE_SIZE = 12;

interface FindCompanySearchProps extends CommunityRouteParams {
  communityName: string;
}

export default function FindCompanySearch(props: FindCompanySearchProps) {
  const { countryIso, communitySlug, communityName } = props;

  const [input, setInput] = useState('');
  const [settledTitleQuery, setSettledTitleQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const titleQuery = input.trim();
  const hasTitleQuery = titleQuery.length > 0;
  const isSearchReady = !hasTitleQuery || titleQuery === settledTitleQuery;

  const search = useInfiniteQuery({
    queryKey: ['find-company', countryIso, communitySlug, titleQuery],
    enabled: isSearchReady,
    staleTime: SEARCH_STALE_TIME_MS,
    initialPageParam: '',
    queryFn: ({ pageParam, signal }) =>
      fetchFeedPage({
        countryIso,
        communitySlug,
        limit: SEARCH_PAGE_SIZE,
        cursor: pageParam || undefined,
        titleQuery: hasTitleQuery ? titleQuery : undefined,
        signal,
      }),
    getNextPageParam: ({ nextCursor }) => nextCursor,
    select: (data) => data.pages.flatMap(({ gigs }) => gigs.map(gigToEvent)),
  });

  useEffect(() => {
    const timer = window.setTimeout(() => setSettledTitleQuery(titleQuery), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [titleQuery]);

  const gigs = isSearchReady ? search.data : undefined;
  const hasGigs = gigs !== undefined && gigs.length > 0;
  const isSearching = !isSearchReady || search.isPending || (!hasGigs && search.isFetching);
  const hasSearchError = isSearchReady && search.isError && !search.isFetchNextPageError;
  const hasEmptyResults = search.isSuccess && !isSearching && gigs?.length === 0;
  const { isPublicSuggestGigEnabled, telegramUrl: telegramChannelUrl } = clientEnv;
  const hasSearchFooter =
    hasTitleQuery && hasGigs && (isPublicSuggestGigEnabled || Boolean(telegramChannelUrl));
  const suggestHref = {
    pathname: SUGGEST_ROUTE,
    query: { title: titleQuery, country: countryIso.toLowerCase(), communitySlug },
  };
  const communityDescription =
    buildFeedPath(props) === DEFAULT_FEED_PATH ? HOME_COMMUNITY_DESCRIPTION : undefined;

  function clearSearch() {
    setInput('');
    searchInputRef.current?.focus();
  }

  return (
    <div className="space-y-6 sm:space-y-7">
      <div className="space-y-5">
        <div className="space-y-2">
          <h1 className="text-balance text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
            Which gig would you like company for?
          </h1>
          <p className="text-sm text-muted-foreground sm:text-[15px]">
            Pick a gig to meet other fans on Telegram.
          </p>
        </div>
        <div className="relative">
          <label
            htmlFor="find-company-search"
            className="sr-only"
          >
            Search gigs in {communityName}
          </label>
          <Search
            className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            ref={searchInputRef}
            id="find-company-search"
            type="search"
            value={input}
            maxLength={GIG_TITLE_MAX_LENGTH}
            autoComplete="off"
            spellCheck={false}
            placeholder="Artist or gig name"
            className="h-12 rounded-[10px] bg-card px-12 sm:h-[51px] md:text-base [&::-webkit-search-cancel-button]:hidden"
            onChange={(event) => setInput(event.currentTarget.value)}
          />
          {input.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 size-8 -translate-y-1/2 rounded-full text-muted-foreground after:absolute after:-inset-1.5 hover:text-foreground [&_svg]:size-[18px]"
              onClick={clearSearch}
            >
              <X aria-hidden />
            </Button>
          ) : null}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <div className="flex items-baseline gap-2">
            <h2
              id="find-company-results"
              className="text-lg font-semibold tracking-tight"
            >
              {hasTitleQuery ? 'Search results' : 'Upcoming gigs'}
            </h2>
            {hasTitleQuery && hasGigs ? (
              <span
                role="status"
                className="text-sm text-muted-foreground"
              >
                ({gigs.length}
                {search.hasNextPage ? ' shown' : ''})
              </span>
            ) : null}
          </div>
          <CommunityPopover
            communityName={communityName}
            description={communityDescription}
          />
        </div>
        {isSearching ? (
          <p
            role="status"
            className="px-1 text-sm text-muted-foreground"
          >
            {hasTitleQuery ? 'Searching gigs…' : 'Loading upcoming gigs…'}
          </p>
        ) : null}
        {hasSearchError ? (
          <div className="space-y-2">
            <p
              role="alert"
              className="text-sm"
            >
              Couldn’t load gigs. Please try again.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void search.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : null}
        {hasGigs ? (
          <>
            <ul
              aria-labelledby="find-company-results"
              className="grid grid-cols-1 gap-3 sm:block sm:divide-y sm:rounded-xl sm:border sm:bg-card sm:px-4"
            >
              {gigs.map((gig) => {
                const telegramUrl = gig.postUrl ?? clientEnv.telegramUrl;
                const start = getGigDateParts(gig.date);
                const endDate = gig.endDate !== gig.date ? gig.endDate : undefined;
                const end = endDate ? getGigDateParts(endDate) : undefined;
                const [firstVenue, ...otherVenues] = gig.venues;
                const locality = gig.locality.name;
                const location = firstVenue ? `${firstVenue.name} · ${locality}` : locality;

                return (
                  <li
                    key={gig.id}
                    className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-3 max-sm:rounded-xl max-sm:border max-sm:bg-card max-sm:p-3 sm:grid-cols-[4.5rem_minmax(0,1fr)_auto] sm:gap-4 sm:py-3.5"
                  >
                    <time dateTime={gig.date}>
                      <span className="sr-only">{formatGigDate(gig.date)}</span>
                      <span
                        aria-hidden
                        className="grid justify-items-center gap-0.5 border-r pr-3 text-[11px] leading-tight text-muted-foreground sm:pr-4"
                      >
                        <span className="font-semibold uppercase tracking-wider">
                          {start.weekday}
                        </span>
                        <span className="relative text-2xl font-bold leading-none tabular-nums text-foreground max-sm:text-[25px]/[27px] max-sm:tracking-tight">
                          {start.day}
                          {end ? (
                            <sup className="absolute left-full top-0 ml-0.5 text-sm leading-none text-muted-foreground">
                              *
                            </sup>
                          ) : null}
                        </span>
                        <span className="whitespace-nowrap sm:text-xs">
                          {start.month} {start.year}
                        </span>
                      </span>
                    </time>
                    <div className="min-w-0 space-y-1">
                      <h3 className="break-words text-[17px] font-semibold leading-tight tracking-tight">
                        {gig.title}
                      </h3>
                      <div className="flex items-start gap-1.5 text-[13.5px] leading-5 text-muted-foreground sm:text-sm">
                        {firstVenue ? (
                          <MapPin
                            className="mt-0.5 hidden size-[15px] shrink-0 sm:block"
                            aria-hidden
                          />
                        ) : null}
                        <div className="min-w-0 break-words">
                          {location}
                          {otherVenues.length > 0 ? (
                            <Popover>
                              <PopoverTrigger
                                type="button"
                                aria-label={`+${otherVenues.length} more ${otherVenues.length === 1 ? 'venue' : 'venues'} for ${gig.title}`}
                                className="relative ml-1 whitespace-nowrap text-[13px] text-foreground underline decoration-muted-foreground underline-offset-2 after:absolute after:-inset-y-1 after:inset-x-0"
                              >
                                +{otherVenues.length} more
                              </PopoverTrigger>
                              <PopoverContent
                                aria-label={`Additional venues for ${gig.title}`}
                                align="end"
                                collisionPadding={12}
                                className="max-h-[var(--radix-popover-content-available-height)] w-auto max-w-[min(100vw-1.5rem,20rem)] overflow-y-auto px-3 py-2 text-sm"
                              >
                                <ul className="space-y-1 break-words">
                                  {otherVenues.map((venue) => (
                                    <li key={venue.id}>{venue.name}</li>
                                  ))}
                                </ul>
                              </PopoverContent>
                            </Popover>
                          ) : null}
                        </div>
                      </div>
                      {end && endDate ? (
                        <p className="text-[13px] text-foreground/75">
                          <span
                            aria-hidden
                            className="font-bold text-muted-foreground"
                          >
                            *
                          </span>{' '}
                          Until{' '}
                          <time dateTime={endDate}>
                            {end.weekday}, {end.day} {end.month}
                            {end.year !== start.year ? ` ${end.year}` : ''}
                          </time>
                        </p>
                      ) : null}
                    </div>
                    {telegramUrl ? (
                      <Button
                        asChild
                        variant="secondary"
                        className="h-11 rounded-lg font-semibold shadow-none max-sm:col-span-full max-sm:w-full sm:col-start-3 sm:h-[38px] sm:justify-self-start sm:px-3.5"
                      >
                        <a
                          href={telegramUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Find company for ${gig.title}`}
                        >
                          <FaTelegramPlane aria-hidden />
                          Find company
                        </a>
                      </Button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {search.isFetchNextPageError ? (
              <p
                role="alert"
                className="mb-3 text-sm"
              >
                Couldn’t load more gigs. Please try again.
              </p>
            ) : null}
            {search.hasNextPage ? (
              <Button
                type="button"
                variant="outline"
                className="w-full max-sm:h-11 max-sm:rounded-lg max-sm:font-semibold"
                disabled={search.isFetching}
                onClick={() => void search.fetchNextPage()}
              >
                {search.isFetchingNextPage ? 'Loading more gigs…' : 'Load more gigs'}
                <ChevronDown
                  aria-hidden
                  className="sm:hidden"
                />
              </Button>
            ) : null}
          </>
        ) : null}
        {hasEmptyResults || hasSearchFooter ? (
          <div className="space-y-2 px-2 py-4 text-center text-sm text-muted-foreground sm:py-5">
            {hasEmptyResults ? (
              <p role="status">
                {hasTitleQuery
                  ? `Sorry, we couldn’t find that gig in our ${communityName} feed.`
                  : `No upcoming gigs in ${communityName} yet.`}
              </p>
            ) : (
              <p>
                Can’t find your gig?{' '}
                {isPublicSuggestGigEnabled ? (
                  <Link
                    href={suggestHref}
                    className="font-medium text-foreground underline underline-offset-4"
                  >
                    Suggest a gig
                  </Link>
                ) : null}
              </p>
            )}
            {hasTitleQuery && hasEmptyResults && isPublicSuggestGigEnabled ? (
              <Button
                asChild
                className="h-11"
              >
                <Link href={suggestHref}>Suggest a gig</Link>
              </Button>
            ) : null}
            {hasTitleQuery && telegramChannelUrl ? (
              <p>
                <a
                  href={telegramChannelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  Telegram channel
                </a>
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
