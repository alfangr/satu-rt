import { Supabase } from './supabase';

export type Bucket = 'proofs' | 'assets' | 'attachments';

/** Buckets are private: files are only reachable through short-lived signed URLs. */
export class StorageService {
  constructor(private readonly supabase: Supabase) {}

  async uploadUrl(bucket: Bucket, path: string): Promise<string> {
    const { data, error } = await this.supabase.db.storage.from(bucket).createSignedUploadUrl(path);
    if (error) throw new Error(error.message);
    return data.signedUrl;
  }

  async readUrl(bucket: Bucket, path: string, seconds: number): Promise<string | null> {
    const { data } = await this.supabase.db.storage.from(bucket).createSignedUrl(path, seconds);
    return data?.signedUrl ?? null;
  }

  /** A file that stays behind is only unused space, so a failure is logged and not thrown. */
  async remove(bucket: Bucket, paths: string[]): Promise<void> {
    if (paths.length === 0) return;
    const { error } = await this.supabase.db.storage.from(bucket).remove(paths);
    if (error) console.error(`Could not remove ${paths.length} files from ${bucket}: ${error.message}`);
  }

  /** Null when the object does not exist. */
  async info(bucket: Bucket, path: string): Promise<{ size: number; contentType: string } | null> {
    const { data, error } = await this.supabase.db.storage.from(bucket).info(path);
    if (error || !data) return null;
    return { size: data.size ?? 0, contentType: data.contentType ?? '' };
  }
}
