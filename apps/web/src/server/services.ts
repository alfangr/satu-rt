import { AdminRepository } from './admin/admin.repository';
import { AdminService } from './admin/admin.service';
import { AuthRepository } from './auth/auth.repository';
import { AuthService } from './auth/auth.service';
import { SessionService } from './auth/session';
import { BillingRepository } from './billing/billing.repository';
import { BillingService } from './billing/billing.service';
import { CashRepository } from './cash/cash.repository';
import { CctvRepository } from './cctv/cctv.repository';
import { CctvService } from './cctv/cctv.service';
import { CashService } from './cash/cash.service';
import { PaymentsRepository } from './payments/payments.repository';
import { PaymentsService } from './payments/payments.service';
import { ActivityRepository } from './activity/activity.repository';
import { ActivityService } from './activity/activity.service';
import { ReceiptsRepository, ReceiptsService } from './receipts/receipts.service';
import { StorageService } from './storage.service';
import { SuperadminRepository } from './superadmin/superadmin.repository';
import { Supabase } from './supabase';

function create() {
  const supabase = new Supabase();
  const storage = new StorageService(supabase);
  const users = new AuthRepository(supabase);
  const adminRepository = new AdminRepository(supabase);
  const billingRepository = new BillingRepository(supabase);
  const paymentsRepository = new PaymentsRepository(supabase);
  const cameras = new CctvRepository(supabase);
  return {
    sessions: new SessionService(),
    storage,
    users,
    auth: new AuthService(users),
    adminRepository,
    superadminRepository: new SuperadminRepository(supabase),
    admin: new AdminService(adminRepository),
    billingRepository,
    billing: new BillingService(billingRepository),
    paymentsRepository,
    payments: new PaymentsService(paymentsRepository, storage),
    cash: new CashService(new CashRepository(supabase), storage),
    cameras,
    cctv: new CctvService(cameras),
    activity: new ActivityService(new ActivityRepository(supabase)),
    receipts: new ReceiptsService(new ReceiptsRepository(supabase)),
  };
}

let instance: ReturnType<typeof create> | undefined;

/** Created on first use, so building the app needs no secrets. */
export const services = () => (instance ??= create());
