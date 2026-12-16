import { UserRoundGroup } from 'lucide-react';

import type { FeedPath } from '@/lib/feed/feed.routes';
import { cn } from '@/lib/utils';

interface CommunityLinkProps {
  communityName?: string;
  description?: string;
  feedHref?: FeedPath;
  className?: string;
  onClick?: () => void;
}

export default function CommunityLink(props: CommunityLinkProps) {
  const {
    communityName,
    description,
    feedHref,
    className = 'flex items-center gap-1 text-base font-normal text-gray-800',
    onClick,
  } = props;

  if (!communityName) {
    return null;
  }

  const label = (
    <>
      <UserRoundGroup
        aria-hidden="true"
        className="h-4 w-4"
      />
      {communityName}
    </>
  );

  if (!feedHref) {
    return (
      <span
        className={className}
        title={description}
      >
        {label}
      </span>
    );
  }

  // Use document navigation to reopen the initial feed even on the current route.
  return (
    <a
      href={feedHref}
      className={cn(
        className,
        'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
      )}
      title={description}
      onClick={onClick}
    >
      {label}
    </a>
  );
}
