'use client';

import { useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { FocusEventHandler, KeyboardEvent, Ref } from 'react';
import { Check, ChevronDown, ChevronUp, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDismissOnPointerDownOutside } from '@/hooks/use-dismiss-on-pointer-down-outside';
import { toSearchKey } from '@/lib/search-text';
import { cn } from '@/lib/utils';

export interface EditableComboboxOption {
  value: string;
  label: string;
  searchTerms?: string[];
}

interface ExistingComboboxItem {
  kind: 'existing';
  option: EditableComboboxOption;
}

interface CustomComboboxItem {
  kind: 'custom';
  text: string;
  label: string;
}

interface EditableComboboxAction {
  label: string;
  onSelect: () => void;
}

interface ActionComboboxItem {
  kind: 'action';
  action: EditableComboboxAction;
}

type ComboboxItem = ExistingComboboxItem | CustomComboboxItem | ActionComboboxItem;

interface EditableComboboxProps {
  id: string;
  value: string;
  options: EditableComboboxOption[];
  ariaLabelledBy: string;
  suggestionsLabel: string;
  placeholder: string;
  emptyText?: string;
  isDisabled: boolean;
  isInvalid?: boolean;
  selectedValue?: string;
  name?: string;
  maxLength?: number;
  inputRef?: Ref<HTMLInputElement>;
  onBlur?: FocusEventHandler<HTMLInputElement>;
  onValueChange: (value: string) => void;
  onOptionSelect: (option: EditableComboboxOption) => void;
  getCustomValueLabel?: (value: string) => string;
  action?: EditableComboboxAction;
  inputClassName?: string;
}

export default function EditableCombobox(props: EditableComboboxProps) {
  const {
    id,
    value,
    options,
    ariaLabelledBy,
    suggestionsLabel,
    placeholder,
    emptyText,
    isDisabled,
    isInvalid,
    selectedValue,
    name,
    maxLength,
    inputRef,
    onBlur,
    onValueChange,
    onOptionSelect,
    getCustomValueLabel,
    action,
    inputClassName,
  } = props;

  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const inputElementRef = useRef<HTMLInputElement | null>(null);
  useImperativeHandle(inputRef, () => {
    const input = inputElementRef.current;
    if (input === null) throw new Error('The combobox input must be mounted');
    return input;
  });
  const containerRef = useDismissOnPointerDownOutside({
    isOpen: isOpen && !isDisabled,
    onDismiss: () => {
      setIsOpen(false);
      setActiveIndex(null);
    },
  });
  const filteredOptions = useMemo(() => {
    const query = toSearchKey(value);
    return options.filter((option) =>
      [option.label, ...(option.searchTerms ?? [])].some((text) =>
        toSearchKey(text).includes(query),
      ),
    );
  }, [options, value]);
  const listboxId = `${id}-listbox`;
  const trimmedValue = value.trim();
  const items: ComboboxItem[] = filteredOptions.map((option) => ({ kind: 'existing', option }));
  if (
    getCustomValueLabel !== undefined &&
    trimmedValue.length > 0 &&
    !options.some((option) => option.label === trimmedValue)
  ) {
    items.push({ kind: 'custom', text: trimmedValue, label: getCustomValueLabel(trimmedValue) });
  }
  if (action !== undefined) items.push({ kind: 'action', action });
  const isExpanded = isOpen && !isDisabled && (items.length > 0 || emptyText !== undefined);
  if (isDisabled && isOpen) {
    setIsOpen(false);
    setActiveIndex(null);
  }
  const ChevronIcon = isExpanded ? ChevronUp : ChevronDown;
  const activeItem = activeIndex === null ? undefined : items[activeIndex];
  const activeOptionId =
    isExpanded && activeItem !== undefined ? `${id}-option-${activeIndex}` : undefined;

  function close(): void {
    setIsOpen(false);
    setActiveIndex(null);
  }

  function open(): void {
    setIsOpen(true);
    setActiveIndex(null);
  }

  function selectItem(item: ComboboxItem): void {
    close();
    // Callers may remove the input or open a dialog, so restore focus before notifying them.
    inputElementRef.current?.focus();
    if (item.kind === 'existing') onOptionSelect(item.option);
    else if (item.kind === 'action') item.action.onSelect();
    else onValueChange(item.text);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setIsOpen(true);
      if (items.length === 0) return;
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex =
        activeIndex === null
          ? direction === 1
            ? 0
            : items.length - 1
          : (activeIndex + direction + items.length) % items.length;
      setActiveIndex(nextIndex);
      document.getElementById(`${id}-option-${nextIndex}`)?.scrollIntoView?.({ block: 'nearest' });
    } else if (event.key === 'Enter' && isExpanded) {
      event.preventDefault();
      if (activeItem !== undefined) selectItem(activeItem);
      else close();
    } else if (event.key === 'Escape' && isExpanded) {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full"
    >
      <Input
        ref={inputElementRef}
        id={id}
        name={name}
        value={value}
        disabled={isDisabled}
        maxLength={maxLength}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={isExpanded}
        aria-autocomplete="list"
        aria-controls={listboxId}
        aria-activedescendant={activeOptionId}
        aria-labelledby={ariaLabelledBy}
        aria-invalid={isInvalid}
        className={cn('h-9 pr-9', inputClassName)}
        onClick={open}
        onChange={(event) => {
          onValueChange(event.target.value);
          open();
        }}
        onBlur={(event) => {
          if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) close();
          onBlur?.(event);
        }}
        onKeyDown={handleKeyDown}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={isDisabled}
        aria-label={`Show ${suggestionsLabel.toLowerCase()}`}
        tabIndex={-1}
        className="absolute top-0 right-0 h-9 w-9 rounded-l-none hover:bg-transparent"
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => {
          if (isExpanded) close();
          else open();
          inputElementRef.current?.focus();
        }}
      >
        <ChevronIcon
          className="size-4 shrink-0 opacity-50"
          aria-hidden
        />
      </Button>
      {isExpanded ? (
        <div className="absolute top-full right-0 left-0 z-50 mt-1 overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md">
          <ul
            id={listboxId}
            role="listbox"
            aria-label={suggestionsLabel}
            className="max-h-48 space-y-0.5 overflow-y-auto p-1"
          >
            {items.map((item, index) => {
              const isSelected = item.kind === 'existing' && selectedValue === item.option.value;
              const label =
                item.kind === 'existing'
                  ? item.option.label
                  : item.kind === 'action'
                    ? item.action.label
                    : item.label;
              const itemKey =
                item.kind === 'existing' ? `existing:${item.option.value}` : item.kind;
              const ItemIcon = item.kind === 'action' ? Plus : Check;

              return (
                <li
                  key={itemKey}
                  role="presentation"
                >
                  <button
                    id={`${id}-option-${index}`}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={isSelected}
                    onPointerDown={(event) => event.preventDefault()}
                    onClick={() => selectItem(item)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-muted',
                      activeIndex === index && 'bg-accent text-accent-foreground',
                    )}
                  >
                    <ItemIcon
                      className={cn(
                        'size-3.5 shrink-0',
                        isSelected || item.kind === 'action' ? 'opacity-100' : 'opacity-0',
                      )}
                      aria-hidden
                    />
                    <span>{label}</span>
                  </button>
                </li>
              );
            })}
            {items.length === 0 && emptyText !== undefined ? (
              <li className="px-2 py-1.5 text-sm text-muted-foreground">{emptyText}</li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
