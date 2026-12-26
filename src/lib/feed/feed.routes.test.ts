import { buildFeedPath } from '@/lib/feed/feed.routes';

describe('buildFeedPath', () => {
  it('should return the canonical feed path when community route segments contain uppercase letters', () => {
    const path = buildFeedPath({ countryIso: 'ES', communitySlug: 'Barcelona' });

    expect(path).toBe('/feed/es/barcelona');
  });
});
