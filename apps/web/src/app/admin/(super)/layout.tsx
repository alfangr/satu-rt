'use client';

import { api, Brand, Button, SessionGate, useToast } from '@satu-rt/ui';
import { useRouter } from 'next/navigation';
import { useCallback, type ReactNode } from 'react';

export default function SuperadminLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const toast = useToast();
  const redirect = useCallback((path: string) => router.replace(`/admin${path}`), [router]);

  async function signOut() {
    const result = await api('/auth/logout', undefined, 'POST');
    if (!result.code) return router.replace('/admin/login');
    toast.error('Gagal keluar. Coba lagi.');
  }

  return (
    <SessionGate role="SUPERADMIN" redirect={redirect}>
      {(user) => (
        <div className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 p-4 lg:p-8">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <Brand />
            <div className="flex items-center gap-3">
              <span className="text-muted">{user.name}</span>
              <Button variant="secondary" onClick={signOut}>
                Keluar
              </Button>
            </div>
          </header>
          <main className="flex flex-col gap-5">{children}</main>
        </div>
      )}
    </SessionGate>
  );
}
