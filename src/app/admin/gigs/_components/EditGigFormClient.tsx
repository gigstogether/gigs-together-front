'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import type { CountryDisplayOption } from '@/lib/i18n/country-display-name';
import { useRouter } from 'next/navigation';
import GigFormFields from '@/app/admin/gigs/_components/gig-form/GigFormFields';
import PosterField from '@/components/PosterField';
import type { GigUpsertResponse } from '@/app/admin/gigs/_lib/gig-form-api';
import { updateGig } from '@/app/admin/gigs/_lib/gig-form-api';
import { defaultGigFormValues, gigFormSchema } from '@/app/admin/gigs/_lib/gig-form.shared';
import type { GigFormValues } from '@/app/admin/gigs/_lib/gig-form.shared';
import { useEditGigFormData } from '@/app/admin/gigs/_hooks/useEditGigFormData';
import { useGigSubmit } from '@/app/admin/gigs/_hooks/useGigSubmit';
import { buildAdminGigPublicIdRoute } from '@/lib/admin-gig-paths';
import type { CommunityGeographyOption } from '@/lib/community/community-display-option';

interface EditGigFormClientProps {
  countries: CountryDisplayOption[];
  communityOptions: CommunityGeographyOption[];
  gigPublicId: string;
}

export default function EditGigFormClient(props: EditGigFormClientProps) {
  const { countries, communityOptions, gigPublicId } = props;
  const router = useRouter();

  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterUrl, setPosterUrl] = useState<string>('');
  const posterFileInputRef = useRef<HTMLInputElement | null>(null);

  const form = useForm<GigFormValues>({
    resolver: zodResolver(gigFormSchema),
    defaultValues: defaultGigFormValues,
  });

  const {
    existingPosterUrl,
    gigVersion,
    isLoadingGig,
    loadGigError,
    isPrefilled,
    retryLoadingGig,
  } = useEditGigFormData({
    form,
    gigPublicId,
    setPosterFile,
    setPosterUrl,
  });

  const { isSubmitting, onSubmit } = useGigSubmit({
    posterFile,
    posterUrl,
    apiCall: ({ gig, poster }) => {
      if (gigVersion === null) {
        return Promise.reject(new Error('Gig version is unavailable. Reload before saving.'));
      }
      return updateGig({
        publicId: gigPublicId,
        expectedVersion: gigVersion,
        gig,
        poster,
      });
    },
    onSuccess: (result: GigUpsertResponse) => {
      toast({
        title: 'Updated!',
        description: 'Gig was updated.',
      });
      const returnHref = result.publicId && buildAdminGigPublicIdRoute(result.publicId);
      if (returnHref) {
        router.push(returnHref);
      } else {
        router.back();
      }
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
      {!isPrefilled ? (
        <div
          data-slot="gig-form-scroll"
          className="min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain rounded-[inherit] [scrollbar-gutter:stable_both-edges]"
        >
          <CardHeader className="px-6 sm:px-2">
            <CardTitle>Edit gig</CardTitle>
            <CardDescription>
              {loadGigError ? `Error: ${loadGigError}` : isLoadingGig ? 'Loading…' : 'Loading…'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 px-6 sm:px-2">
            {loadGigError ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  void retryLoadingGig();
                }}
              >
                Retry
              </Button>
            ) : null}
          </CardContent>
        </div>
      ) : (
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          aria-labelledby="edit-gig-heading"
          className="flex min-h-0 flex-col overflow-clip rounded-[inherit]"
        >
          <div
            data-slot="gig-form-scroll"
            className="relative min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-gutter:stable_both-edges]"
          >
            <CardHeader className="px-6 sm:px-2">
              <CardTitle id="edit-gig-heading">Edit gig</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 px-6 sm:px-2">
              <GigFormFields
                form={form}
                countries={countries}
                communityOptions={communityOptions}
                isSubmitting={isSubmitting}
                isLoading={isLoadingGig}
              />

              <PosterField
                isDisabled={isSubmitting || isLoadingGig}
                variant="edit"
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
              disabled={isSubmitting || isLoadingGig || !gigPublicId}
              className="w-full"
            >
              {isSubmitting ? 'Submitting...' : 'Save changes'}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
