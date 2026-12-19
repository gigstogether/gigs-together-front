import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseInfiniteScrollParams {
  scrollContainer: HTMLElement | null;
  readonly isEnabled: boolean;
  readonly canLoadMore: boolean;
  readonly isLoading: boolean;
  readonly onLoadMore: () => void;
  readonly rootMargin?: string;
  readonly requiresUserScroll?: boolean;
  /** When this value changes, infinite scroll treats user scroll as fresh (see `hasUserScrolledRef`). */
  readonly infiniteScrollResetKey?: string | number;
}

export interface UseInfiniteScrollResult {
  readonly sentinelRef: (node: HTMLDivElement | null) => void;
}

export function useInfiniteScroll(params: UseInfiniteScrollParams): UseInfiniteScrollResult {
  const {
    scrollContainer,
    isEnabled,
    isLoading,
    canLoadMore,
    onLoadMore,
    rootMargin = '400px 0px',
    requiresUserScroll = true,
    infiniteScrollResetKey,
  } = params;

  const hasUserScrolledRef = useRef(false);
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);

  const sentinelRef = useCallback((node: HTMLDivElement | null) => {
    setSentinel(node);
  }, []);

  useEffect(() => {
    if (!isEnabled || !scrollContainer) return;

    if (!requiresUserScroll) return;

    const mark = () => {
      hasUserScrolledRef.current = true;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const keys = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);
      if (keys.has(e.key)) mark();
    };

    scrollContainer.addEventListener('wheel', mark, { passive: true });
    scrollContainer.addEventListener('touchstart', mark, { passive: true });
    scrollContainer.addEventListener('pointerdown', mark, { passive: true });
    scrollContainer.addEventListener('keydown', onKeyDown);
    return () => {
      scrollContainer.removeEventListener('wheel', mark);
      scrollContainer.removeEventListener('touchstart', mark);
      scrollContainer.removeEventListener('pointerdown', mark);
      scrollContainer.removeEventListener('keydown', onKeyDown);
    };
  }, [isEnabled, requiresUserScroll, scrollContainer]);

  useEffect(() => {
    hasUserScrolledRef.current = false;
  }, [infiniteScrollResetKey]);

  useEffect(() => {
    if (!isEnabled || !sentinel || !scrollContainer) return;

    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.some((e) => e.isIntersecting);
        if (!hit) return;
        if (requiresUserScroll && !hasUserScrolledRef.current) return;
        if (!canLoadMore || isLoading) return;
        onLoadMore();
      },
      {
        root: scrollContainer,
        rootMargin,
        threshold: 0,
      },
    );

    io.observe(sentinel);
    return () => io.disconnect();
  }, [
    isEnabled,
    canLoadMore,
    isLoading,
    onLoadMore,
    requiresUserScroll,
    rootMargin,
    scrollContainer,
    sentinel,
  ]);

  return { sentinelRef };
}
