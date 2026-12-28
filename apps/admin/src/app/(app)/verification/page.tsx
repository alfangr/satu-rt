import { PageHeader } from '../../../components/layout-parts';
import { PaymentQueue } from '../../../components/payment-queue';

export default function VerificationPage() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Verifikasi" description="Cocokkan foto bukti dengan uang yang masuk, lalu setujui atau tolak." />
      <PaymentQueue split />
    </div>
  );
}
