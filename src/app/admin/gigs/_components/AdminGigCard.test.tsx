import { render, screen } from '@testing-library/react';

import AdminGigCard from './AdminGigCard';
import type { AdminGigDetail } from '../_lib/types';

vi.mock('./AdminGigPreviewActions', () => ({ default: () => <div>actions</div> }));

const gig: AdminGigDetail = {
  publicId: 'gig-2026-09-17',
  communityIds: ['community-id'],
  venueIds: ['venue-id'],
  locality: { id: 'locality-id', countryIso: 'ES', name: 'Barcelona' },
  venues: [{ id: 'venue-id', name: 'Venue' }],
  title: 'Gig',
  isVisible: false,
  version: 3,
  source: {
    type: 'user',
    userId: 'internal-user-id',
    displayName: 'Test Admin',
    isCurrentlyAdmin: true,
    telegramUsername: 'test_admin',
    origin: { type: 'admin' },
  },
  date: '2026-09-17',
};

describe('AdminGigCard', () => {
  it('should show source and hidden visibility without a status badge', () => {
    render(<AdminGigCard gig={gig} />);
    expect(screen.getByLabelText('Hidden')).toBeInTheDocument();
    expect(
      screen.getByText('Source: user (admin) · Test Admin (currently admin) · TG: @test_admin'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/internal-user-id/)).not.toBeInTheDocument();
    expect(screen.queryByText('Public view')).not.toBeInTheDocument();
  });

  it('should show a non-admin submitter name without an admin marker', () => {
    render(
      <AdminGigCard
        gig={{
          ...gig,
          source: {
            type: 'user',
            userId: 'internal-user-id',
            displayName: 'Test User',
            isCurrentlyAdmin: false,
            origin: { type: 'form' },
          },
        }}
      />,
    );

    expect(screen.getByText('Source: user (form) · Test User')).toBeInTheDocument();
    expect(screen.queryByText(/internal-user-id/)).not.toBeInTheDocument();
  });

  it('should show the moderation link separately beside the source text', () => {
    render(<AdminGigCard gig={{ ...gig, moderationPostUrl: 'https://t.me/moderation/42' }} />);

    const source = screen.getByText(
      'Source: user (admin) · Test Admin (currently admin) · TG: @test_admin',
    );
    const link = screen.getByRole('link', { name: 'Moderation post' });
    expect(source).not.toContainElement(link);
    expect(source.parentElement).toContainElement(link);
    expect(link).toHaveAttribute('href', 'https://t.me/moderation/42');
  });

  it('should version the poster URL with the Gig version', () => {
    render(
      <AdminGigCard
        gig={{
          ...gig,
          posterUrl: 'https://posters.example/gig.jpg?size=large',
        }}
      />,
    );

    expect(screen.getByRole('img', { name: 'Gig' })).toHaveAttribute(
      'src',
      'https://posters.example/gig.jpg?size=large&v=3',
    );
  });

  it('should truncate the ticket link', () => {
    const ticketsUrl = 'https://tickets.example/a-very-long-ticket-path';

    render(<AdminGigCard gig={{ ...gig, ticketsUrl }} />);

    expect(screen.getByRole('link', { name: ticketsUrl })).toHaveClass(
      'block',
      'min-w-0',
      'truncate',
    );
  });

  it('should show the locality and country beside Venue map links', () => {
    render(<AdminGigCard gig={gig} />);

    expect(screen.getByText('Barcelona, Spain').parentElement).toHaveTextContent(
      'Venue · Barcelona, Spain',
    );
    expect(screen.getByRole('link', { name: 'Open Venue in Google Maps' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=Venue%20Barcelona%20Spain',
    );
  });

  it('should include the locality qualifier in the displayed context', () => {
    render(
      <AdminGigCard gig={{ ...gig, locality: { ...gig.locality, qualifier: 'Catalonia' } }} />,
    );

    expect(screen.getByText('Barcelona (Catalonia), Spain')).toBeVisible();
  });
});
