'use client';

import { LoginForm } from '@satu-rt/ui';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  return (
    <LoginForm
      audience="admin"
      title="Masuk sebagai pengurus"
      description="Pakai nomor HP dan PIN akun pengurus Anda."
      onSignedIn={(user) => router.replace(user.mustChangePin ? '/admin/change-pin' : '/admin')}
    />
  );
}
