'use client';

import { AccountPanel, buttonClass, InstallGuide } from '@satu-rt/ui';
import { useRouter } from 'next/navigation';
import { useSessionUser } from '@/components/session';

export default function AccountPage() {
  const router = useRouter();
  const user = useSessionUser();
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Akun</h1>
      <AccountPanel
        user={user}
        onChangePin={() => router.push('/change-pin')}
        onSignedOut={() => router.replace('/login')}
      />
      <div className="mt-4 flex flex-col gap-4">
        {user.role === 'ADMIN' && (
          <a href="/admin" className={buttonClass({ variant: 'secondary', block: true })}>
            Buka dashboard pengurus
          </a>
        )}
        <InstallGuide />
      </div>
    </>
  );
}
