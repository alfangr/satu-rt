import { z } from 'zod';
import { rupiahSchema } from './money.js';
import { isOverdue } from './period.js';

export const periodSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Pilih bulan');

export const billKinds = ['DUES', 'EXTRA'] as const;
/** DUES is the monthly fee. EXTRA is charged on top, for example when the fee goes up after billing. */
export type BillKind = (typeof billKinds)[number];

/** One bill for each chosen house in each chosen month. */
export const newBillsSchema = z.object({
  houseIds: z.array(z.uuid()).min(1, 'Pilih rumah').max(1000),
  kind: z.enum(billKinds),
  periods: z.array(periodSchema).min(1, 'Pilih bulan').max(60),
  amount: rupiahSchema.catch(0).pipe(z.number().positive('Isi nominal dalam rupiah')),
});

export type NewBillsInput = z.infer<typeof newBillsSchema>;
export type BillStatus = 'UNPAID' | 'PENDING' | 'PAID';
export type Bill = { id: string; kind: BillKind; period: string; amount: number; dueDate: string; status: BillStatus };
export type AdminBill = Bill & { house: { id: string; block: string; number: string } };

/** OVERDUE is not stored: it is an unpaid bill whose due date has passed. */
export function displayStatus(bill: Pick<Bill, 'status' | 'dueDate'>, now: Date = new Date()) {
  return bill.status === 'UNPAID' && isOverdue(bill.dueDate, now) ? ('OVERDUE' as const) : bill.status;
}

const monthName = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** "2026-11" becomes "November 2026". Shown to users. */
export function formatPeriod(period: string): string {
  return monthName.format(new Date(`${period}-01T00:00:00Z`));
}

/** How a bill is named to users. */
export function billTitle({ period, kind }: { period: string; kind: BillKind }): string {
  return kind === 'EXTRA' ? `Tambahan ${formatPeriod(period)}` : formatPeriod(period);
}

/** A month with an extra charge is still one month. */
export const monthCount = (bills: { period: string }[]) => new Set(bills.map((bill) => bill.period)).size;
