import { UserRoundGroup } from 'lucide-react';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

interface CommunityPopoverProps {
  communityName?: string;
  description?: string;
  className?: string;
}

export default function CommunityPopover(props: CommunityPopoverProps) {
  const {
    communityName,
    description,
    className = 'flex items-center gap-1 text-base font-normal text-gray-800',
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

  if (!description) {
    return <span className={className}>{label}</span>;
  }

  return (
    <Popover>
      <PopoverTrigger
        type="button"
        className={cn(
          className,
          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
        )}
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
