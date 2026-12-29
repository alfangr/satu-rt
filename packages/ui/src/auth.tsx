'use client';

import { InstallGuide } from './pwa';
import { changePinSchema, loginSchema, type ErrorCode, type Role, type SessionUser } from '@satu-rt/shared';
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Brand } from './brand';
import { Button } from './button';
import { Input, PinInput } from './field';
import { Scenery } from './scenery';
import { ErrorState, ListSkeleton, OfflineNotice, useOnline } from './states';

type ApiResult<T> = { data: T; code?: never } | { data?: never; code: ErrorCode | 'NETWORK' };

/** Calls the API through the same-origin /api rewrite, so the session cookie is first-party. */
export async function api<T>(path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<ApiResult<T>> {
  try {
    const response = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 204) return { data: undefined as T };
    const json = await response.json();
    return response.ok ? { data: json as T } : { code: json.code ?? 'NETWORK' };
  } catch {
    return { code: 'NETWORK' };
  }
}

export const errorMessages: Record<ErrorCode | 'NETWORK', string> = {
  NOT_FOUND: 'Data tidak ditemukan.',
  ALREADY_REVERSED: 'Transaksi ini sudah dibatalkan.',
  OPENING_EXISTS: 'Saldo awal sudah ada. Batalkan dulu jika ingin menggantinya.',
  FUTURE_DATE: 'Tanggal tidak boleh setelah hari ini.',
  BILL_NOT_DELETABLE: 'Hanya tagihan bulan lalu yang belum dibayar yang bisa dihapus.',
  INVALID_ATTACHMENT: 'Lampiran tidak bisa dipakai. Pilih JPG, PNG, atau PDF maksimal 5 MB.',
  NO_HOUSE: 'Akun ini belum terhubung ke rumah.',
  ALREADY_PROCESSED: 'Pembayaran ini sudah diproses.',
  AMOUNT_CHANGED: 'Tagihan berubah. Periksa total, lalu kirim lagi.',
  NOTHING_TO_PAY: 'Tidak ada bulan yang bisa dibayar.',
  INVALID_PROOF: 'Foto tidak bisa dipakai. Pilih foto JPG atau PNG.',
  DUPLICATE_BILL: 'Tagihan bulan itu sudah ada untuk rumah ini.',
  FUTURE_PERIOD: 'Pilih bulan ini atau bulan sebelumnya.',
  NO_SETTINGS: 'Isi iuran dan jatuh tempo di Pengaturan terlebih dahulu.',
  DUPLICATE_HOUSE: 'Rumah dengan blok dan nomor ini sudah ada.',
  DUPLICATE_PHONE: 'Nomor HP ini sudah dipakai warga lain.',
  SELF_CHANGE: 'Akun Anda sendiri tidak bisa diubah seperti ini. Minta pengurus lain.',
  INVALID_INPUT: 'Periksa kembali isian Anda.',
  INVALID_CREDENTIALS: 'Nomor HP atau PIN salah.',
  LOCKED: 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.',
  UNAUTHENTICATED: 'Sesi berakhir. Silakan masuk lagi.',
  PIN_CHANGE_REQUIRED: 'Ganti PIN awal terlebih dahulu.',
  FORBIDDEN: 'Anda tidak punya akses ke halaman ini.',
  NETWORK: 'Tidak bisa terhubung. Periksa internet, lalu coba lagi.',
};

/** Sign-in screens: the picture above the card on phones, behind it on wider screens. */
function FormShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const [rtName, setRtName] = useState<string>();
  useEffect(() => {
    void api<{ name: string | null }>('/rt').then((result) => setRtName(result.data?.name ?? undefined));
  }, []);
  return (
    <>
      <OfflineNotice />
      <main className="relative isolate flex min-h-dvh flex-col items-center overflow-hidden bg-sky sm:justify-center sm:px-4 sm:py-10">
        <Scenery className="h-52 w-full shrink-0 sm:absolute sm:inset-x-0 sm:bottom-0 sm:-z-10 sm:h-[75dvh]" />
        <div className="relative -mt-6 flex w-full flex-1 flex-col gap-5 rounded-t-card bg-surface px-5 py-6 sm:mt-0 sm:max-w-[440px] sm:flex-none sm:rounded-card sm:p-8 sm:shadow-layer">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Brand />
            {rtName && <span className="rounded-full bg-primary px-3 py-1 font-semibold text-surface">{rtName}</span>}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-balance">{title}</h1>
            <p className="text-muted">{description}</p>
          </div>
          {children}
        </div>
      </main>
    </>
  );
}

export function LoginForm({
  title,
  description,
  onSignedIn,
}: {
  title: string;
  description: string;
  onSignedIn: (user: SessionUser) => void;
}) {
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [errors, setErrors] = useState<{ phone?: string; pin?: string; form?: string }>({});
  const [loading, setLoading] = useState(false);
  const online = useOnline();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const input = loginSchema.safeParse({ phone, pin });
    if (!input.success) {
      const issue = (field: string) => input.error.issues.find((item) => item.path[0] === field)?.message;
      return setErrors({ phone: issue('phone'), pin: issue('pin') });
    }
    setErrors({});
    setLoading(true);
    const result = await api<SessionUser>('/auth/login', input.data);
    if (result.data) return onSignedIn(result.data);
    setLoading(false);
    setPin('');
    setErrors({ form: errorMessages[result.code] });
  }

  return (
    <FormShell title={title} description={description}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Input
          label="Nomor HP"
          type="tel"
          inputMode="tel"
          autoComplete="username"
          value={phone}
          error={errors.phone}
          onChange={(event) => setPhone(event.target.value)}
        />
        <PinInput label="PIN" value={pin} onChange={setPin} error={errors.pin} />
        {errors.form && (
          <p role="alert" className="rounded-control bg-overdue-bg px-3 py-2 text-overdue">
            {errors.form}
          </p>
        )}
        <Button type="submit" size="lg" block loading={loading} disabled={!online}>
          Masuk
        </Button>
        <p className="text-muted">Lupa PIN? Minta pengurus untuk mengatur ulang.</p>
        <InstallGuide />
      </form>
    </FormShell>
  );
}

export function ChangePinForm({
  required,
  onDone,
  onCancel,
}: {
  required: boolean;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [repeatPin, setRepeatPin] = useState('');
  const [errors, setErrors] = useState<{ currentPin?: string; newPin?: string; repeatPin?: string; form?: string }>({});
  const [loading, setLoading] = useState(false);
  const online = useOnline();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const input = changePinSchema.safeParse({ currentPin, newPin });
    const issue = (field: string) => input.error?.issues.find((item) => item.path[0] === field)?.message;
    const repeat = repeatPin === newPin ? undefined : 'Ulangan PIN tidak sama';
    if (!input.success || repeat) {
      return setErrors({ currentPin: issue('currentPin'), newPin: issue('newPin'), repeatPin: repeat });
    }
    setErrors({});
    setLoading(true);
    const result = await api<SessionUser>('/auth/change-pin', input.data);
    if (result.data) return onDone();
    setLoading(false);
    setErrors({ form: result.code === 'INVALID_CREDENTIALS' ? 'PIN lama salah.' : errorMessages[result.code] });
  }

  return (
    <FormShell
      title="Ganti PIN"
      description={required ? 'Ganti PIN awal sebelum melanjutkan.' : 'Buat PIN 6 angka yang mudah Anda ingat.'}
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <PinInput label="PIN lama" value={currentPin} onChange={setCurrentPin} error={errors.currentPin} />
        <PinInput label="PIN baru" autoComplete="new-password" value={newPin} onChange={setNewPin} error={errors.newPin} />
        <PinInput label="Ulangi PIN baru" autoComplete="new-password" value={repeatPin} onChange={setRepeatPin} error={errors.repeatPin} />
        {errors.form && (
          <p role="alert" className="rounded-control bg-overdue-bg px-3 py-2 text-overdue">
            {errors.form}
          </p>
        )}
        <Button type="submit" size="lg" block loading={loading} disabled={!online}>
          Simpan PIN baru
        </Button>
        <Button variant="ghost" block onClick={onCancel}>
          {required ? 'Keluar' : 'Batal'}
        </Button>
      </form>
    </FormShell>
  );
}

export async function logout(): Promise<boolean> {
  return (await api('/auth/logout', undefined, 'POST')).code === undefined;
}

/**
 * Loads the session before rendering a protected page. This only decides what to show;
 * the API enforces access on every request.
 */
export function SessionGate({
  role,
  redirect,
  children,
}: {
  role?: Role;
  redirect: (path: '/login' | '/change-pin') => void;
  children: (user: SessionUser) => ReactNode;
}) {
  const [user, setUser] = useState<SessionUser>();
  const [failure, setFailure] = useState<'NETWORK' | 'FORBIDDEN'>();

  const load = useCallback(async () => {
    setFailure(undefined);
    const result = await api<SessionUser>('/auth/me');
    if (result.code === 'UNAUTHENTICATED') return redirect('/login');
    if (!result.data) return setFailure('NETWORK');
    if (result.data.mustChangePin) return redirect('/change-pin');
    if (role && result.data.role !== role) return setFailure('FORBIDDEN');
    setUser(result.data);
  }, [role, redirect]);

  useEffect(() => {
    void load();
  }, [load]);

  if (failure === 'FORBIDDEN') {
    return (
      <main className="mx-auto max-w-[430px] p-4">
        <h1 className="text-xl font-bold">Khusus pengurus</h1>
        <p className="text-muted">Akun ini tidak punya akses ke dashboard pengurus.</p>
        <Button
          variant="secondary"
          className="mt-4"
          onClick={async () => {
            if (await logout()) redirect('/login');
          }}
        >
          Masuk dengan akun lain
        </Button>
      </main>
    );
  }
  if (failure) {
    return (
      <main className="mx-auto max-w-[430px] p-4">
        <ErrorState onRetry={load} />
      </main>
    );
  }
  if (!user) {
    return (
      <main className="mx-auto max-w-[430px] p-4">
        <ListSkeleton />
      </main>
    );
  }
  return (
    <>
      <OfflineNotice />
      {children(user)}
    </>
  );
}
