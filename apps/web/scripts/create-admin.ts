/**
 * Creates the first RT and its chair in an empty database. Run once:
 * RT_NAME="RT 05" FEE=75000 ADMIN_NAME="..." ADMIN_PHONE=08... BLOCK=A NUMBER=1 npm run admin:create -w @satu-rt/web
 */
import { houseSchema, phoneSchema, settingsSchema } from '@satu-rt/shared';
import argon2 from 'argon2';
import { randomInt } from 'node:crypto';
import { createAdminClient } from '../src/server/supabase';

const env = (name: string) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Set ${name}.`);
  return value;
};

const phone = phoneSchema.parse(env('ADMIN_PHONE'));
const name = env('ADMIN_NAME');
const house = houseSchema.parse({ block: env('BLOCK'), number: env('NUMBER'), isActive: true });
const settings = settingsSchema.parse({
  rtName: env('RT_NAME'),
  feeAmount: Number(env('FEE')),
  dueDay: Number(process.env.DUE_DAY ?? 10),
  bankName: '',
  bankAccount: '',
  bankHolder: '',
});

const db = createAdminClient();
function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

const existing = check(await db.from('users').select('id').eq('role', 'ADMIN').limit(1));
if (existing?.length) throw new Error('This database already has an admin. Add more from the dashboard.');

const rt = check(await db.from('rts').insert({ name: settings.rtName }).select('id').single());
check(await db.from('settings').insert({ rt_id: rt!.id, fee_amount: settings.feeAmount, due_day: settings.dueDay }));
const created = check(
  await db.from('houses').insert({ rt_id: rt!.id, block: house.block, number: house.number }).select('id').single(),
);
const pin = String(randomInt(0, 1_000_000)).padStart(6, '0');
check(
  await db.from('users').insert({
    rt_id: rt!.id, house_id: created!.id, name, phone, role: 'ADMIN', position: 'CHAIR', pin_hash: await argon2.hash(pin),
  }),
);

console.log(`Admin created. Sign in with ${phone} and initial PIN ${pin}. It must be changed at first sign-in.`);
