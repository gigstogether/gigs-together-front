import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

interface SuggestGigCommunityInformationProps {
  text?: string;
}

export default function SuggestGigCommunityInformation(props: SuggestGigCommunityInformationProps) {
  const { text } = props;

  if (!text) return null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-6 w-6 shrink-0 text-muted-foreground"
          aria-label="Community information"
        >
          <Info
            className="size-4"
            aria-hidden
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={16}
        className="max-w-[calc(100vw-2rem)] text-sm leading-relaxed"
        aria-label="Community information"
      >
        {text}
      </PopoverContent>
    </Popover>
  );
}
