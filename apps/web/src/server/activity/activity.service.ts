import type { ActivityFilter, ActivityPage, ActivitySubject } from '@satu-rt/shared';
import type { ActivityRepository, LogRow } from './activity.repository';

export const PAGE_ROWS = 200;
const SHOWN = 5;

/** Rows of one transaction share their time, so they were one action on many things. */
function group(rows: LogRow[]): LogRow[][] {
  const groups = new Map<string, LogRow[]>();
  for (const row of rows) {
    const key = `${row.at} ${row.actor.name} ${row.action} ${row.entity}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups.values()];
}

/** What the log row itself recorded at the time, on top of what is known now. */
function subject({ data, entity }: LogRow, known: ActivitySubject = {}): ActivitySubject {
  const result = { ...known };
  if (typeof data.period === 'string') {
    result.months = [{ period: data.period.slice(0, 7), kind: data.kind === 'EXTRA' ? 'EXTRA' : 'DUES' }];
  }
  if (typeof data.amount === 'number') result.amount = data.amount;
  if (typeof data.feeAmount === 'number') result.amount = data.feeAmount;
  if (typeof data.dueDay === 'number') result.dueDay = data.dueDay;
  if (typeof data.isActive === 'boolean') result.isActive = data.isActive;
  if (typeof data.position === 'string') result.position = data.position;
  if (entity === 'house' && typeof data.block === 'string') result.house = { block: data.block, number: String(data.number) };
  if (typeof data.name === 'string') result.name = data.name;
  return result;
}

export class ActivityService {
  constructor(private readonly repository: ActivityRepository) {}

  async page(rtId: string, filter: ActivityFilter, before?: string): Promise<ActivityPage> {
    const rows = await this.repository.list(rtId, filter, before, PAGE_ROWS);
    let groups = group(rows);
    const full = rows.length === PAGE_ROWS;
    // The last group of a full page may continue on the next one, so it starts that page instead.
    if (full && groups.length > 1) groups = groups.slice(0, -1);
    const known = await this.repository.describe(rtId, groups.flatMap((items) => items.slice(0, SHOWN)));
    return {
      entries: groups.map((items) => {
        const first = items[0]!;
        return {
          id: first.id,
          at: first.at,
          actor: first.actor,
          action: first.action,
          entity: first.entity,
          count: items.length,
          subjects: items.slice(0, SHOWN).map((row) => subject(row, known.get(row.entityId))),
        };
      }),
      next: full ? groups.at(-1)![0]!.at : null,
    };
  }
}
