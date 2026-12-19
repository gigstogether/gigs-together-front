'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useReducer, useRef, useState } from 'react';
import { toLocalYMD } from '@/lib/utils';
import type { Event } from '@/lib/types';
import { FeedMonths } from '@/app/feed/_components/FeedMonths';
import { useClearFeedLocationHash } from '@/app/feed/_hooks/useClearFeedLocationHash';
import { useFeedHeaderConfigSync } from '@/app/feed/_hooks/useFeedHeaderConfigSync';
import { useHeaderHeight } from '@/app/feed/_hooks/useHeaderHeight';
import { useHashAutoScroll } from '@/app/feed/_hooks/useHashAutoScroll';
import { useInfiniteScroll } from '@/app/feed/_hooks/useInfiniteScroll';
import { useVisibleEventDateOnScroll } from '@/app/feed/_hooks/useVisibleEventDateOnScroll';
import { feedLoadingReducer } from '@/app/feed/_lib/feedLoading';
import { mergeUniqueSorted } from '@/app/feed/_lib/feedEvents';
import { usePrependScrollRestore } from '@/app/feed/_hooks/usePrependScrollRestore';
import { useEventHashLoader } from '@/app/feed/_hooks/useEventHashLoader';
import { feedAroundQueryOptions } from '@/app/feed/_lib/fetchFeedAroundQuery';
import { feedAnchorDateByPublicIdQueryOptions } from '@/app/feed/_lib/fetchFeedAnchorDateQuery';
import { scrollToFeedElement } from '@/app/feed/_lib/scrollToFeedElement';
import { useFeedInfiniteQuery } from '@/app/feed/_hooks/useFeedInfiniteQuery';
import { useHeaderConfig } from '@/app/feed/_providers/HeaderConfigProvider';
import { clientEnv } from '@/env/client-env';
import { gigToEvent } from '@/lib/feed/feed.mapper';

const FEED_ANCHOR_OFFSET_PX = 32;

interface FeedClientProps {
  countryIso: string; // ISO like "es"
  readonly communitySlug: string; // slug like "barcelona"
  readonly initialEvents?: Event[];
  readonly initialPrevCursor?: string;
  readonly initialNextCursor?: string;
  readonly eagerPosterIds?: readonly string[];
  readonly priorityPosterId?: string;
}

export default function FeedClient(props: FeedClientProps) {
  const {
    countryIso,
    communitySlug,
    initialEvents,
    initialPrevCursor,
    initialNextCursor,
    eagerPosterIds,
    priorityPosterId,
  } = props;

  const clearHashFromUrl = useClearFeedLocationHash();
  const { setConfig: setHeaderConfig } = useHeaderConfig();
  useHeaderHeight(); // Keep --header-h in sync with [data-app-header], with a 45px fallback.
  const queryClient = useQueryClient();
  const [scrollContainer, setScrollContainer] = useState<HTMLElement | null>(null);

  const feedQuery = useFeedInfiniteQuery({
    countryIso,
    communitySlug,
    initialEvents,
    initialPrevCursor,
    initialNextCursor,
  });
  const {
    events,
    hasMore,
    hasPrev,
    isInitialLoading,
    isLoadingNext,
    isLoadingPrev,
    error: feedError,
    fetchNextPage: fetchNextFeedPage,
    fetchPrevPage: fetchPrevFeedPage,
    replaceWithWindow,
  } = feedQuery;
  const [error, setError] = useState<string | null>(null);
  const [loading, dispatchLoading] = useReducer(feedLoadingReducer, {
    initial: false,
    next: false,
    prev: false,
    jump: false,
  });
  const [infiniteScrollResetKey, setInfiniteScrollResetKey] = useState(0);

  const eventRefs = useRef<Map<string, HTMLElement>>(new Map());
  const inFlightJumpRef = useRef(false);
  const { capture: capturePrependAnchor, clear: clearPrependAnchor } = usePrependScrollRestore({
    events,
    scrollContainer,
  });

  const bumpInfiniteScrollResetKey = useCallback(() => {
    setInfiniteScrollResetKey((x) => x + 1);
  }, []);

  const fetchAroundAndReplace = useCallback(
    async (anchorYmd: string): Promise<Event[]> => {
      const res = await queryClient.fetchQuery(
        feedAroundQueryOptions({
          anchorYmd,
          beforeLimit: clientEnv.feedPageSize,
          afterLimit: clientEnv.feedPageSize,
          countryIso,
          communitySlug,
        }),
      );

      const mappedBefore: Event[] = res.before.map((gig) => gigToEvent(gig));
      const mappedAfter: Event[] = res.after.map((gig) => gigToEvent(gig));
      const windowEvents = mergeUniqueSorted(mappedBefore, mappedAfter);
      replaceWithWindow({
        events: windowEvents,
        prevCursor: res.prevCursor,
        nextCursor: res.nextCursor,
      });
      return windowEvents;
    },
    [communitySlug, countryIso, queryClient, replaceWithWindow],
  );

  const fetchHashTargetAnchorYmd = useCallback(
    (publicId: string): Promise<string> => {
      return queryClient.fetchQuery(feedAnchorDateByPublicIdQueryOptions(publicId));
    },
    [queryClient],
  );

  const loadAroundAndReplace = useCallback(
    async (anchorYmd: string): Promise<void> => {
      await fetchAroundAndReplace(anchorYmd);
    },
    [fetchAroundAndReplace],
  );

  const fetchNextPage = useCallback(async () => {
    await fetchNextFeedPage();
  }, [fetchNextFeedPage]);

  const fetchPrevPage = useCallback(async () => {
    capturePrependAnchor();

    try {
      await fetchPrevFeedPage();
    } catch (err) {
      clearPrependAnchor();
      throw err;
    }
  }, [capturePrependAnchor, clearPrependAnchor, fetchPrevFeedPage]);

  const visibleError = error ?? feedError;

  const { visibleEventDate, visibleEventDateRange } = useVisibleEventDateOnScroll({
    events,
    scrollContainer,
  });

  useHashAutoScroll({ events, scrollContainer, extraOffsetPx: FEED_ANCHOR_OFFSET_PX });
  useEventHashLoader({
    isEnabled: !isInitialLoading,
    isBusyRef: inFlightJumpRef,
    setIsBusy: (next) => {
      inFlightJumpRef.current = next;
    },
    dispatchLoading,
    setError,
    bumpInfiniteScrollResetKey,
    resolveAnchorYmdByEventId: fetchHashTargetAnchorYmd,
    loadAroundAndReplace,
  });

  const { sentinelRef: bottomSentinelRef } = useInfiniteScroll({
    scrollContainer,
    isEnabled: true,
    canLoadMore: hasMore && !isInitialLoading && !isLoadingNext && !loading.jump,
    isLoading: isInitialLoading || isLoadingNext || loading.jump,
    onLoadMore: fetchNextPage,
    infiniteScrollResetKey,
  });

  const { sentinelRef: topSentinelRef } = useInfiniteScroll({
    scrollContainer,
    isEnabled: true,
    canLoadMore: hasPrev && !isInitialLoading && !isLoadingPrev && !loading.jump,
    isLoading: isInitialLoading || isLoadingPrev || loading.jump,
    onLoadMore: fetchPrevPage,
    rootMargin: '400px 0px',
    infiniteScrollResetKey,
  });

  const registerEventRef = useCallback((eventId: string, element: HTMLElement | null) => {
    if (element) {
      eventRefs.current.set(eventId, element);
    } else {
      eventRefs.current.delete(eventId);
    }
  }, []);

  const handleDayClick = useCallback(
    async (day: Date) => {
      if (!scrollContainer) return;

      const key = toLocalYMD(day);

      clearHashFromUrl();

      const scrollToTarget = (el: HTMLElement) => {
        scrollToFeedElement(scrollContainer, el, FEED_ANCHOR_OFFSET_PX);
      };

      // 1) Try to scroll to an already-loaded anchor.
      let target = scrollContainer.querySelector<HTMLElement>(`[data-date="${key}"]`);
      if (!target) {
        const firstEvent = events.find((e) => e.date === key);
        if (firstEvent) {
          target = eventRefs.current.get(String(firstEvent.id)) || null;
        }
      }
      if (target) {
        scrollToTarget(target);
        return;
      }

      // 2) Not loaded yet — fetch a chunk around the date and then scroll.
      if (inFlightJumpRef.current) return;
      inFlightJumpRef.current = true;
      dispatchLoading({ type: 'jump:start' });
      setError(null);
      bumpInfiniteScrollResetKey();

      try {
        const windowEvents = await fetchAroundAndReplace(key);

        // Double rAF: with a React Query cache hit, fetchAroundAndReplace can return before
        // the next paint; one frame is not always enough for FeedMonths to mount [data-date].
        await new Promise<void>((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        );
        target = scrollContainer.querySelector<HTMLElement>(`[data-date="${key}"]`);
        if (!target) {
          const firstEvent = windowEvents.find((e) => e.date === key);
          if (firstEvent) {
            target = eventRefs.current.get(String(firstEvent.id)) || null;
          }
        }
        if (!target) {
          throw new Error(`Failed to locate target date after load: ${key}`);
        }
        scrollToTarget(target);
      } catch (e) {
        const message = e instanceof Error ? e.message : 'Failed to jump to date.';
        setError(message);
      } finally {
        dispatchLoading({ type: 'jump:end' });
        inFlightJumpRef.current = false;
      }
    },
    [clearHashFromUrl, events, fetchAroundAndReplace, scrollContainer, bumpInfiniteScrollResetKey],
  );

  useFeedHeaderConfigSync({
    setHeaderConfig,
    visibleEventDate,
    visibleEventDateRange,
    onDayClick: handleDayClick,
  });

  return (
    <main
      ref={setScrollContainer}
      className="h-[calc(100dvh-var(--header-h))] overflow-x-hidden overflow-y-auto scroll-pt-8 pb-5"
      tabIndex={0}
    >
      {isInitialLoading ? (
        <div className="flex h-96 items-center justify-center">
          <div className="text-lg">Loading events...</div>
        </div>
      ) : visibleError ? (
        <div className="flex h-96 items-center justify-center">
          <div className="text-lg text-red-600">Error: {visibleError}</div>
        </div>
      ) : (
        <div className="w-full px-8 md:px-8 py-8">
          {loading.jump ? (
            <div
              className="fixed left-1/2 -translate-x-1/2 z-50"
              style={{ top: 'calc(var(--header-h) + 8px)' }}
              aria-live="polite"
            >
              <div className="jump-toast-pulse rounded-lg border border-border bg-popover px-5 py-2.5 text-base text-popover-foreground shadow-lg">
                Jumping…
              </div>
            </div>
          ) : null}
          <div
            ref={topSentinelRef}
            className="h-px"
            aria-hidden
          />
          {isLoadingPrev ? (
            <div className="py-4 text-center text-gray-500">Loading previous…</div>
          ) : null}
          <div className="animate-in fade-in-0 duration-500 motion-reduce:animate-none">
            <FeedMonths
              events={events}
              registerEventRef={registerEventRef}
              eagerPosterIds={eagerPosterIds}
              priorityPosterId={priorityPosterId}
            />
          </div>

          <div
            ref={bottomSentinelRef}
            className="h-12"
            aria-hidden
          />
          {isLoadingNext ? (
            <div className="py-4 text-center text-gray-500">Loading more…</div>
          ) : null}
        </div>
      )}
    </main>
  );
}
