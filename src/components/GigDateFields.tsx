import type { ComponentProps } from 'react';
import type { FieldError as FormFieldError } from 'react-hook-form';

import DateInput from '@/components/DateInput';
import RequiredIndicator from '@/components/RequiredIndicator';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

interface GigDateInputProps extends ComponentProps<typeof DateInput> {
  id: string;
}

interface GigDateFieldsProps {
  date: GigDateInputProps;
  endDate: GigDateInputProps;
  dateError?: FormFieldError;
  endDateError?: FormFieldError;
  multipleDaysId: string;
  isEndDateEnabled: boolean;
  isDisabled?: boolean;
  onEndDateToggle: (isEnabled: boolean) => void;
}

export default function GigDateFields(props: GigDateFieldsProps) {
  const {
    date,
    endDate,
    dateError,
    endDateError,
    multipleDaysId,
    isEndDateEnabled,
    isDisabled = false,
    onEndDateToggle,
  } = props;

  return (
    <div className="space-y-3">
      <div className={cn('grid min-w-0 grid-cols-1 gap-4', isEndDateEnabled && 'grid-cols-2')}>
        <Field
          className="min-w-0"
          data-invalid={dateError !== undefined}
        >
          <FieldLabel
            id={`${date.id}-label`}
            htmlFor={date.id}
          >
            Date:{date.required ? <RequiredIndicator /> : null}
          </FieldLabel>
          <DateInput
            {...date}
            disabled={isDisabled || date.disabled}
            aria-labelledby={`${date.id}-label`}
            aria-invalid={dateError !== undefined}
          />
          <FieldError errors={[dateError]} />
        </Field>
        {isEndDateEnabled ? (
          <Field
            className="min-w-0"
            data-invalid={endDateError !== undefined}
          >
            <FieldLabel
              id={`${endDate.id}-label`}
              htmlFor={endDate.id}
            >
              End Date:
            </FieldLabel>
            <DateInput
              {...endDate}
              disabled={isDisabled || endDate.disabled}
              aria-labelledby={`${endDate.id}-label`}
              aria-invalid={endDateError !== undefined}
            />
            <FieldError errors={[endDateError]} />
          </Field>
        ) : null}
      </div>
      <div className="flex items-center gap-3">
        <FieldLabel
          htmlFor={multipleDaysId}
          className="font-normal text-muted-foreground"
        >
          Multi-day event
        </FieldLabel>
        <Switch
          id={multipleDaysId}
          checked={isEndDateEnabled}
          disabled={isDisabled}
          onCheckedChange={onEndDateToggle}
        />
      </div>
    </div>
  );
}
