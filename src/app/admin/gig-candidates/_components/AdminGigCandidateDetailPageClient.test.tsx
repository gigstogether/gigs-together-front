// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';

import type { fetchAdminGigCandidateById } from '@/app/admin/_lib/admin-api';
import AdminGigCandidateDetailPageClient from '@/app/admin/gig-candidates/_components/AdminGigCandidateDetailPageClient';
import type { AdminGigCandidate } from '@/app/admin/gig-candidates/_lib/admin-gig-candidate';
import { GigCandidateStatusAPI } from '@/app/admin/gig-candidates/_lib/admin-gig-candidate';
import { createQueryClientWrapper, createTestQueryClient } from '@/test/react-query-client';

const { fetchGigCandidateMock } = vi.hoisted(() => ({
  fetchGigCandidateMock: vi.fn<typeof fetchAdminGigCandidateById>(),
}));

vi.mock('@/app/admin/_lib/admin-api', () => ({
  fetchAdminGigCandidateById: fetchGigCandidateMock,
}));
vi.mock('@/app/admin/gig-candidates/_components/AdminGigCandidateForm', () => ({
  default: () => <div data-testid="gigCandidate-draft-form" />,
}));
vi.mock('@/app/admin/gig-candidates/_components/AdminGigCandidateCard', () => ({
  default: () => <div data-testid="gigCandidate-card" />,
}));

function createGigCandidate(status: GigCandidateStatusAPI): AdminGigCandidate {
  return {
    id: 'gigCandidate-42',
    source: {
      type: 'user',
      userId: 'user-7',
      isCurrentlyAdmin: false,
      origin: { type: 'form' },
    },
    originalMessage: {
      text: 'Original submission',
      url: 'https://t.me/c/123/42',
    },
    gigDraft: { communityIds: ['community-id'], title: 'Band' },
    status,
    version: 3,
    createdAt: '2026-08-01T10:00:00.000Z',
    updatedAt: '2026-08-02T10:00:00.000Z',
  };
}

function renderView(status: GigCandidateStatusAPI) {
  fetchGigCandidateMock.mockResolvedValueOnce(createGigCandidate(status));
  return render(
    <AdminGigCandidateDetailPageClient
      mode="view"
      gigCandidateId="gigCandidate-42"
    />,
    { wrapper: createQueryClientWrapper(createTestQueryClient()) },
  );
}

function renderEdit(status: GigCandidateStatusAPI) {
  fetchGigCandidateMock.mockResolvedValueOnce(createGigCandidate(status));
  return render(
    <AdminGigCandidateDetailPageClient
      mode="edit"
      countries={[{ iso: 'ES', name: 'Spain' }]}
      communityOptions={[
        {
          value: 'default-community-id',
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
      gigCandidateId="gigCandidate-42"
    />,
    { wrapper: createQueryClientWrapper(createTestQueryClient()) },
  );
}

describe('AdminGigCandidateDetailPageClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render the card with its actions on the view page', async () => {
    renderView(GigCandidateStatusAPI.Reviewing);

    expect(await screen.findByTestId('gigCandidate-card')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Gig Candidates/ })).toHaveAttribute(
      'href',
      '/admin/gig-candidates?status=reviewing',
    );
    expect(screen.queryByTestId('gigCandidate-draft-form')).not.toBeInTheDocument();
  });

  it('should show the edit form without a reject action when Reviewing', async () => {
    renderEdit(GigCandidateStatusAPI.Reviewing);

    expect(await screen.findByTestId('gigCandidate-draft-form')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('gigCandidate-card')).not.toBeInTheDocument();
  });

  it('should reject the edit route when status is terminal', async () => {
    renderEdit(GigCandidateStatusAPI.Approved);

    expect(
      await screen.findByText('Only Reviewing Gig Candidates can be edited.'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('gigCandidate-card')).not.toBeInTheDocument();
    expect(screen.queryByTestId('gigCandidate-draft-form')).not.toBeInTheDocument();
  });
});
