// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import type {
  rejectAdminGigCandidate,
  sendAdminGigCandidateToModeration,
} from '@/app/admin/_lib/admin-api';
import AdminGigCandidateCard from '@/app/admin/gig-candidates/_components/AdminGigCandidateCard';
import type { AdminGigCandidate } from '@/app/admin/gig-candidates/_lib/admin-gig-candidate';
import { GigCandidateStatusAPI } from '@/app/admin/gig-candidates/_lib/admin-gig-candidate';
import { createQueryClientWrapper, createTestQueryClient } from '@/test/react-query-client';

const { rejectGigCandidateMock, sendGigCandidateToModerationMock, toastMock } = vi.hoisted(() => ({
  rejectGigCandidateMock: vi.fn<typeof rejectAdminGigCandidate>(),
  sendGigCandidateToModerationMock: vi.fn<typeof sendAdminGigCandidateToModeration>(),
  toastMock: vi.fn(),
}));

vi.mock('@/app/admin/_lib/admin-api', () => ({
  rejectAdminGigCandidate: rejectGigCandidateMock,
  sendAdminGigCandidateToModeration: sendGigCandidateToModerationMock,
}));
vi.mock('@/hooks/use-toast', () => ({ toast: toastMock }));

const gigCandidate: AdminGigCandidate = {
  id: '507f1f77bcf86cd799439099',
  source: {
    type: 'user',
    userId: '42',
    displayName: 'Test User',
    isCurrentlyAdmin: true,
    telegramUsername: 'test_user',
    origin: { type: 'admin' },
  },
  locality: {
    id: 'locality-id',
    countryIso: 'ES',
    name: 'Barcelona',
  },
  venues: [{ id: 'venue-id', name: 'Razzmatazz' }],
  gigDraft: {
    communityIds: ['community-id'],
    title: 'Band',
    date: '2026-08-20',
  },
  status: GigCandidateStatusAPI.Approved,
  version: 3,
  intakePostUrl: 'https://t.me/c/123/77',
  moderationPostUrl: 'https://t.me/c/124/78',
  linkedGigPublicId: 'band-2026-08-20',
  createdAt: '2026-08-01T10:00:00.000Z',
  updatedAt: '2026-08-02T10:00:00.000Z',
};

function renderCard(gigCandidateToRender: AdminGigCandidate = gigCandidate) {
  return render(<AdminGigCandidateCard gigCandidate={gigCandidateToRender} />, {
    wrapper: createQueryClientWrapper(createTestQueryClient()),
  });
}

describe('AdminGigCandidateCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should show suggested names inline beside selected Venues', () => {
    renderCard({
      ...gigCandidate,
      status: GigCandidateStatusAPI.Reviewing,
      suggestedVenueNames: ['<b>Sala & Nueva</b>'],
    });

    const suggestions = screen.getByRole('group', { name: 'Suggested venues' });
    expect(within(suggestions).getByText('<b>Sala & Nueva</b>')).toBeVisible();
    expect(suggestions.querySelector('b')).toBeNull();
    expect(suggestions.parentElement).toHaveTextContent(
      'Razzmatazz, <b>Sala & Nueva</b> · Barcelona, Spain',
    );
    expect(screen.queryByRole('heading', { name: 'Suggested venues:' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Approval is blocked while/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Razzmatazz/ })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Open <b>Sala & Nueva</b> in Google Maps' }),
    ).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=%3Cb%3ESala%20%26%20Nueva%3C%2Fb%3E%20Barcelona%20Spain',
    );
  });

  it('should show suggested venues beside the locality when no existing Venues are selected', () => {
    renderCard({ ...gigCandidate, venues: [], suggestedVenueNames: ['Sala Nueva'] });

    const suggestions = screen.getByRole('group', { name: 'Suggested venues' });
    expect(suggestions.parentElement).toHaveTextContent('Sala Nueva · Barcelona, Spain');
    expect(screen.getByRole('link', { name: 'Open Sala Nueva in Google Maps' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=Sala%20Nueva%20Barcelona%20Spain',
    );
  });

  it('should show Gig Candidate post and linked gig links', () => {
    renderCard();

    expect(screen.queryByRole('group', { name: 'Suggested venues' })).not.toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Intake post' })).toHaveAttribute(
      'href',
      gigCandidate.intakePostUrl,
    );
    expect(screen.getByRole('link', { name: 'Moderation post' })).toHaveAttribute(
      'href',
      gigCandidate.moderationPostUrl,
    );
    const linkedGigLink = screen.getByRole('link', { name: 'Gig' });

    expect(linkedGigLink).toHaveAttribute('href', '/admin/gigs/band-2026-08-20');
    expect(linkedGigLink).toHaveClass('bg-primary', 'h-6', 'rounded-full', '[&_svg]:size-3.5');
    expect(linkedGigLink.querySelector('svg')).toBeInTheDocument();
    expect(linkedGigLink).toHaveTextContent('Gig');
    expect(linkedGigLink.parentElement?.firstElementChild).toBe(linkedGigLink);
    expect(
      screen.getByText('Source: user (admin) · Test User (currently admin) · TG: @test_user'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/42/)).not.toBeInTheDocument();
    expect(screen.queryByText('No intake post linked.')).not.toBeInTheDocument();
    expect(screen.queryByText('No moderation post linked.')).not.toBeInTheDocument();
  });

  it('should render no actions on a terminal preview', () => {
    renderCard();

    expect(screen.queryByRole('link', { name: 'Open' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
  });

  it('should version the poster URL with the GigCandidate version', () => {
    renderCard({
      ...gigCandidate,
      gigDraft: {
        ...gigCandidate.gigDraft,
        posterUrl: 'https://posters.example/gig-candidate.jpg?size=large',
      },
    });

    expect(screen.getByRole('img', { name: 'Band' })).toHaveAttribute(
      'src',
      'https://posters.example/gig-candidate.jpg?size=large&v=3',
    );
  });

  it('should truncate the ticket link', () => {
    const ticketsUrl = 'https://tickets.example/a-very-long-ticket-path';

    renderCard({
      ...gigCandidate,
      gigDraft: {
        ...gigCandidate.gigDraft,
        ticketsUrl,
      },
    });

    expect(screen.getByRole('link', { name: ticketsUrl })).toHaveClass(
      'block',
      'min-w-0',
      'truncate',
    );
  });

  it('should show the locality and country beside selected Venue map links', () => {
    renderCard();

    expect(screen.getByText('Razzmatazz')).toBeInTheDocument();
    expect(screen.getByText('Barcelona, Spain').parentElement).toHaveTextContent(
      'Razzmatazz · Barcelona, Spain',
    );
    expect(screen.getByRole('link', { name: 'Open Razzmatazz in Google Maps' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=Razzmatazz%20Barcelona%20Spain',
    );
  });

  it('should show the Locality as text when a GigCandidate has no Venue', () => {
    renderCard({ ...gigCandidate, venues: undefined });

    expect(screen.getByText('Barcelona, Spain')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Google Maps/ })).not.toBeInTheDocument();
  });

  it('should show Reject on a Reviewing detail view', () => {
    renderCard({ ...gigCandidate, status: GigCandidateStatusAPI.Reviewing });

    expect(screen.queryByRole('link', { name: 'Open' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Edit' })).toBeInTheDocument();
  });

  it('should render an empty messenger gigDraft safely', () => {
    renderCard({
      ...gigCandidate,
      source: {
        type: 'user',
        userId: 'user-7',
        isCurrentlyAdmin: false,
        origin: {
          type: 'messenger',
          messenger: 'Telegram',
        },
      },
      originalMessage: {
        text: 'Unstructured submission',
        url: 'https://t.me/c/123/42',
      },
      gigDraft: { communityIds: ['community-id'] },
      status: GigCandidateStatusAPI.New,
    });

    expect(screen.getByText('Untitled Gig Candidate')).toBeInTheDocument();
    expect(screen.queryByText('Invalid Date')).not.toBeInTheDocument();
    expect(screen.getByText('Source: user (Telegram)')).toBeInTheDocument();
    expect(screen.queryByText(/user-7/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send to moderation' })).toBeInTheDocument();
  });

  it('should show the original message as plain text with its Telegram link', () => {
    renderCard({
      ...gigCandidate,
      originalMessage: {
        text: '<b>Unstructured submission</b>\nSecond line',
        url: 'https://t.me/c/123/42',
      },
    });

    const originalMessage = screen.getByRole('region', { name: 'Original message' });

    expect(originalMessage.parentElement).toHaveClass('border-t', 'border-border', 'pt-2');
    expect(originalMessage).toHaveTextContent('<b>Unstructured submission</b> Second line');
    expect(originalMessage.querySelector('b')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open original message in Telegram' })).toHaveAttribute(
      'href',
      'https://t.me/c/123/42',
    );
  });

  it('should show an image-only original message without a constrained ratio', () => {
    renderCard({
      ...gigCandidate,
      originalMessage: {
        imageUrl: 'https://storage.example/suggestions/radiohead.jpg',
        url: 'https://t.me/c/123/42',
      },
    });

    const image = screen.getByRole('img', { name: 'Original suggestion' });

    expect(image).toHaveAttribute('src', 'https://storage.example/suggestions/radiohead.jpg');
    const imageTrigger = screen.getByRole('button', {
      name: 'Open original suggestion image',
    });
    expect(imageTrigger).toHaveClass('rounded-lg', 'cursor-zoom-in');
    expect(imageTrigger).not.toHaveClass('aspect-[3/4]');
    expect(image).toHaveClass('h-auto', 'object-contain', 'max-h-[32rem]');
    expect(screen.getByRole('link', { name: 'Open original message in Telegram' })).toHaveAttribute(
      'href',
      'https://t.me/c/123/42',
    );

    fireEvent.click(imageTrigger);

    expect(screen.getByRole('dialog', { name: 'Original suggestion' })).toBeInTheDocument();
  });

  it('should collapse and expand the original message text and image together', () => {
    renderCard({
      ...gigCandidate,
      originalMessage: {
        text: 'Radiohead in Barcelona',
        imageUrl: 'https://storage.example/suggestions/radiohead',
        url: 'https://t.me/c/123/42',
      },
    });

    const collapseButton = screen.getByRole('button', {
      name: 'Collapse original message',
    });

    expect(collapseButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Radiohead in Barcelona')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Original suggestion' })).toBeInTheDocument();

    fireEvent.click(collapseButton);

    const expandButton = screen.getByRole('button', {
      name: 'Expand original message',
    });
    expect(expandButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Radiohead in Barcelona')).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Original suggestion' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open original message in Telegram' })).toBeVisible();

    fireEvent.click(expandButton);

    expect(screen.getByText('Radiohead in Barcelona')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Original suggestion' })).toBeInTheDocument();
  });

  it('should omit the original message block when it is unavailable', () => {
    renderCard();

    expect(screen.queryByRole('region', { name: 'Original message' })).not.toBeInTheDocument();
  });

  it('should warn about both missing posts when neither expected post is linked', () => {
    renderCard({
      ...gigCandidate,
      source: {
        type: 'user',
        userId: 'user-7',
        isCurrentlyAdmin: false,
        origin: { type: 'form' },
      },
      intakePostUrl: undefined,
      moderationPostUrl: undefined,
    });

    expect(screen.getByText('No intake post linked.')).toBeInTheDocument();
    expect(screen.getByText('No moderation post linked.')).toBeInTheDocument();
  });

  it('should not warn about a missing moderation post for New', () => {
    renderCard({
      ...gigCandidate,
      status: GigCandidateStatusAPI.New,
      moderationPostUrl: undefined,
    });

    expect(screen.queryByText('No moderation post linked.')).not.toBeInTheDocument();
  });

  it('should not render a poster placeholder when the poster is absent', () => {
    renderCard();

    expect(screen.queryByLabelText('No poster')).not.toBeInTheDocument();
  });

  it('should not warn about Intake for an admin-origin Gig Candidate', () => {
    renderCard({ ...gigCandidate, intakePostUrl: undefined });

    expect(screen.queryByText('No intake post linked.')).not.toBeInTheDocument();
  });

  it('should show Edit and reject a Reviewing Gig Candidate with its loaded version', async () => {
    const reviewingGigCandidate = {
      ...gigCandidate,
      status: GigCandidateStatusAPI.Reviewing,
    };
    rejectGigCandidateMock.mockResolvedValueOnce({
      ...reviewingGigCandidate,
      status: GigCandidateStatusAPI.Rejected,
      version: 4,
    });
    renderCard(reviewingGigCandidate);

    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      `/admin/gig-candidates/${gigCandidate.id}/edit`,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));

    await waitFor(() => {
      expect(rejectGigCandidateMock).toHaveBeenCalledWith({
        gigCandidateId: gigCandidate.id,
        expectedVersion: gigCandidate.version,
      });
    });
    expect(toastMock).toHaveBeenCalledWith({ title: 'Gig Candidate rejected' });
  });
});
