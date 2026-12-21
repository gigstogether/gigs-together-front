import { render, screen, within } from '@testing-library/react';

import { GigCard } from '@/app/feed/_components/GigCard';
import type { Event } from '@/lib/types';

vi.mock('@/components/GigPoster', () => ({
  GigPoster: ({ title }: { title: string }) => <div>{title}</div>,
}));

vi.mock('@/components/ShareButton', () => ({
  ShareButton: () => <button aria-label="Copy link">Copy link</button>,
}));

vi.mock('@/env/client-env', () => ({
  clientEnv: {
    telegramUrl: undefined,
  },
}));

const gig: Event = {
  id: 'radiohead barcelona',
  title: 'Radiohead',
  date: '2026-06-12',
  locality: {
    id: 'locality-id',
    countryIso: 'ES',
    name: 'Barcelona',
    qualifier: 'Catalonia',
  },
  venues: [
    { id: 'venue-1', name: 'Palau Sant Jordi' },
    { id: 'venue-2', name: 'Sala Apolo' },
  ],
};

describe('GigCard', () => {
  it('should render the title as plain text and show the share button', () => {
    render(<GigCard gig={gig} />);

    expect(screen.getByText('Radiohead')).toHaveClass('truncate');
    expect(screen.queryByRole('link', { name: 'Radiohead' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
    expect(screen.queryByText('· Barcelona (Catalonia), Spain')).not.toBeInTheDocument();
    expect(screen.getByTitle('Palau Sant Jordi, Sala Apolo')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Open Palau Sant Jordi in Google Maps' }),
    ).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=Palau%20Sant%20Jordi%20Barcelona%20(Catalonia)%20Spain',
    );
    expect(screen.getByRole('link', { name: 'Open Sala Apolo in Google Maps' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=Sala%20Apolo%20Barcelona%20(Catalonia)%20Spain',
    );
  });

  it('should show Find company before the share button when a Telegram post is available', () => {
    const postUrl = 'https://t.me/gigs/42';

    render(<GigCard gig={{ ...gig, postUrl }} />);

    const findCompany = screen.getByRole('link', { name: 'Find company' });
    expect(findCompany).toHaveAttribute('href', postUrl);
    expect(findCompany).toAppearBefore(screen.getByRole('button', { name: 'Copy link' }));
  });

  it('should include the weekday in the badge when the gig lasts one day', () => {
    render(<GigCard gig={gig} />);

    const badge = within(screen.getByTitle('Fri, 12 Jun 2026'));
    expect(badge.getByText('Jun')).toBeVisible();
    expect(badge.getByText('12')).toBeVisible();
    expect(badge.getByText('Fri')).toBeVisible();
    expect(screen.queryByText('·')).not.toBeInTheDocument();
  });

  it('should show an icon-only tickets link when a tickets URL is available', () => {
    const ticketsUrl = 'https://example.com/tickets';

    render(<GigCard gig={{ ...gig, ticketsUrl }} />);

    expect(screen.getByRole('link', { name: 'Open tickets' })).toHaveAttribute('href', ticketsUrl);
    expect(screen.queryByText('Tickets')).not.toBeInTheDocument();
  });

  it('should omit the separator before tickets when there is no venue', () => {
    render(<GigCard gig={{ ...gig, venues: [], ticketsUrl: 'https://example.com/tickets' }} />);

    expect(screen.getByRole('link', { name: 'Open tickets' })).toBeVisible();
    expect(screen.queryByText('·')).not.toBeInTheDocument();
  });

  it('should repeat the month for both dates when the gig spans days in one month', () => {
    render(<GigCard gig={{ ...gig, date: '2027-01-01', endDate: '2027-01-05' }} />);

    const badge = within(screen.getByTitle('Fri, 1 Jan 2027 - Tue, 5 Jan 2027'));
    const [startMonth, endMonth] = badge.getAllByText('Jan');
    const dash = badge.getByText('–');
    expect(startMonth).toAppearBefore(badge.getByText('1'));
    expect(badge.getByText('Fri')).toAppearBefore(dash);
    expect(dash).toAppearBefore(endMonth);
    expect(badge.getByText('5')).toAppearBefore(badge.getByText('Tue'));
  });

  it('should pair each month with its day and weekday when the gig spans different months', () => {
    render(<GigCard gig={{ ...gig, date: '2026-12-31', endDate: '2027-01-02' }} />);

    const badge = within(screen.getByTitle('Thu, 31 Dec 2026 - Sat, 2 Jan 2027'));
    expect(badge.getByText('Dec')).toAppearBefore(badge.getByText('31'));
    expect(badge.getByText('Thu')).toAppearBefore(badge.getByText('–'));
    expect(badge.getByText('–')).toAppearBefore(badge.getByText('Jan'));
    expect(badge.getByText('2')).toAppearBefore(badge.getByText('Sat'));
  });

  it('should show a single day when the end date is the same as the start date', () => {
    render(<GigCard gig={{ ...gig, endDate: gig.date }} />);

    expect(screen.getByText('12')).toBeVisible();
    expect(screen.getByText('Fri')).toBeVisible();
  });

  it('should open Google Calendar from the date badge when a calendar link is available', () => {
    const calendarUrl = 'https://calendar.google.com/calendar/render?action=TEMPLATE';

    render(<GigCard gig={{ ...gig, calendarUrl }} />);

    expect(
      screen.getByRole('link', { name: 'Add to Google Calendar: Fri, 12 Jun 2026' }),
    ).toHaveAttribute('href', calendarUrl);
  });

  it('should include the full date range in the calendar link label when the gig spans multiple days', () => {
    const calendarUrl = 'https://calendar.google.com/calendar/render?action=TEMPLATE';

    render(<GigCard gig={{ ...gig, date: '2027-01-01', endDate: '2027-01-05', calendarUrl }} />);

    expect(
      screen.getByRole('link', {
        name: 'Add to Google Calendar: Fri, 1 Jan 2027 - Tue, 5 Jan 2027',
      }),
    ).toHaveAttribute('href', calendarUrl);
  });
});
