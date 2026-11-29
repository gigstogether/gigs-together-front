'use client';

import { DEFAULT_LOCALE_ISO } from '@/lib/i18n/locale.constants';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';

import AdminCommunitiesCatalog from './AdminCommunitiesCatalog';
import AdminCommunityFormDialog from './AdminCommunityFormDialog';
import type { CommunityNameOption } from './AdminCommunityFormDialog';
import {
  createAdminCommunity,
  fetchAdminCommunities,
  updateAdminCommunity,
} from '../_lib/admin-communities-api';
import type { AdminCommunity, AdminCommunityBody } from '../_lib/admin-communities-api';
import AdminPageHeader from '@/app/admin/_components/AdminPageHeader';
import { fetchAdminTranslations } from '@/app/admin/_lib/admin-api';
import { adminKeys } from '@/app/admin/_lib/adminKeys';
import { fetchAdminLocalities } from '@/app/admin/locations/_lib/admin-locations-api';
import { fetchCountries } from '@/lib/countries';
import { getCountryDisplayName } from '@/lib/i18n/country-display-name';
import { toSearchKey } from '@/lib/search-text';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function AdminCommunitiesPageClient() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [formValue, setFormValue] = useState<AdminCommunity | null | undefined>(undefined);

  const communitiesQuery = useQuery({
    queryKey: adminKeys.communities(),
    queryFn: fetchAdminCommunities,
  });
  const countriesQuery = useQuery({
    queryKey: adminKeys.countryReferences(),
    queryFn: () => fetchCountries(),
  });
  const localitiesQuery = useQuery({
    queryKey: adminKeys.localities(),
    queryFn: fetchAdminLocalities,
  });
  const namesQuery = useQuery({
    queryKey: adminKeys.translations('community', DEFAULT_LOCALE_ISO),
    queryFn: () => fetchAdminTranslations({ namespace: 'community', locale: DEFAULT_LOCALE_ISO }),
  });
  const invalidateCommunities = (): Promise<void> =>
    queryClient.invalidateQueries({ queryKey: adminKeys.communities() });
  const saveMutation = useMutation({
    mutationFn: (body: AdminCommunityBody) => {
      if (formValue === undefined) throw new Error('A community form must be open before saving');
      return formValue === null
        ? createAdminCommunity(body)
        : updateAdminCommunity(formValue.id, body);
    },
    onSuccess: invalidateCommunities,
  });

  const handleSave = async (body: AdminCommunityBody): Promise<void> => {
    await saveMutation.mutateAsync(body);
    setFormValue(undefined);
  };
  const retryLoading = (): void => {
    void communitiesQuery.refetch();
    void countriesQuery.refetch();
    void namesQuery.refetch();
    void localitiesQuery.refetch();
  };
  const isBusy = saveMutation.isPending;
  const isLoadError =
    communitiesQuery.isError ||
    countriesQuery.isError ||
    localitiesQuery.isError ||
    namesQuery.isLoadingError;
  const isLoading =
    communitiesQuery.isPending ||
    countriesQuery.isPending ||
    localitiesQuery.isPending ||
    namesQuery.isPending;

  if (isLoadError)
    return (
      <>
        <AdminPageHeader
          title="Communities"
          description="Manage communities."
        />
        <p
          role="alert"
          className="mb-4 text-sm text-destructive"
        >
          Could not load communities and their reference data.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={retryLoading}
        >
          Retry
        </Button>
      </>
    );
  if (isLoading)
    return (
      <>
        <AdminPageHeader
          title="Communities"
          description="Manage communities."
        />
        <p className="py-10 text-sm text-muted-foreground">Loading communities…</p>
      </>
    );
  if (
    communitiesQuery.data === undefined ||
    countriesQuery.data === undefined ||
    namesQuery.data === undefined ||
    localitiesQuery.data === undefined
  )
    throw new Error('Loaded community reference data must be available');

  const nameOptionsFeedback = namesQuery.isRefetchError ? (
    <div
      role="alert"
      className="space-y-2 text-sm"
    >
      <p className="text-destructive">
        Could not refresh community names. Previously loaded names are still available.
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={namesQuery.isFetching}
        onClick={() => {
          void namesQuery.refetch();
        }}
      >
        Retry names
      </Button>
    </div>
  ) : null;

  const countries = countriesQuery.data;
  const nameOptions: CommunityNameOption[] = namesQuery.data
    .filter(
      (record) =>
        record.isActive &&
        record.format === 'plain' &&
        record.kind === 'text' &&
        record.value.trim().length > 0,
    )
    .map((record) => ({ value: record.key, label: record.value }));
  const namesByKey = new Map(nameOptions.map((option) => [option.value, option.label]));
  const searchKey = toSearchKey(search, DEFAULT_LOCALE_ISO);
  const visibleCommunities = communitiesQuery.data.filter((community) =>
    toSearchKey(
      [
        community.slug,
        community.countryIso,
        getCountryDisplayName(community.countryIso, DEFAULT_LOCALE_ISO),
        community.nameTranslationKey,
        namesByKey.get(community.nameTranslationKey) ?? '',
        community.timeZone,
        community.isActive ? 'active' : 'inactive',
      ].join(' '),
      DEFAULT_LOCALE_ISO,
    ).includes(searchKey),
  );

  return (
    <>
      <AdminPageHeader
        title="Communities"
        description="Manage communities."
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <Button
          type="button"
          disabled={isBusy || countries.length === 0 || localitiesQuery.data.length === 0}
          onClick={() => setFormValue(null)}
        >
          <Plus aria-hidden="true" />
          New community
        </Button>
        <Input
          className="sm:ml-auto sm:max-w-xs"
          value={search}
          placeholder="Search communities"
          aria-label="Search communities"
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {formValue === undefined ? nameOptionsFeedback : null}
      {localitiesQuery.data.length === 0 ? (
        <p className="mb-4 text-sm text-muted-foreground">
          Create a Locality in Locations before adding a community.
        </p>
      ) : null}
      <AdminCommunitiesCatalog
        communities={visibleCommunities}
        nameOptions={nameOptions}
        isBusy={isBusy}
        onEdit={setFormValue}
      />
      {formValue !== undefined ? (
        <AdminCommunityFormDialog
          key={formValue?.id ?? 'new'}
          value={formValue}
          countries={countries}
          localities={localitiesQuery.data}
          nameOptions={nameOptions}
          nameOptionsFeedback={nameOptionsFeedback}
          isLoadingNames={namesQuery.isFetching}
          onNameOptionsOpen={() => {
            void namesQuery.refetch();
          }}
          isSaving={saveMutation.isPending}
          onSubmit={handleSave}
          onOpenChange={(isOpen) => {
            if (!isOpen) setFormValue(undefined);
          }}
        />
      ) : null}
    </>
  );
}
