import type { Event } from '@/lib/types';
import { ShareButton } from '@/components/ShareButton';
import { Button } from '@/components/ui/button';
import { MapPin, Ticket } from 'lucide-react';
import { FaTelegramPlane } from 'react-icons/fa';
import { GigPoster } from '@/components/GigPoster';
import { VenueMapLinks } from '@/components/VenueMapLinks';
import { clientEnv } from '@/env/client-env';
import { formatGigDate, getGigDateParts } from '@/lib/feed/gig-date-format';
import { Fragment } from 'react';
import { useI18n } from '@/providers/I18nProvider';

interface GigCardProps {
  gig: Event;
  posterLoading?: 'eager' | 'lazy';
  posterFetchPriority?: 'high' | 'low' | 'auto';
}

export function GigCard(props: GigCardProps) {
  const { gig, posterLoading, posterFetchPriority } = props;

  const { locale } = useI18n();
  const telegramUrl = gig.postUrl ?? clientEnv.telegramUrl;
  const sharePath = `/gigs/${encodeURIComponent(gig.id)}`;
  const endDate = gig.endDate === gig.date ? undefined : gig.endDate;
  const dates = (endDate ? [gig.date, endDate] : [gig.date]).map((date) => ({
    date,
    label: formatGigDate(date),
    ...getGigDateParts(date),
  }));
  const dateLabel = dates.map(({ label }) => label).join(' - ');
  const hasVenues = gig.venues.length > 0;
  const dateBadge = (
    <div
      title={gig.calendarUrl ? undefined : dateLabel}
      className="flex min-h-[61px] min-w-[46px] shrink-0 items-center justify-center gap-[3px] whitespace-nowrap rounded-lg border border-[#e2e5e9] px-[7px] text-gray-700 transition-colors group-hover:border-gray-400 dark:border-gray-600 dark:text-gray-300 dark:group-hover:border-violet-400"
    >
      {dates.map(({ date, label, month, day, weekday }, index) => (
        <Fragment key={date}>
          {index > 0 ? <span className="text-[#596372] dark:text-gray-300">–</span> : null}
          <time dateTime={date}>
            <span className="sr-only">{label}</span>
            <span
              className="grid min-w-[27px] justify-items-center text-[#596372] dark:text-gray-300"
              aria-hidden
            >
              <span className="text-[11px]/[14px] font-bold uppercase tracking-[0.8px]">
                {month}
              </span>
              <span className="text-[21px]/[22px] font-bold tracking-[-0.5px] text-[#101216] tabular-nums dark:text-white">
                {day}
              </span>
              <span className="text-xs/[15px]">{weekday}</span>
            </span>
          </time>
        </Fragment>
      ))}
    </div>
  );

  return (
    <div className="flex w-full flex-col bg-white rounded-lg dark:bg-gray-800 dark:border-gray-700">
      {gig.poster ? (
        <GigPoster
          key={gig.poster}
          poster={gig.poster}
          title={gig.title}
          loading={posterLoading}
          fetchPriority={posterFetchPriority}
        />
      ) : (
        <div
          className="w-full aspect-[3/4] rounded-lg bg-gray-100 dark:bg-gray-700"
          aria-hidden
        />
      )}
      <div className="pb-2 pt-3.5">
        <div className="mb-3 flex min-w-0 items-start gap-[11px]">
          <div className="mt-1 shrink-0">
            {gig.calendarUrl ? (
              <a
                href={gig.calendarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group block rounded-lg"
                title={`Add to Google Calendar\n${dateLabel}`}
                aria-label={`Add to Google Calendar: ${dateLabel}`}
              >
                {dateBadge}
              </a>
            ) : (
              dateBadge
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[17px]/[27px] font-bold tracking-[-0.45px] text-[#101216] dark:text-white">
              {gig.title}
            </p>
            {hasVenues ? (
              <div className="flex min-h-6 min-w-0 items-center gap-2 text-[15px]/[1.45] text-[#596372] dark:text-gray-300">
                <MapPin
                  className="size-4 shrink-0"
                  aria-hidden
                />
                <VenueMapLinks
                  venues={gig.venues}
                  locality={gig.locality}
                  locale={locale}
                  linkClassName="text-inherit hover:text-gray-700 hover:no-underline dark:hover:text-violet-400"
                />
              </div>
            ) : null}
            {gig.ticketsUrl ? (
              <div className="flex text-[15px]/[1.45] text-[#596372] dark:text-gray-300">
                <a
                  href={gig.ticketsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-6 items-center gap-2 transition-colors hover:text-gray-700 dark:hover:text-violet-400"
                  title="Open tickets"
                >
                  <Ticket
                    className="size-4 shrink-0"
                    aria-hidden
                  />
                  Tickets
                </a>
              </div>
            ) : null}
          </div>
          {/*
          {Number.isFinite(gig.people) && gig.people > 0 ? (
            <p className="text-sm flex flex-row items-center gap-1">
              <FaUsers />
              {gig.people}
            </p>
          ) : null}
          */}
        </div>
        <div className="flex min-h-11 min-w-0 items-center justify-end gap-[11px]">
          {telegramUrl ? (
            <Button
              asChild
              variant="secondary"
              className="relative min-w-0 flex-1 rounded-lg px-3 font-semibold text-[#101216] shadow-none after:absolute after:inset-x-0 after:-inset-y-1 hover:bg-border dark:text-white"
            >
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Open in Telegram"
                aria-label="Find company"
              >
                <FaTelegramPlane aria-hidden />
                <span className="min-w-0 truncate">Find company</span>
              </a>
            </Button>
          ) : null}
          <ShareButton
            sharePath={sharePath}
            className="relative h-9 w-9 rounded-lg text-[#596372] after:absolute after:-inset-y-1 after:-left-2 after:right-0 dark:text-gray-300"
          />
        </div>
      </div>
    </div>
  );
}
