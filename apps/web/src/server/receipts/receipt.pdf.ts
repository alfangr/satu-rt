import { formatPeriod, formatRupiah, type BillKind } from '@satu-rt/shared';
import { PDFDocument, rgb, StandardFonts, degrees } from 'pdf-lib';
import { create as createQr } from 'qrcode';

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
  /** The page that shows this receipt as stored, printed as a QR code. */
  verifyUrl: string;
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
  const height = 408 + receipt.months.length * 20;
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

  // The SatuRT mark in the top corner. SVG paths are drawn downwards from the given point.
  const scale = 0.4;
  const mark = { x: right - 108 * scale, y: height - 24 + 16 * scale, scale };
  page.drawSvgPath('M46 22A44 44 0 1 0 82 22V40A28 28 0 1 1 46 40Z', { ...mark, color: rgb(0.122, 0.369, 0.333) });
  page.drawSvgPath('M56 16H72V96H56Z', { ...mark, color: rgb(0.086, 0.278, 0.251) });
  page.drawSvgPath('M48 26L64 16V30L48 38Z', { ...mark, color: rgb(0.827, 0.906, 0.89) });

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

  // Drawn as squares, so the code stays sharp at any zoom.
  const { modules } = createQr(receipt.verifyUrl, { errorCorrectionLevel: 'M' });
  const side = 60;
  const cell = side / modules.size;
  y -= 24 + side;
  for (let row = 0; row < modules.size; row++) {
    for (let column = 0; column < modules.size; column++) {
      if (!modules.get(row, column)) continue;
      page.drawRectangle({ x: left + column * cell, y: y + side - (row + 1) * cell, width: cell, height: cell, color: rgb(0, 0, 0) });
    }
  }
  const beside = left + side + 12;
  y += side - 14;
  write('Cek keaslian', beside, 11, bold);
  y -= 15;
  write('Scan kode ini, lalu pastikan', beside, 9);
  y -= 13;
  write('alamat yang terbuka adalah', beside, 9);
  y -= 13;
  write(new URL(receipt.verifyUrl).host, beside, 9, bold);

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
