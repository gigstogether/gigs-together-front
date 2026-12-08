import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import GigVenuesField from './GigVenuesField';

const FIELD_PROPS = {
  id: 'gig-venue',
  options: [
    { value: 'venue-1', label: 'Razzmatazz' },
    { value: 'venue-2', label: 'Sala Apolo' },
  ],
  placeholder: 'Select a venue',
  isDisabled: false,
  isInvalid: false,
};

describe('GigVenuesField', () => {
  it('should open the new selector and focus its search when another venue is added', async () => {
    const onValueChange = vi.fn();
    render(
      <GigVenuesField
        {...FIELD_PROPS}
        value={['venue-1']}
        onValueChange={onValueChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));

    expect(screen.getByRole('combobox', { name: 'Venue 2' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('listbox', { name: 'Venue 2' })).toBeVisible();
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Search venues' })).toHaveFocus(),
    );
    expect(screen.getByRole('option', { name: 'Sala Apolo' })).toBeEnabled();
    expect(screen.queryByRole('option', { name: 'Razzmatazz' })).not.toBeInTheDocument();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('should keep the new search focused when the previous selector finishes closing', async () => {
    vi.useFakeTimers();
    try {
      render(
        <GigVenuesField
          {...FIELD_PROPS}
          value={['venue-1']}
          onValueChange={vi.fn()}
        />,
      );
      fireEvent.click(screen.getByRole('combobox', { name: 'Venue:' }));
      fireEvent.click(screen.getByRole('option', { name: 'Razzmatazz' }));
      fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));

      await act(async () => {
        await vi.runAllTimersAsync();
      });

      expect(screen.getByRole('listbox', { name: 'Venue 2' })).toBeVisible();
      expect(screen.getByRole('textbox', { name: 'Search venues' })).toHaveFocus();
    } finally {
      vi.useRealTimers();
    }
  });

  it('should keep the added selector closed after Escape when the same selection is rendered again', async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <GigVenuesField
        {...FIELD_PROPS}
        value={['venue-1']}
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));
    const trigger = screen.getByRole('combobox', { name: 'Venue 2' });
    const search = screen.getByRole('textbox', { name: 'Search venues' });
    fireEvent.change(search, { target: { value: 'Sala' } });

    fireEvent.keyDown(search, { key: 'Escape' });
    await waitFor(() => expect(trigger).toHaveFocus());
    rerender(
      <GigVenuesField
        {...FIELD_PROPS}
        value={['venue-1']}
        onValueChange={onValueChange}
      />,
    );

    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    fireEvent.click(trigger);
    expect(screen.getByRole('textbox', { name: 'Search venues' })).toHaveValue('');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('should offer a removed venue again when the controlled selection is updated', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <GigVenuesField
        {...FIELD_PROPS}
        value={['venue-1', 'venue-2']}
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove venue 1' }));
    expect(onValueChange).toHaveBeenCalledWith(['venue-2']);

    rerender(
      <GigVenuesField
        {...FIELD_PROPS}
        value={['venue-2']}
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(screen.getByRole('combobox', { name: 'Venue:' }));

    expect(screen.getByRole('option', { name: 'Razzmatazz' })).toBeEnabled();
  });

  it('should display one empty selector when the controlled selection is cleared while adding a venue', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <GigVenuesField
        {...FIELD_PROPS}
        value={['venue-1']}
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));

    rerender(
      <GigVenuesField
        {...FIELD_PROPS}
        value={[]}
        onValueChange={onValueChange}
      />,
    );

    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent('Select a venue');
    expect(screen.queryByRole('combobox', { name: 'Venue 2' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove venue 1' })).not.toBeInTheDocument();
  });
});
