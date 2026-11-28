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

describe('SearchableSelect', () => {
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
