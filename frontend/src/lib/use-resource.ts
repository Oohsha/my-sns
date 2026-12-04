'use client';

import { useEffect, useState } from 'react';
import { api, errorMessage } from './api';

export function useResource<T>(path: string | null) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ path: string; revision: number; data?: T; error?: string }>();

  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal }).then(
      (data) => { if (!controller.signal.aborted) setResult({ path, revision, data }); },
      (error: unknown) => {
        if (!controller.signal.aborted) setResult({ path, revision, error: errorMessage(error) });
      },
    );
    return () => controller.abort();
  }, [path, revision]);

  const current = result?.path === path ? result : undefined;
  return {
    data: current?.data,
    error: current?.revision === revision ? current?.error : undefined,
    loading: path !== null && current?.revision !== revision,
    refresh: () => setRevision((previous) => previous + 1),
  };
}
