'use client';

import { useState } from 'react';
import { Controller, useController, useWatch } from 'react-hook-form';
import type { UseFormReturn } from 'react-hook-form';

import GigDateFields from '@/components/GigDateFields';
import AdminGigVenuesField from '@/app/admin/_components/AdminGigVenuesField';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import RequiredIndicator from '@/components/RequiredIndicator';
import { SearchableSelect } from '@/components/SearchableSelect';
import type { GigFormValues } from '@/app/admin/gigs/_lib/gig-form.shared';
import type { CountryDisplayOption } from '@/lib/i18n/country-display-name';
import { GIG_TITLE_MAX_LENGTH } from '@/lib/gig.constants';
import type { CommunityGeographyOption } from '@/lib/community/community-display-option';
import { useAdminLocationCatalog } from '@/app/admin/_hooks/useAdminLocationCatalog';
import { useAdminQuickVenueCreation } from '@/app/admin/_hooks/useAdminQuickVenueCreation';
import { useAdminQuickLocalityCreation } from '@/app/admin/_hooks/useAdminQuickLocalityCreation';
import AdminLocalityFormDialog from '@/app/admin/_components/AdminLocalityFormDialog';
import AdminVenueFormDialog from '@/app/admin/_components/AdminVenueFormDialog';

interface GigFormFieldsProps {
  form: UseFormReturn<GigFormValues>;
  countries: CountryDisplayOption[];
  communityOptions: CommunityGeographyOption[];
  isSubmitting: boolean;
  isLoading?: boolean;
}

export default function GigFormFields(props: GigFormFieldsProps) {
  const { form, countries, communityOptions, isSubmitting, isLoading } = props;

  const isDisabled = isSubmitting || Boolean(isLoading);

  // These fields mount after the loaded gig has been applied to the form.
  const [isEndDateEnabled, setIsEndDateEnabled] = useState(() =>
    Boolean(form.getValues('endDate')),
  );
  const dateField = useController({ control: form.control, name: 'date' });
  const endDateField = useController({ control: form.control, name: 'endDate' });

  // Community changes only reorder Localities; the saved gig location stays unchanged.
  const communityIds = useWatch({ control: form.control, name: 'communityIds' });
  const coverageLocalityIds = communityOptions
    .filter((community) => communityIds.includes(community.value))
    .flatMap((community) => community.coverageLocalityIds);
  const countryIso = useWatch({ control: form.control, name: 'countryIso' });
  const localityId = useWatch({ control: form.control, name: 'localityId' });
  const selectedVenueIds = useWatch({ control: form.control, name: 'venueIds' });
  const {
    localitiesQuery,
    venuesQuery,
    localities,
    venues,
    countryOptions,
    localityOptions,
    venueOptions,
  } = useAdminLocationCatalog({
    countries,
    countryIso,
    localityId,
    selectedVenueIds,
    coverageLocalityIds,
  });

  const quickLocalityCreation = useAdminQuickLocalityCreation({
    countryIso,
    countries,
    localities,
    onCreated: (locality) => {
      form.setValue('localityId', locality.id, { shouldDirty: true, shouldValidate: true });
      form.setValue('venueIds', [], { shouldDirty: true, shouldValidate: true });
    },
  });

  const quickVenueCreation = useAdminQuickVenueCreation({
    localityId,
    localities,
    venues,
    onCreated: (venue) => {
      form.setValue('venueIds', [...form.getValues('venueIds'), venue.id], {
        shouldDirty: true,
        shouldValidate: true,
      });
    },
  });

  const canCreateLocality =
    countries.some((country) => country.iso === countryIso) &&
    !localitiesQuery.isPending &&
    !localitiesQuery.isError;

  const canCreateVenue =
    !localitiesQuery.isPending && !localitiesQuery.isError && !venuesQuery.isError;

  return (
    <>
      <Controller
        control={form.control}
        name="title"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="gig-title">
              Title:
              <RequiredIndicator />
            </FieldLabel>
            <Input
              {...field}
              id="gig-title"
              disabled={isDisabled}
              required
              maxLength={GIG_TITLE_MAX_LENGTH}
              aria-invalid={fieldState.invalid}
              placeholder="e.g. Arctic Monkeys"
              value={field.value ?? ''}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />

      <Controller
        control={form.control}
        name="communityIds"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel
              id="gig-communities-label"
              htmlFor="gig-communities"
            >
              Communities:
              <RequiredIndicator />
            </FieldLabel>
            <SearchableSelect
              id="gig-communities"
              name={field.name}
              selectionMode="multiple"
              value={field.value}
              options={communityOptions}
              placeholder="Select communities"
              searchPlaceholder="Search communities"
              emptyText="No communities found."
              ariaLabelledBy="gig-communities-label"
              isRequired
              isDisabled={isDisabled}
              isInvalid={fieldState.invalid}
              triggerRef={field.ref}
              onBlur={field.onBlur}
              onValueChange={field.onChange}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="countryIso"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel
                id="gig-country-label"
                htmlFor="gig-country"
              >
                Country:
                <RequiredIndicator />
              </FieldLabel>
              <SearchableSelect
                id="gig-country"
                name={field.name}
                value={field.value}
                options={countryOptions}
                placeholder="Select country"
                searchPlaceholder="Search countries"
                emptyText="No countries found."
                ariaLabelledBy="gig-country-label"
                isRequired
                isDisabled={isDisabled}
                isInvalid={fieldState.invalid}
                triggerRef={field.ref}
                onBlur={field.onBlur}
                onValueChange={(value) => {
                  if (value === field.value) return;
                  field.onChange(value);
                  form.setValue('localityId', '', { shouldDirty: true });
                  form.setValue('venueIds', [], { shouldDirty: true });
                }}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />

        <Controller
          control={form.control}
          name="localityId"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel
                id="gig-locality-label"
                htmlFor="gig-locality"
              >
                Locality:
                <RequiredIndicator />
              </FieldLabel>
              <SearchableSelect
                id="gig-locality"
                name={field.name}
                value={field.value}
                options={localityOptions}
                placeholder={localitiesQuery.isPending ? 'Loading localities…' : 'Select locality'}
                searchPlaceholder="Search localities"
                emptyText="No localities found."
                action={{
                  getLabel: (search) =>
                    search.trim().length > 0 ? `New locality "${search.trim()}"` : 'New locality',
                  onSelect: quickLocalityCreation.open,
                  isDisabled: !canCreateLocality,
                }}
                ariaLabelledBy="gig-locality-label"
                isDisabled={isDisabled || countryIso.length === 0 || localitiesQuery.isPending}
                isRequired
                isInvalid={fieldState.invalid || localitiesQuery.isError}
                triggerRef={field.ref}
                onBlur={field.onBlur}
                onValueChange={(value) => {
                  if (value === field.value) return;
                  field.onChange(value);
                  form.setValue('venueIds', [], { shouldDirty: true });
                }}
              />
              <FieldError errors={[fieldState.error]} />
              {localitiesQuery.isError ? (
                <p className="text-sm text-destructive">Could not load localities.</p>
              ) : null}
            </Field>
          )}
        />
      </div>

      <GigDateFields
        isDisabled={isDisabled}
        date={{
          ...dateField.field,
          id: 'gig-date',
          required: true,
          clearLabel: 'Clear Date',
          onClear: () => dateField.field.onChange(''),
        }}
        endDate={{
          ...endDateField.field,
          id: 'gig-end-date',
          clearLabel: 'Clear End Date',
          onClear: () => endDateField.field.onChange(''),
        }}
        dateError={dateField.fieldState.error}
        endDateError={endDateField.fieldState.error}
        multipleDaysId="gig-multiple-days"
        isEndDateEnabled={isEndDateEnabled}
        onEndDateToggle={async (isEnabled) => {
          setIsEndDateEnabled(isEnabled);
          if (!isEnabled) {
            const hasDateErrors =
              form.getFieldState('date').invalid || form.getFieldState('endDate').invalid;
            form.setValue('endDate', '', { shouldDirty: true });
            if (hasDateErrors) {
              await form.trigger(['date', 'endDate']);
            }
          }
        }}
      />

      <Controller
        control={form.control}
        name="venueIds"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <AdminGigVenuesField
              key={localityId}
              id="gig-venues"
              name={field.name}
              value={field.value}
              options={venueOptions}
              locality={localities.find((locality) => locality.id === localityId)}
              placeholder={
                localityId.length === 0
                  ? 'Select a city or area first'
                  : venuesQuery.isPending
                    ? 'Loading venues…'
                    : 'Select a venue'
              }
              action={{
                getLabel: (search) =>
                  search.trim().length > 0 ? `New venue "${search.trim()}"` : 'New venue',
                onSelect: quickVenueCreation.open,
                isDisabled: !canCreateVenue,
              }}
              isDisabled={isDisabled || localityId.length === 0 || venuesQuery.isPending}
              isRequired
              isInvalid={fieldState.invalid || venuesQuery.isError}
              triggerRef={field.ref}
              onBlur={field.onBlur}
              onValueChange={field.onChange}
            />
            <FieldError errors={[fieldState.error]} />
            {venuesQuery.isError ? (
              <p className="text-sm text-destructive">Could not load venues.</p>
            ) : null}
          </Field>
        )}
      />

      <Controller
        control={form.control}
        name="ticketsUrl"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="gig-tickets-url">
              Tickets URL:
              <RequiredIndicator />
            </FieldLabel>
            <Input
              {...field}
              id="gig-tickets-url"
              disabled={isDisabled}
              required
              aria-invalid={fieldState.invalid}
              placeholder="e.g. https://www.ticketmaster.es/event/..."
              value={field.value ?? ''}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
      {quickLocalityCreation.creationContext ? (
        <AdminLocalityFormDialog
          value={null}
          countries={[quickLocalityCreation.creationContext.country]}
          fixedCountryIso={quickLocalityCreation.creationContext.country.iso}
          initialName={quickLocalityCreation.creationContext.name}
          isSaving={quickLocalityCreation.isSaving}
          onSubmit={quickLocalityCreation.create}
          onOpenChange={quickLocalityCreation.close}
        />
      ) : null}
      {quickVenueCreation.creationContext ? (
        <AdminVenueFormDialog
          value={null}
          localities={[quickVenueCreation.creationContext.locality]}
          fixedLocalityId={quickVenueCreation.creationContext.locality.id}
          initialName={quickVenueCreation.creationContext.name}
          isSaving={quickVenueCreation.isSaving}
          onSubmit={quickVenueCreation.create}
          onOpenChange={quickVenueCreation.close}
        />
      ) : null}
    </>
  );
}
