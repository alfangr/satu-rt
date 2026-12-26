import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { changePinSchema, loginSchema, type SessionUser } from '@satu-rt/shared';
import type { Request, Response } from 'express';
import { AllowPinChange, CurrentUser, Public } from './access.js';
import type { UserRecord } from './auth.repository.js';
import { AuthService, toSessionUser } from './auth.service.js';
import { AuthError } from './errors.js';
import { SESSION_COOKIE, SESSION_SECONDS, SessionService } from './session.js';

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
});

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SessionUser> {
    const input = loginSchema.safeParse(body);
    if (!input.success) throw new AuthError('INVALID_INPUT');
    const forwarded = request.headers['x-forwarded-for']?.toString().split(',')[0]?.trim();
    const user = await this.auth.login(input.data.phone, input.data.pin, forwarded || request.ip || 'unknown');
    await this.startSession(response, user);
    return toSessionUser(user);
  }

  @AllowPinChange()
  @Get('me')
  me(@CurrentUser() user: UserRecord): SessionUser {
    return toSessionUser(user);
  }

  @AllowPinChange()
  @Post('change-pin')
  @HttpCode(200)
  async changePin(
    @Body() body: unknown,
    @CurrentUser() user: UserRecord,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SessionUser> {
    const input = changePinSchema.safeParse(body);
    if (!input.success) throw new AuthError('INVALID_INPUT');
    const updated = await this.auth.changePin(user, input.data.currentPin, input.data.newPin);
    await this.startSession(response, updated);
    return toSessionUser(updated);
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) response: Response): void {
    response.clearCookie(SESSION_COOKIE, cookieOptions());
  }

  private async startSession(response: Response, user: UserRecord) {
    const token = await this.sessions.sign({ userId: user.id, version: user.sessionVersion });
    response.cookie(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: SESSION_SECONDS * 1000 });
  }
}
