import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import SuggestGigPageClient from './SuggestGigPageClient';
import type { CommunityGeographyOption } from '@/lib/community/community-display-option';
import { createQueryClientWrapper, createTestQueryClient } from '@/test/react-query-client';
import { stubResizeObserver } from '@/test/moderator-telegram-session-mock';

const { apiPublicRequestMock, createGigCandidateMock } = vi.hoisted(() => ({
  apiPublicRequestMock: vi.fn(),
  createGigCandidateMock: vi.fn(),
}));

vi.mock('@/lib/api-public', () => ({
  apiPublicRequest: apiPublicRequestMock,
}));

vi.mock('../_lib/gig-candidate-api', () => ({
  createGigCandidate: createGigCandidateMock,
}));

const LOCALITY = {
  id: 'madrid-locality',
  countryIso: 'ES',
  name: 'Madrid',
  timeZone: 'Europe/Madrid',
};
const COMMUNITY_OPTIONS: CommunityGeographyOption[] = [
  {
    value: 'barcelona',
    label: 'Barcelona',
    coverageLocalityIds: ['barcelona-locality'],
    defaultLocality: { ...LOCALITY, id: 'barcelona-locality', name: 'Barcelona' },
  },
  {
    value: 'madrid',
    label: 'Madrid',
    defaultLocality: LOCALITY,
    coverageLocalityIds: ['madrid-locality'],
  },
];

function renderPage(communityOptions = COMMUNITY_OPTIONS, communitySelectionHint?: string) {
  return render(
    <SuggestGigPageClient
      communityOptions={communityOptions}
      countries={[{ iso: 'ES', name: 'Spain' }]}
      communitySelectionHint={communitySelectionHint}
    />,
    { wrapper: createQueryClientWrapper(createTestQueryClient()) },
  );
}

async function submitGigForMadrid(ticketsUrl?: string): Promise<void> {
  renderPage();
  fireEvent.click(screen.getByRole('combobox', { name: 'Choose a community' }));
  fireEvent.click(screen.getByRole('option', { name: 'Barcelona' }));
  fireEvent.change(screen.getByLabelText('Title:*'), { target: { value: 'Muse' } });
  fireEvent.click(screen.getByRole('combobox', { name: 'Community' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Search communities' }), {
    target: { value: 'Madrid' },
  });
  fireEvent.click(screen.getByRole('option', { name: 'Madrid community' }));
  fireEvent.click(screen.getByRole('combobox', { name: 'Country:' }));
  fireEvent.click(screen.getByRole('option', { name: 'Spain' }));
  const localitySelect = screen.getByRole('combobox', { name: 'City / area:' });
  await waitFor(() => expect(localitySelect).toBeEnabled());
  fireEvent.click(localitySelect);
  fireEvent.click(screen.getByRole('option', { name: 'Madrid' }));
  if (ticketsUrl !== undefined) {
    fireEvent.click(screen.getByRole('button', { name: 'Add details' }));
    fireEvent.change(screen.getByLabelText('Tickets URL:'), { target: { value: ticketsUrl } });
    fireEvent.click(screen.getByRole('button', { name: 'Hide details' }));
  }
  fireEvent.submit(screen.getByRole('form', { name: 'Suggest a gig' }));
  await screen.findByText('Suggestion received');
}

describe('SuggestGigPageClient', () => {
  beforeEach(() => {
    stubResizeObserver();
    createGigCandidateMock.mockReset().mockResolvedValue({ id: 'candidate-id' });
    apiPublicRequestMock.mockReset().mockImplementation((endpoint: string) => {
      if (endpoint === '/v1/localities?countryIso=ES') {
        return Promise.resolve({
          localities: COMMUNITY_OPTIONS.map((option) => option.defaultLocality),
        });
      }
      if (endpoint === '/v1/venues?localityId=madrid-locality') {
        return Promise.resolve({ locality: LOCALITY, venues: [] });
      }
      throw new Error(`Unexpected endpoint: ${endpoint}`);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should display one required community selector when only one community is available', () => {
    renderPage([COMMUNITY_OPTIONS[0]]);

    const communitySelect = screen.getByRole('combobox', { name: 'Community' });

    expect(communitySelect).toHaveTextContent('Barcelona');
    expect(communitySelect).toHaveAccessibleDescription('Change community');
    expect(communitySelect).toBeRequired();
    expect(screen.getByRole('heading', { name: 'Suggest a gig' }).parentElement).toContainElement(
      communitySelect,
    );
  });

  it('should submit the selected community when a user changes it in the header', async () => {
    await submitGigForMadrid();

    expect(createGigCandidateMock).toHaveBeenCalledWith({
      gig: { communityId: 'madrid', localityId: 'madrid-locality', title: 'Muse' },
      poster: { mode: 'url', file: null, url: '' },
    });
  });

  it('should reopen an empty gig form for the last selected community when Suggest another is clicked', async () => {
    await submitGigForMadrid('https://tickets.example/gig');

    fireEvent.click(screen.getByRole('button', { name: 'Suggest another' }));

    expect(screen.getByRole('combobox', { name: 'Community' })).toHaveTextContent('Madrid');
    expect(screen.getByLabelText('Title:*')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Add details' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.getByLabelText('Tickets URL:')).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Country:' })).toHaveTextContent('Spain');
    expect(screen.getByRole('combobox', { name: 'City / area:' })).toHaveTextContent('Madrid');
  });

  it('should submit retained optional values when extra details are collapsed', async () => {
    await submitGigForMadrid('https://tickets.example/gig');

    expect(createGigCandidateMock).toHaveBeenCalledWith({
      gig: {
        communityId: 'madrid',
        localityId: 'madrid-locality',
        title: 'Muse',
        ticketsUrl: 'https://tickets.example/gig',
      },
      poster: { mode: 'url', file: null, url: '' },
    });
  });

  it('should show only the community selector when no community is selected', () => {
    renderPage();

    expect(screen.getByRole('combobox', { name: 'Choose a community' })).toBeRequired();
    expect(screen.queryByLabelText('Title:*')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit suggestion' })).not.toBeInTheDocument();
    expect(apiPublicRequestMock).not.toHaveBeenCalled();
  });

  it('should show an empty state when no communities are available', () => {
    renderPage([]);

    fireEvent.click(screen.getByRole('combobox', { name: 'Choose a community' }));

    expect(screen.getByText('No communities found.')).toBeInTheDocument();
  });

  it('should show community information beside the full form heading when a hint is available', async () => {
    const hint = 'Choose a community to share your gig with.';
    renderPage([COMMUNITY_OPTIONS[0]], hint);
    const information = screen.getByRole('button', { name: 'Community information' });
    expect(screen.getByRole('heading', { name: 'Suggest a gig' }).parentElement).toContainElement(
      information,
    );

    fireEvent.click(information);
    expect(screen.getByRole('dialog', { name: 'Community information' })).toHaveTextContent(hint);
    expect(createGigCandidateMock).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Community information' }), {
      key: 'Escape',
    });

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Community information' }),
      ).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(information).toHaveFocus());
  });

  it('should retain the same information after choosing a Community', async () => {
    const hint = 'Choose a community to share your gig with.';
    renderPage(COMMUNITY_OPTIONS, hint);
    fireEvent.click(screen.getByRole('button', { name: 'Community information' }));
    expect(screen.getByRole('dialog', { name: 'Community information' })).toHaveTextContent(hint);
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Community information' }), {
      key: 'Escape',
    });
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Community information' }),
      ).not.toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Choose a community' }));
    fireEvent.click(screen.getByRole('option', { name: 'Barcelona' }));
    fireEvent.click(screen.getByRole('button', { name: 'Community information' }));

    expect(screen.getByRole('dialog', { name: 'Community information' })).toHaveTextContent(hint);
    expect(screen.getByLabelText('Title:*')).toBeInTheDocument();
  });

  it.each([1, 2])(
    'should omit information when no hint is available with %i Communities',
    (count) => {
      renderPage(COMMUNITY_OPTIONS.slice(0, count));

      expect(
        screen.queryByRole('button', { name: 'Community information' }),
      ).not.toBeInTheDocument();
    },
  );
});
