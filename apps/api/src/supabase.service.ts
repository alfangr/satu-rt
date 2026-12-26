import { Injectable } from '@nestjs/common';
import { createAdminClient } from './supabase.js';

@Injectable()
export class SupabaseService {
  readonly db = createAdminClient();
}
