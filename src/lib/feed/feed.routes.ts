import type { Route } from 'next';
import type { CommunityRouteParams } from '@/lib/community/community-route.types';

export type FeedPath = `/feed/${string}/${string}`;
export const DEFAULT_FEED_COUNTRY_ISO = 'es';
export const DEFAULT_FEED_COMMUNITY_SLUG = 'barcelona';

export const normalizeSegment = (value: string): string =>
  decodeURIComponent(value).trim().toLowerCase();

export const buildFeedPath = (communityRoute: CommunityRouteParams): FeedPath => {
  const countryIso = normalizeSegment(communityRoute.countryIso);
  const communitySlug = normalizeSegment(communityRoute.communitySlug);
  return `/feed/${encodeURIComponent(countryIso)}/${encodeURIComponent(communitySlug)}`;
};

export const DEFAULT_FEED_PATH = `/feed/${DEFAULT_FEED_COUNTRY_ISO}/${DEFAULT_FEED_COMMUNITY_SLUG}`;
export const DEFAULT_FEED_ROUTE: Route<'/feed/es/barcelona'> = DEFAULT_FEED_PATH;
