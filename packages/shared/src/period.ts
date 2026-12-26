/** Billing periods are written "YYYY-MM". All calculations use Asia/Jakarta. */
export type Period = string;

const jakartaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Today's date in Jakarta, "YYYY-MM-DD". */
export function jakartaToday(now: Date = new Date()): string {
  return jakartaDate.format(now);
}

export function currentPeriod(now: Date = new Date()): Period {
  return jakartaToday(now).slice(0, 7);
}

export function addMonths(period: Period, count: number): Period {
  const [year, month] = period.split('-').map(Number) as [number, number];
  const index = year * 12 + (month - 1) + count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** Due date "YYYY-MM-DD". dueDay is limited to 1 through 28. */
export function dueDateFor(period: Period, dueDay: number): string {
  return `${period}-${String(dueDay).padStart(2, '0')}`;
}

/** Overdue only after the due date has passed, not on the day itself. */
export function isOverdue(dueDate: string, now: Date = new Date()): boolean {
  return jakartaToday(now) > dueDate;
}
