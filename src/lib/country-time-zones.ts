interface LocaleWithTimeZones extends Intl.Locale {
  getTimeZones(): string[] | undefined;
}

function hasTimeZoneLookup(locale: Intl.Locale): locale is LocaleWithTimeZones {
  return 'getTimeZones' in locale && typeof locale.getTimeZones === 'function';
}

function getAllTimeZones(): string[] {
  const timeZones = Intl.supportedValuesOf('timeZone');
  if (timeZones.includes('UTC')) {
    return timeZones;
  }

  return ['UTC', ...timeZones];
}

/** The full list is an intentional fallback when browser country lookup is unavailable or has no data. */
export function getCountryTimeZones(countryIso: string): string[] {
  if (countryIso.length === 0) return [];
  const locale = new Intl.Locale('und', { region: countryIso });
  if (!hasTimeZoneLookup(locale)) {
    return getAllTimeZones();
  }

  return locale.getTimeZones() ?? getAllTimeZones();
}
