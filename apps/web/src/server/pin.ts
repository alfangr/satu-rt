import argon2 from 'argon2';
import { randomInt } from 'node:crypto';

/** Random initial PIN, shown once to whoever hands it over. */
export async function createPin() {
  const pin = randomInt(0, 1_000_000).toString().padStart(6, '0');
  return { pin, pinHash: await argon2.hash(pin) };
}
