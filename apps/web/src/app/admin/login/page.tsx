'use client';

import { LoginForm } from '@satu-rt/ui';
import { useRouter } from 'next/navigation';
import { AuthFrame } from '@/components/admin/auth-frame';

export default function LoginPage() {
  const router = useRouter();
  return (
    <AuthFrame>
      <LoginForm title="SatuRT Pengurus" onSignedIn={(user) => router.replace(user.mustChangePin ? '/admin/change-pin' : '/admin')} />
    </AuthFrame>
  );
}
