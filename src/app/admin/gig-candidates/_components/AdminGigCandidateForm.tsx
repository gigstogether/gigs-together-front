'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Controller, useController, useForm, useWatch } from 'react-hook-form';
import type { SetValueConfig, UseFormReturn } from 'react-hook-form';

import {
  createAdminGigCandidate,
  lookupAdminGigDetails,
  updateAdminGigCandidateGigDraft,
} from '@/app/admin/_lib/admin-api';
import type {
  CreateAdminGigCandidateParams,
  AdminVenueSuggestionReplacement,
  LookupAdminGigDetailsParams,
  UpdateAdminGigCandidateGigDraftParams,
} from '@/app/admin/_lib/admin-api';
import { buildVersionedAdminPosterUrl } from '@/app/admin/_lib/admin-poster-url';
import { adminKeys } from '@/app/admin/_lib/adminKeys';
import { useAdminLocationCatalog } from '@/app/admin/_hooks/useAdminLocationCatalog';
import { useAdminQuickVenueCreation } from '@/app/admin/_hooks/useAdminQuickVenueCreation';
import { useAdminQuickLocalityCreation } from '@/app/admin/_hooks/useAdminQuickLocalityCreation';
import AdminLocalityFormDialog from '@/app/admin/_components/AdminLocalityFormDialog';
import AdminVenueFormDialog from '@/app/admin/_components/AdminVenueFormDialog';
import AdminGigCandidateOriginalMessage from '@/app/admin/gig-candidates/_components/AdminGigCandidateOriginalMessage';
import type { AdminLocality } from '@/app/admin/locations/_lib/admin-locations-api';
import type {
  AdminGigCandidate,
  AdminGigCandidateLookupResult,
} from '@/app/admin/gig-candidates/_lib/admin-gig-candidate';
import {
  createGigCandidateFormSchema,
  createDefaultGigCandidateFormValues,
  gigCandidateFormSchema,
  mapGigCandidateToFormValues,
  mapGigCandidateFormValuesToDraft,
} from '@/app/admin/gig-candidates/_lib/admin-gig-candidate-form';
import type { AdminGigCandidateFormValues } from '@/app/admin/gig-candidates/_lib/admin-gig-candidate-form';
import PosterField from '@/components/PosterField';
import GigDateFields from '@/components/GigDateFields';
import AdminGigVenuesField from '@/app/admin/_components/AdminGigVenuesField';
import AdminGigCandidateVenueSuggestions from './AdminGigCandidateVenueSuggestions';
import RequiredIndicator from '@/components/RequiredIndicator';
import { SearchableSelect } from '@/components/SearchableSelect';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldError, FieldLabel, FieldSeparator } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { toast } from '@/hooks/use-toast';
import type { CountryDisplayOption } from '@/lib/i18n/country-display-name';
import type { CommunityGeographyOption } from '@/lib/community/community-display-option';
import { ApiError } from '@/lib/api-errors';
import { buildAdminGigCandidateRoute } from '@/lib/admin-gig-candidate-paths';
import { GIG_TITLE_MAX_LENGTH } from '@/lib/gig.constants';

interface AdminGigCandidateFormProps {
  communityOptions: CommunityGeographyOption[];
  countries: CountryDisplayOption[];
  gigCandidate?: AdminGigCandidate;
}

interface UseGigCandidateLookupResult {
  isLookingUp: boolean;
  lookupGigDetails: () => Promise<void>;
}

interface UseGigCandidateLookupParams {
  form: UseFormReturn<AdminGigCandidateFormValues>;
  countries: CountryDisplayOption[];
  localities: AdminLocality[];
  setPosterFile: (file: File | null) => void;
  setPosterUrl: (url: string) => void;
  setLocationHintText: (value: string) => void;
  setIsEndDateEnabled: (isEnabled: boolean) => void;
  setVenueIds: (venueIds: string[], options?: SetValueConfig) => void;
}

const GIG_CANDIDATE_LOOKUP_OPTIONAL_FORM_FIELDS = ['title', 'endDate', 'ticketsUrl'] as const;

function useGigCandidateLookup(params: UseGigCandidateLookupParams): UseGigCandidateLookupResult {
  const {
    form,
    countries,
    localities,
    setPosterFile,
    setPosterUrl,
    setLocationHintText,
    setIsEndDateEnabled,
    setVenueIds,
  } = params;

  const lookupMutation = useMutation({
    mutationFn: (params: LookupAdminGigDetailsParams) => lookupAdminGigDetails(params),
  });

  function applyGigCandidateLookupResult(result: AdminGigCandidateLookupResult) {
    const { gigDraft, locationHint, locationMatch } = result;

    form.setValue('date', gigDraft.date, { shouldDirty: true });
    for (const fieldName of GIG_CANDIDATE_LOOKUP_OPTIONAL_FORM_FIELDS) {
      const fieldValue = gigDraft[fieldName];
      if (fieldValue) {
        form.setValue(fieldName, fieldValue, { shouldDirty: true });
      }
    }
    if (gigDraft.endDate) {
      setIsEndDateEnabled(true);
    }
    const locationHintParts = [
      locationHint.venue,
      locationHint.locality,
      locationHint.country,
    ].filter((part) => part.length > 0);
    setLocationHintText(locationHintParts.join(' · '));

    if (locationMatch !== null) {
      form.setValue('countryIso', locationMatch.countryIso, { shouldDirty: true });
      form.setValue('localityId', locationMatch.localityId, { shouldDirty: true });
      setVenueIds(locationMatch.venueId === undefined ? [] : [locationMatch.venueId]);
      if (locationMatch.venueId !== undefined) {
        setLocationHintText('');
      }
    }
    if (gigDraft.posterUrl) {
      const nextPosterUrl = gigDraft.posterUrl.trim();
      setPosterFile(null);
      setPosterUrl(nextPosterUrl);
      try {
        new URL(nextPosterUrl);
      } catch {
        toast({
          title: 'Invalid poster URL',
          description: 'Please review/fix the poster link.',
          variant: 'destructive',
        });
      }
    }
  }

  async function lookupGigDetails(): Promise<void> {
    if (lookupMutation.isPending) {
      return;
    }
    const title = form.getValues('title').trim();
    const localityId = form.getValues('localityId');
    const countryIso = form.getValues('countryIso');
    const locality = localities.find((candidate) => candidate.id === localityId);
    const country = countries.find((candidate) => candidate.iso === countryIso);
    const location = [locality?.name, country?.name].filter(Boolean).join(', ');

    try {
      const result = await lookupMutation.mutateAsync({ title, location });
      if (!result) {
        toast({
          title: 'Not found',
          description: 'AI could not find a matching future gig for this title and place.',
        });
        return;
      }
      applyGigCandidateLookupResult(result);
      toast({
        title: 'Filled from AI',
        description: 'Fields were updated from lookup results.',
      });
    } catch (e) {
      toast({
        title: 'Error',
        description: e instanceof Error ? e.message : 'Failed to start AI lookup.',
        variant: 'destructive',
      });
    }
  }

  return {
    isLookingUp: lookupMutation.isPending,
    lookupGigDetails,
  };
}

export default function AdminGigCandidateForm(props: AdminGigCandidateFormProps) {
  const { communityOptions, countries, gigCandidate } = props;

  const router = useRouter();
  const queryClient = useQueryClient();
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterUrl, setPosterUrl] = useState('');
  const [locationHintText, setLocationHintText] = useState('');
  const [venueSuggestionReplacements, setVenueSuggestionReplacements] = useState<
    AdminVenueSuggestionReplacement[]
  >([]);
  const [removedVenueSuggestionNames, setRemovedVenueSuggestionNames] = useState<string[]>([]);
  const [isEndDateEnabled, setIsEndDateEnabled] = useState(Boolean(gigCandidate?.gigDraft.endDate));
  const posterFileInputRef = useRef<HTMLInputElement | null>(null);
  const form = useForm<AdminGigCandidateFormValues>({
    resolver: zodResolver(gigCandidate ? gigCandidateFormSchema : createGigCandidateFormSchema),
    defaultValues: gigCandidate
      ? mapGigCandidateToFormValues(gigCandidate)
      : createDefaultGigCandidateFormValues(communityOptions),
  });
  const dateField = useController({ control: form.control, name: 'date' });
  const endDateField = useController({ control: form.control, name: 'endDate' });
  const { dirtyFields } = form.formState;
  const communityIds = useWatch({ control: form.control, name: 'communityIds' });
  const coverageLocalityIds = communityOptions
    .filter((community) => communityIds.includes(community.value))
    .flatMap((community) => community.coverageLocalityIds);
  const countryIso = useWatch({ control: form.control, name: 'countryIso' });
  const localityId = useWatch({ control: form.control, name: 'localityId' });
  const selectedVenueIds = useWatch({
    control: form.control,
    name: 'venueIds',
  });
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
  const selectedLocality = localities.find((locality) => locality.id === localityId);

  function isVenueSuggestionReplacement(venueId: string): boolean {
    return venueSuggestionReplacements.some((replacement) => replacement.venueId === venueId);
  }

  function setVenueIds(venueIds: string[], options: SetValueConfig = { shouldDirty: true }): void {
    // Discard removed replacements so re-adding a Venue cannot silently process its old suggestions.
    setVenueSuggestionReplacements((replacements) =>
      replacements.filter((replacement) => venueIds.includes(replacement.venueId)),
    );
    form.setValue('venueIds', venueIds, options);
  }

  function setOrdinaryVenueIds(venueIds: string[]): void {
    // The lower field edits only ordinary selections; preserve replacement IDs and their positions.
    const remaining = [...venueIds];
    const nextVenueIds = form.getValues('venueIds').flatMap((venueId) => {
      if (isVenueSuggestionReplacement(venueId)) return [venueId];
      const next = remaining.shift();
      return next === undefined ? [] : [next];
    });
    setVenueIds([...nextVenueIds, ...remaining], {
      shouldDirty: true,
      shouldValidate: form.formState.isSubmitted,
    });
  }

  function replaceVenueSuggestion(suggestedVenueName: string, venueId: string): void {
    const previous = venueSuggestionReplacements.find(
      (item) => item.suggestedVenueName === suggestedVenueName,
    );
    let venueIds = form.getValues('venueIds');
    if (previous !== undefined && previous.venueId !== venueId) {
      venueIds = venueIds.filter((id) => id !== previous.venueId);
    }
    setVenueIds(venueIds.includes(venueId) ? venueIds : [...venueIds, venueId], {
      shouldDirty: true,
      shouldValidate: true,
    });
    setVenueSuggestionReplacements((replacements) => [
      ...replacements.filter(
        (replacement) => replacement.suggestedVenueName !== suggestedVenueName,
      ),
      { suggestedVenueName, venueId },
    ]);
  }

  function restoreVenueSuggestion(name: string): void {
    const replacement = venueSuggestionReplacements.find(
      (item) => item.suggestedVenueName === name,
    );
    if (replacement === undefined)
      throw new Error('Only a replaced venue suggestion can be restored.');
    setVenueIds(
      form.getValues('venueIds').filter((id) => id !== replacement.venueId),
      {
        shouldDirty: true,
        shouldValidate: true,
      },
    );
  }

  function removeVenueSuggestion(name: string): void {
    setRemovedVenueSuggestionNames((names) => (names.includes(name) ? names : [...names, name]));
  }

  function undoVenueSuggestionRemoval(name: string): void {
    setRemovedVenueSuggestionNames((names) => names.filter((item) => item !== name));
  }

  function handleCreateCommunitiesChange(nextIds: string[]): void {
    const previousPrimaryId = form.getValues('communityIds')[0];
    const community = communityOptions.find((option) => option.value === nextIds[0]);
    const hasLocationChanges = Boolean(
      dirtyFields.countryIso || dirtyFields.localityId || dirtyFields.venueIds,
    );
    form.setValue('communityIds', nextIds, { shouldDirty: true, shouldValidate: true });
    if (community === undefined || community.value === previousPrimaryId || hasLocationChanges) {
      return;
    }

    // When creating, only the first selected Community supplies the default. Others only change coverage.
    // Returning to the last automatic location clears dirty state; each new default becomes the baseline.
    form.resetField('countryIso', { defaultValue: community.defaultLocality.countryIso });
    form.resetField('localityId', { defaultValue: community.defaultLocality.id });
    form.resetField('venueIds', { defaultValue: [] });
    setVenueSuggestionReplacements([]);
  }

  const { isLookingUp, lookupGigDetails } = useGigCandidateLookup({
    form,
    countries,
    localities,
    setPosterFile,
    setPosterUrl,
    setLocationHintText,
    setIsEndDateEnabled,
    setVenueIds,
  });

  const quickLocalityCreation = useAdminQuickLocalityCreation({
    countryIso,
    countries,
    localities,
    onCreated: (locality) => {
      form.setValue('localityId', locality.id, { shouldDirty: true, shouldValidate: true });
      setVenueIds([], { shouldDirty: true, shouldValidate: true });
    },
  });

  const quickVenueCreation = useAdminQuickVenueCreation({
    localityId,
    localities,
    venues,
    onCreated: (venue) => {
      setVenueIds([...form.getValues('venueIds'), venue.id], {
        shouldDirty: true,
        shouldValidate: true,
      });
    },
  });

  const canCreateLocality =
    !isLookingUp &&
    countries.some((country) => country.iso === countryIso) &&
    !localitiesQuery.isPending &&
    !localitiesQuery.isError;

  const canCreateVenue =
    !isLookingUp && !localitiesQuery.isPending && !localitiesQuery.isError && !venuesQuery.isError;

  let existingPosterUrl = gigCandidate?.gigDraft.posterUrl;
  if (existingPosterUrl !== undefined && gigCandidate !== undefined) {
    existingPosterUrl = buildVersionedAdminPosterUrl(existingPosterUrl, gigCandidate.version);
  }

  const saveMutation = useMutation({
    mutationFn: (values: AdminGigCandidateFormValues) => {
      const gigDraft = mapGigCandidateFormValuesToDraft(values);
      const poster = { file: posterFile, url: posterUrl };
      const localityIdValue = values.localityId.trim();
      if (gigCandidate) {
        const params: UpdateAdminGigCandidateGigDraftParams = {
          gigCandidateId: gigCandidate.id,
          expectedVersion: gigCandidate.version,
          gigDraft,
          poster,
        };
        const replacements = venueSuggestionReplacements.filter((replacement) =>
          values.venueIds.includes(replacement.venueId),
        );
        if (replacements.length > 0) params.venueSuggestionReplacements = replacements;
        if (removedVenueSuggestionNames.length > 0) {
          params.removedVenueSuggestionNames = removedVenueSuggestionNames;
        }
        if (localityIdValue.length > 0) {
          params.localityId = localityIdValue;
        }
        return updateAdminGigCandidateGigDraft(params);
      }

      const params: CreateAdminGigCandidateParams = {
        gigDraft,
        poster,
      };
      if (localityIdValue.length > 0) {
        params.localityId = localityIdValue;
      }
      return createAdminGigCandidate(params);
    },
    onSuccess: async (savedGigCandidate) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminKeys.gigCandidatesRoot() }),
        queryClient.invalidateQueries({
          queryKey: adminKeys.gigCandidateById(savedGigCandidate.id),
        }),
      ]);
      toast({ title: gigCandidate ? 'Gig Candidate saved' : 'Gig Candidate created' });
      router.push(buildAdminGigCandidateRoute(savedGigCandidate.id));
    },
    onError: async (error) => {
      if (error instanceof ApiError && error.statusCode === 409 && gigCandidate) {
        await queryClient.invalidateQueries({
          queryKey: adminKeys.gigCandidateById(gigCandidate.id),
        });
        toast({
          title: 'Gig Candidate changed elsewhere',
          description: 'Reload the latest version before saving again.',
          variant: 'destructive',
        });
        return;
      }
      toast({
        title: 'Could not save Gig Candidate',
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
    },
  });

  function clearPoster() {
    setPosterFile(null);
    setPosterUrl('');
    if (posterFileInputRef.current) {
      posterFileInputRef.current.value = '';
    }
  }

  return (
    <Card className="-mx-4 flex min-h-0 max-h-full w-[calc(100%+2rem)] flex-col rounded-none border-0 shadow-[0_-4px_6px_-4px_rgb(0_0_0_/_0.15)] sm:mx-auto sm:w-full sm:max-w-md sm:rounded-xl sm:shadow">
      <form
        onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))}
        aria-labelledby="gig-candidate-heading"
        className="flex min-h-0 flex-col overflow-clip rounded-[inherit]"
      >
        <div
          data-slot="gig-form-scroll"
          className="relative min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-gutter:stable_both-edges]"
        >
          <CardHeader className="px-6 sm:px-2">
            <CardTitle id="gig-candidate-heading">
              {gigCandidate ? 'Edit Gig Candidate' : 'Create Gig Candidate'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6 px-6 sm:px-2">
            {gigCandidate?.originalMessage !== undefined ? (
              <div className="border-b border-border pb-2">
                <AdminGigCandidateOriginalMessage originalMessage={gigCandidate.originalMessage} />
              </div>
            ) : null}
            <Controller
              control={form.control}
              name="title"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="gig-candidate-title">
                    Title:{gigCandidate ? null : <RequiredIndicator />}
                  </FieldLabel>
                  <Input
                    {...field}
                    id="gig-candidate-title"
                    disabled={saveMutation.isPending}
                    required={!gigCandidate}
                    maxLength={GIG_TITLE_MAX_LENGTH}
                    aria-invalid={fieldState.invalid}
                    placeholder="e.g. Arctic Monkeys"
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
                    id="gig-candidate-communities-label"
                    htmlFor="gig-candidate-communities"
                  >
                    Communities:
                    <RequiredIndicator />
                  </FieldLabel>
                  <SearchableSelect
                    id="gig-candidate-communities"
                    name={field.name}
                    selectionMode="multiple"
                    value={field.value}
                    options={communityOptions}
                    placeholder="Select communities"
                    searchPlaceholder="Search communities"
                    emptyText="No communities found."
                    ariaLabelledBy="gig-candidate-communities-label"
                    isDisabled={saveMutation.isPending}
                    isRequired
                    isInvalid={fieldState.invalid}
                    triggerRef={field.ref}
                    onBlur={field.onBlur}
                    onValueChange={
                      gigCandidate === undefined ? handleCreateCommunitiesChange : field.onChange
                    }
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
                      id="gig-candidate-country-label"
                      htmlFor="gig-candidate-country"
                    >
                      Country:{gigCandidate ? null : <RequiredIndicator />}
                    </FieldLabel>
                    <SearchableSelect
                      id="gig-candidate-country"
                      name={field.name}
                      value={field.value}
                      options={countryOptions}
                      placeholder="Select country"
                      searchPlaceholder="Search countries"
                      emptyText="No countries found."
                      ariaLabelledBy="gig-candidate-country-label"
                      isDisabled={saveMutation.isPending}
                      isRequired={!gigCandidate}
                      isInvalid={fieldState.invalid}
                      triggerRef={field.ref}
                      onBlur={field.onBlur}
                      onValueChange={(value) => {
                        if (value === field.value) return;
                        field.onChange(value);
                        form.setValue('localityId', '', { shouldDirty: true });
                        setVenueIds([]);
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
                      id="gig-candidate-locality-label"
                      htmlFor="gig-candidate-locality"
                    >
                      Locality:{gigCandidate ? null : <RequiredIndicator />}
                    </FieldLabel>
                    <SearchableSelect
                      id="gig-candidate-locality"
                      name={field.name}
                      value={field.value}
                      options={localityOptions}
                      placeholder={
                        localitiesQuery.isPending ? 'Loading localities…' : 'Select locality'
                      }
                      searchPlaceholder="Search localities"
                      emptyText="No localities found."
                      action={{
                        getLabel: (search) =>
                          search.trim().length > 0
                            ? `New locality "${search.trim()}"`
                            : 'New locality',
                        onSelect: quickLocalityCreation.open,
                        isDisabled: !canCreateLocality,
                      }}
                      ariaLabelledBy="gig-candidate-locality-label"
                      isDisabled={
                        saveMutation.isPending ||
                        countryIso.length === 0 ||
                        localitiesQuery.isPending
                      }
                      isRequired={!gigCandidate}
                      isInvalid={fieldState.invalid || localitiesQuery.isError}
                      triggerRef={field.ref}
                      onBlur={field.onBlur}
                      onValueChange={(value) => {
                        if (value === field.value) return;
                        field.onChange(value);
                        setVenueIds([]);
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

            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <FieldSeparator className="flex-1" />
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isLookingUp || saveMutation.isPending || localityId.length === 0}
                  onClick={() => {
                    void lookupGigDetails();
                  }}
                >
                  {isLookingUp ? 'Looking up…' : 'Find info with AI'}
                </Button>
                <FieldSeparator className="flex-1" />
              </div>
              {locationHintText.length > 0 ? (
                <p className="text-center text-sm text-muted-foreground">
                  AI suggested location: {locationHintText}
                </p>
              ) : null}
            </div>

            <GigDateFields
              isDisabled={saveMutation.isPending}
              date={{
                ...dateField.field,
                id: 'gig-candidate-date',
                required: !gigCandidate,
                clearLabel: 'Clear Date',
                onClear: () => dateField.field.onChange(''),
              }}
              endDate={{
                ...endDateField.field,
                id: 'gig-candidate-end-date',
                clearLabel: 'Clear End Date',
                onClear: () => endDateField.field.onChange(''),
              }}
              dateError={dateField.fieldState.error}
              endDateError={endDateField.fieldState.error}
              multipleDaysId="gig-candidate-multiple-days"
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
                  {/* Reset unfinished venue rows and suggestion searches when the locality changes. */}
                  <AdminGigVenuesField
                    key={localityId}
                    id="gig-candidate-venues"
                    name={field.name}
                    value={field.value.filter((venueId) => !isVenueSuggestionReplacement(venueId))}
                    options={venueOptions.filter(
                      (option) => !isVenueSuggestionReplacement(option.value),
                    )}
                    locality={selectedLocality}
                    action={{
                      getLabel: (search) =>
                        search.trim().length > 0 ? `New venue "${search.trim()}"` : 'New venue',
                      onSelect: quickVenueCreation.open,
                      isDisabled: !canCreateVenue,
                    }}
                    placeholder={
                      localityId.length === 0
                        ? 'Select a city or area first'
                        : venuesQuery.isPending
                          ? 'Loading venues…'
                          : 'Select a venue'
                    }
                    isDisabled={
                      saveMutation.isPending || localityId.length === 0 || venuesQuery.isPending
                    }
                    isInvalid={fieldState.invalid || venuesQuery.isError}
                    triggerRef={field.ref}
                    onBlur={field.onBlur}
                    onValueChange={setOrdinaryVenueIds}
                  >
                    <AdminGigCandidateVenueSuggestions
                      mode="edit"
                      suggestedVenueNames={gigCandidate?.suggestedVenueNames}
                      locality={selectedLocality}
                      venueOptions={venueOptions}
                      selectedVenueIds={selectedVenueIds}
                      replacements={venueSuggestionReplacements}
                      removedVenueSuggestionNames={removedVenueSuggestionNames}
                      isDisabled={saveMutation.isPending || isLookingUp}
                      isSelectionDisabled={localityId.length === 0 || venuesQuery.isPending}
                      isInvalid={fieldState.invalid || venuesQuery.isError}
                      canCreate={canCreateVenue}
                      onVenueSelect={replaceVenueSuggestion}
                      onVenueRemove={removeVenueSuggestion}
                      onVenueRemovalUndo={undoVenueSuggestionRemoval}
                      onVenueRestore={restoreVenueSuggestion}
                      onVenueCreate={(suggestedVenueName, name) => {
                        quickVenueCreation.open(name, (venue) =>
                          replaceVenueSuggestion(suggestedVenueName, venue.id),
                        );
                      }}
                    />
                  </AdminGigVenuesField>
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
                  <FieldLabel htmlFor="gig-candidate-tickets-url">Tickets URL:</FieldLabel>
                  <Input
                    {...field}
                    id="gig-candidate-tickets-url"
                    disabled={saveMutation.isPending}
                    aria-invalid={fieldState.invalid}
                    placeholder="e.g. https://www.ticketmaster.es/event/..."
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <PosterField
              isDisabled={saveMutation.isPending}
              variant={gigCandidate ? 'edit' : 'create'}
              posterFile={posterFile}
              onPosterFileChange={setPosterFile}
              posterUrl={posterUrl}
              onPosterUrlChange={setPosterUrl}
              onClearPoster={clearPoster}
              posterFileInputRef={posterFileInputRef}
              existingPosterUrl={existingPosterUrl}
            />
          </CardContent>
        </div>
        <div
          data-slot="gig-form-footer"
          className="shrink-0 overflow-hidden border-t bg-card px-6 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] [scrollbar-gutter:stable_both-edges] sm:px-2"
        >
          <Button
            type="submit"
            className="w-full"
            disabled={saveMutation.isPending || isLookingUp}
          >
            {saveMutation.isPending
              ? 'Saving…'
              : gigCandidate
                ? 'Save changes'
                : 'Create Gig Candidate'}
          </Button>
        </div>
      </form>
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
    </Card>
  );
}
