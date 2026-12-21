import type { Event } from '@/lib/types';
import { ShareButton } from '@/components/ShareButton';
import { Ticket } from 'lucide-react';
import { FaTelegramPlane } from 'react-icons/fa';
import { GigPoster } from '@/components/GigPoster';
import { VenueMapLinks } from '@/components/VenueMapLinks';
import { clientEnv } from '@/env/client-env';
import { formatGigDate, getGigDateParts } from '@/lib/feed/gig-date-format';
import { cn } from '@/lib/utils';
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
  const start = getGigDateParts(gig.date);
  const end = endDate ? getGigDateParts(endDate) : undefined;
  const fullStartDate = formatGigDate(gig.date);
  const fullEndDate = endDate ? formatGigDate(endDate) : undefined;
  const dateLabel = fullEndDate ? `${fullStartDate} – ${fullEndDate}` : fullStartDate;
  const weekdayLabel = end ? `${start.weekday}–${end.weekday}` : start.weekday;
  const dateBadge = (
    <div
      title={gig.calendarUrl ? undefined : dateLabel}
      className="flex min-h-[51px] min-w-11 shrink-0 flex-col items-center justify-center whitespace-nowrap rounded-lg border border-[#e2e5e9] px-1 text-[#101216] transition-colors group-hover:border-gray-400 dark:border-gray-600 dark:text-white dark:group-hover:border-violet-400"
    >
      <span className="sr-only">
        <time dateTime={gig.date}>{fullStartDate}</time>
        {endDate ? (
          <>
            {' – '}
            <time dateTime={endDate}>{fullEndDate}</time>
          </>
        ) : null}
      </span>
      {end && (start.month !== end.month || start.year !== end.year) ? (
        <div
          className="flex flex-col items-center gap-1 text-[11px] font-semibold uppercase leading-none tabular-nums"
          aria-hidden
        >
          <span>{`${start.day} ${start.month}`}</span>
          <span>{`– ${end.day} ${end.month}`}</span>
        </div>
      ) : (
        <div
          className="grid justify-items-center text-center"
          aria-hidden
        >
          <span className="text-[11px]/[1.5] font-bold uppercase tracking-[0.9px] text-[#596372] dark:text-gray-300">
            {start.month}
          </span>
          <span
            className={cn(
              'font-bold tabular-nums',
              end ? 'text-lg/[20px]' : 'text-[22px]/[1.05] tracking-[-0.6px]',
            )}
          >
            {end ? `${start.day}–${end.day}` : start.day}
          </span>
        </div>
      )}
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
        <div className="mb-2 flex min-w-0 items-start gap-[11px]">
          {gig.calendarUrl ? (
            <a
              href={gig.calendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group shrink-0 rounded-lg"
              title={`Add to Google Calendar\n${dateLabel}`}
              aria-label={`Add to Google Calendar: ${dateLabel}`}
            >
              {dateBadge}
            </a>
          ) : (
            dateBadge
          )}
          <div className="min-w-0 flex-1">
            <div className="flex min-h-[27px] min-w-0 items-center gap-[7px]">
              <p className="min-w-0 flex-1 truncate text-[17px]/[1.2] font-bold tracking-[-0.45px] text-[#101216] dark:text-white">
                {gig.title}
              </p>
              <ShareButton
                sharePath={sharePath}
                className="h-[27px] w-[34px] text-[#596372] dark:text-gray-300 [&_svg]:size-[17px]"
              />
            </div>
            <div className="flex min-h-6 min-w-0 items-center gap-1 text-sm/[1.45] text-[#596372] dark:text-gray-300">
              <span
                className="shrink-0"
                aria-hidden
              >
                {weekdayLabel}
              </span>
              {gig.venues.length > 0 ? (
                <>
                  <span aria-hidden>·</span>
                  <VenueMapLinks
                    venues={gig.venues}
                    locality={gig.locality}
                    locale={locale}
                    linkClassName="text-inherit hover:text-gray-900 dark:hover:text-violet-400"
                  />
                </>
              ) : null}
            </div>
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
        {gig.ticketsUrl || telegramUrl ? (
          <div className="flex w-full min-w-0 flex-row flex-nowrap items-center text-gray-500">
            {gig.ticketsUrl ? (
              <a
                href={gig.ticketsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-w-0 flex-row gap-2 items-center transition-colors hover:text-gray-700 dark:hover:text-violet-400"
                title="Open tickets"
              >
                <Ticket
                  className="h-4 w-4 shrink-0"
                  aria-hidden
                />
                <span className="min-w-0 truncate">Tickets</span>
              </a>
            ) : null}

            {gig.ticketsUrl && telegramUrl ? (
              <span
                className="mx-3 h-4 w-px bg-gray-300 dark:bg-gray-600"
                aria-hidden
              />
            ) : null}

            {telegramUrl ? (
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-w-0 flex-row gap-2 items-center transition-colors hover:text-gray-700 dark:hover:text-violet-400"
                title="Find company"
                aria-label="Find company"
              >
                <FaTelegramPlane
                  className="h-4 w-4 shrink-0"
                  aria-hidden
                />
                <span className="min-w-0 truncate">Find company</span>
              </a>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
