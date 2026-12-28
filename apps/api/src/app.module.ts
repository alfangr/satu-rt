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
import { AdminPaymentsController, PaymentsController } from './payments/payments.controller.js';
import { PaymentsRepository } from './payments/payments.repository.js';
import { PaymentsService } from './payments/payments.service.js';
import { AdminCashController, CashController } from './cash/cash.controller.js';
import { CashRepository } from './cash/cash.repository.js';
import { CashService } from './cash/cash.service.js';
import { ReceiptsController } from './receipts/receipts.controller.js';
import { ReceiptsRepository, ReceiptsService } from './receipts/receipts.service.js';
import { StorageService } from './storage.service.js';
import { SupabaseService } from './supabase.service.js';

@Module({
  controllers: [HealthController, AuthController, AdminController, BillsController, AdminBillsController, CronController, PaymentsController, AdminPaymentsController, CashController, AdminCashController, ReceiptsController],
  providers: [
    SupabaseService,
    AuthRepository,
    AuthService,
    SessionService,
    AdminRepository,
    AdminService,
    BillingRepository,
    BillingService,
    StorageService,
    PaymentsRepository,
    PaymentsService,
    CashRepository,
    CashService,
    ReceiptsRepository,
    ReceiptsService,
    // Global and fail-closed: routes are private unless marked @Public().
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}
