import type { CommunityRouteParams } from '@/lib/community/community-route.types';

export interface FeedAroundKeyParams extends CommunityRouteParams {
  anchorYmd: string;
  beforeLimit: number;
  afterLimit: number;
}

type FeedAroundKeyValue = FeedAroundKeyParams;

function buildCommunityKeyValue(params: CommunityRouteParams): CommunityRouteParams {
  return {
    countryIso: params.countryIso,
    communitySlug: params.communitySlug,
  };
}

function buildFeedAroundKeyValue(params: FeedAroundKeyParams): FeedAroundKeyValue {
  return {
    ...buildCommunityKeyValue(params),
    anchorYmd: params.anchorYmd,
    beforeLimit: params.beforeLimit,
    afterLimit: params.afterLimit,
  };
}

export const feedKeys = {
  all(): readonly ['feed'] {
    return ['feed'];
  },

  events(params: CommunityRouteParams): readonly ['feed', 'events', CommunityRouteParams] {
    return ['feed', 'events', buildCommunityKeyValue(params)];
  },

  around(params: FeedAroundKeyParams): readonly ['feed', 'around', FeedAroundKeyValue] {
    return ['feed', 'around', buildFeedAroundKeyValue(params)];
  },

  anchorDateByPublicId(publicId: string): readonly ['feed', 'anchor-date', string] {
    return ['feed', 'anchor-date', publicId];
  },
} as const;
