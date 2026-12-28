/** Lets the menu badge follow the verification queue. */
export const PAYMENTS_CHANGED = 'saturt:payments-changed';
export const announcePaymentsChanged = () => window.dispatchEvent(new Event(PAYMENTS_CHANGED));
