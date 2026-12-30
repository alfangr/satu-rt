/** Sample data for trial use. All names and phone numbers are made up. */
import { addMonths, currentPeriod, dueDateFor } from '@satu-rt/shared';
import argon2 from 'argon2';
import { createAdminClient } from '../src/server/supabase';

const url = process.env.SUPABASE_URL ?? '';
const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(url);
if (url && !isLocal && process.env.ALLOW_REMOTE_SEED !== 'true') {
  throw new Error('The seed uses a sample PIN. For a trial project, run it with ALLOW_REMOTE_SEED=true.');
}

const db = createAdminClient();

const FEE = 75_000;
const DUE_DAY = 10;
const houses = [
  { block: 'A', number: '1', name: 'Sample Admin', phone: '6281200000001', role: 'ADMIN' },
  { block: 'A', number: '2', name: 'Sample Resident One', phone: '6281200000002', role: 'RESIDENT' },
  { block: 'B', number: '1', name: 'Sample Resident Two', phone: '6281200000003', role: 'RESIDENT' },
] as const;

function check(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

const pinHash = await argon2.hash('123456');

const existing = await db.from('rts').select('id').eq('name', 'Sample RT').limit(1);
check(existing.error);
let rtId = existing.data?.[0]?.id;
if (!rtId) {
  const created = await db.from('rts').insert({ name: 'Sample RT' }).select('id').single();
  if (created.error) throw new Error(created.error.message);
  rtId = created.data.id;
}

check(
  (await db.from('settings').upsert(
    { rt_id: rtId, fee_amount: FEE, due_day: DUE_DAY },
    { onConflict: 'rt_id', ignoreDuplicates: true },
  )).error,
);

for (const { block, number, name, phone, role } of houses) {
  check(
    (await db.from('houses').upsert({ rt_id: rtId, block, number }, { onConflict: 'rt_id,block,number', ignoreDuplicates: true }))
      .error,
  );
  const house = await db.from('houses').select('id').eq('rt_id', rtId).eq('block', block).eq('number', number).single();
  if (house.error) throw new Error(house.error.message);

  check(
    (await db.from('users').upsert(
      { rt_id: rtId, house_id: house.data.id, name, phone, role, position: role === 'ADMIN' ? 'CHAIR' : null, pin_hash: pinHash },
      { onConflict: 'phone', ignoreDuplicates: true },
    )).error,
  );

  const bills = [-1, 0].map((offset) => {
    const period = addMonths(currentPeriod(), offset);
    return {
      house_id: house.data.id,
      period: `${period}-01`,
      amount: FEE,
      due_date: dueDateFor(period, DUE_DAY),
    };
  });
  check((await db.from('bills').upsert(bills, { onConflict: 'house_id,period,kind', ignoreDuplicates: true })).error);
}

console.log(`Sample data ready: ${houses.length} houses.`);
