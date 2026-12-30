'use client';

import { api, ChangePinForm, ErrorState, ListSkeleton, logout, useToast } from '@satu-rt/ui';
import type { SessionUser } from '@satu-rt/shared';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

export default function ChangePinPage() {
  const router = useRouter();
  const toast = useToast();
  const [user, setUser] = useState<SessionUser>();
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    const result = await api<SessionUser>('/auth/me');
    if (result.data) return setUser(result.data);
    if (result.code === 'UNAUTHENTICATED') return router.replace('/admin/login');
    setFailed(true);
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!user) {
    return (
      <main className="mx-auto max-w-[430px] p-4">{failed ? <ErrorState onRetry={load} /> : <ListSkeleton />}</main>
    );
  }
  return (
    <ChangePinForm
      audience="admin"
      required={user.mustChangePin}
      onDone={() => {
        toast.success('PIN berhasil diganti');
        router.replace('/admin');
      }}
      onCancel={async () => {
        if (!user.mustChangePin) return router.back();
        if (await logout()) router.replace('/admin/login');
      }}
    />
  );
}
