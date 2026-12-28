import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

/** Secret-key client. It bypasses RLS, so use it only in server code. */
export function createAdminClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are not set');
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export class Supabase {
  readonly db = createAdminClient();
}
