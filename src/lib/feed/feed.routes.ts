import type { Route } from 'next';

export interface FeedLocation {
  countryIso: string;
  communitySlug: string;
}

export interface FeedHeaderHomeLocation {
  countryIso: string;
  communitySlug?: string;
}

// NOTE: Next "typed routes" expect `redirect()` / `href` arguments to be a `Route`.
// We centralize the minimal type assertion here to avoid sprinkling `as Route` across pages.
export type FeedPath = `/feed/${string}` | `/feed/${string}/${string}`;
export const DEFAULT_FEED_COUNTRY_ISO = 'es';
export const DEFAULT_FEED_COMMUNITY_SLUG = 'barcelona';

export const normalizeSegment = (value: string): string =>
  decodeURIComponent(value).trim().toLowerCase();

export const buildFeedPath = (loc: FeedLocation): FeedPath => {
  const countryIso = normalizeSegment(loc.countryIso);
  const communitySlug = normalizeSegment(loc.communitySlug);
  return `/feed/${encodeURIComponent(countryIso)}/${encodeURIComponent(communitySlug)}`;
};

function buildFeedCountryPath(countryIso: string): FeedPath {
  const normalizedCountryIso = normalizeSegment(countryIso);
  return `/feed/${encodeURIComponent(normalizedCountryIso)}`;
}

export function buildFeedHeaderHomeRoute(location?: FeedHeaderHomeLocation): Route {
  if (!location?.countryIso) {
    return '/';
  }

  if (location.communitySlug) {
    return buildFeedPath({
      countryIso: location.countryIso,
      communitySlug: location.communitySlug,
    }) as Route;
  }

  return buildFeedCountryPath(location.countryIso) as Route;
}

export const DEFAULT_FEED_PATH = `/feed/${DEFAULT_FEED_COUNTRY_ISO}/${DEFAULT_FEED_COMMUNITY_SLUG}`;
export const DEFAULT_FEED_ROUTE: Route<'/feed/es/barcelona'> = DEFAULT_FEED_PATH;
