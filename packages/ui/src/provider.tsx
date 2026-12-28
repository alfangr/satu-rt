'use client';

import { AppUpdate } from './pwa';
import { MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';
import { ToastProvider } from './toast';

export function UiProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}>
      <ToastProvider>{children}<AppUpdate /></ToastProvider>
    </MotionConfig>
  );
}
