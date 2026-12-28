'use client';

import type { SessionUser } from '@satu-rt/shared';
import { createContext, useContext } from 'react';

export const SessionContext = createContext<SessionUser | null>(null);

export function useSessionUser(): SessionUser {
  const user = useContext(SessionContext);
  if (!user) throw new Error('useSessionUser must be used inside the app layout');
  return user;
}
