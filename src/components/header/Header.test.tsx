import { render, screen, within } from '@testing-library/react';

import Header from '@/components/header/Header';

vi.mock('server-only', () => ({}));

const mockServerEnv = vi.hoisted(() => ({
  isDevelopment: false,
  isStaging: false,
}));

vi.mock('@/env/server-env', () => ({
  serverEnv: mockServerEnv,
}));

vi.mock('@/components/header/HeaderActions', () => ({
  default: () => <div data-testid="header-actions" />,
}));

describe('Header', () => {
  beforeEach(() => {
    mockServerEnv.isDevelopment = false;
    mockServerEnv.isStaging = false;
  });

  it('should render center slot children', () => {
    render(
      <Header communityName="Barcelona">
        <div data-testid="header-center-slot">Center</div>
      </Header>,
    );

    expect(screen.getByTestId('header-center-slot')).toBeInTheDocument();
    expect(screen.getByTestId('header-actions')).toBeInTheDocument();
  });

  it('should link the logo to the homepage when a community is displayed', () => {
    render(<Header communityName="Barcelona" />);

    expect(screen.getByRole('link', { name: 'Gigs Together! — home' })).toHaveAttribute(
      'href',
      '/',
    );
  });

  it('should link the logo to the homepage when no community is displayed', () => {
    render(<Header />);

    expect(screen.getByRole('link', { name: 'Gigs Together! — home' })).toHaveAttribute(
      'href',
      '/',
    );
  });

  it('should show the full logo on mobile when the header uses its default settings', () => {
    render(<Header />);

    const logo = screen.getByRole('link', { name: 'Gigs Together! — home' });

    expect(within(logo).getByText('Together')).not.toHaveClass('hidden');
  });

  it('should shorten the logo only on mobile when the compact option is enabled', () => {
    render(<Header isLogoCompactOnMobile />);

    const logo = screen.getByRole('link', { name: 'Gigs Together! — home' });

    expect(within(logo).getByText('Together')).toHaveClass('hidden', 'sm:inline');
  });

  it('should not expose the site logo as the page heading', () => {
    render(<Header />);

    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });

  it('should render environment badge in development', () => {
    mockServerEnv.isDevelopment = true;

    render(<Header />);

    expect(screen.getByAltText('DEV environment badge')).toHaveAttribute('src', '/badge-dev.svg');
  });

  it('should not render environment badge in production', () => {
    render(<Header />);

    expect(screen.queryByAltText('DEV environment badge')).not.toBeInTheDocument();
    expect(screen.queryByAltText('STG environment badge')).not.toBeInTheDocument();
  });
});
