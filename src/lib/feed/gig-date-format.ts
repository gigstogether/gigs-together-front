const GIG_DATE_DEFAULT_LOCALE = 'en-GB';
const GIG_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  weekday: 'short',
};

const gigDateFormatter = new Intl.DateTimeFormat(GIG_DATE_DEFAULT_LOCALE, {
  day: GIG_DATE_FORMAT.day,
  month: GIG_DATE_FORMAT.month,
  year: GIG_DATE_FORMAT.year,
  weekday: GIG_DATE_FORMAT.weekday,
});

const gigMonthFormatter = new Intl.DateTimeFormat(GIG_DATE_DEFAULT_LOCALE, { month: 'short' });
const gigWeekdayFormatter = new Intl.DateTimeFormat(GIG_DATE_DEFAULT_LOCALE, { weekday: 'short' });

interface GigDateParts {
  day: number;
  month: string;
  weekday: string;
  year: number;
}

function parseLocalGigDate(dateString: string): Date {
  // Parse as local date to avoid timezone shifts (don't use new Date("YYYY-MM-DD"))
  const [y, m, day] = dateString.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, day ?? 1);
}

export function getGigDateParts(dateString: string): GigDateParts {
  const date = parseLocalGigDate(dateString);
  return {
    day: date.getDate(),
    month: gigMonthFormatter.format(date),
    weekday: gigWeekdayFormatter.format(date),
    year: date.getFullYear(),
  };
}

export const formatGigDate = (dateString?: string) => {
  if (!dateString) return '';
  return gigDateFormatter.format(parseLocalGigDate(dateString));
};
