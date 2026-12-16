// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';

import { useSuggestGigSubmit } from '@/app/(default)/suggest/_hooks/use-suggest-gig-submit';
import type {
  GigCandidateCreateResponse,
  GigCandidateCreateApiParams,
} from '@/app/(default)/suggest/_lib/gig-candidate-api';
import type { SuggestGigFormValues } from '@/app/(default)/suggest/_lib/suggest-form.shared';
import { createQueryClientWrapper, createTestQueryClient } from '@/test/react-query-client';
import { ApiNetworkError } from '@/lib/api-errors';

const { toastMock } = vi.hoisted(() => ({
  toastMock: vi.fn(),
}));

const { createGigCandidateMock } = vi.hoisted(() => ({
  createGigCandidateMock:
    vi.fn<(params: GigCandidateCreateApiParams) => Promise<GigCandidateCreateResponse>>(),
}));

vi.mock('@/hooks/use-toast', () => ({
  toast: toastMock,
}));

vi.mock('@/app/(default)/suggest/_lib/gig-candidate-api', () => ({
  createGigCandidate: createGigCandidateMock,
}));

const DEFAULT_SUBMIT_VALUES: SuggestGigFormValues = {
  communityId: 'community-id',
  countryIso: 'ES',
  localityId: 'locality-id',
  title: 'Arctic Monkeys',
  date: '2026-07-01',
  endDate: '',
  venues: [
    { kind: 'existing', id: 'venue-id-1', name: 'Razzmatazz' },
    { kind: 'existing', id: 'venue-id-2', name: 'Sala Apolo' },
  ],
  ticketsUrl: 'https://tickets.example/gig',
};

describe('useSuggestGigSubmit', () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('should call createGigCandidate and onSuccess when submission succeeds', async () => {
    const queryClient = createTestQueryClient();
    createGigCandidateMock.mockResolvedValueOnce({ id: '507f1f77bcf86cd799439099' });
    const onSuccess = vi.fn();

    const { result } = renderHook(
      () =>
        useSuggestGigSubmit({
          posterFile: null,
          posterUrl: 'https://images.example/poster.png',
          onSuccess,
        }),
      {
        wrapper: createQueryClientWrapper(queryClient),
      },
    );

    await act(async () => {
      await result.current.onSubmit(DEFAULT_SUBMIT_VALUES);
    });

    expect(createGigCandidateMock).toHaveBeenCalledWith({
      gig: {
        communityId: 'community-id',
        localityId: 'locality-id',
        venueIds: ['venue-id-1', 'venue-id-2'],
        title: 'Arctic Monkeys',
        date: '2026-07-01',
        ticketsUrl: 'https://tickets.example/gig',
      },
      poster: {
        mode: 'url',
        file: null,
        url: 'https://images.example/poster.png',
      },
    });
    expect(onSuccess).toHaveBeenCalledWith({ id: '507f1f77bcf86cd799439099' });
  });

  it('should split mixed venues and omit blank rows when building the request', async () => {
    createGigCandidateMock.mockResolvedValueOnce({ id: 'gig-candidate-id' });
    const { result } = renderHook(
      () => useSuggestGigSubmit({ posterFile: null, posterUrl: '', onSuccess: vi.fn() }),
      { wrapper: createQueryClientWrapper(createTestQueryClient()) },
    );

    await act(async () => {
      await result.current.onSubmit({
        ...DEFAULT_SUBMIT_VALUES,
        venues: [
          { kind: 'existing', id: 'venue-id', name: 'Hall' },
          { kind: 'custom', text: ' New Hall ' },
          { kind: 'custom', text: '' },
        ],
      });
    });

    expect(createGigCandidateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        gig: expect.objectContaining({ venueIds: ['venue-id'], suggestedVenueNames: ['New Hall'] }),
      }),
    );
  });

  it('should include endDate when submitting a date range', async () => {
    const queryClient = createTestQueryClient();
    createGigCandidateMock.mockResolvedValueOnce({ id: '507f1f77bcf86cd799439099' });
    const { result } = renderHook(
      () =>
        useSuggestGigSubmit({
          posterFile: null,
          posterUrl: '',
          onSuccess: vi.fn(),
        }),
      { wrapper: createQueryClientWrapper(queryClient) },
    );

    await act(async () => {
      await result.current.onSubmit({ ...DEFAULT_SUBMIT_VALUES, endDate: '2026-07-02' });
    });

    expect(createGigCandidateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        gig: expect.objectContaining({ date: '2026-07-01', endDate: '2026-07-02' }),
      }),
    );
  });

  it.each(['date', 'ticketsUrl'])(
    'should omit %s when submitting an empty value',
    async (field) => {
      const queryClient = createTestQueryClient();
      createGigCandidateMock.mockResolvedValueOnce({ id: '507f1f77bcf86cd799439099' });

      const { result } = renderHook(
        () =>
          useSuggestGigSubmit({
            posterFile: null,
            posterUrl: '',
            onSuccess: vi.fn(),
          }),
        {
          wrapper: createQueryClientWrapper(queryClient),
        },
      );

      await act(async () => {
        await result.current.onSubmit({
          ...DEFAULT_SUBMIT_VALUES,
          [field]: '',
        });
      });

      const createParams = createGigCandidateMock.mock.calls[0]?.[0];
      expect(createParams?.gig).not.toHaveProperty(field);
    },
  );

  it('should show validation toast and skip submit when poster URL is invalid', async () => {
    const queryClient = createTestQueryClient();
    const onSuccess = vi.fn();

    const { result } = renderHook(
      () =>
        useSuggestGigSubmit({
          posterFile: null,
          posterUrl: 'not-a-url',
          onSuccess,
        }),
      {
        wrapper: createQueryClientWrapper(queryClient),
      },
    );

    await act(async () => {
      await result.current.onSubmit(DEFAULT_SUBMIT_VALUES);
    });

    expect(toastMock).toHaveBeenCalledWith({
      title: 'Invalid poster URL',
      description: 'Please paste a valid image URL.',
      variant: 'destructive',
    });
    expect(createGigCandidateMock).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('should show error toast when createGigCandidate rejects', async () => {
    const queryClient = createTestQueryClient();
    createGigCandidateMock.mockRejectedValueOnce(new Error('API down'));
    const onSuccess = vi.fn();

    const { result } = renderHook(
      () =>
        useSuggestGigSubmit({
          posterFile: null,
          posterUrl: '',
          onSuccess,
        }),
      {
        wrapper: createQueryClientWrapper(queryClient),
      },
    );

    await act(async () => {
      await result.current.onSubmit(DEFAULT_SUBMIT_VALUES);
    });

    expect(toastMock).toHaveBeenCalledWith({
      title: "Couldn't submit",
      description: 'API down',
      variant: 'destructive',
    });
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('should show the propagated authentication error', async () => {
    const queryClient = createTestQueryClient();
    createGigCandidateMock.mockRejectedValueOnce(new Error('Telegram data expired'));
    const onSuccess = vi.fn();

    const { result } = renderHook(
      () =>
        useSuggestGigSubmit({
          posterFile: null,
          posterUrl: '',
          onSuccess,
        }),
      {
        wrapper: createQueryClientWrapper(queryClient),
      },
    );

    await act(async () => {
      await result.current.onSubmit(DEFAULT_SUBMIT_VALUES);
    });

    expect(toastMock).toHaveBeenCalledWith({
      title: "Couldn't submit",
      description: 'Telegram data expired',
      variant: 'destructive',
    });
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('should hide network diagnostics from the error toast', async () => {
    const queryClient = createTestQueryClient();
    createGigCandidateMock.mockRejectedValueOnce(
      new ApiNetworkError({
        method: 'POST',
        url: 'https://api.example.com/v1/gig-candidates',
        cause: new TypeError('Failed to fetch'),
      }),
    );
    const onSuccess = vi.fn();

    const { result } = renderHook(
      () =>
        useSuggestGigSubmit({
          posterFile: null,
          posterUrl: '',
          onSuccess,
        }),
      {
        wrapper: createQueryClientWrapper(queryClient),
      },
    );

    await act(async () => {
      await result.current.onSubmit(DEFAULT_SUBMIT_VALUES);
    });

    expect(toastMock).toHaveBeenCalledWith({
      title: "Couldn't submit",
      description: 'Unable to reach the server. Please try again later.',
      variant: 'destructive',
    });
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
