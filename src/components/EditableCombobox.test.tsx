import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';

import EditableCombobox from '@/components/EditableCombobox';
import { stubResizeObserver } from '@/test/moderator-telegram-session-mock';

describe('EditableCombobox', () => {
  beforeEach(() => {
    stubResizeObserver();
  });

  it('should show filtered namespace suggestions when typing', () => {
    const onChange = vi.fn();

    render(
      <EditableCombobox
        id="translation-form-namespace"
        value="com"
        options={['about', 'common', 'telegram'].map((value) => ({ value, label: value }))}
        isDisabled={false}
        ariaLabelledBy="translation-form-namespace-label"
        suggestionsLabel="Namespace suggestions"
        placeholder="about"
        emptyText="Type a new namespace."
        getCustomValueLabel={(value) => `Use "${value}"`}
        onOptionSelect={vi.fn()}
        onValueChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show namespace suggestions' }));

    expect(screen.getByRole('option', { name: 'common' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'about' })).not.toBeInTheDocument();
  });

  it('should allow selecting a custom namespace that does not exist yet', () => {
    const onChange = vi.fn();

    render(
      <EditableCombobox
        id="translation-form-namespace"
        value="telegram"
        options={['about', 'common'].map((value) => ({ value, label: value }))}
        isDisabled={false}
        ariaLabelledBy="translation-form-namespace-label"
        suggestionsLabel="Namespace suggestions"
        placeholder="about"
        emptyText="Type a new namespace."
        getCustomValueLabel={(value) => `Use "${value}"`}
        onOptionSelect={vi.fn()}
        onValueChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show namespace suggestions' }));
    fireEvent.click(screen.getByRole('option', { name: 'Use "telegram"' }));

    expect(onChange).toHaveBeenCalledWith('telegram');
  });

  it('should close suggestions when pointer down occurs outside the combobox', () => {
    render(
      <EditableCombobox
        id="translation-form-namespace"
        value="about"
        options={['about', 'common'].map((value) => ({ value, label: value }))}
        isDisabled={false}
        ariaLabelledBy="translation-form-namespace-label"
        suggestionsLabel="Namespace suggestions"
        placeholder="about"
        emptyText="Type a new namespace."
        getCustomValueLabel={(value) => `Use "${value}"`}
        onOptionSelect={vi.fn()}
        onValueChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show namespace suggestions' }));
    expect(screen.getByRole('listbox', { name: 'Namespace suggestions' })).toBeInTheDocument();

    fireEvent.pointerDown(document.body);

    expect(
      screen.queryByRole('listbox', { name: 'Namespace suggestions' }),
    ).not.toBeInTheDocument();
  });
});

describe('EditableCombobox interactions', () => {
  function renderField(overrides: Partial<ComponentProps<typeof EditableCombobox>> = {}) {
    const onValueChange = vi.fn();
    const onOptionSelect = vi.fn();
    const result = render(
      <EditableCombobox
        id="venue"
        value=""
        options={[{ value: 'venue-id', label: 'Razzmatazz', searchTerms: ['The Loft'] }]}
        ariaLabelledBy="venue-label"
        suggestionsLabel="Venue suggestions"
        placeholder="Venue"
        emptyText="Type a name"
        isDisabled={false}
        onValueChange={onValueChange}
        onOptionSelect={onOptionSelect}
        {...overrides}
      />,
    );
    return { ...result, onValueChange, onOptionSelect };
  }

  it('should emit text without selecting an ID when the user types a name', () => {
    const { onValueChange, onOptionSelect } = renderField();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Sala Nueva' } });

    expect(onValueChange).toHaveBeenCalledWith('Sala Nueva');
    expect(onOptionSelect).not.toHaveBeenCalled();
  });

  it.each([{ value: 'Sala Nueva' }, { value: '', options: [] }])(
    'should hide the popup when no suggestions or empty text are available for $value',
    (overrides) => {
      renderField({ ...overrides, emptyText: undefined });
      const input = screen.getByRole('combobox');

      fireEvent.click(input);
      fireEvent.keyDown(input, { key: 'ArrowDown' });

      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
      expect(input).toHaveAttribute('aria-expanded', 'false');
      expect(input).toHaveValue(overrides.value);
    },
  );

  it('should display an empty message when the caller provides one and no options match', () => {
    renderField({ value: 'Sala Nueva', emptyText: 'Loading venues…' });

    fireEvent.click(screen.getByRole('combobox'));

    expect(screen.getByRole('listbox')).toHaveTextContent('Loading venues…');
  });

  it('should emit the selected option when a catalog suggestion is clicked', () => {
    const { onOptionSelect } = renderField();
    fireEvent.click(screen.getByRole('combobox'));

    fireEvent.click(screen.getByRole('option', { name: 'Razzmatazz' }));

    expect(onOptionSelect).toHaveBeenCalledWith({
      value: 'venue-id',
      label: 'Razzmatazz',
      searchTerms: ['The Loft'],
    });
  });

  it.each(['pointer', 'keyboard'])(
    'should invoke an action without selecting a value when it is chosen by %s',
    (interaction) => {
      const onSelect = vi.fn();
      const { onValueChange, onOptionSelect } = renderField({
        value: 'New Hall',
        action: { label: 'New venue "New Hall"', onSelect },
      });
      const input = screen.getByRole('combobox');

      if (interaction === 'pointer') {
        fireEvent.click(input);
        fireEvent.click(screen.getByRole('option', { name: 'New venue "New Hall"' }));
      } else {
        fireEvent.keyDown(input, { key: 'ArrowDown' });
        fireEvent.keyDown(input, { key: 'Enter' });
      }

      expect(onSelect).toHaveBeenCalledOnce();
      expect(onValueChange).not.toHaveBeenCalled();
      expect(onOptionSelect).not.toHaveBeenCalled();
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    },
  );

  it('should offer the action when the input exactly matches an existing option', () => {
    renderField({
      value: 'Razzmatazz',
      action: { label: 'New venue "Razzmatazz"', onSelect: vi.fn() },
    });

    fireEvent.click(screen.getByRole('combobox'));

    expect(screen.getByRole('option', { name: 'Razzmatazz' })).toBeVisible();
    expect(screen.getByRole('option', { name: 'New venue "Razzmatazz"' })).toBeVisible();
  });

  it('should select a suggestion when ArrowDown and Enter are pressed', () => {
    const { onOptionSelect } = renderField();
    const input = screen.getByRole('combobox');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onOptionSelect).toHaveBeenCalledWith(expect.objectContaining({ value: 'venue-id' }));
  });

  it('should retain arbitrary text when Escape dismisses suggestions', () => {
    const { onValueChange, onOptionSelect } = renderField({ value: 'Sala Nueva' });
    const input = screen.getByRole('combobox');
    fireEvent.click(input);

    fireEvent.keyDown(input, { key: 'Escape' });

    expect(input).toHaveValue('Sala Nueva');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onOptionSelect).not.toHaveBeenCalled();
  });

  it('should find a venue by an alias when the typed query matches an alias', () => {
    renderField({ value: 'Loft' });

    fireEvent.click(screen.getByRole('combobox'));

    expect(screen.getByRole('option', { name: 'Razzmatazz' })).toBeVisible();
  });

  it('should select a custom entry with the keyboard when the typed value is not in the catalog', () => {
    const { onValueChange, onOptionSelect } = renderField({
      value: 'New Hall',
      getCustomValueLabel: (value) => `Use "${value}"`,
    });
    const input = screen.getByRole('combobox');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onValueChange).toHaveBeenCalledWith('New Hall');
    expect(onOptionSelect).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('should keep text without choosing a suggestion when Enter is pressed before navigation', () => {
    const { onValueChange, onOptionSelect } = renderField({ value: 'Razz' });
    const input = screen.getByRole('combobox');
    fireEvent.click(input);

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(input).toHaveValue('Razz');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onOptionSelect).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('should use distinct listbox IDs when several fields are mounted', () => {
    renderField();
    renderField({ id: 'venue-2' });

    expect(
      screen.getAllByRole('combobox').map((input) => input.getAttribute('aria-controls')),
    ).toEqual(['venue-listbox', 'venue-2-listbox']);
  });
});
