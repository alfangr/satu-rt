'use client';

import type { AdminPayment, SessionUser } from '@satu-rt/shared';
import { Brand, api, ConfirmDialog, Drawer, SessionGate, useResource, useToast } from '@satu-rt/ui';
import { clsx } from 'clsx';
import { BadgeCheck, BookOpen, Cctv, History, House, LogOut, Menu, Settings, Smartphone, Users, Wallet } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { PAYMENTS_CHANGED } from '@/components/admin/events';

const groups = [
  // Daily work first, then the records behind it.
  [
      { href: '/admin', label: 'Ringkasan', Icon: House },
      { href: '/admin/verification', label: 'Verifikasi', Icon: BadgeCheck },
      { href: '/admin/bills', label: 'Tagihan', Icon: BookOpen },
      { href: '/admin/cash', label: 'Kas', Icon: Wallet },
  ],
  [
      { href: '/admin/residents', label: 'Warga', Icon: Users },
      { href: '/admin/cctv', label: 'CCTV', Icon: Cctv },
      { href: '/admin/activity', label: 'Aktivitas', Icon: History },
      { href: '/admin/settings', label: 'Pengaturan', Icon: Settings },
  ],
];

/** The dark green menu, shared by the desktop sidebar and the phone drawer. */
function Navigation({ waiting, onNavigate, onSignOut }: { waiting: number; onNavigate?: () => void; onSignOut: () => void }) {
  const pathname = usePathname();
  const item = 'flex min-h-12 items-center gap-3 rounded-control px-3 focus-visible:outline-2 focus-visible:outline-surface';
  return (
    <nav aria-label="Menu utama" className="flex flex-1 flex-col gap-5">
      {groups.map((items, index) => (
        <div key={index} className={clsx('flex flex-col gap-1', index > 0 && 'border-t border-surface/25 pt-5')}>
          {items.map(({ href, label, Icon }) => {
            const active = href === '/admin' ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={clsx(item, active ? 'bg-surface font-bold text-primary' : 'hover:bg-primary-pressed')}
              >
                <Icon aria-hidden className="size-5" />
                <span className="flex-1">{label}</span>
                {href === '/admin/verification' && waiting > 0 && (
                  <span className="min-w-7 rounded-full bg-pending-bg px-2 text-center font-bold text-pending">
                    {waiting}
                    <span className="sr-only"> menunggu</span>
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
      {/* A full page load: the resident pages have their own root layout. */}
      <a href="/" className={clsx(item, 'mt-auto hover:bg-primary-pressed')}>
        <Smartphone aria-hidden className="size-5" />
        Tampilan warga
      </a>
      <button type="button" onClick={onSignOut} className={clsx(item, 'cursor-pointer text-left hover:bg-primary-pressed')}>
        <LogOut aria-hidden className="size-5" />
        Keluar
      </button>
    </nav>
  );
}

function Shell({ user, children }: { user: SessionUser; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const settings = useResource<{ rtName: string }>('/admin/settings');
  const pending = useResource<AdminPayment[]>('/admin/payments');
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const rtName = settings.data?.rtName ?? 'SatuRT';
  const waiting = pending.data?.length ?? 0;

  const refresh = pending.reload;
  useEffect(() => {
    void refresh();
    const listener = () => void refresh();
    window.addEventListener(PAYMENTS_CHANGED, listener);
    return () => window.removeEventListener(PAYMENTS_CHANGED, listener);
  }, [pathname, refresh]);

  async function signOut() {
    const result = await api('/auth/logout', undefined, 'POST');
    if (!result.code) return router.replace('/admin/login');
    setConfirming(false);
    toast.error('Gagal keluar. Coba lagi.');
  }

  const askSignOut = () => {
    setMenuOpen(false);
    setConfirming(true);
  };

  const identity = (
    <div className="px-3">
      <Brand inverted className="mb-4" />
      <p className="text-xl font-bold break-words">{rtName}</p>
      <p className="text-surface/70">{user.name}</p>
    </div>
  );

  return (
    <div className="min-h-dvh lg:pl-64">
      <header className="sticky top-0 z-10 flex items-center gap-3 bg-primary px-4 py-2 text-surface lg:hidden">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-control border border-surface/40 px-3 font-semibold focus-visible:outline-2 focus-visible:outline-surface"
        >
          <Menu aria-hidden className="size-5" />
          Menu
          {waiting > 0 && <span className="rounded-full bg-pending-bg px-2 text-pending">{waiting}</span>}
        </button>
        <span className="truncate font-bold">{rtName}</span>
      </header>
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col gap-6 overflow-y-auto bg-primary p-3 pt-5 text-surface lg:flex">
        {identity}
        <Navigation waiting={waiting} onSignOut={askSignOut} />
      </aside>
      <main className="mx-auto max-w-6xl p-4 lg:p-8">{children}</main>
      <Drawer open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu" brand>
        {identity}
        <Navigation waiting={waiting} onNavigate={() => setMenuOpen(false)} onSignOut={askSignOut} />
      </Drawer>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={signOut}
        title="Keluar dari aplikasi?"
        confirmLabel="Keluar"
        danger
      />
    </div>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const redirect = useCallback((path: string) => router.replace(`/admin${path}`), [router]);
  return (
    <SessionGate role="ADMIN" redirect={redirect}>
      {(user) => <Shell user={user}>{children}</Shell>}
    </SessionGate>
  );
}
