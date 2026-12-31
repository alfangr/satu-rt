'use client';

import { newCameraSchema, type AdminCamera, type EzvizAccount, type EzvizCamera } from '@satu-rt/shared';
import {
  api, Button, Dialog, errorMessages, Input, List, ListItem, ListSkeleton, useOnline, useResource, useToast,
} from '@satu-rt/ui';
import { useState, type FormEvent } from 'react';
import { EzvizKeysForm } from '@/components/admin/ezviz-account';
import { fieldErrors, FormError } from '@/components/admin/forms';

const empty = { name: '', serial: '', verifyCode: '' };

function ManualForm({ onSaved }: { onSaved: () => void }) {
  const online = useOnline();
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [loading, setLoading] = useState(false);
  const field = (name: keyof typeof empty, label: string, hint: string) => (
    <Input
      label={label}
      hint={hint}
      autoComplete="off"
      value={form[name]}
      error={errors[name]}
      onChange={(event) => setForm({ ...form, [name]: event.target.value })}
    />
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    const input = newCameraSchema.safeParse(form);
    if (!input.success) return setErrors(fieldErrors(input.error.issues));
    setErrors({});
    setLoading(true);
    const result = await api('/admin/cameras', form);
    if (!result.code) return onSaved();
    setLoading(false);
    setErrors({ form: errorMessages[result.code] });
  }

  return (
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {field('name', 'Nama lokasi', 'Contoh: Pos satpam')}
        {field('serial', 'Nomor seri Ezviz atau link video', 'Link .m3u8 atau YouTube, diawali https://')}
        {field('verifyCode', 'Kode verifikasi', 'Hanya untuk Ezviz dengan enkripsi video aktif.')}
        <FormError>{errors.form}</FormError>
        <Button type="submit" size="lg" block loading={loading} disabled={!online}>
          Simpan
        </Button>
      </form>
  );
}

/** A camera chosen from the account only needs a name the residents understand. */
function PickedForm({ camera, onSaved }: { camera: EzvizCamera; onSaved: () => void }) {
  const online = useOnline();
  const [name, setName] = useState(camera.name);
  const [verifyCode, setVerifyCode] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const form = { name, serial: camera.serial, verifyCode };
    const input = newCameraSchema.safeParse(form);
    if (!input.success) return setErrors(fieldErrors(input.error.issues));
    if (camera.encrypted && !verifyCode.trim()) return setErrors({ verifyCode: 'Isi kode di stiker kamera.' });
    setErrors({});
    setLoading(true);
    const result = await api('/admin/cameras', form);
    if (!result.code) return onSaved();
    setLoading(false);
    setErrors({ form: errorMessages[result.code] });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Input
        label="Nama lokasi"
        hint="Nama yang dilihat warga, contoh: Pos satpam"
        value={name}
        error={errors.name}
        onChange={(event) => setName(event.target.value)}
      />
      {camera.encrypted && (
        <Input
          label="Kode verifikasi"
          hint="Video kamera ini terenkripsi. Kodenya ada di stiker kamera."
          autoComplete="off"
          value={verifyCode}
          error={errors.verifyCode}
          onChange={(event) => setVerifyCode(event.target.value)}
        />
      )}
      <FormError>{errors.form}</FormError>
      <Button type="submit" size="lg" block loading={loading} disabled={!online}>
        Simpan
      </Button>
    </form>
  );
}

function Picker({ added, onPick }: { added: AdminCamera[]; onPick: (camera: EzvizCamera) => void }) {
  const { data, failed, reload } = useResource<EzvizCamera[]>('/admin/ezviz/cameras');
  const taken = new Set(added.map((camera) => camera.serial));
  const free = data?.filter((camera) => !taken.has(camera.serial));
  if (failed) {
    return (
      <div className="flex flex-col gap-3">
        <p>Daftar kamera dari Ezviz belum bisa diambil.</p>
        <Button variant="secondary" onClick={reload}>
          Coba lagi
        </Button>
      </div>
    );
  }
  if (!free) return <ListSkeleton rows={2} />;
  if (free.length === 0) {
    return <p>Tidak ada kamera baru di akun Ezviz ini. Tambahkan dulu kameranya di aplikasi Ezviz.</p>;
  }
  return (
    <>
      <p className="text-muted">Pilih kamera dari akun Ezviz.</p>
      <List label="Kamera di akun Ezviz">
        {free.map((camera) => (
          <ListItem
            key={camera.serial}
            title={camera.name}
            description={`${camera.serial}, ${camera.online ? 'online' : 'offline'}`}
            trailing="Pilih"
            onClick={() => onPick(camera)}
          />
        ))}
      </List>
    </>
  );
}

/** A question with its answers as large buttons, one under the other. */
function Answers({ question, answers }: { question: string; answers: { label: string; hint: string; onClick: () => void }[] }) {
  return (
    <>
      <p className="text-lg font-bold">{question}</p>
      <List label={question}>
        {answers.map((answer) => (
          <ListItem key={answer.label} title={answer.label} description={answer.hint} trailing="Pilih" onClick={answer.onClick} />
        ))}
      </List>
    </>
  );
}

/** What happens on site, for any CCTV. The one thing about brands: only EZVIZ can be shown here so far. */
const fieldSteps = [
  {
    title: 'Tentukan lokasi',
    text: 'Pastikan ada listrik, serta Wi-Fi atau sinyal seluler. Arahkan kamera ke area umum, bukan ke rumah warga.',
  },
  {
    title: 'Beli CCTV outdoor',
    text: 'Pilih yang tersambung listrik dan bisa ditonton dari HP lewat internet. Tanpa Wi-Fi, pilih yang memakai kartu SIM 4G. Saat ini yang bisa tampil di SatuRT baru merek Ezviz.',
  },
  {
    title: 'Pasang aplikasi kameranya',
    text: 'Unduh aplikasi sesuai merek kamera, lalu buat satu akun khusus RT.',
  },
  {
    title: 'Nyalakan kamera',
    text: 'Coba dulu di dekat Wi-Fi sebelum dipasang di tiang. Untuk kamera 4G, masukkan kartu SIM sebelum dinyalakan.',
  },
  {
    title: 'Sambungkan ke aplikasi',
    text: 'Ikuti petunjuk di aplikasi, biasanya dengan memindai kode QR di kamera. Umumnya harus memakai Wi-Fi 2,4 GHz.',
  },
  {
    title: 'Pasang di lokasi',
    text: 'Lindungi colokan listrik dari hujan, lalu pastikan videonya tampil di aplikasi. Simpan stiker kode di kamera.',
  },
];

function FieldGuide() {
  return (
    <ol className="flex list-decimal flex-col gap-3 pl-5">
      {fieldSteps.map((item) => (
        <li key={item.title}>
          <p className="font-bold">{item.title}</p>
          <p className="text-muted">{item.text}</p>
        </li>
      ))}
    </ol>
  );
}

/** The keys, explained without the word "developer": to the admin they are a permission from EZVIZ. */
function PermitGuide() {
  return (
    <>
      <p>
        Satu langkah lagi, cukup sekali. Ezviz perlu memberi izin agar SatuRT boleh menampilkan kameranya. Izinnya berupa
        dua kode.
      </p>
      <ol className="flex list-decimal flex-col gap-2 pl-5">
        <li>
          Buka{' '}
          <a href="https://isgpopen.ezviz.com/" target="_blank" rel="noreferrer" className="font-semibold text-primary underline">
            situs izin Ezviz
          </a>
          , lebih mudah lewat laptop.
        </li>
        <li>Masuk dengan akun yang sama seperti di aplikasi Ezviz.</li>
        <li>Isi data yang diminta.</li>
        <li>Salin dua kode bernama AppKey dan AppSecret.</li>
      </ol>
      <p className="text-muted">Situsnya berbahasa Inggris. Boleh minta bantuan orang yang terbiasa memakai komputer.</p>
    </>
  );
}

type Step = 'start' | 'field' | 'app' | 'other' | 'permit' | 'keys' | 'manual';
const titles: Partial<Record<Step, string>> = {
  field: 'Siapkan kamera di lapangan',
  permit: 'Sambungkan ke SatuRT',
  keys: 'Tempel dua kode',
};

/** Starts from what the admin can see for themselves, and only then speaks of EZVIZ and its keys. */
export function AddCameraDialog({
  added,
  onClose,
  onSaved,
  onConnected,
}: {
  added: AdminCamera[];
  onClose: () => void;
  onSaved: () => void;
  onConnected: () => void;
}) {
  const { data, failed, reload } = useResource<{ account: EzvizAccount | null }>('/admin/ezviz');
  const toast = useToast();
  const [path, setPath] = useState<Step[]>(['start']);
  const [picked, setPicked] = useState<EzvizCamera>();
  const step = path.at(-1)!;
  const go = (next: Step) => setPath([...path, next]);
  // Once connected there is nothing to ask: the next camera is picked straight from the account.
  const connected = Boolean(data?.account) && step !== 'manual';

  function content() {
    if (step === 'manual') return <ManualForm onSaved={onSaved} />;
    if (failed) {
      return (
        <Button variant="secondary" onClick={reload}>
          Coba lagi
        </Button>
      );
    }
    if (!data) return <ListSkeleton rows={2} />;
    if (connected) {
      return (
        <>
          {picked ? <PickedForm camera={picked} onSaved={onSaved} /> : <Picker added={added} onPick={setPicked} />}
          <Button variant="secondary" onClick={() => (picked ? setPicked(undefined) : go('manual'))}>
            {picked ? 'Kembali' : 'Isi nomor seri atau link sendiri'}
          </Button>
        </>
      );
    }
    if (step === 'start') {
      return (
        <>
          <p className="text-muted">Warga nanti bisa menonton kamera lingkungan dari HP lewat SatuRT.</p>
          <Answers
            question="Sudah ada kamera terpasang di lingkungan?"
            answers={[
              { label: 'Belum ada', hint: 'Kami tunjukkan cara menyiapkannya', onClick: () => go('field') },
              { label: 'Sudah ada', hint: 'Tinggal disambungkan', onClick: () => go('app') },
            ]}
          />
        </>
      );
    }
    if (step === 'app') {
      return (
        <Answers
          question="Kameranya merek apa?"
          answers={[
            { label: 'Ezviz', hint: 'Bisa langsung disambungkan', onClick: () => go('permit') },
            { label: 'Merek lain atau tidak tahu', hint: 'Cek nama aplikasi yang dipakai di HP', onClick: () => go('other') },
          ]}
        />
      );
    }
    if (step === 'other') {
      return (
        <>
          <p>Untuk saat ini SatuRT baru bisa menampilkan kamera Ezviz.</p>
          <p className="text-muted">Kalau tidak yakin mereknya, tanyakan ke orang yang memasang kameranya.</p>
          <Button size="lg" block onClick={() => go('field')}>
            Lihat cara menyiapkan kamera
          </Button>
          <Button variant="secondary" onClick={() => go('manual')}>
            Saya punya link video
          </Button>
        </>
      );
    }
    if (step === 'field') {
      return (
        <>
          <FieldGuide />
          <Button size="lg" block onClick={() => go('app')}>
            Kamera sudah terpasang, lanjutkan
          </Button>
        </>
      );
    }
    if (step === 'permit') {
      return (
        <>
          <PermitGuide />
          <Button size="lg" block onClick={() => go('keys')}>
            Saya sudah punya dua kodenya
          </Button>
        </>
      );
    }
    return (
      <EzvizKeysForm
        account={null}
        onSaved={() => {
          toast.success('Akun Ezviz terhubung.');
          onConnected();
          void reload();
        }}
      />
    );
  }

  return (
    <Dialog open onClose={onClose} title={connected ? 'Tambah kamera' : (titles[step] ?? 'Tambah kamera')}>
      <div className="flex flex-col gap-4">
        {content()}
        {!connected && path.length > 1 && (
          <Button variant="secondary" onClick={() => setPath(path.slice(0, -1))}>
            Kembali
          </Button>
        )}
      </div>
    </Dialog>
  );
}
