'use client';

import { InstallGuide } from './pwa';
import { changePinSchema, loginSchema, type ErrorCode, type Role, type SessionUser } from '@satu-rt/shared';
import { Banknote, House, ReceiptText } from 'lucide-react';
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
  DUPLICATE_CAMERA: 'Kamera dengan nomor seri ini sudah terdaftar.',
  EZVIZ_REJECTED: 'Ezviz menolak kunci ini. Periksa AppKey, AppSecret, dan wilayahnya.',
  CAMERA_UNAVAILABLE: 'Kamera belum bisa diputar. Coba lagi nanti.',
  RT_ACTIVE: 'Nonaktifkan RT dulu sebelum menghapus.',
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
  DUPLICATE_PHONE: 'Nomor HP ini sudah dipakai akun lain.',
  NOT_CHAIR: 'Hanya Ketua RT yang bisa mengatur pengurus.',
  SELF_CHANGE: 'Akun Anda sendiri tidak bisa diubah seperti ini. Minta pengurus lain.',
  INVALID_INPUT: 'Periksa kembali isian Anda.',
  INVALID_CREDENTIALS: 'Nomor HP atau PIN salah.',
  LOCKED: 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.',
  UNAUTHENTICATED: 'Sesi berakhir. Silakan masuk lagi.',
  PIN_CHANGE_REQUIRED: 'Ganti PIN awal terlebih dahulu.',
  FORBIDDEN: 'Anda tidak punya akses ke halaman ini.',
  NETWORK: 'Tidak bisa terhubung. Periksa internet, lalu coba lagi.',
};

/** Who the sign-in screen is for. Residents and admins must be able to tell them apart at a glance. */
type Audience = 'resident' | 'admin';

const adminTasks = [
  { Icon: ReceiptText, text: 'Periksa bukti bayar warga' },
  { Icon: Banknote, text: 'Catat uang masuk dan keluar' },
  { Icon: House, text: 'Lihat rumah yang belum membayar' },
];

/** Admins: a work desk in the sidebar green, beside the form on wide screens and above it on phones. */
function AdminShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <>
      <OfflineNotice />
      <main className="flex min-h-dvh flex-col bg-surface lg:flex-row">
        <div className="flex flex-col gap-10 bg-primary px-5 py-6 text-surface lg:w-[44%] lg:p-12">
          <div className="flex items-center justify-between gap-3">
            <Brand inverted />
            <span className="rounded-full border border-surface/40 px-3 py-1 font-semibold">Pengurus</span>
          </div>
          <div className="hidden flex-1 flex-col justify-center gap-8 lg:flex">
            <p className="max-w-sm text-3xl font-bold text-balance">Ruang kerja pengurus RT</p>
            <ul className="flex flex-col gap-5">
              {adminTasks.map(({ Icon, text }) => (
                <li key={text} className="flex items-center gap-4 text-lg">
                  <span className="inline-flex size-11 items-center justify-center rounded-control bg-primary-pressed">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="flex flex-1 flex-col items-center px-5 py-8 lg:justify-center lg:p-12">
          <div className="flex w-full max-w-[400px] flex-col gap-5">
            <div>
              <h1 className="text-2xl font-bold text-balance">{title}</h1>
              <p className="text-muted">{description}</p>
            </div>
            {children}
            <a href="/login" className="inline-flex min-h-11 items-center self-start font-semibold text-primary underline">
              Bukan pengurus? Masuk sebagai warga
            </a>
          </div>
        </div>
      </main>
    </>
  );
}

/** Sign-in screens. Residents: the picture above the card on phones, behind it on wider screens. */
function FormShell({ audience, ...props }: { audience: Audience; title: string; description: string; children: ReactNode }) {
  if (audience === 'admin') return <AdminShell {...props} />;
  const { title, description, children } = props;
  return (
    <>
      <OfflineNotice />
      <main className="relative isolate flex min-h-dvh flex-col items-center overflow-hidden bg-sky sm:justify-center sm:px-4 sm:py-10">
        <Scenery className="h-52 w-full shrink-0 sm:absolute sm:inset-x-0 sm:bottom-0 sm:-z-10 sm:h-[75dvh]" />
        <div className="relative -mt-6 flex w-full flex-1 flex-col gap-5 rounded-t-card bg-surface px-5 py-6 sm:mt-0 sm:max-w-[440px] sm:flex-none sm:rounded-card sm:p-8 sm:shadow-layer">
          <Brand />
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
  audience = 'resident',
  title,
  description,
  onSignedIn,
}: {
  audience?: Audience;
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
    <FormShell audience={audience} title={title} description={description}>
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
  audience = 'resident',
  required,
  onDone,
  onCancel,
}: {
  audience?: Audience;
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
      audience={audience}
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
    // The superadmin has one page of their own. A full load, because it may live in another root layout.
    if (result.data.role === 'SUPERADMIN' && role !== 'SUPERADMIN') return window.location.assign('/admin/rts');
    if (role && result.data.role !== role) return setFailure('FORBIDDEN');
    setUser(result.data);
  }, [role, redirect]);

  useEffect(() => {
    void load();
  }, [load]);

  if (failure === 'FORBIDDEN') {
    return (
      <main className="mx-auto max-w-[430px] p-4">
        <h1 className="text-xl font-bold">{role === 'SUPERADMIN' ? 'Khusus pengelola aplikasi' : 'Khusus pengurus'}</h1>
        <p className="text-muted">Akun ini tidak punya akses ke halaman ini.</p>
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
