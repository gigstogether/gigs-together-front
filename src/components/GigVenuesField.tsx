import type { ReactNode } from 'react';
import { Plus, X } from 'lucide-react';

import type { SearchableSelectOption } from '@/components/SearchableSelect';
import RequiredIndicator from '@/components/RequiredIndicator';
import { Button } from '@/components/ui/button';
import { FieldError, FieldLabel } from '@/components/ui/field';

export interface GigVenueFieldRow {
  key: string;
  venueId?: string;
  canRemove: boolean;
  errorMessage?: string;
}

export interface GigVenueInputParams {
  index: number;
  id: string;
  labelId: string;
  options: SearchableSelectOption[];
}

interface GigVenuesFieldProps {
  id: string;
  rows: GigVenueFieldRow[];
  options: SearchableSelectOption[];
  isDisabled: boolean;
  isRequired?: boolean;
  canAdd: boolean;
  onAdd: () => void;
  onRemove: (index: number) => void;
  renderInput: (params: GigVenueInputParams) => ReactNode;
  children?: ReactNode;
}

export default function GigVenuesField(props: GigVenuesFieldProps) {
  const {
    id,
    rows,
    options,
    isDisabled,
    isRequired = false,
    canAdd,
    onAdd,
    onRemove,
    renderInput,
    children,
  } = props;

  const selectedVenueIds = new Set(
    rows.flatMap((row) => (row.venueId === undefined ? [] : [row.venueId])),
  );

  return (
    <>
      <FieldLabel
        id={`${id}-label`}
        htmlFor={id}
      >
        Venue:
        {isRequired ? <RequiredIndicator /> : null}
      </FieldLabel>
      <div className="space-y-3">
        {children}
        {rows.map((row, index) => {
          const inputId = index === 0 ? id : `${id}-${index + 1}`;
          const labelId = `${inputId}-label`;
          const availableOptions = options.filter(
            (option) => option.value === row.venueId || !selectedVenueIds.has(option.value),
          );

          return (
            <div key={row.key}>
              <div className="flex items-center gap-2">
                {index > 0 ? (
                  <span
                    id={labelId}
                    className="sr-only"
                  >
                    Venue {index + 1}
                  </span>
                ) : null}
                {renderInput({ index, id: inputId, labelId, options: availableOptions })}
                {row.canRemove ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground"
                    aria-label={`Remove venue ${index + 1}`}
                    title="Remove venue"
                    disabled={isDisabled}
                    onClick={() => onRemove(index)}
                  >
                    <X
                      className="size-4"
                      aria-hidden
                    />
                  </Button>
                ) : null}
              </div>
              <FieldError>{row.errorMessage}</FieldError>
            </div>
          );
        })}
        {canAdd ? (
          <Button
            type="button"
            variant="ghost"
            disabled={isDisabled}
            className="h-auto justify-start gap-2 px-0 py-1 text-sm font-normal text-muted-foreground hover:bg-transparent hover:text-foreground"
            onClick={onAdd}
          >
            <Plus
              className="size-4"
              aria-hidden
            />
            Add another venue
          </Button>
        ) : null}
      </div>
    </>
  );
}
