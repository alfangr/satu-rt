import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom does not implement the modal dialog methods.
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true;
};
HTMLDialogElement.prototype.close = function close() {
  this.open = false;
};

// Nor popovers: it would keep them hidden, so showing one drops the attribute.
HTMLElement.prototype.showPopover = function showPopover() {
  this.removeAttribute('popover');
};

afterEach(cleanup);
