// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react';

import EditGigFormClient from '@/app/admin/gigs/_components/EditGigFormClient';

const mockPush = vi.fn();
const mockBack = vi.fn();
const mockOnSubmit = vi.fn();
const mockRetryLoadingGig = vi.fn<() => Promise<void>>();

const mockUseEditGigFormData = vi.fn();
const mockUseGigSubmit = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
  }),
}));

vi.mock('@/hooks/use-toast', () => ({
  toast: vi.fn(),
}));

vi.mock('@/app/admin/gigs/_hooks/useEditGigFormData', () => ({
  useEditGigFormData: (...args: Parameters<typeof mockUseEditGigFormData>) =>
    mockUseEditGigFormData(...args),
}));

vi.mock('@/app/admin/gigs/_hooks/useGigSubmit', () => ({
  useGigSubmit: (...args: Parameters<typeof mockUseGigSubmit>) => mockUseGigSubmit(...args),
}));

vi.mock('@/app/admin/gigs/_components/gig-form/GigFormFields', () => ({
  default: () => <div data-testid="gig-form-fields" />,
}));

vi.mock('@/components/PosterField', () => ({
  default: () => <div data-testid="poster-field" />,
}));

function renderClient() {
  return render(
    <EditGigFormClient
      countries={[{ iso: 'ES', name: 'Spain' }]}
      communityOptions={[
        {
          value: 'community-id',
          label: 'Barcelona',
          defaultLocality: {
            id: '507f1f77bcf86cd799439011',
            countryIso: 'ES',
            name: 'Barcelona',
            timeZone: 'Europe/Madrid',
          },
          coverageLocalityIds: ['507f1f77bcf86cd799439011'],
        },
      ]}
      gigPublicId="radiohead-barcelona"
    />,
  );
}

describe('EditGigFormClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRetryLoadingGig.mockResolvedValue(undefined);
    mockUseEditGigFormData.mockReturnValue({
      existingPosterUrl: 'https://images.example/poster.png',
      gigVersion: 4,
      isLoadingGig: false,
      loadGigError: null,
      isPrefilled: true,
      retryLoadingGig: mockRetryLoadingGig,
    });

    mockUseGigSubmit.mockReturnValue({
      isSubmitting: false,
      onSubmit: mockOnSubmit,
    });
  });

  it('should keep the save button outside scrolling fields when the gig is loaded', () => {
    renderClient();
    const form = screen.getByRole('form', { name: 'Edit gig' });
    const button = screen.getByRole('button', { name: 'Save changes' });
    const scrollArea = screen
      .getByTestId('gig-form-fields')
      .closest('[data-slot="gig-form-scroll"]');

    expect(scrollArea).toContainElement(screen.getByTestId('poster-field'));
    expect(scrollArea).not.toContainElement(button);
    expect(scrollArea?.parentElement).toBe(form);
    expect(button.parentElement?.parentElement).toBe(form);
    expect(button).toHaveAttribute('type', 'submit');
  });

  it('should show loading feedback without editing controls when the gig is loading', () => {
    mockUseEditGigFormData.mockReturnValue({
      existingPosterUrl: '',
      gigVersion: null,
      isLoadingGig: true,
      loadGigError: null,
      isPrefilled: false,
      retryLoadingGig: mockRetryLoadingGig,
    });

    renderClient();

    expect(screen.getByText('Loading…')).toBeVisible();
    expect(screen.queryByTestId('gig-form-fields')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  });

  it('should retry loading when the error view retry button is clicked', () => {
    mockUseEditGigFormData.mockReturnValue({
      existingPosterUrl: '',
      gigVersion: null,
      isLoadingGig: false,
      loadGigError: 'Gig could not be loaded.',
      isPrefilled: false,
      retryLoadingGig: mockRetryLoadingGig,
    });
    renderClient();
    expect(screen.getByText('Error: Gig could not be loaded.')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(mockRetryLoadingGig).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
  });

  it('should disable the footer submit button when the gig is being saved', () => {
    mockUseGigSubmit.mockReturnValue({
      isSubmitting: true,
      onSubmit: mockOnSubmit,
    });

    renderClient();

    expect(screen.getByRole('button', { name: 'Submitting...' })).toBeDisabled();
  });

  it('should show the edit form without a removed Gig status badge', () => {
    mockUseEditGigFormData.mockReturnValue({
      existingPosterUrl: 'https://images.example/poster.png',
      gigVersion: 4,
      isLoadingGig: false,
      loadGigError: null,
      isPrefilled: true,
      retryLoadingGig: mockRetryLoadingGig,
    });

    renderClient();

    expect(screen.getByText('Edit gig')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Status:/)).not.toBeInTheDocument();
  });

  it('should not show gig status while edit data is still unavailable', () => {
    mockUseEditGigFormData.mockReturnValue({
      existingPosterUrl: '',
      gigVersion: null,
      isLoadingGig: false,
      loadGigError: null,
      isPrefilled: true,
      retryLoadingGig: mockRetryLoadingGig,
    });

    renderClient();

    expect(screen.queryByLabelText(/Status:/)).not.toBeInTheDocument();
    expect(screen.queryByText('Status')).not.toBeInTheDocument();
  });
});
