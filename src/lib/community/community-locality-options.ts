import { DEFAULT_LOCALE_ISO } from '@/lib/i18n/locale.constants';

interface LocalityDisplayValue {
  id: string;
  name: string;
  qualifier?: string;
}

export function formatLocalityName<T extends LocalityDisplayValue>(locality: T): string {
  return locality.qualifier === undefined
    ? locality.name
    : `${locality.name} (${locality.qualifier})`;
}

interface SortLocalitiesForCommunityParams<T extends LocalityDisplayValue> {
  localities: T[];
  coverageLocalityIds: string[];
}

export function sortLocalitiesForCommunity<T extends LocalityDisplayValue>(
  params: SortLocalitiesForCommunityParams<T>,
): T[] {
  const { localities, coverageLocalityIds } = params;
  const coverageIds = new Set(coverageLocalityIds);
  const collator = new Intl.Collator(DEFAULT_LOCALE_ISO, { sensitivity: 'base' });
  const getPriority = (id: string): number => (coverageIds.has(id) ? 0 : 1);

  return [...localities].sort(
    (left, right) =>
      getPriority(left.id) - getPriority(right.id) ||
      collator.compare(formatLocalityName(left), formatLocalityName(right)) ||
      left.id.localeCompare(right.id),
  );
}
