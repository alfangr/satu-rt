import type { AuthErrorCode } from '@satu-rt/shared';
import { AppError } from '../database.error';
import { HttpStatus } from '../http-status';

const statuses: Record<AuthErrorCode, HttpStatus> = {
  INVALID_INPUT: HttpStatus.BAD_REQUEST,
  INVALID_CREDENTIALS: HttpStatus.UNAUTHORIZED,
  LOCKED: HttpStatus.TOO_MANY_REQUESTS,
  UNAUTHENTICATED: HttpStatus.UNAUTHORIZED,
  PIN_CHANGE_REQUIRED: HttpStatus.FORBIDDEN,
  FORBIDDEN: HttpStatus.FORBIDDEN,
};

export class AuthError extends AppError {
  constructor(code: AuthErrorCode) {
    super(code, statuses[code]);
  }
}
