import { z } from 'zod';
import { phoneSchema, pinSchema } from './auth.js';

export const loginSchema = z.object({ phone: phoneSchema, pin: pinSchema });

export const changePinSchema = z
  .object({ currentPin: pinSchema, newPin: pinSchema })
  .refine((value) => value.currentPin !== value.newPin, {
    path: ['newPin'],
    message: 'PIN baru harus berbeda dari PIN lama',
  });

export type Role = 'RESIDENT' | 'ADMIN' | 'SUPERADMIN';
export const positions = ['CHAIR', 'SECRETARY', 'TREASURER', 'OFFICER'] as const;
export type Position = (typeof positions)[number];
export const positionLabels: Record<Position, string> = {
  CHAIR: 'Ketua RT',
  SECRETARY: 'Sekretaris',
  TREASURER: 'Bendahara',
  OFFICER: 'Pengurus',
};

export type SessionUser = {
  id: string;
  name: string;
  role: Role;
  /** Admins only. */
  position: Position | null;
  houseId: string | null;
  house: { block: string; number: string } | null;
  mustChangePin: boolean;
};

/** Error codes returned by the API. The UI translates them. */
export type AuthErrorCode =
  | 'INVALID_INPUT'
  | 'INVALID_CREDENTIALS'
  | 'LOCKED'
  | 'UNAUTHENTICATED'
  | 'PIN_CHANGE_REQUIRED'
  | 'FORBIDDEN';

export type ErrorCode = AuthErrorCode | 'NOT_FOUND' | 'DUPLICATE_HOUSE' | 'DUPLICATE_PHONE' | 'SELF_CHANGE' | 'DUPLICATE_BILL' | 'FUTURE_PERIOD' | 'NO_SETTINGS'
  | 'NO_HOUSE' | 'ALREADY_PROCESSED' | 'AMOUNT_CHANGED' | 'NOTHING_TO_PAY' | 'INVALID_PROOF'
  | 'NOT_CHAIR' | 'RT_ACTIVE' | 'ALREADY_REVERSED' | 'OPENING_EXISTS' | 'FUTURE_DATE' | 'BILL_NOT_DELETABLE' | 'INVALID_ATTACHMENT'
  | 'DUPLICATE_CAMERA' | 'CAMERA_UNAVAILABLE' | 'EZVIZ_REJECTED';
