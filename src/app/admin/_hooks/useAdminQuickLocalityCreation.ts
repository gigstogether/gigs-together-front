import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { adminKeys } from '@/app/admin/_lib/adminKeys';
import { createAdminLocality } from '@/app/admin/locations/_lib/admin-locations-api';
import type {
  AdminLocality,
  CreateAdminLocalityBody,
} from '@/app/admin/locations/_lib/admin-locations-api';
import type { Country } from '@/lib/api-boundary-schemas';

interface AdminLocalityCreationContext {
  country: Country;
  name: string;
}

interface CreateAdminLocalityParams {
  name: string;
  qualifier: string | null;
  aliases: string[];
  timeZone: string;
}

interface UseAdminQuickLocalityCreationParams {
  countryIso: string;
  countries: Country[];
  localities: AdminLocality[];
  onCreated: (locality: AdminLocality) => void;
}

interface UseAdminQuickLocalityCreationResult {
  creationContext: AdminLocalityCreationContext | null;
  isSaving: boolean;
  open: (search: string) => void;
  close: (isOpen: boolean) => void;
  create: (params: CreateAdminLocalityParams) => Promise<void>;
}

export function useAdminQuickLocalityCreation(
  params: UseAdminQuickLocalityCreationParams,
): UseAdminQuickLocalityCreationResult {
  const queryClient = useQueryClient();
  const [creationContext, setCreationContext] = useState<AdminLocalityCreationContext | null>(null);
  const mutation = useMutation({
    mutationFn: (body: CreateAdminLocalityBody) => createAdminLocality(body),
    onSuccess: async (locality) => {
      // An older catalog response must not overwrite the locality returned by creation.
      await queryClient.cancelQueries({ queryKey: adminKeys.localities() });
      queryClient.setQueryData<AdminLocality[]>(
        adminKeys.localities(),
        (catalog = params.localities) => [
          ...catalog.filter((item) => item.id !== locality.id),
          locality,
        ],
      );
      params.onCreated(locality);
      setCreationContext(null);
    },
  });

  function open(search: string): void {
    const country = params.countries.find((item) => item.iso === params.countryIso);
    if (country === undefined)
      throw new Error('Select an existing country before creating a locality.');
    setCreationContext({ country, name: search.trim() });
  }

  function close(isOpen: boolean): void {
    if (!isOpen && !mutation.isPending) setCreationContext(null);
  }

  async function create(locality: CreateAdminLocalityParams): Promise<void> {
    if (creationContext === null)
      throw new Error('Open the locality dialog before saving a locality.');
    const body: CreateAdminLocalityBody = {
      countryIso: creationContext.country.iso,
      name: locality.name,
      aliases: locality.aliases,
      timeZone: locality.timeZone,
    };
    if (locality.qualifier !== null) body.qualifier = locality.qualifier;
    await mutation.mutateAsync(body);
  }

  return { creationContext, isSaving: mutation.isPending, open, close, create };
}
