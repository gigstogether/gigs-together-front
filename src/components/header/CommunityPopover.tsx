import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { UserRoundGroup } from 'lucide-react';

interface CommunityPopoverProps {
  communityName?: string;
  countryIso?: string;
  cn?: string;
}

export default function CommunityPopover(props: CommunityPopoverProps) {
  const { communityName, cn = 'flex items-center gap-1 text-base font-normal text-gray-800' } =
    props;

  if (!communityName) {
    return null;
  }

  return (
    <Popover>
      <PopoverTrigger
        type="button"
        className={cn}
        aria-label="Community"
        title="Community"
      >
        <UserRoundGroup className="h-4 w-4" />
        {communityName}
      </PopoverTrigger>
      <PopoverContent
        className="w-auto px-3 py-2 text-sm"
        align="end"
        side="bottom"
      >
        This feed is curated for the {communityName} community.
      </PopoverContent>
    </Popover>
  );
}
