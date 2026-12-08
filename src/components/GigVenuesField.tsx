import { Plus, X } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import type { FocusEventHandler, Ref } from 'react';

import { SearchableSelect } from '@/components/SearchableSelect';
import type { SearchableSelectAction, SearchableSelectOption } from '@/components/SearchableSelect';
import RequiredIndicator from '@/components/RequiredIndicator';
import { Button } from '@/components/ui/button';
import { FieldLabel } from '@/components/ui/field';

interface GigVenuesFieldProps {
  id: string;
  value: string[];
  options: SearchableSelectOption[];
  placeholder: string;
  isDisabled: boolean;
  isInvalid: boolean;
  isRequired?: boolean;
  action?: SearchableSelectAction;
  name?: string;
  triggerRef?: Ref<HTMLButtonElement>;
  onBlur?: FocusEventHandler<HTMLButtonElement>;
  onValueChange: (value: string[]) => void;
}

export default function GigVenuesField(props: GigVenuesFieldProps) {
  const {
    id,
    value,
    options,
    placeholder,
    isDisabled,
    isInvalid,
    isRequired = false,
    action,
    name,
    triggerRef,
    onBlur,
    onValueChange,
  } = props;

  const [isAddingVenue, setIsAddingVenue] = useState(false);
  const [previousVenueIds, setPreviousVenueIds] = useState(() => [...value]);
  const [openVenueIndex, setOpenVenueIndex] = useState<number | null>(null);
  const openVenueIndexRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    // Closing content keeps its last callback; read the latest committed open state before restoring focus.
    openVenueIndexRef.current = openVenueIndex;
  }, [openVenueIndex]);
  if (
    value.length !== previousVenueIds.length ||
    value.some((venueId, index) => venueId !== previousVenueIds[index])
  ) {
    // A created venue fills the unfinished row through the controlled selection.
    setPreviousVenueIds([...value]);
    setIsAddingVenue(false);
    setOpenVenueIndex(null);
  }
  if (isDisabled && openVenueIndex !== null) {
    setOpenVenueIndex(null);
  }

  const venueIds = value.length === 0 ? [''] : [...value];
  if (isAddingVenue && value.length > 0) {
    venueIds.push('');
  }
  const canAddVenue =
    value.length > 0 &&
    !isAddingVenue &&
    (options.some((option) => !value.includes(option.value)) ||
      (action !== undefined && !action.isDisabled));

  return (
    <>
      <FieldLabel
        id={`${id}-label`}
        htmlFor={id}
      >
        Venue:
        {isRequired ? <RequiredIndicator /> : null}
      </FieldLabel>
      <div className="space-y-3">
        {venueIds.map((venueId, index) => {
          const inputId = index === 0 ? id : `${id}-${index + 1}`;
          const labelId = `${inputId}-label`;
          const availableOptions = options.filter(
            (option) => option.value === venueId || !value.includes(option.value),
          );

          return (
            <div
              key={index}
              className="flex items-center gap-2"
            >
              {index > 0 ? (
                <span
                  id={labelId}
                  className="sr-only"
                >
                  Venue {index + 1}
                </span>
              ) : null}
              <SearchableSelect
                id={inputId}
                name={name}
                value={venueId}
                isOpen={openVenueIndex === index}
                onOpenChange={(isNextOpen) => {
                  if (isNextOpen) {
                    setOpenVenueIndex(index);
                  } else {
                    setOpenVenueIndex((currentIndex) =>
                      currentIndex === index ? null : currentIndex,
                    );
                  }
                }}
                onCloseAutoFocus={(event) => {
                  // Radix FocusScope defers trigger focus restoration with setTimeout(..., 0).
                  // This historical React unmount workaround still exists in Radix 1.3.4.
                  // Its delayed callback can steal focus from an already opened or reopened selector.
                  // Suppress it while a popup is open; Escape can restore the trigger when all are closed.
                  if (openVenueIndexRef.current !== null) {
                    event.preventDefault();
                  }
                }}
                options={availableOptions}
                placeholder={placeholder}
                searchPlaceholder="Search venues"
                emptyText="No venues found."
                action={action}
                ariaLabelledBy={labelId}
                isDisabled={isDisabled}
                isRequired={isRequired && index === 0}
                isInvalid={isInvalid}
                triggerRef={index === 0 ? triggerRef : undefined}
                onBlur={onBlur}
                onValueChange={(venueId) => {
                  const nextVenueIds = [...value];
                  nextVenueIds[index] = venueId;
                  onValueChange(nextVenueIds);
                  if (index === value.length) {
                    setIsAddingVenue(false);
                  }
                }}
              />
              {venueId.length > 0 || index > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground"
                  aria-label={`Remove venue ${index + 1}`}
                  disabled={isDisabled}
                  onClick={() => {
                    setOpenVenueIndex(null);
                    if (venueId.length > 0) {
                      onValueChange(value.filter((_, venueIndex) => venueIndex !== index));
                    }
                    if (venueId.length === 0 || value.length === 1) {
                      setIsAddingVenue(false);
                    }
                  }}
                >
                  <X
                    className="size-4"
                    aria-hidden
                  />
                </Button>
              ) : null}
            </div>
          );
        })}
        {canAddVenue ? (
          <Button
            type="button"
            variant="ghost"
            className="h-auto justify-start gap-2 px-0 py-1 text-sm font-normal text-muted-foreground hover:bg-transparent hover:text-foreground"
            disabled={isDisabled}
            onClick={() => {
              setIsAddingVenue(true);
              setOpenVenueIndex(value.length);
            }}
          >
            <Plus
              className="size-4"
              aria-hidden
            />
            Add another venue
          </Button>
        ) : null}
      </div>
    </>
  );
}
