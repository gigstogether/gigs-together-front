import 'server-only';

import { apiPublicRequest } from '@/lib/api-public';
import type { ApiPublicRequestInit } from '@/lib/api-public';
import { parseLocaleGetTranslationsResponseBody } from '@/lib/api-boundary-schemas';
import type { V1LocaleGetTranslationsResponseBody } from '@/lib/api-boundary-schemas';
import {
  buildTranslationNamespaceCacheTag,
  isValidTranslationNamespace,
} from '@/lib/i18n/translation-identifiers';
import { serverEnv } from '@/env/server-env';
import type { LocaleIso } from '@/lib/types';
import { DEFAULT_LOCALE_ISO } from './locale.constants';

export type {
  TranslationFormat,
  TranslationKind,
  V1LocaleGetTranslationsResponseBody,
  V1TranslationValue,
  V1TranslationsByNamespace,
} from '@/lib/api-boundary-schemas';

export class GetTranslationsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GetTranslationsError';
  }
}

interface GetTranslationsOptions {
  cache: 'no-store';
}

function parseRequestedTranslationNamespaces(
  namespaces: string | readonly string[],
): readonly string[] {
  const rawList =
    typeof namespaces === 'string'
      ? namespaces
          .split(',')
          .map((segment) => segment.trim())
          .filter(Boolean)
      : [...namespaces];

  return [...new Set(rawList)];
}

/**
 * Server-side translations loader. Raw HTTP responses are cached for 1 hour by default.
 *
 * - Requires explicit namespace(s); front never fetches all API namespaces (e.g. telegram).
 * - Uses `accept-language` header by default (primary locale tag like "en", "es", "ru")
 */
export async function getTranslations(
  locale: LocaleIso = DEFAULT_LOCALE_ISO,
  namespaces: string | readonly string[],
  options?: GetTranslationsOptions,
): Promise<V1LocaleGetTranslationsResponseBody> {
  const namespacesList = parseRequestedTranslationNamespaces(namespaces);

  if (namespacesList.length === 0) {
    throw new GetTranslationsError('getTranslations requires at least one namespace.');
  }

  for (const namespace of namespacesList) {
    if (!isValidTranslationNamespace(namespace)) {
      throw new GetTranslationsError(`Invalid translation namespace "${namespace}".`);
    }
  }

  const nsQuery = namespacesList.join(',');

  const url = `/v1/translations?namespaces=${encodeURIComponent(nsQuery)}`;

  const init: ApiPublicRequestInit = {
    headers: { 'accept-language': locale },
  };
  if (options?.cache === 'no-store') {
    init.cache = options.cache;
  } else {
    init.next = {
      revalidate: serverEnv.translationsRevalidateSeconds,
      tags: namespacesList.map((namespace) => buildTranslationNamespaceCacheTag(namespace)),
    };
  }

  const raw = await apiPublicRequest<unknown>(url, 'GET', undefined, init);
  return parseLocaleGetTranslationsResponseBody(raw);
}
