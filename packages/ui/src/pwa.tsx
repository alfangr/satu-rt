'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Button } from './button';

type InstallEvent = Event & { prompt: () => Promise<void> };

// Chrome fires this once, often before any component has mounted.
let installEvent: InstallEvent | undefined;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installEvent = event as InstallEvent;
    changed();
  });
  window.addEventListener('appinstalled', () => {
    installEvent = undefined;
    changed();
  });
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Registers the service worker and tells the user when a new version is ready. */
export function AppUpdate() {
  const [waiting, setWaiting] = useState<ServiceWorker>();

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    let registration: ServiceWorkerRegistration | undefined;
    const check = () => document.visibilityState === 'visible' && void registration?.update();
    void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((value) => {
      registration = value;
      if (value.waiting) setWaiting(value.waiting);
      value.addEventListener('updatefound', () => {
        const worker = value.installing;
        worker?.addEventListener('statechange', () => {
          // Without a controller this is the first install, not an update.
          if (worker.state === 'installed' && navigator.serviceWorker.controller) setWaiting(worker);
        });
      });
    });
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);

  if (!waiting) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-30 flex items-center justify-center gap-3 bg-text px-4 py-2 text-surface">
      <span>Versi baru tersedia</span>
      <Button
        variant="secondary"
        onClick={() => {
          navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
          waiting.postMessage('SKIP_WAITING');
        }}
      >
        Muat ulang
      </Button>
    </div>
  );
}

/** How to add the app to the home screen. Hidden once it runs as an installed app. */
export function InstallGuide() {
  const canPrompt = useSyncExternalStore(subscribe, () => installEvent !== undefined, () => false);
  const installed = useSyncExternalStore(subscribe, isInstalled, () => true);
  if (installed) return null;
  return (
    <div className="flex flex-col gap-2">
      {canPrompt && (
        <Button variant="secondary" block onClick={() => void installEvent?.prompt()}>
          Pasang aplikasi
        </Button>
      )}
      <details className="border-y border-line">
        <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-primary">
          Cara memasang di HP
        </summary>
        <div className="flex flex-col gap-3 pb-3">
          <div>
            <p className="font-semibold">iPhone, lewat Safari</p>
            <ol className="list-decimal pl-5">
              <li>Ketuk tombol Bagikan.</li>
              <li>Pilih Tambah ke Layar Utama.</li>
              <li>Ketuk Tambah.</li>
            </ol>
          </div>
          <div>
            <p className="font-semibold">Android, lewat Chrome</p>
            <ol className="list-decimal pl-5">
              <li>Ketuk tombol titik tiga.</li>
              <li>Pilih Instal aplikasi atau Tambahkan ke layar utama.</li>
            </ol>
          </div>
        </div>
      </details>
    </div>
  );
}
