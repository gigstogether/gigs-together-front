import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

import GigVenuesSelectField from './GigVenuesSelectField';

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

describe('GigVenuesSelectField', () => {
  it('should offer venue creation when the only catalog option is already selected', async () => {
    const onAction = vi.fn();
    const onValueChange = vi.fn();
    render(
      <GigVenuesSelectField
        {...FIELD_PROPS}
        options={[{ value: 'venue-1', label: 'Razzmatazz' }]}
        value={['venue-1']}
        action={{
          getLabel: (search) => (search.length > 0 ? `New venue "${search}"` : 'New venue'),
          onSelect: onAction,
        }}
        onValueChange={onValueChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));

    expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveTextContent('Razzmatazz');
    expect(screen.getByRole('textbox', { name: 'Search venues' })).toHaveFocus();
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Add another venue' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search venues' }), {
      target: { value: 'New Hall' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'New venue "New Hall"' }));
    await waitFor(() => expect(onAction).toHaveBeenCalledExactlyOnceWith('New Hall'));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it.each([
    { condition: 'absent', hasAction: false },
    { condition: 'disabled', hasAction: true },
  ])(
    'should hide another venue addition when the catalog is exhausted and creation is $condition',
    ({ hasAction }) => {
      render(
        <GigVenuesSelectField
          {...FIELD_PROPS}
          options={[{ value: 'venue-1', label: 'Razzmatazz' }]}
          value={['venue-1']}
          action={
            hasAction
              ? { getLabel: () => 'New venue', onSelect: vi.fn(), isDisabled: true }
              : undefined
          }
          onValueChange={vi.fn()}
        />,
      );

      expect(screen.queryByRole('button', { name: 'Add another venue' })).not.toBeInTheDocument();
    },
  );

  it('should open the new selector and focus its search when another venue is added', async () => {
    const onValueChange = vi.fn();
    render(
      <GigVenuesSelectField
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

  it.each([
    { target: 'same', label: 'Venue:' },
    { target: 'new', label: 'Venue 2' },
  ])(
    'should keep the $target search focused when the previous popup finishes closing',
    async ({ target, label }) => {
      vi.useFakeTimers();
      try {
        render(
          <GigVenuesSelectField
            {...FIELD_PROPS}
            value={['venue-1']}
            onValueChange={vi.fn()}
          />,
        );
        const firstTrigger = screen.getByRole('combobox', { name: 'Venue:' });
        fireEvent.click(firstTrigger);
        fireEvent.click(screen.getByRole('option', { name: 'Razzmatazz' }));

        if (target === 'same') {
          fireEvent.click(firstTrigger);
        } else {
          fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));
        }
        expect(screen.getByRole('textbox', { name: 'Search venues' })).toHaveFocus();
        await act(async () => {
          await vi.runAllTimersAsync();
        });

        expect(screen.getByRole('listbox', { name: label })).toBeVisible();
        expect(screen.getByRole('textbox', { name: 'Search venues' })).toHaveFocus();
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it('should immediately focus the added selector when another popup is still open', async () => {
    vi.useFakeTimers();
    try {
      render(
        <GigVenuesSelectField
          {...FIELD_PROPS}
          value={['venue-1']}
          onValueChange={vi.fn()}
        />,
      );
      const firstTrigger = screen.getByRole('combobox', { name: 'Venue:' });
      fireEvent.click(firstTrigger);

      fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));

      expect(firstTrigger).toHaveAttribute('aria-expanded', 'false');
      expect(screen.getByRole('textbox', { name: 'Search venues' })).toHaveFocus();
      await act(async () => {
        await vi.runAllTimersAsync();
      });
      expect(screen.getByRole('listbox', { name: 'Venue 2' })).toBeVisible();
      expect(screen.getByRole('textbox', { name: 'Search venues' })).toHaveFocus();
    } finally {
      vi.useRealTimers();
    }
  });

  it('should close the added selector when the controlled selection is cleared', async () => {
    vi.useFakeTimers();
    try {
      const onValueChange = vi.fn();
      const { rerender } = render(
        <GigVenuesSelectField
          {...FIELD_PROPS}
          value={['venue-1']}
          onValueChange={onValueChange}
        />,
      );
      fireEvent.click(screen.getByRole('combobox', { name: 'Venue:' }));
      fireEvent.click(screen.getByRole('option', { name: 'Razzmatazz' }));
      fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));

      rerender(
        <GigVenuesSelectField
          {...FIELD_PROPS}
          value={[]}
          onValueChange={onValueChange}
        />,
      );
      await act(async () => {
        await vi.runAllTimersAsync();
      });

      expect(screen.getAllByRole('combobox')).toHaveLength(1);
      expect(screen.getByRole('combobox', { name: 'Venue:' })).toHaveAttribute(
        'aria-expanded',
        'false',
      );
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('should transfer focus after closing when another existing selector is opened', async () => {
    vi.useFakeTimers();
    try {
      render(
        <GigVenuesSelectField
          {...FIELD_PROPS}
          value={['venue-1', 'venue-2']}
          onValueChange={vi.fn()}
        />,
      );
      fireEvent.click(screen.getByRole('combobox', { name: 'Venue:' }));

      fireEvent.click(screen.getByRole('combobox', { name: 'Venue 2' }));
      await act(async () => {
        await vi.runAllTimersAsync();
      });

      expect(screen.queryByRole('listbox', { name: 'Venue:' })).not.toBeInTheDocument();
      expect(screen.getByRole('listbox', { name: 'Venue 2' })).toBeVisible();
      expect(screen.getByRole('textbox', { name: 'Search venues' })).toHaveFocus();
    } finally {
      vi.useRealTimers();
    }
  });

  it('should keep the added selector closed after the field is disabled and enabled again', async () => {
    vi.useFakeTimers();
    try {
      const onValueChange = vi.fn();
      const { rerender } = render(
        <GigVenuesSelectField
          {...FIELD_PROPS}
          value={['venue-1']}
          onValueChange={onValueChange}
        />,
      );
      fireEvent.click(screen.getByRole('combobox', { name: 'Venue:' }));
      fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));

      rerender(
        <GigVenuesSelectField
          {...FIELD_PROPS}
          value={['venue-1']}
          isDisabled
          onValueChange={onValueChange}
        />,
      );
      await act(async () => {
        await vi.runAllTimersAsync();
      });
      rerender(
        <GigVenuesSelectField
          {...FIELD_PROPS}
          value={['venue-1']}
          onValueChange={onValueChange}
        />,
      );

      const trigger = screen.getByRole('combobox', { name: 'Venue 2' });
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
      fireEvent.click(trigger);
      expect(screen.getByRole('textbox', { name: 'Search venues' })).toHaveFocus();
    } finally {
      vi.useRealTimers();
    }
  });

  it('should open the new row after removal when the removed popup is still closing', async () => {
    vi.useFakeTimers();
    try {
      const onValueChange = vi.fn();
      const { rerender } = render(
        <GigVenuesSelectField
          {...FIELD_PROPS}
          value={['venue-1', 'venue-2']}
          onValueChange={onValueChange}
        />,
      );
      fireEvent.click(screen.getByRole('combobox', { name: 'Venue 2' }));
      fireEvent.click(screen.getByRole('button', { name: 'Remove venue 2' }));
      rerender(
        <GigVenuesSelectField
          {...FIELD_PROPS}
          value={['venue-1']}
          onValueChange={onValueChange}
        />,
      );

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
      <GigVenuesSelectField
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
      <GigVenuesSelectField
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
      <GigVenuesSelectField
        {...FIELD_PROPS}
        value={['venue-1', 'venue-2']}
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove venue 1' }));
    expect(onValueChange).toHaveBeenCalledWith(['venue-2']);

    rerender(
      <GigVenuesSelectField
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
      <GigVenuesSelectField
        {...FIELD_PROPS}
        value={['venue-1']}
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add another venue' }));

    rerender(
      <GigVenuesSelectField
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
