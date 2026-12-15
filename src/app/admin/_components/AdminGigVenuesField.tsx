import { useLayoutEffect, useRef, useState } from 'react';
import type { FocusEventHandler, ReactNode, Ref } from 'react';

import { SearchableSelect } from '@/components/SearchableSelect';
import type { SearchableSelectAction, SearchableSelectOption } from '@/components/SearchableSelect';
import GigVenuesField from '@/components/GigVenuesField';
import type { GigVenueFieldRow, GigVenueRemovalAction } from '@/components/GigVenuesField';
import { VenueMapLinks } from '@/components/VenueMapLinks';
import type { AdminLocality } from '@/app/admin/locations/_lib/admin-locations-api';
import { DEFAULT_LOCALE_ISO } from '@/lib/i18n/locale.constants';

interface AdminGigVenuesFieldProps {
  id: string;
  value: string[];
  options: SearchableSelectOption[];
  locality?: AdminLocality;
  placeholder: string;
  isDisabled: boolean;
  isInvalid: boolean;
  isRequired?: boolean;
  action?: SearchableSelectAction;
  name?: string;
  triggerRef?: Ref<HTMLButtonElement>;
  onBlur?: FocusEventHandler<HTMLButtonElement>;
  onValueChange: (value: string[]) => void;
  getInputClassName?: (venueId: string) => string | undefined;
  getRemovalAction?: (venueId: string) => GigVenueRemovalAction;
  children?: ReactNode;
}

export default function AdminGigVenuesField(props: AdminGigVenuesFieldProps) {
  const {
    id,
    value,
    options,
    locality,
    placeholder,
    isDisabled,
    isInvalid,
    isRequired = false,
    action,
    name,
    triggerRef,
    onBlur,
    onValueChange,
    getInputClassName,
    getRemovalAction,
    children,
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

  const rows: GigVenueFieldRow[] = venueIds.map((venueId, index) => {
    const row: GigVenueFieldRow = {
      key: String(index),
      canRemove: venueId.length > 0 || index > 0,
    };
    if (venueId.length > 0) {
      row.venueId = venueId;
      if (getRemovalAction !== undefined) row.removalAction = getRemovalAction(venueId);
    }
    return row;
  });

  return (
    <GigVenuesField
      id={id}
      rows={rows}
      options={options}
      isDisabled={isDisabled}
      isRequired={isRequired}
      canAdd={canAddVenue}
      onAdd={() => {
        setIsAddingVenue(true);
        setOpenVenueIndex(value.length);
      }}
      onRemove={(index) => {
        setOpenVenueIndex(null);
        if (index < value.length)
          onValueChange(value.filter((_, venueIndex) => venueIndex !== index));
        if (index >= value.length || value.length === 1) setIsAddingVenue(false);
      }}
      renderInput={(input) => {
        const venue = options.find((option) => option.value === venueIds[input.index]);
        return (
          <>
            <SearchableSelect
              id={input.id}
              name={name}
              value={venueIds[input.index]}
              className={getInputClassName?.(venueIds[input.index])}
              isOpen={openVenueIndex === input.index}
              onOpenChange={(isNextOpen) => {
                if (isNextOpen) setOpenVenueIndex(input.index);
                else
                  setOpenVenueIndex((currentIndex) =>
                    currentIndex === input.index ? null : currentIndex,
                  );
              }}
              onCloseAutoFocus={(event) => {
                // Radix FocusScope defers trigger focus restoration with setTimeout(..., 0).
                // This historical React unmount workaround still exists in Radix 1.3.4.
                // Its delayed callback can steal focus from an already opened or reopened selector.
                // Suppress it while a popup is open; Escape can restore the trigger when all are closed.
                if (openVenueIndexRef.current !== null) event.preventDefault();
              }}
              options={input.options}
              placeholder={placeholder}
              searchPlaceholder="Search venues"
              emptyText="No venues found."
              action={action}
              ariaLabelledBy={input.labelId}
              isDisabled={isDisabled}
              isRequired={isRequired && input.index === 0}
              isInvalid={isInvalid}
              triggerRef={input.index === 0 ? triggerRef : undefined}
              onBlur={onBlur}
              onValueChange={(venueId) => {
                const nextVenueIds = [...value];
                nextVenueIds[input.index] = venueId;
                onValueChange(nextVenueIds);
                if (input.index === value.length) setIsAddingVenue(false);
              }}
            />
            {venue !== undefined ? (
              <VenueMapLinks
                venues={[{ id: venue.value, name: venue.label }]}
                locality={locality}
                locale={DEFAULT_LOCALE_ISO}
                isIconOnly
                className="shrink-0"
              />
            ) : null}
          </>
        );
      }}
    >
      {children}
    </GigVenuesField>
  );
}
