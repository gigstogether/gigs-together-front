import { useQuery } from '@tanstack/react-query';
import { Controller, useFieldArray, useFormState, useWatch } from 'react-hook-form';
import type { Control, UseFormTrigger } from 'react-hook-form';

import { fetchPublicVenues } from '../_lib/location-catalog-api';
import { createEmptySuggestGigVenue } from '../_lib/suggest-form.shared';
import type { SuggestGigFormValues, SuggestGigVenueValue } from '../_lib/suggest-form.shared';
import EditableCombobox from '@/components/EditableCombobox';
import GigVenuesField from '@/components/GigVenuesField';
import type { GigVenueFieldRow } from '@/components/GigVenuesField';
import { Field, FieldError } from '@/components/ui/field';
import { GIG_CANDIDATE_VENUE_MAX_COUNT, GIG_VENUE_NAME_MAX_LENGTH } from '@/lib/gig.constants';

interface SuggestGigVenuesFieldProps {
  control: Control<SuggestGigFormValues>;
  trigger: UseFormTrigger<SuggestGigFormValues>;
  localityId: string;
  isDisabled: boolean;
}

export default function SuggestGigVenuesField(props: SuggestGigVenuesFieldProps) {
  const { control, trigger, localityId, isDisabled } = props;

  // Keep the generated row ID separate from the selected Venue ID.
  const { fields, append, remove, update } = useFieldArray({
    control,
    name: 'venues',
    keyName: 'rowId',
  });
  const venues = useWatch({ control, name: 'venues' });
  const { errors, isSubmitted } = useFormState({ control, name: 'venues' });
  const venuesQuery = useQuery({
    queryKey: ['public', 'venues', localityId],
    queryFn: () => fetchPublicVenues(localityId),
    enabled: !isDisabled && localityId.length > 0,
  });
  const options =
    venuesQuery.data?.venues.map((venue) => ({
      value: venue.id,
      label: venue.name,
      searchTerms: venue.aliases,
    })) ?? [];
  const hasEmptyRow = venues.some((venue) => venue.kind === 'custom' && venue.text.trim() === '');

  const rows: GigVenueFieldRow[] = fields.map((row, index) => {
    const venue = venues[index];
    const item: GigVenueFieldRow = {
      key: row.rowId,
      canRemove:
        fields.length > 1 ||
        (venue !== undefined && (venue.kind === 'existing' || venue.text.length > 0)),
    };
    if (venue?.kind === 'existing') item.venueId = venue.id;
    const errorMessage = errors.venues?.[index]?.message;
    if (errorMessage !== undefined) item.errorMessage = errorMessage;
    return item;
  });

  return (
    <Field data-invalid={errors.venues !== undefined}>
      <GigVenuesField
        id="suggest-gig-venue"
        rows={rows}
        options={options}
        isDisabled={isDisabled}
        canAdd={!hasEmptyRow && fields.length < GIG_CANDIDATE_VENUE_MAX_COUNT}
        onAdd={() => append(createEmptySuggestGigVenue(), { focusName: `venues.${fields.length}` })}
        onRemove={(index) => {
          if (fields.length === 1) update(index, createEmptySuggestGigVenue());
          else remove(index);
        }}
        renderInput={(input) => {
          const fieldName: `venues.${number}` = `venues.${input.index}`;
          return (
            <Controller
              control={control}
              name={fieldName}
              render={({ field, fieldState }) => {
                const venue = field.value;

                function changeVenue(value: SuggestGigVenueValue): void {
                  field.onChange(value);
                  // A corrected name can clear a duplicate error on another row.
                  if (isSubmitted) void trigger('venues');
                }

                return (
                  <EditableCombobox
                    id={input.id}
                    name={field.name}
                    value={venue.kind === 'existing' ? venue.name : venue.text}
                    selectedValue={venue.kind === 'existing' ? venue.id : undefined}
                    options={input.options}
                    ariaLabelledBy={input.labelId}
                    suggestionsLabel={`Venue ${input.index + 1} suggestions`}
                    placeholder={
                      localityId.length === 0
                        ? 'Select a city or area first'
                        : 'Select or type a venue'
                    }
                    emptyText={venuesQuery.isPending ? 'Loading venues…' : undefined}
                    isDisabled={isDisabled}
                    isInvalid={fieldState.invalid}
                    maxLength={GIG_VENUE_NAME_MAX_LENGTH}
                    inputRef={field.ref}
                    onBlur={field.onBlur}
                    onValueChange={(text) => changeVenue({ kind: 'custom', text })}
                    onOptionSelect={(option) =>
                      changeVenue({ kind: 'existing', id: option.value, name: option.label })
                    }
                  />
                );
              }}
            />
          );
        }}
      />
      <FieldError errors={[errors.venues]} />
      {venuesQuery.isError ? (
        <p className="text-sm text-destructive">
          Could not load venues. You can still enter a name.
        </p>
      ) : null}
    </Field>
  );
}
