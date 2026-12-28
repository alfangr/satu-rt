import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AdminController } from './admin/admin.controller.js';
import { AdminRepository } from './admin/admin.repository.js';
import { AdminService } from './admin/admin.service.js';
import { AuthController } from './auth/auth.controller.js';
import { AuthGuard } from './auth/auth.guard.js';
import { AuthRepository } from './auth/auth.repository.js';
import { AuthService } from './auth/auth.service.js';
import { SessionService } from './auth/session.js';
import { AdminBillsController, BillsController, CronController } from './billing/billing.controller.js';
import { BillingRepository } from './billing/billing.repository.js';
import { BillingService } from './billing/billing.service.js';
import { HealthController } from './health.controller.js';
import { SupabaseService } from './supabase.service.js';

@Module({
  controllers: [HealthController, AuthController, AdminController, BillsController, AdminBillsController, CronController],
  providers: [
    SupabaseService,
    AuthRepository,
    AuthService,
    SessionService,
    AdminRepository,
    AdminService,
    BillingRepository,
    BillingService,
    // Global and fail-closed: routes are private unless marked @Public().
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}
