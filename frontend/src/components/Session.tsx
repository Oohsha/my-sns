'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import type { User } from '@/types';

const SessionContext = createContext<{
  user: User | null | undefined;
  setUser: (user: User | null) => void;
}>({ user: undefined, setUser: () => undefined });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>();
  useEffect(() => {
    const controller = new AbortController();
    api<User>('/user/me', { signal: controller.signal }).then(
      (data) => { if (!controller.signal.aborted) setUser((value) => value === undefined ? data : value); },
      () => { if (!controller.signal.aborted) setUser((value) => value === undefined ? null : value); },
    );
    return () => controller.abort();
  }, []);

  return <SessionContext.Provider value={{ user, setUser }}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);
