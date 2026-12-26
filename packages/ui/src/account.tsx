'use client';

import type { SessionUser } from '@satu-rt/shared';
import { useState } from 'react';
import { logout } from './auth';
import { Button } from './button';
import { ConfirmDialog } from './overlay';
import { useToast } from './toast';

/** Profile summary with change PIN and sign out. */
export function AccountPanel({
  user,
  onChangePin,
  onSignedOut,
}: {
  user: SessionUser;
  onChangePin: () => void;
  onSignedOut: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  async function signOut() {
    setLoading(true);
    if (await logout()) return onSignedOut();
    setLoading(false);
    setConfirming(false);
    toast.error('Gagal keluar. Coba lagi.');
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="border-b border-line pb-4">
        <p className="text-xl font-bold">{user.name}</p>
        <p className="text-muted">
          {user.house ? `Blok ${user.house.block} No. ${user.house.number}` : 'Belum terhubung ke rumah'}
        </p>
      </div>
      <Button variant="secondary" block onClick={onChangePin}>
        Ganti PIN
      </Button>
      <Button variant="danger" block onClick={() => setConfirming(true)}>
        Keluar
      </Button>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={signOut}
        loading={loading}
        title="Keluar dari aplikasi?"
        confirmLabel="Keluar"
        danger
      />
    </div>
  );
}
