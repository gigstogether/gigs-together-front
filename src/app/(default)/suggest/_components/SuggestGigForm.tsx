import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Minus, Plus } from 'lucide-react';
import { useRef, useState, useSyncExternalStore } from 'react';
import { Controller, useController, useForm, useWatch } from 'react-hook-form';
import type { FieldErrors } from 'react-hook-form';

import SuggestGigCommunityInformation from './SuggestGigCommunityInformation';

import { useSuggestGigSubmit } from '@/app/(default)/suggest/_hooks/use-suggest-gig-submit';
import {
  fetchPublicLocalities,
  fetchPublicVenues,
} from '@/app/(default)/suggest/_lib/location-catalog-api';
import { suggestGigFormSchema } from '@/app/(default)/suggest/_lib/suggest-form.shared';
import {
  formatLocalityName,
  sortLocalitiesForCommunity,
} from '@/lib/community/community-locality-options';
import type { SuggestGigFormValues } from '@/app/(default)/suggest/_lib/suggest-form.shared';
import GigDateFields from '@/components/GigDateFields';
import GigVenuesField from '@/components/GigVenuesField';
import RequiredIndicator from '@/components/RequiredIndicator';
import PosterField from '@/components/PosterField';
import { SearchableSelect } from '@/components/SearchableSelect';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { toast } from '@/hooks/use-toast';
import type { CommunityGeographyOption } from '@/lib/community/community-display-option';
import { GIG_TITLE_MAX_LENGTH } from '@/lib/gig.constants';
import type { CountryDisplayOption } from '@/lib/i18n/country-display-name';
import { toLocalYMD } from '@/lib/utils';

interface SuggestGigFormProps {
  initialCommunityId: string;
  communityOptions: CommunityGeographyOption[];
  countries: CountryDisplayOption[];
  description?: string;
  communitySelectionHint?: string;
}

function getCommunityOption(
  options: CommunityGeographyOption[],
  id: string,
): CommunityGeographyOption {
  const community = options.find((option) => option.value === id);
  if (community === undefined) {
    throw new Error('Selected community must be available in the Community catalog');
  }
  return community;
}

function createDefaultSuggestGigFormValues(
  community: CommunityGeographyOption,
): SuggestGigFormValues {
  return {
    communityId: community.value,
    countryIso: community.defaultLocality.countryIso,
    localityId: community.defaultLocality.id,
    venueIds: [],
    title: '',
    date: '',
    endDate: '',
    ticketsUrl: '',
  };
}

function getLocalToday(): string {
  return toLocalYMD(new Date());
}

function subscribeToLocalDateChange(onChange: () => void): () => void {
  let timeoutId: number;

  function scheduleNextDay(): void {
    const now = new Date();
    const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    timeoutId = window.setTimeout(() => {
      onChange();
      scheduleNextDay();
    }, nextDay.getTime() - now.getTime());
  }

  function handleFocus(): void {
    window.clearTimeout(timeoutId);
    onChange();
    scheduleNextDay();
  }

  scheduleNextDay();
  window.addEventListener('focus', handleFocus);

  return () => {
    window.clearTimeout(timeoutId);
    window.removeEventListener('focus', handleFocus);
  };
}

function shiftCalendarDate(value: string, days: number): string {
  const [year, month, day] = value.split('-').map(Number);
  // Use UTC calendar arithmetic so daylight-saving changes cannot skip or repeat a date.
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day + days);

  return [
    String(date.getUTCFullYear()).padStart(4, '0'),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

export default function SuggestGigForm(props: SuggestGigFormProps) {
  const { initialCommunityId, communityOptions, countries, description, communitySelectionHint } =
    props;

  const defaultValues = createDefaultSuggestGigFormValues(
    getCommunityOption(communityOptions, initialCommunityId),
  );

  // The server has no browser-local date; apply these limits after hydration.
  const today = useSyncExternalStore(subscribeToLocalDateChange, getLocalToday, () => '');
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterUrl, setPosterUrl] = useState<string>('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isAdditionalInfoExpanded, setIsAdditionalInfoExpanded] = useState(false);
  const [isEndDateEnabled, setIsEndDateEnabled] = useState(false);
  const posterFileInputRef = useRef<HTMLInputElement | null>(null);

  const form = useForm<SuggestGigFormValues>({
    resolver: zodResolver(suggestGigFormSchema),
    defaultValues,
  });
  const dateField = useController({ control: form.control, name: 'date' });
  const endDateField = useController({ control: form.control, name: 'endDate' });
  const earliestEndDate = today ? shiftCalendarDate(dateField.field.value || today, 1) : undefined;
  const latestStartDate = endDateField.field.value
    ? shiftCalendarDate(endDateField.field.value, -1)
    : undefined;
  const { dirtyFields } = form.formState;

  const communitySelectOptions = communityOptions.map((option) => ({
    value: option.value,
    label: `${option.label} community`,
  }));

  const countryOptions = countries.map((country) => ({
    value: country.iso,
    label: country.name,
  }));
  const countryIso = useWatch({ control: form.control, name: 'countryIso' });
  const localityId = useWatch({ control: form.control, name: 'localityId' });
  const communityId = useWatch({ control: form.control, name: 'communityId' });
  const community = getCommunityOption(communityOptions, communityId);
  const localitiesQuery = useQuery({
    queryKey: ['public', 'localities', countryIso],
    queryFn: () => fetchPublicLocalities(countryIso),
    enabled: countryIso.length > 0,
  });
  const venuesQuery = useQuery({
    queryKey: ['public', 'venues', localityId],
    queryFn: () => fetchPublicVenues(localityId),
    enabled: isAdditionalInfoExpanded && localityId.length > 0,
  });
  // Show the known default while the complete Country catalog is loading.
  const localities =
    localitiesQuery.data?.localities ??
    (countryIso === community.defaultLocality.countryIso ? [community.defaultLocality] : []);
  const localityOptions = sortLocalitiesForCommunity({
    localities,
    coverageLocalityIds: community.coverageLocalityIds,
  }).map((locality) => ({
    value: locality.id,
    label: formatLocalityName(locality),
  }));
  const venueOptions =
    venuesQuery.data?.venues.map((venue) => ({
      value: venue.id,
      label: venue.name,
    })) ?? [];
  const DetailsIcon = isAdditionalInfoExpanded ? Minus : Plus;

  const { isSubmitting, onSubmit } = useSuggestGigSubmit({
    posterFile,
    posterUrl,
    onSuccess: () => {
      toast({
        title: 'Sent!',
        description: "Thanks — we'll review your suggestion soon.",
      });
      setIsSubmitted(true);
      setIsAdditionalInfoExpanded(false);
      setIsEndDateEnabled(false);
      form.reset(
        createDefaultSuggestGigFormValues(
          getCommunityOption(communityOptions, form.getValues('communityId')),
        ),
      );
      setPosterFile(null);
      setPosterUrl('');
      if (posterFileInputRef.current) {
        posterFileInputRef.current.value = '';
      }
    },
  });

  function handleCommunityChange(id: string): void {
    if (id === form.getValues('communityId')) return;
    const nextCommunity = getCommunityOption(communityOptions, id);
    // Preserve edited location fields; other gig fields do not block automatic defaults.
    // Returning all location values to their last automatic defaults clears their dirty state.
    // For example: Barcelona -> Girona -> Barcelona allows a switch to the Tbilisi default.
    // resetField updates both the values and their defaults, making Tbilisi the new comparison baseline.
    const hasLocationChanges = Boolean(
      dirtyFields.countryIso || dirtyFields.localityId || dirtyFields.venueIds,
    );
    form.setValue('communityId', id, { shouldDirty: true, shouldValidate: true });
    if (!hasLocationChanges) {
      form.resetField('countryIso', { defaultValue: nextCommunity.defaultLocality.countryIso });
      form.resetField('localityId', { defaultValue: nextCommunity.defaultLocality.id });
      form.resetField('venueIds', { defaultValue: [] });
    }
  }

  function handleInvalidSubmit(errors: FieldErrors<SuggestGigFormValues>): void {
    const hasAdditionalFieldErrors =
      errors.date !== undefined ||
      errors.endDate !== undefined ||
      errors.venueIds !== undefined ||
      errors.ticketsUrl !== undefined;

    if (hasAdditionalFieldErrors) {
      setIsAdditionalInfoExpanded(true);
    }
  }

  async function handleEndDateToggle(isEnabled: boolean): Promise<void> {
    setIsEndDateEnabled(isEnabled);
    if (!isEnabled) {
      const hasDateErrors =
        form.getFieldState('date').invalid || form.getFieldState('endDate').invalid;
      form.setValue('endDate', '', { shouldDirty: true });
      if (hasDateErrors) {
        await form.trigger(['date', 'endDate']);
      }
    }
  }

  function clearPoster() {
    setPosterFile(null);
    setPosterUrl('');
    if (posterFileInputRef.current) {
      posterFileInputRef.current.value = '';
    }
  }

  if (isSubmitted) {
    return (
      <Card className="mx-auto flex min-h-0 max-h-full w-full flex-col rounded-none border-0 shadow-none sm:max-w-md sm:rounded-xl sm:shadow">
        <div className="min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain rounded-[inherit] [scrollbar-gutter:stable_both-edges]">
          <CardHeader className="px-6 sm:px-2">
            <CardTitle>Suggestion received</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 px-6 sm:px-2">
            <p className="text-sm text-muted-foreground">
              Your gig is in the review queue. You can suggest another one if you want.
            </p>
            <Button
              type="button"
              onClick={() => setIsSubmitted(false)}
            >
              Suggest another
            </Button>
          </CardContent>
        </div>
      </Card>
    );
  }

  return (
    <Card className="mx-auto flex min-h-0 max-h-full w-full flex-col rounded-none border-0 shadow-none sm:max-w-md sm:rounded-xl sm:shadow">
      <form
        onSubmit={form.handleSubmit(onSubmit, handleInvalidSubmit)}
        aria-labelledby="suggest-gig-heading"
        aria-describedby={description ? 'suggest-gig-description' : undefined}
        className="flex min-h-0 flex-col overflow-clip rounded-[inherit]"
      >
        <div
          data-slot="gig-form-scroll"
          className="min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-gutter:stable_both-edges]"
        >
          <CardHeader className="px-6 sm:px-2">
            <Controller
              control={form.control}
              name="communityId"
              render={({ field, fieldState }) => (
                <div>
                  <CardTitle className="flex flex-wrap items-center gap-x-1 text-base font-semibold leading-normal text-foreground">
                    <h1
                      id="suggest-gig-heading"
                      className="text-base font-semibold text-foreground"
                    >
                      Suggest a gig
                    </h1>
                    <div className="inline-flex min-w-0 max-w-full items-baseline gap-x-1">
                      <span className="shrink-0">for the</span>
                      <span
                        id="suggest-gig-community-label"
                        className="sr-only"
                      >
                        Community
                      </span>
                      <SearchableSelect
                        id="suggest-gig-community"
                        name={field.name}
                        value={field.value}
                        options={communitySelectOptions}
                        variant="inline"
                        className="font-semibold"
                        title="Change community"
                        placeholder="Select community"
                        searchPlaceholder="Search communities"
                        emptyText="No communities found."
                        ariaLabelledBy="suggest-gig-community-label"
                        isDisabled={isSubmitting}
                        isRequired
                        isInvalid={fieldState.invalid}
                        triggerRef={field.ref}
                        onBlur={field.onBlur}
                        onValueChange={handleCommunityChange}
                      />
                    </div>
                    <SuggestGigCommunityInformation text={communitySelectionHint} />
                  </CardTitle>
                  <FieldError errors={[fieldState.error]} />
                </div>
              )}
            />
            {description ? (
              <CardDescription
                id="suggest-gig-description"
                className="text-sm"
              >
                {description}
              </CardDescription>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-6 px-6 sm:px-2">
            <Controller
              control={form.control}
              name="title"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel
                    id="suggest-gig-title-label"
                    htmlFor="suggest-gig-title"
                  >
                    Title:
                    <RequiredIndicator />
                  </FieldLabel>
                  <Input
                    {...field}
                    id="suggest-gig-title"
                    disabled={isSubmitting}
                    required
                    maxLength={GIG_TITLE_MAX_LENGTH}
                    aria-labelledby="suggest-gig-title-label"
                    aria-invalid={fieldState.invalid}
                    placeholder="e.g. Arctic Monkeys"
                    value={field.value ?? ''}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />

            <div
              role="group"
              aria-label="Gig location"
              className="flex min-w-0 items-start gap-2"
            >
              <MapPin
                className="mt-1 h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden
              />
              <div className="flex min-w-0 flex-1 items-baseline">
                <Controller
                  control={form.control}
                  name="countryIso"
                  render={({ field, fieldState }) => (
                    <Field
                      className="w-auto min-w-0 max-w-[45%] gap-1"
                      data-invalid={fieldState.invalid}
                    >
                      <FieldLabel
                        id="suggest-gig-country-label"
                        className="sr-only"
                        htmlFor="suggest-gig-country"
                      >
                        Country:
                      </FieldLabel>
                      <SearchableSelect
                        id="suggest-gig-country"
                        variant="inline"
                        title="Change country"
                        name={field.name}
                        value={field.value}
                        options={countryOptions}
                        placeholder="Select country"
                        searchPlaceholder="Search countries"
                        emptyText="No countries found."
                        ariaLabelledBy="suggest-gig-country-label"
                        isDisabled={isSubmitting}
                        isRequired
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
                <span
                  className="mr-1 shrink-0"
                  aria-hidden
                >
                  ,
                </span>
                <Controller
                  control={form.control}
                  name="localityId"
                  render={({ field, fieldState }) => (
                    <Field
                      className="min-w-0 flex-1 items-start gap-1"
                      data-invalid={fieldState.invalid}
                    >
                      <FieldLabel
                        id="suggest-gig-locality-label"
                        className="sr-only"
                        htmlFor="suggest-gig-locality"
                      >
                        City / area:
                      </FieldLabel>
                      <SearchableSelect
                        id="suggest-gig-locality"
                        variant="inline"
                        title="Change city or area"
                        name={field.name}
                        value={field.value}
                        options={localityOptions}
                        placeholder={
                          localitiesQuery.isLoading
                            ? 'Loading cities and areas…'
                            : 'Select a city or area'
                        }
                        searchPlaceholder="Search cities and areas"
                        emptyText="No cities or areas found."
                        ariaLabelledBy="suggest-gig-locality-label"
                        isDisabled={
                          isSubmitting || countryIso.length === 0 || localitiesQuery.isPending
                        }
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
                        <p className="text-sm text-destructive">Could not load cities and areas.</p>
                      ) : null}
                    </Field>
                  )}
                />
              </div>
            </div>

            <Button
              type="button"
              variant="ghost"
              className="h-auto max-w-full justify-start gap-2.5 whitespace-normal px-0 py-2 text-left font-normal hover:bg-transparent"
              aria-expanded={isAdditionalInfoExpanded}
              aria-controls="suggest-gig-additional-fields"
              disabled={isSubmitting}
              aria-labelledby="suggest-gig-additional-details-label"
              aria-describedby={
                isAdditionalInfoExpanded ? undefined : 'suggest-gig-additional-details-hint'
              }
              onClick={() => setIsAdditionalInfoExpanded((isExpanded) => !isExpanded)}
            >
              <DetailsIcon
                className="mt-0.5 size-4 shrink-0 self-start text-muted-foreground"
                aria-hidden
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span
                  id="suggest-gig-additional-details-label"
                  className="text-sm text-foreground"
                >
                  {isAdditionalInfoExpanded ? 'Hide details' : 'Add details'}
                </span>
                {!isAdditionalInfoExpanded ? (
                  <span
                    id="suggest-gig-additional-details-hint"
                    className="text-sm text-muted-foreground"
                  >
                    Date, venue, tickets or a poster
                  </span>
                ) : null}
              </span>
            </Button>
            {/* Keep this section mounted while collapsed to preserve values and the poster; disable hidden controls to avoid native validation. */}
            <fieldset
              id="suggest-gig-additional-fields"
              aria-label="Additional gig details"
              hidden={!isAdditionalInfoExpanded}
              disabled={!isAdditionalInfoExpanded || isSubmitting}
              className="min-w-0 space-y-6"
            >
              <GigDateFields
                isDisabled={isSubmitting}
                date={{
                  ...dateField.field,
                  value: dateField.field.value ?? '',
                  id: 'suggest-gig-date',
                  min: today || undefined,
                  max: latestStartDate,
                  clearLabel: 'Clear Date',
                  onClear: () => dateField.field.onChange(''),
                }}
                endDate={{
                  ...endDateField.field,
                  id: 'suggest-gig-end-date',
                  min: earliestEndDate,
                  clearLabel: 'Clear End Date',
                  onClear: () => endDateField.field.onChange(''),
                }}
                dateError={dateField.fieldState.error}
                endDateError={endDateField.fieldState.error}
                multipleDaysId="suggest-gig-multiple-days"
                isEndDateEnabled={isEndDateEnabled}
                onEndDateToggle={handleEndDateToggle}
              />

              <Controller
                control={form.control}
                name="venueIds"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    {/* Reset the unfinished venue row when the locality changes. */}
                    <GigVenuesField
                      id="suggest-gig-venue"
                      key={localityId}
                      name={field.name}
                      value={field.value}
                      options={venueOptions}
                      placeholder={
                        localityId.length === 0
                          ? 'Select a city or area first'
                          : venuesQuery.isPending
                            ? 'Loading venues…'
                            : 'Select a venue'
                      }
                      isDisabled={isSubmitting || localityId.length === 0 || venuesQuery.isPending}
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
                    <FieldLabel
                      id="suggest-gig-tickets-url-label"
                      htmlFor="suggest-gig-tickets-url"
                    >
                      Tickets URL:
                    </FieldLabel>
                    <Input
                      {...field}
                      id="suggest-gig-tickets-url"
                      disabled={isSubmitting}
                      aria-labelledby="suggest-gig-tickets-url-label"
                      aria-invalid={fieldState.invalid}
                      placeholder="e.g. https://www.ticketmaster.es/event/..."
                      value={field.value ?? ''}
                    />
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
              <PosterField
                isDisabled={isSubmitting}
                posterFile={posterFile}
                onPosterFileChange={setPosterFile}
                posterUrl={posterUrl}
                onPosterUrlChange={setPosterUrl}
                onClearPoster={clearPoster}
                posterFileInputRef={posterFileInputRef}
                isUrlInputEnabled={false}
              />
            </fieldset>
          </CardContent>
        </div>
        <div
          data-slot="gig-form-footer"
          className="shrink-0 overflow-hidden border-t bg-card px-6 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] [scrollbar-gutter:stable_both-edges] sm:px-2"
        >
          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full"
          >
            {isSubmitting ? 'Submitting…' : 'Submit suggestion'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
