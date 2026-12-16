import { render, screen } from '@testing-library/react';

import { VenueMapLinks } from '@/components/VenueMapLinks';

describe('VenueMapLinks', () => {
  it('should retain an accessible map link without duplicating the name when rendered as an icon', () => {
    render(
      <VenueMapLinks
        venues={[{ name: 'Sala Nueva' }]}
        locale="en"
        isIconOnly
      />,
    );

    const link = screen.getByRole('link', { name: 'Open Sala Nueva in Google Maps' });
    expect(link).toHaveAttribute('title', 'Google Maps');
    expect(link).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=Sala%20Nueva',
    );
    expect(screen.queryByText('Sala Nueva')).not.toBeInTheDocument();
  });

  it('should search by name when a venue has no catalog ID or locality', () => {
    render(
      <VenueMapLinks
        venues={[{ name: 'Sala & Nueva / #1' }]}
        locale="en"
      />,
    );

    expect(
      screen.getByRole('link', { name: 'Open Sala & Nueva / #1 in Google Maps' }),
    ).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=Sala%20%26%20Nueva%20%2F%20%231',
    );
  });

  it('should render a separate map link for every Venue', () => {
    render(
      <VenueMapLinks
        venues={[
          { id: 'venue-1', name: 'Auditori Fòrum CCIB' },
          { id: 'venue-2', name: 'Bar Ceferino' },
        ]}
        locality={{
          countryIso: 'ES',
          name: 'Barcelona',
        }}
        locale="en"
      />,
    );

    expect(
      screen.getByRole('link', { name: 'Open Auditori Fòrum CCIB in Google Maps' }),
    ).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=Auditori%20F%C3%B2rum%20CCIB%20Barcelona%20Spain',
    );
    expect(screen.getByRole('link', { name: 'Open Bar Ceferino in Google Maps' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=Bar%20Ceferino%20Barcelona%20Spain',
    );
    expect(screen.queryByText(/Barcelona, Spain/)).not.toBeInTheDocument();
  });
});
