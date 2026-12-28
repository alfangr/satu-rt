import { Injectable } from '@nestjs/common';
import { SupabaseService } from './supabase.service.js';

export type Bucket = 'proofs' | 'assets' | 'attachments';

/** Buckets are private: files are only reachable through short-lived signed URLs. */
@Injectable()
export class StorageService {
  constructor(private readonly supabase: SupabaseService) {}

  async uploadUrl(bucket: Bucket, path: string): Promise<string> {
    const { data, error } = await this.supabase.db.storage.from(bucket).createSignedUploadUrl(path);
    if (error) throw new Error(error.message);
    return data.signedUrl;
  }

  async readUrl(bucket: Bucket, path: string, seconds: number): Promise<string | null> {
    const { data } = await this.supabase.db.storage.from(bucket).createSignedUrl(path, seconds);
    return data?.signedUrl ?? null;
  }

  /** Null when the object does not exist. */
  async info(bucket: Bucket, path: string): Promise<{ size: number; contentType: string } | null> {
    const { data, error } = await this.supabase.db.storage.from(bucket).info(path);
    if (error || !data) return null;
    return { size: data.size ?? 0, contentType: data.contentType ?? '' };
  }
}
