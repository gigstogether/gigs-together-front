import { ApiError, ApiNetworkError, ApiResponseBodyError, isAbortError } from '@/lib/api-errors';
import type { ApiHttpMethod } from '@/lib/api-errors';
import { clientEnv } from '@/env/client-env';
import { isRecord } from '@/lib/is-record';

const API_BASE_URL = clientEnv.appApiBaseUrl;

export interface FetchApiJsonOptions extends Omit<RequestInit, 'credentials'> {
  /**
   * Must be set explicitly at every call site.
   * Use `include` for cookie/session requests and `omit` for public cacheable GETs.
   */
  credentials: RequestCredentials;
}

const API_VERSION_PREFIX_PATTERN = /^v[1-9]\d*\//;

function assertRelativeApiEndpoint(endpoint: string): string {
  const trimmed = endpoint.trim();
  if (!trimmed) {
    throw new Error('API endpoint must be a non-empty relative path.');
  }
  if (trimmed.includes('://') || trimmed.startsWith('//')) {
    throw new Error(`API endpoint must be a relative versioned path, got: ${endpoint}`);
  }
  const [path] = trimmed.split('?', 1);
  if (path.includes('..')) {
    throw new Error(`API endpoint must not contain "..", got: ${endpoint}`);
  }

  const normalized = trimmed.replace(/^\/+/, '');
  if (!API_VERSION_PREFIX_PATTERN.test(normalized)) {
    throw new Error(`API endpoint must start with "v<number>/", got: ${endpoint}`);
  }

  return normalized;
}

export function buildUrl(endpoint: string): string {
  if (!API_BASE_URL) {
    throw new Error('Missing NEXT_PUBLIC_APP_API_BASE_URL for direct API calls');
  }

  const normalizedEndpoint = assertRelativeApiEndpoint(endpoint);
  return `${API_BASE_URL.replace(/\/$/, '')}/${normalizedEndpoint}`;
}

function isJsonContentType(contentType: string): boolean {
  const mediaType = contentType.split(';', 1)[0]?.trim().toLowerCase();
  return mediaType === 'application/json' || mediaType?.endsWith('+json') === true;
}

function hasNoResponseBody(method: ApiHttpMethod, response: Response): boolean {
  return method === 'HEAD' || response.status === 204 || response.status === 205;
}

function getHttpErrorMessage(result: unknown): string {
  if (isRecord(result)) {
    const message = result.message;
    if (typeof message === 'string' && message.trim()) {
      return message;
    }
    if (
      Array.isArray(message) &&
      message.length > 0 &&
      message.every((item) => typeof item === 'string' && item.trim())
    ) {
      return message.join('; ');
    }
  }

  if (typeof result === 'string' && result.trim()) {
    return result;
  }

  return 'Something went wrong';
}

export async function fetchApiJson<TResponse>(
  endpointOrUrl: string,
  method: ApiHttpMethod,
  data: unknown | undefined,
  init: FetchApiJsonOptions,
): Promise<TResponse> {
  const { credentials, ...fetchInit } = init;
  const hasRequestBody = method !== 'GET' && method !== 'HEAD' && data !== undefined;
  const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;

  const headers = new Headers(fetchInit.headers);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (hasRequestBody && isFormData) {
    if (headers.has('Content-Type')) headers.delete('Content-Type');
  } else if (hasRequestBody && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const body = hasRequestBody ? (isFormData ? data : JSON.stringify(data)) : undefined;
  const requestUrl = buildUrl(endpointOrUrl);

  let response: Response;
  try {
    response = await fetch(requestUrl, {
      ...fetchInit,
      method,
      headers,
      body,
      credentials,
    });
  } catch (e) {
    if (isAbortError(e)) {
      throw e;
    }

    throw new ApiNetworkError({ method, url: requestUrl, cause: e });
  }

  const contentType = response.headers.get('Content-Type') ?? '';
  let result: unknown;
  try {
    result = hasNoResponseBody(method, response)
      ? undefined
      : isJsonContentType(contentType)
        ? await response.json()
        : await response.text();
  } catch (e) {
    if (isAbortError(e)) {
      throw e;
    }

    if (response.ok) {
      throw new ApiResponseBodyError(response.status, e);
    }

    if (response.status < 500) {
      throw e;
    }

    throw new ApiError('Unable to read the server error response.', response.status, undefined, {
      cause: e,
    });
  }

  if (!response.ok) {
    const code = isRecord(result) && typeof result.code === 'string' ? result.code : undefined;
    throw new ApiError(getHttpErrorMessage(result), response.status, code);
  }

  return result as TResponse;
}
