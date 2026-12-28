import type { ReactNode } from 'react';

/** Sign-in screens: what this app is for on the left, the form on the right. */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[26rem_1fr]">
      <div className="hidden flex-col justify-end gap-3 bg-primary p-10 text-surface lg:flex">
        <p className="text-3xl font-bold">Buku iuran dan kas RT</p>
        <p className="text-surface/80">Periksa bukti bayar, catat uang tunai, dan lihat rumah yang belum membayar.</p>
      </div>
      <div className="pt-6">{children}</div>
    </div>
  );
}
