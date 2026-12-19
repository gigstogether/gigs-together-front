import { UserRoundGroup } from 'lucide-react';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const communityLabelClassName =
  'flex h-8 min-w-8 items-center justify-center gap-1 text-base font-normal text-gray-800 sm:h-auto sm:min-w-0';

interface CommunityPopoverProps {
  communityName?: string;
  description?: string;
}

export default function CommunityPopover(props: CommunityPopoverProps) {
  const { communityName, description } = props;

  if (!communityName) {
    return null;
  }

  const label = (
    <>
      <UserRoundGroup
        aria-hidden="true"
        className="h-4 w-4"
      />
      <span className="sr-only sm:not-sr-only">{communityName}</span>
    </>
  );

  if (!description) {
    return <span className={communityLabelClassName}>{label}</span>;
  }

  return (
    <Popover>
      <PopoverTrigger
        type="button"
        className={`${communityLabelClassName} focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring`}
        aria-label="Community"
        title="Community"
      >
        {label}
      </PopoverTrigger>
      <PopoverContent
        aria-label={communityName}
        className="w-auto px-3 py-2 text-sm"
        align="end"
        side="bottom"
      >
        {description}
      </PopoverContent>
    </Popover>
  );
}
