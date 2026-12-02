import 'server-only';

import HeaderCalendarClient from '@/app/feed/_components/HeaderCalendarClient';
import { getAvailableGigDates } from '@/app/feed/_lib/feed.server';

export interface HeaderCalendarProps {
  countryIso: string;
  communitySlug: string;
}

export default async function HeaderCalendar(props: HeaderCalendarProps) {
  const { countryIso, communitySlug } = props;

  const availableDates = await getAvailableGigDates({ countryIso, communitySlug });

  return <HeaderCalendarClient availableDates={availableDates} />;
}
