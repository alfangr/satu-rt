import { z } from 'zod';
import type { BillKind } from './billing.js';

export const activityFilters = ['all', 'payments', 'cash', 'bills', 'people', 'settings', 'login'] as const;
export type ActivityFilter = (typeof activityFilters)[number];

export const activityQuerySchema = z.object({
  filter: z.enum(activityFilters).catch('all'),
  /** Entries older than this moment, for the next page. */
  before: z.iso.datetime({ offset: true }).optional(),
});

/** What one entry was done to. Only the fields that fit its entity are set. */
export type ActivitySubject = {
  house?: { block: string; number: string };
  name?: string;
  amount?: number;
  /** Payments: how it was paid and which months. */
  method?: 'QRIS' | 'TRANSFER' | 'CASH';
  months?: { period: string; kind: BillKind }[];
  /** Why a payment was rejected or a cash entry cancelled. */
  reason?: string;
  /** Cash entries. */
  ledger?: { type: 'INCOME' | 'EXPENSE' | 'OPENING'; category: string; description: string };
  /** Settings. */
  dueDay?: number;
  /** Houses, accounts and RTs. */
  isActive?: boolean;
  position?: string;
};

export type ActivityEntry = {
  id: string;
  at: string;
  actor: { name: string; role: 'ADMIN' | 'RESIDENT' | 'SUPERADMIN' };
  action: string;
  entity: string;
  /** More than one when a single action changed many things at once. */
  count: number;
  /** The first few of them. */
  subjects: ActivitySubject[];
};

export type ActivityPage = { entries: ActivityEntry[]; next: string | null };
