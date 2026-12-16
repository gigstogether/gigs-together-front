import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { UserRoundGroup } from 'lucide-react';

interface CommunityPopoverProps {
  communityName?: string;
  description?: string;
  cn?: string;
}

export default function CommunityPopover(props: CommunityPopoverProps) {
  const {
    communityName,
    description,
    cn = 'flex items-center gap-1 text-base font-normal text-gray-800',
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
    return <span className={cn}>{label}</span>;
  }

  return (
    <Popover>
      <PopoverTrigger
        type="button"
        className={cn}
        aria-label="Community"
        title="Community"
      >
        {label}
      </PopoverTrigger>
      <PopoverContent
        className="w-auto px-3 py-2 text-sm"
        align="end"
        side="bottom"
      >
        {description}
      </PopoverContent>
    </Popover>
  );
}
