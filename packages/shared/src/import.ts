import { z } from 'zod';
import { houseSchema, residentSchema } from './admin.js';
import { phoneSchema } from './auth.js';

export const MAX_IMPORT_ROWS = 200;
/** The header row of the template, in this order. */
export const importColumns = ['Blok', 'Nomor', 'Nama', 'Nomor HP'] as const;

/** Rows that show how to fill the template. Left in place, they are not imported. */
export const importExamples = [
  ['A', '1', 'Contoh Budi Santoso', '081234567801'],
  ['A', '1', 'Contoh Siti Aminah', '081234567802'],
  ['B', '12', 'Contoh Andi Wijaya', '081234567803'],
];

const importRowSchema = z.object({
  block: houseSchema.shape.block,
  number: houseSchema.shape.number,
  name: residentSchema.shape.name,
  phone: phoneSchema,
});

export const importSchema = z.object({ rows: z.array(importRowSchema).min(1).max(MAX_IMPORT_ROWS) });

export type ImportRow = z.infer<typeof importRowSchema>;
export type ImportResult = { added: (ImportRow & { initialPin: string })[]; skipped: ImportRow[] };
export type SheetError = { row?: number; message: string };

const text = (cell: unknown) => (cell === null || cell === undefined ? '' : String(cell).trim());

/** Reads a sheet as rows of cells. Row numbers in errors are the ones the spreadsheet shows. */
export function parseResidentSheet(sheet: unknown[][]): { rows: ImportRow[]; errors: SheetError[] } {
  const [header = [], ...lines] = sheet;
  if (!importColumns.every((column, index) => text(header[index]).toLowerCase() === column.toLowerCase())) {
    return { rows: [], errors: [{ message: `Baris pertama harus: ${importColumns.join(', ')}. Pakai template.` }] };
  }
  const rows: ImportRow[] = [];
  const errors: SheetError[] = [];
  const phones = new Map<string, number>();
  lines.forEach((line, index) => {
    const row = index + 2;
    const [block, number, name, typed] = [0, 1, 2, 3].map((column) => text(line[column]));
    if (![block, number, name, typed].some(Boolean)) return;
    // A spreadsheet drops the leading zero of a number typed into a cell.
    const phone = typed!.startsWith('8') ? `0${typed}` : typed;
    if (importExamples.some(([, , exampleName, examplePhone]) => name === exampleName && phone === examplePhone)) return;
    const result = importRowSchema.safeParse({ block, number, name, phone });
    if (!result.success) return void errors.push({ row, message: result.error.issues[0]!.message });
    const first = phones.get(result.data.phone);
    if (first) return void errors.push({ row, message: `Nomor HP sama dengan baris ${first}` });
    phones.set(result.data.phone, row);
    rows.push(result.data);
  });
  if (rows.length + errors.length === 0) errors.push({ message: 'File tidak berisi data warga.' });
  if (rows.length > MAX_IMPORT_ROWS) errors.push({ message: `Maksimal ${MAX_IMPORT_ROWS} warga per file.` });
  return { rows, errors };
}
