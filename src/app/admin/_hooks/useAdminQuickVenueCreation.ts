import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { adminKeys } from '@/app/admin/_lib/adminKeys';
import { createAdminVenue } from '@/app/admin/locations/_lib/admin-locations-api';
import type {
  AdminLocality,
  AdminVenue,
  CreateAdminVenueBody,
} from '@/app/admin/locations/_lib/admin-locations-api';

type OnAdminVenueCreated = (venue: AdminVenue) => void;

interface AdminVenueCreationContext {
  locality: AdminLocality;
  name: string;
  onCreated?: OnAdminVenueCreated;
}

interface CreateAdminVenueParams {
  name: string;
  aliases: string[];
}

interface UseAdminQuickVenueCreationParams {
  localityId: string;
  localities: AdminLocality[];
  venues: AdminVenue[];
  onCreated: (venue: AdminVenue) => void;
}

interface UseAdminQuickVenueCreationResult {
  creationContext: AdminVenueCreationContext | null;
  isSaving: boolean;
  open: (search: string, onCreated?: OnAdminVenueCreated) => void;
  close: (isOpen: boolean) => void;
  create: (params: CreateAdminVenueParams) => Promise<void>;
}

export function useAdminQuickVenueCreation(
  params: UseAdminQuickVenueCreationParams,
): UseAdminQuickVenueCreationResult {
  const queryClient = useQueryClient();
  const [creationContext, setCreationContext] = useState<AdminVenueCreationContext | null>(null);
  const mutation = useMutation({
    mutationFn: (body: CreateAdminVenueBody) => createAdminVenue(body),
    onSuccess: async (venue) => {
      // An older catalog response must not overwrite the venue returned by creation.
      await queryClient.cancelQueries({ queryKey: adminKeys.venues() });
      queryClient.setQueryData<AdminVenue[]>(adminKeys.venues(), (catalog = params.venues) => [
        ...catalog.filter((item) => item.id !== venue.id),
        venue,
      ]);
      params.onCreated(venue);
      setCreationContext(null);
    },
  });

  function open(search: string, onCreated?: OnAdminVenueCreated): void {
    const locality = params.localities.find((item) => item.id === params.localityId);
    if (locality === undefined)
      throw new Error('Select an existing locality before creating a venue.');
    const context: AdminVenueCreationContext = { locality, name: search.trim() };
    if (onCreated !== undefined) context.onCreated = onCreated;
    setCreationContext(context);
  }

  function close(isOpen: boolean): void {
    if (!isOpen && !mutation.isPending) setCreationContext(null);
  }

  async function create(venue: CreateAdminVenueParams): Promise<void> {
    const context = creationContext;
    if (context === null) throw new Error('Open the venue dialog before saving a venue.');
    const createdVenue = await mutation.mutateAsync({
      localityId: context.locality.id,
      name: venue.name,
      aliases: venue.aliases,
      isActive: true,
    });
    context.onCreated?.(createdVenue);
  }

  return { creationContext, isSaving: mutation.isPending, open, close, create };
}
