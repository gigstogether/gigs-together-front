import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';

import GigVenuesField from './GigVenuesField';
import { SearchableSelect } from './SearchableSelect';
import EditableCombobox from './EditableCombobox';

const OPTIONS = [
  { value: 'venue-1', label: 'Razzmatazz' },
  { value: 'venue-2', label: 'Sala Apolo' },
];

function renderField(overrides: Partial<ComponentProps<typeof GigVenuesField>> = {}) {
  const onAdd = vi.fn();
  const onRemove = vi.fn();
  const rows = overrides.rows ?? [
    { key: 'first', venueId: 'venue-1', canRemove: true },
    { key: 'second', canRemove: true },
  ];
  const result = render(
    <GigVenuesField
      id="venues"
      rows={rows}
      options={OPTIONS}
      isDisabled={false}
      canAdd={false}
      onAdd={onAdd}
      onRemove={onRemove}
      renderInput={(input) => (
        <SearchableSelect
          id={input.id}
          value={rows[input.index].venueId ?? ''}
          options={input.options}
          placeholder="Select a venue"
          searchPlaceholder="Search venues"
          emptyText="No venues"
          ariaLabelledBy={input.labelId}
          onValueChange={vi.fn()}
        />
      )}
      {...overrides}
    />,
  );
  return { ...result, onAdd, onRemove };
}

describe('GigVenuesField', () => {
  it('should exclude other selected venues when rendering a row input', () => {
    renderField();

    fireEvent.click(screen.getByRole('combobox', { name: 'Venue 2' }));

    expect(screen.getByRole('option', { name: 'Sala Apolo' })).toBeVisible();
    expect(screen.queryByRole('option', { name: 'Razzmatazz' })).not.toBeInTheDocument();
  });

  it('should retain the current row selection when filtering options', () => {
    renderField();

    fireEvent.click(screen.getByRole('combobox', { name: 'Venue:' }));

    expect(screen.getByRole('option', { name: 'Razzmatazz' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('should notify the owner without adding a row when add is clicked', () => {
    const { onAdd } = renderField({ canAdd: true });

    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));

    expect(onAdd).toHaveBeenCalledOnce();
    expect(screen.getAllByRole('combobox')).toHaveLength(2);
  });

  it('should notify the owner of the row index when remove is clicked', () => {
    const { onRemove } = renderField();

    fireEvent.click(screen.getByRole('button', { name: 'Remove venue 2' }));

    expect(onRemove).toHaveBeenCalledExactlyOnceWith(1);
    expect(screen.getAllByRole('combobox')).toHaveLength(2);
  });

  it('should disable row actions when the field is disabled', () => {
    renderField({
      isDisabled: true,
      canAdd: true,
      rows: [
        { key: 'restorable', venueId: 'venue-1', canRemove: true, removalAction: 'restore' },
        { key: 'ordinary', venueId: 'venue-2', canRemove: true },
      ],
    });

    expect(screen.getByRole('button', { name: 'Add another venue' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Restore suggested venue 1' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remove venue 2' })).toBeDisabled();
  });

  it('should notify the owner when a restorable row is returned to its suggestion', () => {
    const { onRemove } = renderField({
      rows: [{ key: 'restorable', venueId: 'venue-1', canRemove: true, removalAction: 'restore' }],
    });
    const button = screen.getByRole('button', { name: 'Restore suggested venue 1' });

    fireEvent.click(button);

    expect(button).toHaveAttribute('title', 'Restore suggested venue');
    expect(screen.queryByRole('button', { name: 'Remove venue 1' })).not.toBeInTheDocument();
    expect(onRemove).toHaveBeenCalledExactlyOnceWith(0);
  });

  it('should hide removal when the owner keeps an empty initial row', () => {
    renderField({ rows: [{ key: 'empty', canRemove: false }] });

    expect(screen.queryByRole('button', { name: 'Remove venue 1' })).not.toBeInTheDocument();
  });

  it('should display an error beside the row when its owner supplies a message', () => {
    renderField({ rows: [{ key: 'invalid', canRemove: true, errorMessage: 'Duplicate venue' }] });

    expect(screen.getByRole('alert')).toHaveTextContent('Duplicate venue');
  });

  it('should render editable inputs when the owner supplies a combobox', () => {
    const onValueChange = vi.fn();
    renderField({
      rows: [{ key: 'custom', canRemove: true }],
      renderInput: (input) => (
        <EditableCombobox
          id={input.id}
          value="Sala Nueva"
          options={input.options}
          ariaLabelledBy={input.labelId}
          suggestionsLabel="Venue suggestions"
          placeholder="Venue"
          emptyText="Type a name"
          isDisabled={false}
          onValueChange={onValueChange}
          onOptionSelect={vi.fn()}
        />
      ),
    });

    fireEvent.change(screen.getByRole('combobox', { name: 'Venue:' }), {
      target: { value: 'Another Hall' },
    });

    expect(onValueChange).toHaveBeenCalledWith('Another Hall');
  });
});
