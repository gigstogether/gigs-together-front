import { useRef, useState } from 'react';
import { Undo2, X } from 'lucide-react';

import type { AdminGigCandidateLocality } from '../_lib/admin-gig-candidate';
import { VenueMapLinks } from '@/components/VenueMapLinks';
import { DEFAULT_LOCALE_ISO } from '@/lib/i18n/locale.constants';
import EditableCombobox from '@/components/EditableCombobox';
import type { EditableComboboxOption } from '@/components/EditableCombobox';
import { SearchableSelect } from '@/components/SearchableSelect';
import type { AdminVenueSuggestionReplacement } from '@/app/admin/_lib/admin-api';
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
  selectedVenueIds: string[];
  replacements: AdminVenueSuggestionReplacement[];
  removedVenueSuggestionNames: string[];
  isDisabled: boolean;
  isSelectionDisabled: boolean;
  isInvalid: boolean;
  canCreate: boolean;
  onVenueSelect: (suggestedVenueName: string, venueId: string) => void;
  onVenueCreate: (suggestedVenueName: string, name: string) => void;
  onVenueRemove: (suggestedVenueName: string) => void;
  onVenueRemovalUndo: (suggestedVenueName: string) => void;
  onVenueRestore: (suggestedVenueName: string) => void;
}

interface VenueSuggestionFocusRequest {
  name: string;
  kind: 'suggested' | 'selected';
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
  const pendingFocus = useRef<VenueSuggestionFocusRequest | null>(null);

  function focusRequestedInput(
    name: string,
    kind: VenueSuggestionFocusRequest['kind'],
    element: HTMLElement | null,
  ): void {
    if (
      element !== null &&
      pendingFocus.current?.name === name &&
      pendingFocus.current.kind === kind
    ) {
      pendingFocus.current = null;
      element.focus();
    }
  }

  function resetSearchText(name: string): void {
    setSearchTexts((current) => {
      const next = new Map(current);
      next.delete(name);
      return next;
    });
  }

  if (suggestedVenueNames === undefined) return null;

  if (props.mode === 'edit') {
    const editProps = props;
    if (suggestedVenueNames.length === 0) return null;
    return (
      <div
        role="group"
        aria-label="Suggested venues"
        className="space-y-2"
      >
        {suggestedVenueNames.map((name, index) => {
          const id = `gig-candidate-venue-suggestion-${index}`;
          const isRemoved = props.removedVenueSuggestionNames.includes(name);
          const searchText = searchTexts.get(name) ?? name;
          const creationName = searchText.trim() || name;
          const replacement = props.replacements.find((item) => item.suggestedVenueName === name);
          const options = props.venueOptions.filter(
            (option) =>
              option.value === replacement?.venueId ||
              !props.selectedVenueIds.includes(option.value),
          );
          const venueName =
            replacement === undefined
              ? name
              : props.venueOptions.find((option) => option.value === replacement.venueId)?.label;
          const ActionIcon = isRemoved || replacement !== undefined ? Undo2 : X;

          function selectVenue(venueId: string): void {
            resetSearchText(name);
            pendingFocus.current = { name, kind: 'selected' };
            editProps.onVenueSelect(name, venueId);
          }

          function createVenue(venueName: string): void {
            resetSearchText(name);
            pendingFocus.current = { name, kind: 'selected' };
            editProps.onVenueCreate(name, venueName);
          }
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
              {replacement === undefined ? (
                <EditableCombobox
                  id={id}
                  value={searchText}
                  options={options}
                  inputRef={(input) => focusRequestedInput(name, 'suggested', input)}
                  placeholder="Select a venue"
                  suggestionsLabel={`Venue matches for ${name}`}
                  emptyText="No venues found."
                  ariaLabelledBy={`${id}-label`}
                  isDisabled={isRemoved || props.isDisabled || props.isSelectionDisabled}
                  inputClassName={
                    isRemoved
                      ? 'bg-muted text-muted-foreground line-through'
                      : 'border-amber-500 text-amber-700 focus-visible:ring-amber-500 dark:border-amber-400 dark:text-amber-300'
                  }
                  onValueChange={(value) => {
                    setSearchTexts((current) => new Map(current).set(name, value));
                  }}
                  onBlur={() => resetSearchText(name)}
                  onOptionSelect={(option) => {
                    selectVenue(option.value);
                  }}
                  action={
                    props.canCreate
                      ? {
                          label: `New venue "${creationName}"`,
                          onSelect: () => {
                            createVenue(creationName);
                          },
                        }
                      : undefined
                  }
                />
              ) : (
                <SearchableSelect
                  id={id}
                  value={replacement.venueId}
                  options={options}
                  placeholder="Select a venue"
                  searchPlaceholder="Search venues"
                  emptyText="No venues found."
                  ariaLabelledBy={`${id}-label`}
                  isDisabled={props.isDisabled || props.isSelectionDisabled}
                  className="border-green-500 text-green-700 hover:text-green-700 focus-visible:ring-green-500 dark:border-green-400 dark:text-green-300 dark:hover:text-green-300"
                  isInvalid={props.isInvalid}
                  triggerRef={(trigger) => focusRequestedInput(name, 'selected', trigger)}
                  onCloseAutoFocus={(event) => {
                    // Radix restores focus after closing; keep a control the user has already focused.
                    if (document.activeElement !== document.body) event.preventDefault();
                  }}
                  onValueChange={selectVenue}
                  action={
                    props.canCreate
                      ? {
                          getLabel: (search) => `New venue "${search.trim() || name}"`,
                          onSelect: (search) => createVenue(search.trim() || name),
                        }
                      : undefined
                  }
                />
              )}
              {venueName !== undefined ? (
                <VenueMapLinks
                  venues={[{ name: venueName }]}
                  locality={locality}
                  locale={DEFAULT_LOCALE_ISO}
                  isIconOnly
                  className={
                    isRemoved
                      ? 'shrink-0 text-muted-foreground'
                      : replacement === undefined
                        ? 'shrink-0 text-amber-700 dark:text-amber-300'
                        : 'shrink-0 text-green-700 dark:text-green-300'
                  }
                  linkClassName="text-inherit"
                />
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground"
                aria-label={
                  isRemoved
                    ? `Restore removed venue ${name}`
                    : replacement === undefined
                      ? `Remove suggested venue ${name}`
                      : `Restore suggested venue ${name}`
                }
                title={
                  isRemoved
                    ? 'Restore removed venue'
                    : replacement === undefined
                      ? 'Remove suggested venue'
                      : 'Restore suggested venue'
                }
                disabled={props.isDisabled}
                onClick={() => {
                  resetSearchText(name);
                  if (isRemoved) {
                    pendingFocus.current = { name, kind: 'suggested' };
                    props.onVenueRemovalUndo(name);
                  } else if (replacement === undefined) props.onVenueRemove(name);
                  else {
                    pendingFocus.current = { name, kind: 'suggested' };
                    props.onVenueRestore(name);
                  }
                }}
              >
                <ActionIcon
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
