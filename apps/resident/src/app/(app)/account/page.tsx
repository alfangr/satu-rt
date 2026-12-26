'use client';

import { AccountPanel } from '@satu-rt/ui';
import { useRouter } from 'next/navigation';
import { useSessionUser } from '../../../components/session';

export default function AccountPage() {
  const router = useRouter();
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Akun</h1>
      <AccountPanel
        user={useSessionUser()}
        onChangePin={() => router.push('/change-pin')}
        onSignedOut={() => router.replace('/login')}
      />
    </>
  );
}
