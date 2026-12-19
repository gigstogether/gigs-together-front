// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';

import { useInfiniteScroll } from './useInfiniteScroll';

describe('useInfiniteScroll', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should observe the sentinel inside the feed scroll container when the feed is ready', () => {
    const scrollContainer = document.createElement('main');
    const sentinel = document.createElement('div');
    scrollContainer.appendChild(sentinel);
    const observe = vi.fn();
    const observer = vi.fn(function () {
      return { observe, disconnect: vi.fn() };
    });
    vi.stubGlobal('IntersectionObserver', observer);

    const { result } = renderHook(() =>
      useInfiniteScroll({
        isEnabled: true,
        canLoadMore: true,
        isLoading: false,
        onLoadMore: vi.fn(),
        scrollContainer,
      }),
    );
    act(() => result.current.sentinelRef(sentinel));

    expect(observer).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ root: scrollContainer }),
    );
    expect(observe).toHaveBeenCalledWith(sentinel);
  });
});
