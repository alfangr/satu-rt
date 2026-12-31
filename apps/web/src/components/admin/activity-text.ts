import { billTitle, categoryLabel, formatRupiah, type ActivityEntry, type ActivitySubject } from '@satu-rt/shared';

const house = (value: ActivitySubject['house']) => (value ? `Blok ${value.block} No. ${value.number}` : '');
const months = (subject: ActivitySubject) => subject.months?.map(billTitle).join(', ') ?? '';
const money = (amount: number | undefined) => (amount === undefined ? '' : formatRupiah(amount));
const methods = { QRIS: 'QRIS', TRANSFER: 'Transfer', CASH: 'Tunai' };
const positions: Record<string, string> = { CHAIR: 'Ketua RT', SECRETARY: 'Sekretaris', TREASURER: 'Bendahara', OFFICER: 'Pengurus' };
const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(', ');

/** The sentence for an entry, without the name of who did it. */
export function activityTitle({ action, entity, count, subjects }: ActivityEntry): string {
  const [first = {}] = subjects;
  const many = count > 1 ? `${count} ` : '';
  switch (`${entity} ${action}`) {
    case 'payment APPROVE':
      return first.method === 'CASH' ? 'Mencatat pembayaran tunai' : 'Menyetujui pembayaran';
    case 'payment REJECT':
      return 'Menolak pembayaran';
    case 'ledger_entry CREATE':
      return first.ledger?.type === 'OPENING' ? 'Mengisi saldo awal' : first.ledger?.type === 'EXPENSE' ? 'Mencatat uang keluar' : 'Mencatat uang masuk';
    case 'ledger_entry REVERSE':
      return 'Membatalkan catatan kas';
    case 'bill CREATE':
      return `Menambah ${many}tagihan`;
    case 'bill DELETE':
      return `Menghapus ${many}tagihan`;
    case 'house CREATE':
      return `Menambah ${many}rumah`;
    case 'house UPDATE':
      return 'Mengubah data rumah';
    case 'user CREATE':
      return 'Menambah akun';
    case 'user UPDATE':
      return 'Mengubah akun';
    case 'user IMPORT':
      return `Mengimpor ${many}warga`;
    case 'user RESET_PIN':
      return 'Mengatur ulang PIN';
    case 'user LOGIN':
      return 'Masuk';
    case 'user CHANGE_PIN':
      return 'Mengganti PIN';
    case 'settings UPDATE':
      return 'Mengubah pengaturan iuran';
    case 'settings UPDATE_QRIS':
      return 'Mengganti gambar QRIS';
    case 'settings UPDATE_EZVIZ':
      return 'Menghubungkan akun Ezviz';
    case 'settings DELETE_EZVIZ':
      return 'Memutus akun Ezviz';
    case 'camera CREATE':
      return 'Menambah kamera';
    case 'camera DELETE':
      return 'Menghapus kamera';
    case 'rt CREATE':
      return 'Mendaftarkan RT';
    case 'rt UPDATE':
      return first.isActive === false ? 'Menonaktifkan RT' : 'Mengaktifkan RT';
    default:
      return 'Mengubah data';
  }
}

/** The lines under the sentence: what it was done to. */
export function activityDetails({ action, entity, count, subjects }: ActivityEntry): string[] {
  if (action === 'LOGIN' || action === 'CHANGE_PIN') return [];
  const lines = subjects.map((subject) => {
    if (entity === 'payment') {
      return join(house(subject.house), months(subject), money(subject.amount), subject.method && methods[subject.method]);
    }
    if (entity === 'ledger_entry') {
      return join(subject.ledger && categoryLabel(subject.ledger.category), subject.ledger?.description, money(subject.amount));
    }
    if (entity === 'bill') return join(house(subject.house), months(subject), money(subject.amount));
    if (entity === 'settings') {
      return join(subject.amount !== undefined ? `Iuran ${money(subject.amount)}` : '', subject.dueDay ? `jatuh tempo tanggal ${subject.dueDay}` : '');
    }
    return join(
      subject.name,
      house(subject.house),
      subject.position && positions[subject.position],
      subject.isActive === false ? 'dinonaktifkan' : undefined,
    );
  });
  const reason = action === 'REJECT' || action === 'REVERSE' ? subjects[0]?.reason : undefined;
  if (reason) lines.push(`Alasan: ${reason}`);
  if (count > subjects.length) lines.push(`dan ${count - subjects.length} lainnya`);
  return lines.filter(Boolean);
}
