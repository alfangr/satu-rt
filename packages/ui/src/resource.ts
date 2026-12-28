'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './auth';

/** Loads a GET endpoint. An expired session sends the user to the login page. */
export function useResource<T>(path: string) {
  const [data, setData] = useState<T>();
  const [failed, setFailed] = useState(false);
  const latest = useRef(path);

  const reload = useCallback(async () => {
    latest.current = path;
    setFailed(false);
    const result = await api<T>(path);
    // Ignore a slow response for a path that is no longer shown.
    if (latest.current !== path) return;
    if (result.code === 'UNAUTHENTICATED') return window.location.replace('/login');
    if (result.code) return setFailed(true);
    setData(result.data);
  }, [path]);

  useEffect(() => {
    setData(undefined);
    void reload();
  }, [reload]);

  return { data, failed, reload };
}
