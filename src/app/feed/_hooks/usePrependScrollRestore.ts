import { useCallback, useLayoutEffect, useRef } from 'react';
import type { Event } from '@/lib/types';

export interface ScrollAnchor {
  readonly eventId: string;
  readonly topPx: number;
}

export interface UsePrependScrollRestoreParams {
  readonly events: readonly Event[];
  scrollContainer: HTMLElement | null;
}

export interface UsePrependScrollRestoreResult {
  readonly capture: () => void;
  readonly clear: () => void;
}

export function usePrependScrollRestore(
  params: UsePrependScrollRestoreParams,
): UsePrependScrollRestoreResult {
  const { events, scrollContainer } = params;
  const pendingRef = useRef<ScrollAnchor | null>(null);

  const clear = useCallback(() => {
    pendingRef.current = null;
  }, []);

  const capture = useCallback(() => {
    if (!scrollContainer) return;

    const els = Array.from(scrollContainer.querySelectorAll<HTMLElement>('[data-event-id]'));
    if (els.length === 0) return;

    const containerTop = scrollContainer.getBoundingClientRect().top;
    let bestBelow: { el: HTMLElement; top: number } | null = null;
    let bestAbove: { el: HTMLElement; top: number } | null = null;

    for (const el of els) {
      const top = el.getBoundingClientRect().top - containerTop;
      if (top >= 0) {
        if (!bestBelow || top < bestBelow.top) bestBelow = { el, top };
      } else {
        if (!bestAbove || top > bestAbove.top) bestAbove = { el, top };
      }
    }

    const target = (bestBelow ?? bestAbove)?.el;
    const topPx = (bestBelow ?? bestAbove)?.top;
    const eventId = target?.dataset.eventId;
    if (!target || topPx === undefined || !eventId) return;
    pendingRef.current = { eventId, topPx };
  }, [scrollContainer]);

  useLayoutEffect(() => {
    const pending = pendingRef.current;
    if (!pending || !scrollContainer) return;

    const el = scrollContainer.querySelector<HTMLElement>(`[data-event-id="${pending.eventId}"]`);
    if (!el) {
      pendingRef.current = null;
      return;
    }

    const nextTop = el.getBoundingClientRect().top - scrollContainer.getBoundingClientRect().top;
    const delta = nextTop - pending.topPx;
    if (delta !== 0) scrollContainer.scrollBy({ top: delta, behavior: 'auto' });
    pendingRef.current = null;
  }, [events, scrollContainer]);

  return { capture, clear };
}
