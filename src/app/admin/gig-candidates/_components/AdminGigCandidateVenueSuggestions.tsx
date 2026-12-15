import { useState } from 'react';
import { X } from 'lucide-react';

import type { AdminGigCandidateLocality } from '../_lib/admin-gig-candidate';
import { VenueMapLinks } from '@/components/VenueMapLinks';
import { DEFAULT_LOCALE_ISO } from '@/lib/i18n/locale.constants';
import EditableCombobox from '@/components/EditableCombobox';
import type { EditableComboboxOption } from '@/components/EditableCombobox';
import { Button } from '@/components/ui/button';

interface AdminGigCandidateVenueSuggestionsBaseProps {
  suggestedVenueNames?: string[];
  locality?: AdminGigCandidateLocality;
}

interface AdminGigCandidateVenueSuggestionsViewProps
  extends AdminGigCandidateVenueSuggestionsBaseProps {
  mode: 'view';
}

interface AdminGigCandidateVenueSuggestionsEditProps
  extends AdminGigCandidateVenueSuggestionsBaseProps {
  mode: 'edit';
  venueOptions: EditableComboboxOption[];
  isDisabled: boolean;
  isSelectionDisabled: boolean;
  canCreate: boolean;
  onVenueSelect: (suggestedVenueName: string, venueId: string) => void;
  onVenueCreate: (suggestedVenueName: string, name: string) => void;
  onVenueRemove: (suggestedVenueName: string) => void;
}

type AdminGigCandidateVenueSuggestionsProps =
  | AdminGigCandidateVenueSuggestionsViewProps
  | AdminGigCandidateVenueSuggestionsEditProps;

export default function AdminGigCandidateVenueSuggestions(
  props: AdminGigCandidateVenueSuggestionsProps,
) {
  const { suggestedVenueNames, locality } = props;

  // Search text is local UI state; draft changes require an explicit selection or removal.
  const [searchTexts, setSearchTexts] = useState(() => new Map<string, string>());

  function resetSearchText(name: string): void {
    setSearchTexts((current) => {
      const next = new Map(current);
      next.delete(name);
      return next;
    });
  }

  if (suggestedVenueNames === undefined) return null;

  if (props.mode === 'edit') {
    if (suggestedVenueNames.length === 0) return null;
    return (
      <div
        role="group"
        aria-label="Suggested venues"
        className="space-y-2"
      >
        {suggestedVenueNames.map((name, index) => {
          const id = `gig-candidate-venue-suggestion-${index}`;
          const searchText = searchTexts.get(name) ?? name;
          const creationName = searchText.trim() || name;
          return (
            <div
              key={name}
              className="flex items-center gap-2"
            >
              <span
                id={`${id}-label`}
                className="sr-only"
              >
                Replace suggested venue {name}
              </span>
              <EditableCombobox
                id={id}
                value={searchText}
                options={props.venueOptions}
                placeholder="Select a venue"
                suggestionsLabel={`Venue matches for ${name}`}
                emptyText="No venues found."
                ariaLabelledBy={`${id}-label`}
                isDisabled={props.isDisabled || props.isSelectionDisabled}
                inputClassName="border-amber-500 text-amber-700 focus-visible:ring-amber-500 dark:border-amber-400 dark:text-amber-300"
                onValueChange={(value) => {
                  setSearchTexts((current) => new Map(current).set(name, value));
                }}
                onBlur={() => resetSearchText(name)}
                onOptionSelect={(option) => {
                  resetSearchText(name);
                  props.onVenueSelect(name, option.value);
                }}
                action={
                  props.canCreate
                    ? {
                        label: `New venue "${creationName}"`,
                        onSelect: () => {
                          resetSearchText(name);
                          props.onVenueCreate(name, creationName);
                        },
                      }
                    : undefined
                }
              />
              <VenueMapLinks
                venues={[{ name }]}
                locality={locality}
                locale={DEFAULT_LOCALE_ISO}
                isIconOnly
                className="shrink-0 text-amber-700 dark:text-amber-300"
                linkClassName="text-inherit"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground"
                aria-label={`Remove suggested venue ${name}`}
                disabled={props.isDisabled}
                onClick={() => props.onVenueRemove(name)}
              >
                <X
                  className="size-4"
                  aria-hidden
                />
              </Button>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <span
      role="group"
      aria-label="Suggested venues"
      title="Suggested venues"
      className="text-amber-700 dark:text-amber-300"
    >
      <VenueMapLinks
        venues={suggestedVenueNames.map((name) => ({ name }))}
        locality={locality}
        locale={DEFAULT_LOCALE_ISO}
        className="whitespace-normal"
        linkClassName="text-inherit"
      />
    </span>
  );
}
