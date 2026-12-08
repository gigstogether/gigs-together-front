'use client';

import { useMemo, useRef, useState } from 'react';

import {
  getAdminCountryOptionLabel,
  getAdminLocationAliasesError,
  getAdminLocationSaveError,
  parseAdminLocationAliases,
} from '@/app/admin/locations/_components/shared/admin-location-form';
import type { AdminLocality } from '@/app/admin/locations/_lib/admin-locations-api';
import { ApiError, ApiRequestError } from '@/lib/api-errors';
import RequiredIndicator from '@/components/RequiredIndicator';
import { SearchableSelect } from '@/components/SearchableSelect';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { Country } from '@/lib/api-boundary-schemas';
import { getCountryTimeZones } from '@/lib/country-time-zones';

export interface AdminLocalityFormSubmission {
  id: string | null;
  countryIso: string;
  name: string;
  qualifier: string | null;
  aliases: string[];
  timeZone: string;
}

interface AdminLocalityFormDialogProps {
  value: AdminLocality | null;
  countries: Country[];
  isSaving: boolean;
  initialName?: string;
  fixedCountryIso?: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (submission: AdminLocalityFormSubmission) => Promise<void>;
}

function getTimeZoneOptions(countryIso: string | undefined) {
  if (!countryIso) {
    return [];
  }

  return getCountryTimeZones(countryIso).map((timeZone) => ({
    value: timeZone,
    label: timeZone.replaceAll('_', ' '),
  }));
}

function getInitialTimeZone(value: AdminLocality | null, countryIso: string): string {
  if (value) {
    return value.timeZone;
  }

  const timeZoneOptions = getTimeZoneOptions(countryIso);
  return timeZoneOptions.length === 1 ? timeZoneOptions[0].value : '';
}

export default function AdminLocalityFormDialog(props: AdminLocalityFormDialogProps) {
  const { value, countries, isSaving, initialName, fixedCountryIso, onOpenChange, onSubmit } =
    props;

  const [countryIso, setCountryIso] = useState(
    fixedCountryIso ?? value?.countryIso ?? countries[0]?.iso ?? '',
  );
  const [name, setName] = useState(value?.name ?? initialName ?? '');
  const [qualifier, setQualifier] = useState(value?.qualifier ?? '');
  const [aliasesText, setAliasesText] = useState(value?.aliases.join(', ') ?? '');
  const [timeZone, setTimeZone] = useState(() => getInitialTimeZone(value, countryIso));
  const [submitError, setSubmitError] = useState<string | null>(null);
  const isSubmittingRef = useRef(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const isQuickCreate = fixedCountryIso !== undefined;

  const timeZoneOptions = useMemo(() => getTimeZoneOptions(countryIso), [countryIso]);
  const aliases = parseAdminLocationAliases(aliasesText);
  const aliasesError = getAdminLocationAliasesError(name, aliases);
  const isTimeZoneValid = timeZoneOptions.some((option) => option.value === timeZone);
  const isCreateMode = value === null;
  const canSubmit =
    countryIso.length > 0 &&
    name.trim().length > 0 &&
    aliasesError === null &&
    isTimeZoneValid &&
    !isSaving;
  const countryOptions = countries.map((country) => ({
    value: country.iso,
    label: getAdminCountryOptionLabel(country.iso),
  }));

  const handleCountryChange = (nextCountryIso: string) => {
    const nextTimeZoneOptions = getTimeZoneOptions(nextCountryIso);

    setCountryIso(nextCountryIso);
    if (nextTimeZoneOptions.length === 1) {
      setTimeZone(nextTimeZoneOptions[0].value);
      return;
    }

    if (!nextTimeZoneOptions.some((option) => option.value === timeZone)) {
      setTimeZone('');
    }
  };

  const handleSubmit = async () => {
    if (!canSubmit || isSubmittingRef.current) {
      return;
    }

    // Prevent repeated submit events before the saving prop updates.
    isSubmittingRef.current = true;
    setSubmitError(null);
    try {
      await onSubmit({
        id: value?.id ?? null,
        countryIso,
        name: name.trim(),
        qualifier: qualifier.trim() || null,
        aliases,
        timeZone,
      });
    } catch (e) {
      if (
        isQuickCreate &&
        (e instanceof ApiError || e instanceof ApiRequestError) &&
        e.statusCode === 409
      ) {
        setSubmitError(
          'A locality with this name and qualifier already exists in this country. Select it from the list or enter a different name or qualifier.',
        );
      } else {
        setSubmitError(getAdminLocationSaveError(e));
      }
    } finally {
      isSubmittingRef.current = false;
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isSaving && !isSubmittingRef.current) onOpenChange(isOpen);
      }}
    >
      <DialogContent
        className="max-w-lg"
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
          nameInputRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef.current?.focus();
        }}
      >
        <DialogHeader className="mb-6">
          <DialogTitle>{isCreateMode ? 'New locality' : 'Edit locality'}</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            // Portalled form events still bubble through an enclosing gig form in React.
            event.stopPropagation();
            void handleSubmit();
          }}
        >
          <Field>
            <FieldLabel
              id="location-form-parent-label"
              htmlFor="location-form-parent"
            >
              Country:
              <RequiredIndicator />
            </FieldLabel>
            <SearchableSelect
              id="location-form-parent"
              value={countryIso}
              options={countryOptions}
              placeholder="Select country"
              searchPlaceholder="Search countries"
              emptyText="No countries found."
              ariaLabelledBy="location-form-parent-label"
              isDisabled={isSaving || !isCreateMode || isQuickCreate}
              isRequired
              onValueChange={handleCountryChange}
            />
            {!isCreateMode ? (
              <FieldDescription>The parent cannot be changed after creation.</FieldDescription>
            ) : null}
          </Field>
          <Field>
            <FieldLabel
              id="location-form-time-zone-label"
              htmlFor="location-form-time-zone"
            >
              Time zone:
              <RequiredIndicator />
            </FieldLabel>
            <SearchableSelect
              id="location-form-time-zone"
              value={timeZone}
              options={timeZoneOptions}
              placeholder="Select time zone"
              searchPlaceholder="Search time zones"
              emptyText="No time zones found."
              ariaLabelledBy="location-form-time-zone-label"
              isDisabled={isSaving || countryIso.length === 0}
              isRequired
              onValueChange={setTimeZone}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="location-form-name">
              Canonical name:
              <RequiredIndicator />
            </FieldLabel>
            <Input
              ref={nameInputRef}
              id="location-form-name"
              value={name}
              disabled={isSaving}
              required
              onChange={(event) => setName(event.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="location-form-aliases">Aliases:</FieldLabel>
            <Textarea
              id="location-form-aliases"
              value={aliasesText}
              disabled={isSaving}
              rows={3}
              placeholder="Separate aliases with commas or new lines"
              aria-invalid={aliasesError !== null}
              onChange={(event) => setAliasesText(event.target.value)}
            />
            <FieldError errors={aliasesError ? [{ message: aliasesError }] : []} />
          </Field>
          <Field>
            <FieldLabel htmlFor="location-form-qualifier">Qualifier:</FieldLabel>
            <Input
              id="location-form-qualifier"
              value={qualifier}
              disabled={isSaving}
              placeholder="Optional disambiguation"
              onChange={(event) => setQualifier(event.target.value)}
            />
            <FieldDescription>
              Distinguishes localities with the same name, for example a province or district.
            </FieldDescription>
          </Field>
          {isQuickCreate ? (
            <FieldDescription>
              The locality is saved to the shared catalog, even if you do not save this gig.
            </FieldDescription>
          ) : null}
          {submitError ? (
            <p
              role="alert"
              className="text-sm text-destructive"
            >
              {submitError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => {
                if (!isSubmittingRef.current) onOpenChange(false);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!canSubmit}
            >
              {isQuickCreate
                ? 'Create and select'
                : isCreateMode
                  ? 'Create locality'
                  : 'Save changes'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
