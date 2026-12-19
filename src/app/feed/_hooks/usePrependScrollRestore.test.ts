// @vitest-environment jsdom

import { renderHook } from '@testing-library/react';
import type { Event } from '@/lib/types';
import { usePrependScrollRestore } from './usePrependScrollRestore';

describe('usePrependScrollRestore', () => {
  it('should keep the visible concert in place when earlier concerts are added inside the feed', () => {
    const event: Event = {
      id: 'existing',
      date: '2026-12-18',
      title: 'Existing concert',
      locality: { id: 'city', countryIso: 'ES', name: 'Barcelona' },
      venues: [{ id: 'venue', name: 'Venue' }],
    };
    const scrollContainer = document.createElement('main');
    const anchor = document.createElement('div');
    anchor.dataset.eventId = event.id;
    scrollContainer.appendChild(anchor);
    vi.spyOn(scrollContainer, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 45));
    const anchorRect = vi
      .spyOn(anchor, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(0, 80));
    const scrollBy = vi.fn();
    scrollContainer.scrollBy = scrollBy;
    const { result, rerender } = renderHook(
      ({ events }) => usePrependScrollRestore({ events, scrollContainer }),
      { initialProps: { events: [event] } },
    );

    result.current.capture();
    anchorRect.mockReturnValue(new DOMRect(0, 260));
    rerender({ events: [{ ...event, id: 'earlier', date: '2026-12-17' }, event] });

    expect(scrollBy).toHaveBeenCalledWith({ top: 180, behavior: 'auto' });
  });
});
