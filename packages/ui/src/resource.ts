'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from './auth';

/** Loads a GET endpoint. An expired session sends the user to the login page. */
export function useResource<T>(path: string) {
  const [data, setData] = useState<T>();
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    setFailed(false);
    const result = await api<T>(path);
    if (result.code === 'UNAUTHENTICATED') return window.location.replace('/login');
    if (result.code) return setFailed(true);
    setData(result.data);
  }, [path]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, failed, reload };
}
