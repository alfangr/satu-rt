'use client';

/** Development-only gallery of every component and state. All values are sample data. */
import { useState } from 'react';
import {
  Button, ConfirmDialog, Drawer, EmptyState, ErrorState, Input, List, ListItem, ListSkeleton, Money,
  OfflineBanner, PinInput, Sheet, StatusBadge, SuccessState, UiProvider, useToast,
} from './index';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Gallery() {
  const toast = useToast();
  const [pin, setPin] = useState('123');
  const [months, setMonths] = useState(1);
  const [rows, setRows] = useState(['A-2', 'B-1']);
  const [open, setOpen] = useState<'dialog' | 'sheet' | 'drawer' | null>(null);
  const close = () => setOpen(null);

  return (
    <div className="flex flex-col gap-8">
      <Section title="Tombol">
        <Button size="lg" block>Bayar iuran</Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary">Batal</Button>
          <Button variant="danger">Tolak</Button>
          <Button variant="ghost">Lihat kuitansi</Button>
          <Button loading>Mengirim</Button>
          <Button disabled>Kirim bukti</Button>
        </div>
      </Section>

      <Section title="Isian">
        <Input label="Nomor HP" inputMode="tel" hint="Contoh 0812 0000 0000" />
        <Input label="Nama" error="Nama wajib diisi" />
        <PinInput label="PIN" value={pin} onChange={setPin} />
      </Section>

      <Section title="Nominal dan status">
        <Money amount={months * 75000} animated className="text-3xl font-bold" />
        <Button variant="secondary" onClick={() => setMonths((value) => (value % 3) + 1)}>Ubah jumlah bulan</Button>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status="PAID" />
          <StatusBadge status="PENDING" />
          <StatusBadge status="OVERDUE" />
          <StatusBadge status="UNPAID" />
        </div>
      </Section>

      <Section title="Daftar">
        <List label="Antrean verifikasi">
          {rows.map((house) => (
            <ListItem
              key={house}
              title={`Rumah ${house}`}
              description="1 bulan"
              trailing={<Money amount={75000} />}
              onClick={() => {
                setRows((current) => current.filter((item) => item !== house));
                toast.success(`Pembayaran ${house} disetujui`);
              }}
            />
          ))}
        </List>
      </Section>

      <Section title="Lapisan">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setOpen('dialog')}>Buka dialog</Button>
          <Button variant="secondary" onClick={() => setOpen('sheet')}>Buka lembar bawah</Button>
          <Button variant="secondary" onClick={() => setOpen('drawer')}>Buka menu</Button>
          <Button variant="secondary" onClick={() => toast.error('Bukti gagal dikirim')}>Toast gagal</Button>
        </div>
        <ConfirmDialog open={open === 'dialog'} onClose={close} title="Setujui pembayaran?" confirmLabel="Setujui" onConfirm={close}>
          <p>Rumah A-2, 1 bulan, <Money amount={75000} />.</p>
        </ConfirmDialog>
        <Sheet open={open === 'sheet'} onClose={close} title="Pilih cara bayar">
          <Button block>QRIS</Button>
          <Button block variant="secondary">Transfer</Button>
        </Sheet>
        <Drawer open={open === 'drawer'} onClose={close} title="Menu">
          {['Ringkasan', 'Warga', 'Tagihan', 'Verifikasi', 'Kas', 'Pengaturan'].map((item) => (
            <Button key={item} variant="ghost" className="justify-start" onClick={close}>{item}</Button>
          ))}
        </Drawer>
      </Section>

      <Section title="Memuat"><ListSkeleton rows={2} /></Section>
      <Section title="Kosong">
        <EmptyState title="Belum ada tagihan" description="Tagihan baru terbit tiap tanggal 1." action={<Button variant="secondary">Lihat kas</Button>} />
      </Section>
      <Section title="Gagal"><ErrorState onRetry={() => toast.success('Mencoba lagi')} /></Section>
      <Section title="Offline"><OfflineBanner /></Section>
      <Section title="Berhasil">
        <SuccessState title="Bukti terkirim"><p className="text-muted">Menunggu verifikasi pengurus.</p></SuccessState>
      </Section>
    </div>
  );
}

export function Preview() {
  return (
    <UiProvider>
      <Gallery />
    </UiProvider>
  );
}
