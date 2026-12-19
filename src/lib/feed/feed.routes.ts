import type { Route } from 'next';

export interface FeedLocation {
  countryIso: string;
  communitySlug: string;
}

export type FeedPath = `/feed/${string}/${string}`;
export const DEFAULT_FEED_COUNTRY_ISO = 'es';
export const DEFAULT_FEED_COMMUNITY_SLUG = 'barcelona';

export const normalizeSegment = (value: string): string =>
  decodeURIComponent(value).trim().toLowerCase();

export const buildFeedPath = (loc: FeedLocation): FeedPath => {
  const countryIso = normalizeSegment(loc.countryIso);
  const communitySlug = normalizeSegment(loc.communitySlug);
  return `/feed/${encodeURIComponent(countryIso)}/${encodeURIComponent(communitySlug)}`;
};

export const DEFAULT_FEED_PATH = `/feed/${DEFAULT_FEED_COUNTRY_ISO}/${DEFAULT_FEED_COMMUNITY_SLUG}`;
export const DEFAULT_FEED_ROUTE: Route<'/feed/es/barcelona'> = DEFAULT_FEED_PATH;
