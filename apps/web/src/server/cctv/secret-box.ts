import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

/**
 * Keeps a stored secret unreadable to anyone who only has the database. The key comes from
 * SESSION_SECRET, so changing that means every RT enters its EZVIZ keys again.
 */
function key(master: string | undefined): Buffer {
  if (!master) throw new Error('SESSION_SECRET is not set');
  return Buffer.from(hkdfSync('sha256', master, 'satu-rt', 'ezviz-app-secret', 32));
}

export function seal(text: string, master: string | undefined): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(master), iv);
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString('base64url')).join('.');
}

/** `null` when it was sealed with another key or changed since. */
export function open(sealed: string, master: string | undefined): string | null {
  const [iv, tag, data] = sealed.split('.').map((part) => Buffer.from(part, 'base64url'));
  if (!iv || !tag || !data || tag.length !== 16) return null;
  const decipher = createDecipheriv('aes-256-gcm', key(master), iv);
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}
