import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';

import { SearchableSelect } from '@/components/SearchableSelect';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

function renderModalSelect() {
  const onOpenChange = vi.fn();
  const onValueChange = vi.fn();
  render(
    <Dialog
      open
      onOpenChange={onOpenChange}
    >
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>Create community</DialogTitle>
        <div
          data-testid="scrolling-panel"
          style={{ maxHeight: 100, overflow: 'auto' }}
        >
          <span id="country-label">Country</span>
          <SearchableSelect
            id="country"
            value=""
            options={[{ value: 'ES', label: 'Spain' }]}
            placeholder="Select country"
            searchPlaceholder="Search countries"
            emptyText="No countries found."
            ariaLabelledBy="country-label"
            onValueChange={onValueChange}
          />
        </div>
      </DialogContent>
    </Dialog>,
  );
  const trigger = screen.getByRole('combobox', { name: 'Country' });
  trigger.focus();
  fireEvent.click(trigger);
  return { trigger, onOpenChange, onValueChange };
}

interface ActionSelectTestParams {
  isActionDisabled?: boolean;
  isDisabled?: boolean;
}

function renderActionSelect(params: ActionSelectTestParams = {}) {
  const onAction = vi.fn();
  const onValueChange = vi.fn();
  render(
    <div>
      <span id="venue-label">Venue</span>
      <SearchableSelect
        id="venue"
        value="sala-apolo"
        options={[{ value: 'sala-apolo', label: 'Sala Apolo' }]}
        placeholder="Select venue"
        searchPlaceholder="Search venues"
        emptyText="No venues found."
        ariaLabelledBy="venue-label"
        isDisabled={params.isDisabled}
        onValueChange={onValueChange}
        action={{
          getLabel: (search) => (search.length > 0 ? `Create "${search}"` : 'Create venue'),
          onSelect: onAction,
          isDisabled: params.isActionDisabled,
        }}
      />
    </div>,
  );

  const trigger = screen.getByRole('combobox', { name: 'Venue' });
  fireEvent.click(trigger);
  return { trigger, onAction, onValueChange };
}

describe('SearchableSelect', () => {
  it('should request state changes when opening is controlled by its parent', async () => {
    const onOpenChange = vi.fn();
    const onCloseAutoFocus = vi.fn<(event: Event) => void>();
    function renderSelect(isOpen: boolean) {
      return (
        <div>
          <span id="venue-label">Venue</span>
          <SearchableSelect
            id="venue"
            value=""
            isOpen={isOpen}
            onOpenChange={onOpenChange}
            onCloseAutoFocus={onCloseAutoFocus}
            options={[{ value: 'venue-1', label: 'Razzmatazz' }]}
            placeholder="Select venue"
            searchPlaceholder="Search venues"
            emptyText="No venues found."
            ariaLabelledBy="venue-label"
            onValueChange={vi.fn()}
          />
        </div>
      );
    }
    const { rerender } = render(renderSelect(false));
    const trigger = screen.getByRole('combobox', { name: 'Venue' });

    fireEvent.click(trigger);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    rerender(renderSelect(true));
    expect(screen.getByRole('textbox', { name: 'Search venues' })).toHaveFocus();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search venues' }), {
      target: { value: 'Razz' },
    });
    rerender(renderSelect(false));
    await waitFor(() => expect(onCloseAutoFocus).toHaveBeenCalledOnce());
    rerender(renderSelect(true));
    expect(screen.getByRole('textbox', { name: 'Search venues' })).toHaveValue('');
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Search venues' }), { key: 'Escape' });
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByRole('listbox')).toBeVisible();
    rerender(renderSelect(false));

    await waitFor(() => expect(onCloseAutoFocus).toHaveBeenCalledTimes(2));
    expect(trigger).toHaveFocus();
  });

  it('should close an open search and clear it when the selector becomes disabled', () => {
    const onValueChange = vi.fn();
    function renderSelect(isDisabled: boolean) {
      return (
        <div>
          <span id="country-label">Country</span>
          <SearchableSelect
            id="country"
            value="ES"
            options={[{ value: 'ES', label: 'Spain' }]}
            placeholder="Select country"
            searchPlaceholder="Search countries"
            emptyText="No countries found."
            ariaLabelledBy="country-label"
            isDisabled={isDisabled}
            onValueChange={onValueChange}
          />
        </div>
      );
    }
    const { rerender } = render(renderSelect(false));
    fireEvent.click(screen.getByRole('combobox', { name: 'Country' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Search countries' }), {
      target: { value: 'France' },
    });

    rerender(renderSelect(true));

    expect(screen.getByRole('combobox', { name: 'Country' })).toBeDisabled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onValueChange).not.toHaveBeenCalled();
    rerender(renderSelect(false));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('combobox', { name: 'Country' }));
    expect(screen.getByRole('textbox', { name: 'Search countries' })).toHaveValue('');
    expect(screen.getByRole('option', { name: 'Spain' })).toBeEnabled();
  });

  it.each([
    { condition: 'the search is empty', search: '', label: 'Create venue', hasMatches: true },
    {
      condition: 'the search has matches',
      search: 'Sala',
      label: 'Create "Sala"',
      hasMatches: true,
    },
    {
      condition: 'the search has no matches',
      search: 'New venue',
      label: 'Create "New venue"',
      hasMatches: false,
    },
  ])('should show the action when $condition', ({ search, label, hasMatches }) => {
    renderActionSelect();

    fireEvent.change(screen.getByRole('textbox', { name: 'Search venues' }), {
      target: { value: search },
    });

    const action = screen.getByRole('button', { name: label });
    expect(action).toBeEnabled();
    expect(screen.getByRole('listbox')).not.toContainElement(action);
    expect(screen.queryAllByRole('option')).toHaveLength(hasMatches ? 1 : 0);
    expect(screen.queryByText('No venues found.')).not.toBeInTheDocument();
  });

  it('should remove the empty list padding when only the action remains after filtering', async () => {
    renderActionSelect();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search venues' }), {
      target: { value: 'New venue' },
    });
    const listbox = screen.getByRole('listbox');
    // Compile the rendered utilities: JSDOM does not load the application stylesheet.
    const { css } = await postcss([
      tailwindcss({
        content: [{ raw: document.body.innerHTML, extension: 'html' }],
        corePlugins: ['padding'],
      }),
    ]).process('@tailwind utilities;', { from: undefined });
    const stylesheet = document.createElement('style');
    stylesheet.textContent = css;
    document.head.append(stylesheet);

    try {
      expect(getComputedStyle(listbox).paddingBottom).toBe('0px');
    } finally {
      stylesheet.remove();
    }
  });

  it.each(['', '  New venue  '])(
    'should pass the current search "%s" to the action without changing the selection',
    async (search) => {
      const { trigger, onAction, onValueChange } = renderActionSelect();
      fireEvent.change(screen.getByRole('textbox', { name: 'Search venues' }), {
        target: { value: search },
      });

      fireEvent.click(screen.getByRole('button', { name: /Create/ }));

      await waitFor(() => expect(onAction).toHaveBeenCalledExactlyOnceWith(search));
      expect(onValueChange).not.toHaveBeenCalled();
      expect(trigger).toHaveTextContent('Sala Apolo');
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
      await waitFor(() => expect(trigger).toHaveFocus());
      fireEvent.click(trigger);
      expect(screen.getByRole('textbox', { name: 'Search venues' })).toHaveValue('');
    },
  );

  it('should close the search and preserve selected values when the action is used in multiple selection mode', async () => {
    const onAction = vi.fn();
    const onValueChange = vi.fn();
    render(
      <div>
        <span id="venues-label">Venues</span>
        <SearchableSelect
          id="venues"
          selectionMode="multiple"
          value={['sala-apolo']}
          options={[{ value: 'sala-apolo', label: 'Sala Apolo' }]}
          placeholder="Select venues"
          searchPlaceholder="Search venues"
          emptyText="No venues found."
          ariaLabelledBy="venues-label"
          onValueChange={onValueChange}
          action={{ getLabel: () => 'Create venue', onSelect: onAction }}
        />
      </div>,
    );
    const trigger = screen.getByRole('combobox', { name: 'Venues' });
    fireEvent.click(trigger);
    fireEvent.change(screen.getByRole('textbox', { name: 'Search venues' }), {
      target: { value: 'Sala' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create venue' }));

    await waitFor(() => expect(onAction).toHaveBeenCalledExactlyOnceWith('Sala'));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(trigger).toHaveTextContent('Sala Apolo');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('should leave the action available when an existing option is selected', () => {
    const { trigger, onAction, onValueChange } = renderActionSelect();

    fireEvent.click(screen.getByRole('option', { name: 'Sala Apolo' }));

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('sala-apolo');
    expect(onAction).not.toHaveBeenCalled();
    fireEvent.click(trigger);
    expect(screen.getByRole('button', { name: 'Create venue' })).toBeEnabled();
  });

  it('should disable only the action when the action is unavailable', () => {
    const { onAction, onValueChange } = renderActionSelect({ isActionDisabled: true });
    const action = screen.getByRole('button', { name: 'Create venue' });

    fireEvent.click(action);

    expect(action).toBeDisabled();
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByRole('option', { name: 'Sala Apolo' })).toBeEnabled();
    fireEvent.click(screen.getByRole('option', { name: 'Sala Apolo' }));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('sala-apolo');
  });

  it('should prevent opening the action when the selector is disabled', () => {
    const { trigger, onAction } = renderActionSelect({ isDisabled: true });

    expect(trigger).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Create venue' })).not.toBeInTheDocument();
    expect(onAction).not.toHaveBeenCalled();
  });

  it('should return focus to the trigger without running the action when Escape is pressed on the action', async () => {
    const { trigger, onAction } = renderActionSelect();
    const action = screen.getByRole('button', { name: 'Create venue' });
    action.focus();
    expect(action).toHaveFocus();
    expect(action).toHaveAttribute('type', 'button');
    expect(action.tabIndex).toBe(0);

    fireEvent.keyDown(action, { key: 'Escape' });

    expect(onAction).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it.each<'default' | 'inline'>(['default', 'inline'])(
    'should notify on every opening of the %s selector without notifying on close',
    (variant) => {
      const onOpen = vi.fn();
      render(
        <div>
          <span id="country-label">Country</span>
          <SearchableSelect
            id="country"
            value=""
            variant={variant}
            options={[{ value: 'ES', label: 'Spain' }]}
            placeholder="Select country"
            searchPlaceholder="Search countries"
            emptyText="No countries found."
            ariaLabelledBy="country-label"
            onValueChange={vi.fn()}
            onOpen={onOpen}
          />
        </div>,
      );
      const trigger = screen.getByRole('combobox', { name: 'Country' });

      fireEvent.click(trigger);
      expect(onOpen).toHaveBeenCalledTimes(1);
      fireEvent.click(screen.getByRole('option', { name: 'Spain' }));
      expect(onOpen).toHaveBeenCalledTimes(1);
      fireEvent.click(trigger);
      expect(onOpen).toHaveBeenCalledTimes(2);
      fireEvent.keyDown(screen.getByRole('textbox', { name: 'Search countries' }), {
        key: 'Escape',
      });
      expect(onOpen).toHaveBeenCalledTimes(2);
    },
  );

  it('should accept a country selection without closing the surrounding modal', async () => {
    const { trigger, onValueChange, onOpenChange } = renderModalSelect();
    const option = screen.getByRole('option', { name: 'Spain' });

    expect(getComputedStyle(option).pointerEvents).toBe('auto');
    expect(screen.getByRole('textbox', { name: 'Search countries' })).toHaveFocus();
    fireEvent.pointerDown(option, { pointerType: 'mouse', button: 0 });
    fireEvent.click(option);

    expect(onValueChange).toHaveBeenCalledWith('ES');
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('should close only the options when Escape is pressed inside a modal', async () => {
    const { trigger, onOpenChange } = renderModalSelect();

    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Search countries' }), { key: 'Escape' });

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('should layer portalled options above the modal without clipping them to the scrolling panel', async () => {
    renderModalSelect();
    const popover = screen.getByRole('dialog', { name: 'Country' });
    const modal = screen.getByRole('dialog', { name: 'Create community' });
    // Compile the rendered utilities: JSDOM does not load the application stylesheet.
    const { css } = await postcss([
      tailwindcss({
        content: [{ raw: document.body.innerHTML, extension: 'html' }],
        corePlugins: ['zIndex'],
      }),
    ]).process('@tailwind utilities;', { from: undefined });
    const stylesheet = document.createElement('style');
    stylesheet.textContent = css;
    document.head.append(stylesheet);

    try {
      expect(Number(getComputedStyle(popover).zIndex)).toBeGreaterThan(
        Number(getComputedStyle(modal).zIndex),
      );
      expect(screen.getByTestId('scrolling-panel')).not.toContainElement(popover);
    } finally {
      stylesheet.remove();
    }
  });

  it.each<'default' | 'inline'>(['default', 'inline'])(
    'should restore focus to the %s trigger when the search is closed with Escape',
    async (variant) => {
      render(
        <div>
          <span id="community-label">Community</span>
          <SearchableSelect
            id="community"
            variant={variant}
            value="barcelona"
            options={[{ value: 'barcelona', label: 'Barcelona' }]}
            placeholder="a community"
            searchPlaceholder="Search communities"
            emptyText="No communities found."
            ariaLabelledBy="community-label"
            onValueChange={vi.fn()}
          />
        </div>,
      );
      const trigger = screen.getByRole('combobox', { name: 'Community' });
      fireEvent.click(trigger);
      const searchInput = screen.getByRole('textbox', { name: 'Search communities' });
      fireEvent.change(searchInput, { target: { value: 'Madrid' } });

      fireEvent.keyDown(searchInput, { key: 'Escape' });

      await waitFor(() => expect(trigger).toHaveFocus());
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
      fireEvent.click(trigger);
      expect(screen.getByRole('textbox', { name: 'Search communities' })).toHaveValue('');
    },
  );

  it('should keep options outside a clipping container when a selector inside it opens', () => {
    const onValueChange = vi.fn();
    const { container } = render(
      <div style={{ maxHeight: 100, overflow: 'hidden' }}>
        <span id="country-label">Country</span>
        <SearchableSelect
          id="country"
          value=""
          options={[{ value: 'ES', label: 'Spain' }]}
          placeholder="Select country"
          searchPlaceholder="Search countries"
          emptyText="No countries found."
          ariaLabelledBy="country-label"
          onValueChange={onValueChange}
        />
      </div>,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Country' }));

    expect(container).not.toContainElement(screen.getByRole('listbox', { name: 'Country' }));
    fireEvent.click(screen.getByRole('option', { name: 'Spain' }));
    expect(onValueChange).toHaveBeenCalledWith('ES');
  });

  it('should clear the search when the selector is closed by its trigger', () => {
    render(
      <div>
        <span id="country-label">Country</span>
        <SearchableSelect
          id="country"
          value=""
          options={[{ value: 'ES', label: 'Spain' }]}
          placeholder="Select country"
          searchPlaceholder="Search countries"
          emptyText="No countries found."
          ariaLabelledBy="country-label"
          onValueChange={vi.fn()}
        />
      </div>,
    );
    const trigger = screen.getByRole('combobox', { name: 'Country' });
    fireEvent.click(trigger);
    fireEvent.change(screen.getByRole('textbox', { name: 'Search countries' }), {
      target: { value: 'France' },
    });

    fireEvent.click(trigger);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    fireEvent.click(trigger);

    expect(screen.getByRole('textbox', { name: 'Search countries' })).toHaveValue('');
  });

  it.each([
    { search: '1', expectedLabels: ['Test 1'] },
    { search: '2', expectedLabels: ['Paral·lel 62', 'La (2) de Apolo'] },
    { search: '4', expectedLabels: ['Test 4'] },
    { search: 'bcf', expectedLabels: [] },
  ])(
    'should filter by visible labels when the search is "$search"',
    ({ search, expectedLabels }) => {
      render(
        <div>
          <span id="venue-label">Venue</span>
          <SearchableSelect
            id="venue"
            value=""
            options={[
              { value: '507f1f77bcf86cd799439014', label: 'Test 4' },
              { value: '507f1f77bcf86cd799439012', label: 'Test' },
              { value: '507f1f77bcf86cd799439015', label: 'Paral·lel 62' },
              { value: '507f1f77bcf86cd799439016', label: 'La (2) de Apolo' },
              { value: '507f1f77bcf86cd799439017', label: 'Test 1' },
            ]}
            placeholder="Select venue"
            searchPlaceholder="Search venues"
            emptyText="No venues found."
            ariaLabelledBy="venue-label"
            onValueChange={vi.fn()}
          />
        </div>,
      );
      fireEvent.click(screen.getByRole('combobox', { name: 'Venue' }));

      fireEvent.change(screen.getByRole('textbox', { name: 'Search venues' }), {
        target: { value: search },
      });

      expect(screen.queryAllByRole('option').map((option) => option.textContent)).toEqual(
        expectedLabels,
      );
    },
  );

  it.each(['LOFT', 'le petit', '4'])(
    'should select the canonical option when a search term matches "%s"',
    (search) => {
      const onValueChange = vi.fn();
      render(
        <div>
          <span id="venue-label">Venue</span>
          <SearchableSelect
            id="venue"
            value=""
            options={[
              { value: 'venue-1', label: 'Razzmatazz', searchTerms: ['The Loft', 'Le Pétit 4'] },
              { value: 'venue-4', label: 'Sala Apolo' },
            ]}
            placeholder="Select venue"
            searchPlaceholder="Search venues"
            emptyText="No venues found."
            ariaLabelledBy="venue-label"
            onValueChange={onValueChange}
          />
        </div>,
      );
      fireEvent.click(screen.getByRole('combobox', { name: 'Venue' }));

      fireEvent.change(screen.getByRole('textbox', { name: 'Search venues' }), {
        target: { value: search },
      });

      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
        'Razzmatazz',
      ]);
      fireEvent.click(screen.getByRole('option', { name: 'Razzmatazz' }));
      expect(onValueChange).toHaveBeenCalledExactlyOnceWith('venue-1');
    },
  );

  it('should filter options and select a matching value', () => {
    const onValueChange = vi.fn();

    render(
      <div>
        <span id="time-zone-label">Time zone:</span>
        <SearchableSelect
          id="time-zone"
          value=""
          options={[
            { value: 'Europe/Madrid', label: 'Europe/Madrid' },
            { value: 'America/New_York', label: 'America/New York' },
          ]}
          placeholder="Select time zone"
          searchPlaceholder="Search time zones"
          emptyText="No time zones found."
          ariaLabelledBy="time-zone-label"
          onValueChange={onValueChange}
        />
      </div>,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Time zone:' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Search time zones' }), {
      target: { value: 'Madrid' },
    });

    expect(screen.getByRole('option', { name: 'Europe/Madrid' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'America/New York' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('option', { name: 'Europe/Madrid' }));

    expect(onValueChange).toHaveBeenCalledWith('Europe/Madrid');
  });

  it('should show an explicit empty state when no options match', () => {
    render(
      <div>
        <span id="time-zone-label">Time zone:</span>
        <SearchableSelect
          id="time-zone"
          value=""
          options={[{ value: 'Europe/Madrid', label: 'Europe/Madrid' }]}
          placeholder="Select time zone"
          searchPlaceholder="Search time zones"
          emptyText="No time zones found."
          ariaLabelledBy="time-zone-label"
          onValueChange={vi.fn()}
        />
      </div>,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Time zone:' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Search time zones' }), {
      target: { value: 'Tokyo' },
    });

    expect(screen.getByText('No time zones found.')).toBeInTheDocument();
  });

  it('should match options when the search omits diacritics', () => {
    render(
      <div>
        <span id="venue-label">Venue:</span>
        <SearchableSelect
          id="venue"
          value=""
          options={[{ value: 'olimpic', label: 'Palau Olímpic' }]}
          placeholder="Select venue"
          searchPlaceholder="Search venues"
          emptyText="No venues found."
          ariaLabelledBy="venue-label"
          onValueChange={vi.fn()}
        />
      </div>,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Venue:' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Search venues' }), {
      target: { value: 'PalauOlimpic' },
    });

    expect(screen.getByRole('option', { name: 'Palau Olímpic' })).toBeInTheDocument();
  });

  it('should forward form control properties to the trigger', () => {
    const onBlur = vi.fn();
    const triggerRef = createRef<HTMLButtonElement>();

    render(
      <div>
        <span id="country-label">Country:</span>
        <SearchableSelect
          id="country"
          name="country"
          value="ES"
          options={[{ value: 'ES', label: 'Spain' }]}
          placeholder="Select country"
          searchPlaceholder="Search countries"
          emptyText="No countries found."
          ariaLabelledBy="country-label"
          triggerRef={triggerRef}
          onBlur={onBlur}
          onValueChange={vi.fn()}
        />
      </div>,
    );

    const trigger = screen.getByRole('combobox', { name: 'Country:' });

    fireEvent.blur(trigger);

    expect(trigger).toHaveAttribute('name', 'country');
    expect(triggerRef.current).toBe(trigger);
    expect(onBlur).toHaveBeenCalledOnce();
  });

  it('should add and remove values in multiple selection mode without closing the list', () => {
    const onValueChange = vi.fn();
    const options = [
      { value: 'razzmatazz', label: 'Razzmatazz' },
      { value: 'sala-apolo', label: 'Sala Apolo' },
    ];
    const { rerender } = render(
      <div>
        <span id="venues-label">Venues:</span>
        <SearchableSelect
          id="venues"
          selectionMode="multiple"
          value={[]}
          options={options}
          placeholder="Select venues"
          searchPlaceholder="Search venues"
          emptyText="No venues found."
          ariaLabelledBy="venues-label"
          onValueChange={onValueChange}
        />
      </div>,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Venues:' }));
    expect(screen.getByRole('listbox', { name: 'Venues:' })).toHaveAttribute(
      'aria-multiselectable',
      'true',
    );
    fireEvent.click(screen.getByRole('option', { name: 'Razzmatazz' }));

    expect(onValueChange).toHaveBeenLastCalledWith(['razzmatazz']);
    expect(screen.getByRole('option', { name: 'Sala Apolo' })).toBeInTheDocument();

    rerender(
      <div>
        <span id="venues-label">Venues:</span>
        <SearchableSelect
          id="venues"
          selectionMode="multiple"
          value={['razzmatazz']}
          options={options}
          placeholder="Select venues"
          searchPlaceholder="Search venues"
          emptyText="No venues found."
          ariaLabelledBy="venues-label"
          onValueChange={onValueChange}
        />
      </div>,
    );

    fireEvent.click(screen.getByRole('option', { name: 'Sala Apolo' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['razzmatazz', 'sala-apolo']);

    rerender(
      <div>
        <span id="venues-label">Venues:</span>
        <SearchableSelect
          id="venues"
          selectionMode="multiple"
          value={['razzmatazz', 'sala-apolo']}
          options={options}
          placeholder="Select venues"
          searchPlaceholder="Search venues"
          emptyText="No venues found."
          ariaLabelledBy="venues-label"
          onValueChange={onValueChange}
        />
      </div>,
    );

    expect(screen.getByRole('combobox', { name: 'Venues:' })).toHaveTextContent(
      'Razzmatazz, Sala Apolo',
    );
    fireEvent.click(screen.getByRole('option', { name: 'Razzmatazz' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['sala-apolo']);
  });
});
