/**
 * Creates the owner of the service, who registers RTs in the app. Run once:
 * NAME="..." PHONE=08... npm run superadmin:create -w @satu-rt/web
 * The phone number must not belong to any RT account.
 */
import { phoneSchema } from '@satu-rt/shared';
import { createPin } from '../src/server/pin';
import { createAdminClient } from '../src/server/supabase';

const env = (name: string) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Set ${name}.`);
  return value;
};

const name = env('NAME');
const phone = phoneSchema.parse(env('PHONE'));
const db = createAdminClient();

const existing = await db.from('users').select('id').eq('role', 'SUPERADMIN').limit(1);
if (existing.error) throw new Error(existing.error.message);
if (existing.data.length) throw new Error('This database already has a superadmin.');

const { pin, pinHash } = await createPin();
const { error } = await db.from('users').insert({ name, phone, role: 'SUPERADMIN', pin_hash: pinHash });
if (error) {
  throw new Error(error.code === '23505' ? 'This phone number already has an account. Use another one.' : error.message);
}

console.log(`Superadmin created. Sign in at /admin/login with ${phone} and initial PIN ${pin}. It must be changed at first sign-in.`);
