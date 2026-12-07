'use client';

import { useEffect, useMemo } from 'react';
import type { ChangeEvent, ClipboardEvent, RefObject } from 'react';

import { GigPoster } from '@/components/GigPoster';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { toast } from '@/hooks/use-toast';

const POSTER_FILE_MAX_SIZE_MB = 10;
const POSTER_FILE_MAX_SIZE_BYTES = POSTER_FILE_MAX_SIZE_MB * 1024 * 1024;
const SUPPORTED_POSTER_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/heic',
  'image/heif',
];
const SUPPORTED_POSTER_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.heic', '.heif'];
const POSTER_FILE_ACCEPT = [...SUPPORTED_POSTER_MIME_TYPES, ...SUPPORTED_POSTER_EXTENSIONS].join(
  ',',
);

function isSupportedPosterFile(file: File): boolean {
  const normalizedMimeType = file.type.split(';', 1)[0].trim().toLowerCase();
  if (SUPPORTED_POSTER_MIME_TYPES.includes(normalizedMimeType)) {
    return true;
  }

  const normalizedFilename = file.name.trim().toLowerCase();
  return SUPPORTED_POSTER_EXTENSIONS.some((extension) => normalizedFilename.endsWith(extension));
}

interface PosterFieldProps {
  posterFile: File | null;
  onPosterFileChange: (file: File | null) => void;
  posterUrl: string;
  onPosterUrlChange: (url: string) => void;
  onClearPoster: () => void;
  posterFileInputRef: RefObject<HTMLInputElement | null>;
  existingPosterUrl?: string;
  variant?: 'create' | 'edit';
  isUrlInputEnabled?: boolean;
  isDisabled?: boolean;
}

export default function PosterField(props: PosterFieldProps) {
  const {
    posterFile,
    onPosterFileChange,
    posterUrl,
    onPosterUrlChange,
    onClearPoster,
    posterFileInputRef,
    existingPosterUrl,
    variant,
    isUrlInputEnabled = true,
    isDisabled = false,
  } = props;

  const isEdit = variant === 'edit';

  // Object URL must be stable across renders so the cleanup effect can revoke it.
  const localPreviewUrl = useMemo(() => {
    if (!posterFile) {
      return null;
    }

    return URL.createObjectURL(posterFile);
  }, [posterFile]);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  const previewSrc = posterFile
    ? localPreviewUrl
    : posterUrl?.trim()
      ? posterUrl.trim()
      : isEdit
        ? existingPosterUrl
        : undefined;

  const isPosterSelected = !!posterFile || !!posterUrl?.trim();

  function rejectInvalidPosterFile(file: File): boolean {
    if (!isSupportedPosterFile(file)) {
      toast({
        title: 'Unsupported poster format',
        description: 'Please use JPEG, PNG, WebP, AVIF, or HEIC/HEIF.',
        variant: 'destructive',
      });
    } else if (file.size > POSTER_FILE_MAX_SIZE_BYTES) {
      toast({
        title: 'Poster file is too large',
        description: `Please choose an image up to ${POSTER_FILE_MAX_SIZE_MB} MB.`,
        variant: 'destructive',
      });
    } else {
      return false;
    }

    if (posterFileInputRef.current) {
      posterFileInputRef.current.value = '';
    }

    return true;
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement | HTMLInputElement>) {
    if (isDisabled) return;

    const items = event.clipboardData?.items;
    if (!items) {
      return;
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (!file) {
          continue;
        }

        event.preventDefault();
        if (rejectInvalidPosterFile(file)) {
          break;
        }

        onPosterUrlChange('');
        onPosterFileChange(file);
        if (posterFileInputRef.current) {
          posterFileInputRef.current.value = '';
        }
        break;
      }
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    if (isDisabled) return;

    const file = event.target.files?.[0] ?? null;
    if (file && rejectInvalidPosterFile(file)) {
      return;
    }

    onPosterFileChange(file);
    if (file) {
      onPosterUrlChange('');
    }
  }

  const description = isUrlInputEnabled
    ? isEdit
      ? `Upload a new JPEG, PNG, WebP, AVIF, or HEIC/HEIF file (max ${POSTER_FILE_MAX_SIZE_MB} MB), paste URL, or paste image from clipboard (optional).`
      : `Upload a JPEG, PNG, WebP, AVIF, or HEIC/HEIF file (max ${POSTER_FILE_MAX_SIZE_MB} MB), paste URL, or paste image from clipboard.`
    : `Upload a JPEG, PNG, WebP, AVIF, or HEIC/HEIF file (max ${POSTER_FILE_MAX_SIZE_MB} MB).`;

  return (
    <Field>
      <FieldLabel
        id="poster-file-label"
        htmlFor="poster-file"
      >
        Poster:
      </FieldLabel>

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Input
            id="poster-file"
            ref={posterFileInputRef}
            type="file"
            disabled={isDisabled}
            accept={POSTER_FILE_ACCEPT}
            aria-labelledby="poster-file-label"
            onChange={handleFileChange}
          />
          <Button
            type="button"
            variant="secondary"
            onClick={onClearPoster}
            disabled={isDisabled || !isPosterSelected}
          >
            Clear
          </Button>
        </div>

        {/* TODO: Re-enable URL input for user suggestions after backend URL downloads are SSRF-safe and size-limited. */}
        {isUrlInputEnabled ? (
          <Input
            id="poster-url"
            type="url"
            disabled={isDisabled}
            placeholder="Or paste poster URL or image (Ctrl+V)"
            value={posterUrl ?? ''}
            aria-label="Poster URL"
            onChange={(event) => {
              if (isDisabled) return;

              const nextValue = event.target.value;
              onPosterUrlChange(nextValue);
              if (nextValue.trim()) {
                onPosterFileChange(null);
                if (posterFileInputRef.current) {
                  posterFileInputRef.current.value = '';
                }
              }
            }}
            onPaste={handlePaste}
          />
        ) : null}
      </div>

      {previewSrc ? (
        <div className="mt-2">
          <GigPoster
            poster={previewSrc}
            title="Poster preview"
          />
        </div>
      ) : null}

      <FieldDescription>
        <span>
          {isEdit && existingPosterUrl ? (
            <>
              Current poster:{' '}
              <a
                href={existingPosterUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2"
              >
                open
              </a>
              .{' '}
            </>
          ) : null}
          {description}
        </span>
      </FieldDescription>
    </Field>
  );
}
