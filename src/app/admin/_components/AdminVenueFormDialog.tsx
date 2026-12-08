'use client';

import { useRef, useState } from 'react';

import {
  getAdminCountryOptionLabel,
  getAdminLocationAliasesError,
  getAdminLocationSaveError,
  parseAdminLocationAliases,
} from '@/app/admin/locations/_components/shared/admin-location-form';
import { getAdminLocalityLabel } from '@/app/admin/locations/_components/shared/admin-location-display';
import type { AdminLocality, AdminVenue } from '@/app/admin/locations/_lib/admin-locations-api';
import { ApiError, ApiRequestError } from '@/lib/api-errors';
import RequiredIndicator from '@/components/RequiredIndicator';
import { SearchableSelect } from '@/components/SearchableSelect';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Switch } from '@/components/ui/switch';

export interface AdminVenueFormSubmission {
  id: string | null;
  localityId: string;
  name: string;
  aliases: string[];
  isActive: boolean;
}

interface AdminVenueFormDialogProps {
  value: AdminVenue | null;
  localities: AdminLocality[];
  isSaving: boolean;
  initialName?: string;
  fixedLocalityId?: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (submission: AdminVenueFormSubmission) => Promise<void>;
}

function getLocalityOptionLabel(locality: AdminLocality): string {
  return `${getAdminLocalityLabel(locality.name, locality.qualifier)} — ${getAdminCountryOptionLabel(locality.countryIso)}`;
}

export default function AdminVenueFormDialog(props: AdminVenueFormDialogProps) {
  const { value, localities, isSaving, initialName, fixedLocalityId, onOpenChange, onSubmit } =
    props;

  const [localityId, setLocalityId] = useState(
    fixedLocalityId ?? value?.localityId ?? localities[0]?.id ?? '',
  );
  const [name, setName] = useState(value?.name ?? initialName ?? '');
  const [aliasesText, setAliasesText] = useState(value?.aliases.join(', ') ?? '');
  const [isActive, setIsActive] = useState(value?.isActive ?? true);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isSubmittingRef = useRef(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const isQuickCreate = fixedLocalityId !== undefined;

  const aliases = parseAdminLocationAliases(aliasesText);
  const aliasesError = getAdminLocationAliasesError(name, aliases);
  const isCreateMode = value === null;
  const canSubmit =
    localityId.length > 0 && name.trim().length > 0 && aliasesError === null && !isSaving;
  const localityOptions = localities.map((locality) => ({
    value: locality.id,
    label: getLocalityOptionLabel(locality),
  }));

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
        localityId,
        name: name.trim(),
        aliases,
        isActive: isQuickCreate ? true : isActive,
      });
    } catch (e) {
      if (
        isQuickCreate &&
        (e instanceof ApiError || e instanceof ApiRequestError) &&
        e.statusCode === 409
      ) {
        setSubmitError(
          'A venue with this name already exists in this locality. Select it from the list or enter a different name.',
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
          <DialogTitle>{isCreateMode ? 'New venue' : 'Edit venue'}</DialogTitle>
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
              Locality:
              <RequiredIndicator />
            </FieldLabel>
            <SearchableSelect
              id="location-form-parent"
              value={localityId}
              options={localityOptions}
              placeholder="Select locality"
              searchPlaceholder="Search localities"
              emptyText="No localities found."
              ariaLabelledBy="location-form-parent-label"
              isDisabled={isSaving || !isCreateMode || isQuickCreate}
              isRequired
              onValueChange={setLocalityId}
            />
            {!isCreateMode ? (
              <FieldDescription>The parent cannot be changed after creation.</FieldDescription>
            ) : null}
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
          {isQuickCreate ? (
            <FieldDescription>
              The active venue is saved to the shared catalog, even if you do not save this gig.
            </FieldDescription>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded-md border border-border/70 px-3 py-2">
              <div>
                <FieldLabel
                  id="location-form-active-label"
                  htmlFor="location-form-active"
                >
                  Active:
                </FieldLabel>
                <FieldDescription>
                  Inactive venues stay in the catalog but cannot be selected.
                </FieldDescription>
              </div>
              <Switch
                id="location-form-active"
                checked={isActive}
                disabled={isSaving}
                aria-labelledby="location-form-active-label"
                onCheckedChange={setIsActive}
              />
            </div>
          )}
          {submitError ? <p className="text-sm text-destructive">{submitError}</p> : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!canSubmit}
            >
              {isQuickCreate ? 'Create and select' : isCreateMode ? 'Create venue' : 'Save changes'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
