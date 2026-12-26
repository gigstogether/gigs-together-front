import { apiPublicRequest } from '@/lib/api-public';
import type { ApiPublicRequestInit } from '@/lib/api-public';
import {
  parseV1GigAroundGetResponseBody,
  parseV1GigByPublicIdGetResponseBody,
  parseV1GigDatesGetResponseBody,
  parseV1GigGetResponseBody,
} from '@/lib/api-boundary-schemas';
import type { CommunityRouteParams } from '@/lib/community/community-route.types';
import { gigDateToYMD } from '@/lib/feed/feed.mapper';
import type {
  V1GigAroundGetResponseBody,
  V1GigDatesGetResponseBody,
  V1GigGetResponseBody,
} from '@/lib/types';

interface FeedCommunityRequestParams extends Partial<CommunityRouteParams> {
  signal?: AbortSignal;
  requestInit?: ApiPublicRequestInit;
}

export interface FetchFeedPageParams extends FeedCommunityRequestParams {
  limit: number;
  cursor?: string;
  direction?: 'prev';
  titleQuery?: string;
}

export interface FetchFeedAroundParams extends FeedCommunityRequestParams {
  readonly anchorYmd: string;
  readonly beforeLimit: number;
  readonly afterLimit: number;
}

export interface FetchFeedAvailableDatesParams extends FeedCommunityRequestParams {
  countryIso: string;
  communitySlug: string;
}

export interface FetchFeedAnchorYmdByPublicIdParams {
  readonly publicId: string;
  readonly signal?: AbortSignal;
  readonly requestInit?: ApiPublicRequestInit;
}

interface BuildApiPublicRequestInitParams {
  readonly signal?: AbortSignal;
  readonly requestInit?: ApiPublicRequestInit;
}

function appendFeedCommunityQuery(
  qs: URLSearchParams,
  params: Partial<CommunityRouteParams>,
): void {
  if (params.countryIso) qs.set('country', params.countryIso);
  if (params.communitySlug) qs.set('communitySlug', params.communitySlug);
}

function withQuery(path: string, qs: URLSearchParams): string {
  const query = qs.toString();
  return query ? `${path}?${query}` : path;
}

function buildApiPublicRequestInit(
  params: BuildApiPublicRequestInitParams,
): ApiPublicRequestInit | undefined {
  const { signal, requestInit } = params;

  if (signal === undefined) {
    return requestInit;
  }

  return {
    ...requestInit,
    signal,
  };
}

export async function fetchFeedPage(params: FetchFeedPageParams): Promise<V1GigGetResponseBody> {
  const qs = new URLSearchParams();
  qs.set('limit', String(params.limit));
  if (params.cursor) qs.set('cursor', params.cursor);
  if (params.direction) qs.set('direction', params.direction);
  if (params.titleQuery !== undefined) qs.set('q', params.titleQuery);
  appendFeedCommunityQuery(qs, params);

  const raw = await apiPublicRequest<unknown>(
    withQuery('v1/gigs', qs),
    'GET',
    undefined,
    buildApiPublicRequestInit(params),
  );
  return parseV1GigGetResponseBody(raw);
}

export async function fetchFeedAvailableDates(
  params: FetchFeedAvailableDatesParams,
): Promise<V1GigDatesGetResponseBody> {
  const qs = new URLSearchParams();
  qs.set('country', params.countryIso);
  qs.set('communitySlug', params.communitySlug);

  const raw = await apiPublicRequest<unknown>(
    withQuery('v1/gigs/dates', qs),
    'GET',
    undefined,
    buildApiPublicRequestInit(params),
  );
  return parseV1GigDatesGetResponseBody(raw);
}

export async function fetchFeedAround(
  params: FetchFeedAroundParams,
): Promise<V1GigAroundGetResponseBody> {
  const qs = new URLSearchParams();
  qs.set('anchor', params.anchorYmd);
  qs.set('beforeLimit', String(params.beforeLimit));
  qs.set('afterLimit', String(params.afterLimit));
  appendFeedCommunityQuery(qs, params);

  const raw = await apiPublicRequest<unknown>(
    withQuery('v1/gigs/around', qs),
    'GET',
    undefined,
    buildApiPublicRequestInit(params),
  );
  return parseV1GigAroundGetResponseBody(raw);
}

export async function fetchFeedAnchorYmdByPublicId(
  params: FetchFeedAnchorYmdByPublicIdParams,
): Promise<string> {
  const raw = await apiPublicRequest<unknown>(
    `v1/gigs/${encodeURIComponent(params.publicId)}/date`,
    'GET',
    undefined,
    buildApiPublicRequestInit(params),
  );
  const res = parseV1GigByPublicIdGetResponseBody(raw);
  return gigDateToYMD(res.date);
}
