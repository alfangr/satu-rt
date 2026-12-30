import { formatPeriod, formatRupiah, type BillKind } from '@satu-rt/shared';
import { PDFDocument, rgb, StandardFonts, degrees } from 'pdf-lib';

export type Receipt = {
  number: string;
  issuedAt: string;
  voided: boolean;
  rtName: string;
  house: string;
  method: string;
  recordedBy: string;
  total: number;
  months: { kind: BillKind; period: string; amount: number }[];
};

const methods: Record<string, string> = { QRIS: 'QRIS', TRANSFER: 'Transfer bank', CASH: 'Tunai' };
const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' });

/** The standard PDF fonts cover Latin-1 only; anything else would make drawing fail. */
const printable = (text: string) => text.replace(/\s/g, ' ').replace(/[^\x20-\x7e\xa0-\xff]/g, '?');

/** A small slip, easy to read on a phone. The text is Indonesian because residents read it. */
export async function renderReceipt(receipt: Receipt): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.setTitle(`Kuitansi ${receipt.number}`);
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const width = 360;
  const height = 330 + receipt.months.length * 20;
  const page = document.addPage([width, height]);
  const left = 28;
  const right = width - left;
  let y = height - 44;

  const write = (text: string, x: number, size = 11, font = regular) =>
    page.drawText(printable(text), { x, y, size, font, color: rgb(0.12, 0.11, 0.1) });
  const writeRight = (text: string, size = 11, font = regular) =>
    write(text, right - font.widthOfTextAtSize(printable(text), size), size, font);
  const rule = () =>
    page.drawLine({ start: { x: left, y }, end: { x: right, y }, thickness: 0.7, color: rgb(0.6, 0.58, 0.54) });
  const row = (label: string, value: string) => {
    write(label, left);
    writeRight(value);
    y -= 20;
  };

  write('Kuitansi iuran', left, 18, bold);
  y -= 20;
  write(receipt.rtName, left, 12);
  y -= 22;
  rule();
  y -= 22;
  row('Nomor', receipt.number);
  row('Tanggal', date.format(new Date(receipt.issuedAt)));
  row('Rumah', receipt.house);
  row('Cara bayar', methods[receipt.method] ?? receipt.method);
  row('Dicatat oleh', receipt.recordedBy.slice(0, 32));
  y -= 4;
  rule();
  y -= 22;
  for (const month of receipt.months) row(`${month.kind === 'EXTRA' ? 'Tambahan iuran' : 'Iuran'} ${formatPeriod(month.period)}`, formatRupiah(month.amount));
  y -= 2;
  rule();
  y -= 26;
  write('Total', left, 13, bold);
  writeRight(formatRupiah(receipt.total), 16, bold);

  if (receipt.voided) {
    page.drawText('DIBATALKAN', {
      x: 52,
      y: height / 2 - 60,
      size: 42,
      font: bold,
      color: rgb(0.66, 0.15, 0.11),
      opacity: 0.35,
      rotate: degrees(30),
    });
  }
  return document.save();
}
