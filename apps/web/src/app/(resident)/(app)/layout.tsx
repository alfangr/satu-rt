'use client';

import type { Camera } from '@satu-rt/shared';
import { SessionGate, useResource } from '@satu-rt/ui';
import { clsx } from 'clsx';
import { Cctv, House, Receipt, UserRound, Wallet } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { SessionContext } from '@/components/session';

const menu = [
  { href: '/', label: 'Beranda', Icon: House },
  { href: '/bills', label: 'Tagihan', Icon: Receipt },
  { href: '/cash', label: 'Kas', Icon: Wallet },
  { href: '/account', label: 'Akun', Icon: UserRound },
];

/** CCTV is only in the menu of an RT that has a camera. */
function BottomMenu() {
  const pathname = usePathname();
  const cameras = useResource<Camera[]>('/cameras');
  const items = cameras.data?.length ? [...menu.slice(0, 3), { href: '/cctv', label: 'CCTV', Icon: Cctv }, ...menu.slice(3)] : menu;
  return (
    <nav
      aria-label="Menu utama"
      className="fixed inset-x-0 bottom-0 mx-auto flex max-w-[430px] border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      {items.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? 'page' : undefined}
          className={clsx(
            'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 transition-transform duration-100 active:scale-95',
            pathname === href ? 'font-bold text-primary' : 'text-muted',
          )}
        >
          <span className={clsx('rounded-full px-4 py-0.5', pathname === href && 'bg-sky')}>
            <Icon aria-hidden className="size-6" />
          </span>
          {label}
        </Link>
      ))}
    </nav>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  return (
    <SessionGate redirect={router.replace}>
      {(user) => (
        <SessionContext.Provider value={user}>
          <main className="mx-auto min-h-dvh max-w-[430px] px-4 pt-4 pb-24">{children}</main>
          <BottomMenu />
        </SessionContext.Provider>
      )}
    </SessionGate>
  );
}
