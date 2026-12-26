'use client';

import { api, Button, ConfirmDialog, Drawer, SessionGate, useToast } from '@satu-rt/ui';
import { clsx } from 'clsx';
import { BadgeCheck, LayoutList, LogOut, Menu, Receipt, Settings, Users, Wallet } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';

const menu = [
  { href: '/', label: 'Ringkasan', Icon: LayoutList },
  { href: '/residents', label: 'Warga', Icon: Users },
  { href: '/bills', label: 'Tagihan', Icon: Receipt },
  { href: '/verification', label: 'Verifikasi', Icon: BadgeCheck },
  { href: '/cash', label: 'Kas', Icon: Wallet },
  { href: '/settings', label: 'Pengaturan', Icon: Settings },
];

function Navigation({ onNavigate, onSignOut }: { onNavigate?: () => void; onSignOut: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu utama" className="flex flex-col gap-1">
      {menu.map(({ href, label, Icon }) => {
        const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={clsx(
              'flex min-h-11 items-center gap-3 rounded-control px-3',
              active ? 'bg-primary font-bold text-surface' : 'text-text hover:bg-bg',
            )}
          >
            <Icon aria-hidden className="size-5" />
            {label}
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onSignOut}
        className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control px-3 text-left hover:bg-bg"
      >
        <LogOut aria-hidden className="size-5" />
        Keluar
      </button>
    </nav>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const toast = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function signOut() {
    const result = await api('/auth/logout', undefined, 'POST');
    if (!result.code) return router.replace('/login');
    setConfirming(false);
    toast.error('Gagal keluar. Coba lagi.');
  }

  const askSignOut = () => {
    setMenuOpen(false);
    setConfirming(true);
  };

  return (
    <SessionGate role="ADMIN" redirect={router.replace}>
      {(user) => (
        <div className="min-h-dvh lg:pr-64">
          <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2 lg:hidden">
            <span className="font-bold">SatuRT Pengurus</span>
            <Button variant="secondary" onClick={() => setMenuOpen(true)}>
              <Menu aria-hidden className="size-5" />
              Menu
            </Button>
          </header>
          <aside className="fixed inset-y-0 right-0 hidden w-64 flex-col gap-4 overflow-y-auto border-l border-line bg-surface p-4 lg:flex">
            <div>
              <p className="text-lg font-bold">SatuRT Pengurus</p>
              <p className="text-muted">{user.name}</p>
            </div>
            <Navigation onSignOut={askSignOut} />
          </aside>
          <main className="mx-auto max-w-4xl p-4 lg:p-8">{children}</main>
          <Drawer open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu">
            <Navigation onNavigate={() => setMenuOpen(false)} onSignOut={askSignOut} />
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
      )}
    </SessionGate>
  );
}
