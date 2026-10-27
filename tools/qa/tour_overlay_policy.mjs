// A tutorial ride intentionally owns the pointer layer. A reminder can wait
// until it unmounts; attempting its lower-layer button deadlocks locator hooks.
export const SAVE_REMINDER_SELECTOR='body:not(:has([data-tutorial-ride])) .pc-save:not([hidden])';
