import { HttpStatus } from './http-status';
import type { ErrorCode } from '@satu-rt/shared';

export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: HttpStatus,
  ) {
    super(code);
  }
}

type DbError = { code?: string; message: string };

/** Returns the data, or turns known database errors into API errors. */
export function unwrap<T>(result: { data: T; error: DbError | null }): T {
  const { error } = result;
  if (!error) return result.data;
  if (error.code === '23505' && error.message.includes('houses_block_number')) {
    throw new AppError('DUPLICATE_HOUSE', HttpStatus.CONFLICT);
  }
  if (error.code === '23505' && error.message.includes('users_phone')) {
    throw new AppError('DUPLICATE_PHONE', HttpStatus.CONFLICT);
  }
  if (error.code === '23505' && error.message.includes('bills_house_id_period')) {
    throw new AppError('DUPLICATE_BILL', HttpStatus.CONFLICT);
  }
  if (error.code === '23505' && error.message.includes('cameras_serial')) {
    throw new AppError('DUPLICATE_CAMERA', HttpStatus.CONFLICT);
  }
  if (error.message.includes('RT_ACTIVE')) throw new AppError('RT_ACTIVE', HttpStatus.CONFLICT);
  if (error.message.includes('NOT_CHAIR')) throw new AppError('NOT_CHAIR', HttpStatus.FORBIDDEN);
  if (error.message.includes('FORBIDDEN')) throw new AppError('FORBIDDEN', HttpStatus.FORBIDDEN);
  if (error.message.includes('SELF_CHANGE')) throw new AppError('SELF_CHANGE', HttpStatus.CONFLICT);
  if (error.message.includes('INVALID_INPUT')) throw new AppError('INVALID_INPUT', HttpStatus.BAD_REQUEST);
  if (error.message.includes('NO_SETTINGS')) throw new AppError('NO_SETTINGS', HttpStatus.CONFLICT);
  for (const code of ['ALREADY_PROCESSED', 'AMOUNT_CHANGED', 'NOTHING_TO_PAY', 'ALREADY_REVERSED', 'OPENING_EXISTS', 'FUTURE_DATE', 'BILL_NOT_DELETABLE'] as const) {
    if (error.message.includes(code)) throw new AppError(code, HttpStatus.CONFLICT);
  }
  if (error.code === '23505' && error.message.includes('payments_proof_path')) {
    throw new AppError('INVALID_PROOF', HttpStatus.BAD_REQUEST);
  }
  if (error.message.includes('NOT_FOUND')) throw new AppError('NOT_FOUND', HttpStatus.NOT_FOUND);
  throw new Error(error.message);
}
