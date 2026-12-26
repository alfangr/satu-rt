'use client';

import { LoginForm } from '@satu-rt/ui';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  return (
    <LoginForm title="SatuRT Pengurus" onSignedIn={(user) => router.replace(user.mustChangePin ? '/change-pin' : '/')} />
  );
}
