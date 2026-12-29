'use client';

import { LoginForm } from '@satu-rt/ui';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  return (
    <LoginForm
      title="Masuk sebagai pengurus"
      description="Periksa bukti bayar, catat uang tunai, dan lihat rumah yang belum membayar."
      onSignedIn={(user) => router.replace(user.mustChangePin ? '/admin/change-pin' : '/admin')}
    />
  );
}
