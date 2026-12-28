'use client';

import { useSyncExternalStore } from 'react';

const wide = '(min-width: 64rem)';
function subscribe(onChange: () => void) {
  const media = window.matchMedia(wide);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

/** True on desktop widths, where lists and details sit side by side. */
export const useIsWide = () => useSyncExternalStore(subscribe, () => window.matchMedia(wide).matches, () => false);
