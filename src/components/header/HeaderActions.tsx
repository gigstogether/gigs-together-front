'use client';

import type { Route } from 'next';
import Link from 'next/link';
import { useState } from 'react';
import { Info, SlidersHorizontal } from 'lucide-react';
import { FaBars, FaGithub, FaRegLightbulb, FaTelegramPlane } from 'react-icons/fa';
import HeaderAuthActions from '@/components/header/HeaderAuthActions';
import { ADMIN_GIG_CANDIDATE_NEW_ROUTE } from '@/lib/admin-gig-candidate-paths';
import { SUGGEST_ROUTE } from '@/lib/suggest-paths';
import { buttonVariants } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { clientEnv } from '@/env/client-env';
import { useTelegramAuth } from '@/hooks/use-telegram-auth';
import CommunityLink from '@/components/header/CommunityLink';
import { cn } from '@/lib/utils';
import type { FeedPath } from '@/lib/feed/feed.routes';

function HeaderMenuDivider() {
  return (
    <div
      className="my-0.5 h-px w-full bg-border/40"
      aria-hidden
    />
  );
}

const headerMenuNavItemClass =
  'flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted';

const suggestGigButtonVariants = {
  filled:
    'inline-flex items-center justify-center rounded-md bg-black px-2 py-1.5 text-sm font-medium text-white hover:bg-black/90 whitespace-nowrap lg:px-3',
  outline: cn(buttonVariants({ size: 'sm', variant: 'outline' }), 'px-2 text-sm lg:px-3'),
};

export type SuggestGigButtonVariant = keyof typeof suggestGigButtonVariants;

export interface HeaderActionsProps {
  communityName?: string;
  communityDescription?: string;
  communityFeedHref?: FeedPath;
  suggestGigButtonVariant?: SuggestGigButtonVariant;
}

const adminHref: Route = '/admin';
const aboutHref: Route = '/about';

export default function HeaderActions(props: HeaderActionsProps) {
  const {
    communityName,
    communityDescription,
    communityFeedHref,
    suggestGigButtonVariant = 'filled',
  } = props;

  const telegramUrl = clientEnv.telegramUrl;
  const githubUrl = clientEnv.githubUrl;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);

  const { authState, isTelegramSignInAvailable } = useTelegramAuth();

  const isAdmin = authState?.isAdmin === true;
  const suggestGigHref = isAdmin
    ? ADMIN_GIG_CANDIDATE_NEW_ROUTE
    : clientEnv.isPublicSuggestGigEnabled
      ? SUGGEST_ROUTE
      : undefined;
  const isSignInShownInMenu = isTelegramSignInAvailable;
  const hasVisibleAuthState = Boolean(authState);

  /** Profile / Sign in row is visible — same predicates as HeaderAuthActions non-empty UX. */
  const hasAuthPrimaryRow = hasVisibleAuthState || isSignInShownInMenu;

  /** Desktop burger menu rows between auth header and About (excluding the About divider slot). */
  const hasMiddleRowsBeforeAboutDesktop = authState?.isAdmin === true;

  const showDividerAfterAuthDesktop = hasAuthPrimaryRow && hasMiddleRowsBeforeAboutDesktop;
  const hasMobileNavigation = Boolean(communityName || telegramUrl || isAdmin);
  /** Separate the mobile account header from the community, Telegram, and admin links. */
  const showDividerAfterAuthMobile = hasAuthPrimaryRow && hasMobileNavigation;

  /** Separate the About and GitHub group from any rows above it. */
  const showDividerBeforeAboutDesktop = hasAuthPrimaryRow;
  const showDividerBeforeAboutMobile = hasAuthPrimaryRow || hasMobileNavigation;

  return (
    <div className="min-w-0 justify-self-end flex items-center space-x-4">
      <div className="hidden sm:block">
        <CommunityLink
          communityName={communityName}
          description={communityDescription}
          feedHref={communityFeedHref}
        />
      </div>

      {!!suggestGigHref && (
        <Link
          href={suggestGigHref}
          className={suggestGigButtonVariants[suggestGigButtonVariant]}
          aria-label="Suggest a gig"
          title="Suggest a gig"
        >
          <span className="hidden lg:inline">Suggest a gig</span>
          <FaRegLightbulb
            className="text-[1.05em] lg:hidden"
            aria-hidden
          />
        </Link>
      )}

      {/* Desktop actions */}
      <div className="hidden sm:flex items-center space-x-4">
        {!!telegramUrl && (
          <a
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Telegram"
            title="Open Telegram channel"
          >
            <FaTelegramPlane className="text-xl text-black-500 hover:text-black-700" />
          </a>
        )}

        <Popover
          open={desktopMenuOpen}
          onOpenChange={setDesktopMenuOpen}
        >
          <PopoverTrigger
            type="button"
            aria-label="Menu"
            className="py-1.5 px-0"
          >
            <FaBars className="text-base text-black-500 hover:text-black-700" />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-auto min-w-[13rem] max-w-[min(100vw-2rem,20rem)] p-2"
          >
            <div className="flex flex-col gap-1">
              <HeaderAuthActions />
              {showDividerAfterAuthDesktop ? <HeaderMenuDivider /> : null}
              {authState?.isAdmin ? (
                <Link
                  href={adminHref}
                  className={headerMenuNavItemClass}
                  onClick={() => setDesktopMenuOpen(false)}
                >
                  <SlidersHorizontal
                    className="h-4 w-4 shrink-0"
                    aria-hidden
                  />
                  Admin panel
                </Link>
              ) : null}
              {showDividerBeforeAboutDesktop ? <HeaderMenuDivider /> : null}
              <Link
                href={aboutHref}
                className={headerMenuNavItemClass}
                onClick={() => setDesktopMenuOpen(false)}
              >
                <Info
                  className="h-4 w-4 shrink-0"
                  aria-hidden
                />
                About
              </Link>
              {!!githubUrl && (
                <a
                  href={githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={headerMenuNavItemClass}
                  onClick={() => setDesktopMenuOpen(false)}
                >
                  <FaGithub
                    className="h-4 w-4"
                    aria-hidden
                  />
                  GitHub
                </a>
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* Mobile menu */}
      <div className="sm:hidden">
        <Popover
          open={mobileMenuOpen}
          onOpenChange={setMobileMenuOpen}
        >
          <PopoverTrigger
            type="button"
            aria-label="Menu"
            className="py-1.5 px-0"
          >
            <FaBars className="text-base text-black-500 hover:text-black-700" />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-auto min-w-[14rem] max-w-[min(100vw-2rem,20rem)] p-2"
          >
            <div className="flex flex-col gap-1">
              <HeaderAuthActions />
              {showDividerAfterAuthMobile ? <HeaderMenuDivider /> : null}

              <CommunityLink
                communityName={communityName}
                description={communityDescription}
                feedHref={communityFeedHref}
                className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-muted"
                onClick={() => setMobileMenuOpen(false)}
              />

              {!!telegramUrl && (
                <a
                  href={telegramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={headerMenuNavItemClass}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <FaTelegramPlane className="text-lg" />
                  Telegram
                </a>
              )}

              {authState?.isAdmin ? (
                <Link
                  href={adminHref}
                  className={headerMenuNavItemClass}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <SlidersHorizontal
                    className="h-4 w-4 shrink-0"
                    aria-hidden
                  />
                  Admin panel
                </Link>
              ) : null}

              {showDividerBeforeAboutMobile ? <HeaderMenuDivider /> : null}
              <Link
                href={aboutHref}
                className={headerMenuNavItemClass}
                onClick={() => setMobileMenuOpen(false)}
                aria-label="About"
              >
                <Info
                  className="h-4 w-4 shrink-0"
                  aria-hidden
                />
                About
              </Link>
              {!!githubUrl && (
                <a
                  href={githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={headerMenuNavItemClass}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <FaGithub
                    className="h-4 w-4"
                    aria-hidden
                  />
                  GitHub
                </a>
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
