/** API error with optional machine-readable `code` from the backend (e.g. Telegram initData expiry). */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly code?: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'ApiError';
  }
}

export class ApiResponseBodyError extends ApiError {
  constructor(statusCode: number, cause: unknown) {
    super('Unable to read the API response body.', statusCode, undefined, { cause });
    this.name = 'ApiResponseBodyError';
  }
}

export type ApiHttpMethod = 'GET' | 'HEAD' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

export interface ApiNetworkErrorParams {
  method: ApiHttpMethod;
  url: string;
  cause: unknown;
}

export class ApiNetworkError extends Error {
  method: ApiHttpMethod;
  url: string;
  cause: unknown;
  diagnosticMessage: string;

  constructor(params: ApiNetworkErrorParams) {
    const { method, url, cause } = params;

    super('Unable to reach the server. Please try again later.');
    this.name = 'ApiNetworkError';
    this.method = method;
    this.url = url;
    this.cause = cause;
    this.diagnosticMessage =
      `No HTTP response received for ${method} ${url}. ` +
      'Check that the API is running and the URL is correct. ' +
      'If it is, inspect the browser Network or Console panels for CORS, TLS, or mixed-content errors.';
  }
}

export interface ApiRequestErrorParams {
  endpointOrUrl: string;
  method: ApiHttpMethod;
  error: unknown;
}

export class ApiRequestError extends Error {
  endpointOrUrl: string;
  method: ApiHttpMethod;
  statusCode: number | undefined;
  isNetworkError: boolean;
  hasInvalidResponseBody: boolean;

  constructor(params: ApiRequestErrorParams) {
    const { endpointOrUrl, method, error } = params;
    const statusCode = error instanceof ApiError ? error.statusCode : undefined;
    const statusPrefix = statusCode === undefined ? '' : `HTTP ${statusCode} `;
    const errorMessage =
      error instanceof ApiNetworkError
        ? error.diagnosticMessage
        : error instanceof Error && error.message.trim()
          ? error.message
          : 'Something went wrong';

    super(`${statusPrefix}${method} ${endpointOrUrl}: ${errorMessage}`);
    this.name = 'ApiRequestError';
    this.endpointOrUrl = endpointOrUrl;
    this.method = method;
    this.statusCode = statusCode;
    this.isNetworkError = error instanceof ApiNetworkError;
    this.hasInvalidResponseBody = error instanceof ApiResponseBodyError;
  }
}

/** Backend sends this when WebApp initData `auth_date` is outside the allowed window. */
export const TELEGRAM_INIT_DATA_EXPIRED_CODE = 'TELEGRAM_INIT_DATA_EXPIRED' as const;

export function isTelegramInitDataExpiredError(e: unknown): e is ApiError {
  return e instanceof ApiError && e.code === TELEGRAM_INIT_DATA_EXPIRED_CODE;
}

export function isAbortError(e: unknown): boolean {
  return typeof e === 'object' && e !== null && 'name' in e && e.name === 'AbortError';
}

export function isApiTransportError(e: unknown): e is ApiError | ApiNetworkError {
  return e instanceof ApiError || e instanceof ApiNetworkError;
}
