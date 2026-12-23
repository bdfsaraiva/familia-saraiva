import type { KeyboardEvent } from 'react';

/** Props that make an SVG element behave like a button for mouse, touch and keyboard. */
export const onActivate = (action: () => void) => ({
  role: 'button',
  tabIndex: 0,
  onClick: action,
  onKeyDown: (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      action();
    }
  },
});
