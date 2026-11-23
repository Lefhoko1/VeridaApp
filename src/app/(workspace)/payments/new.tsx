import { router, useLocalSearchParams } from 'expo-router';

import { PaymentFormScreen } from '@/modules/records';

// sale or expense: against that record. kind=refund: a refund, optionally of payment refundOf.
// standalone=1: money that is not for a sale or expense, such as a loan.
export default function NewPaymentRoute() {
  const { sale, expense, kind, refundOf, standalone } = useLocalSearchParams<{ sale?: string; expense?: string; kind?: string; refundOf?: string; standalone?: string }>();
  return (
    <PaymentFormScreen
      saleId={sale}
      expenseId={expense}
      kind={kind === 'refund' ? 'refund' : 'payment'}
      refundOf={refundOf}
      standalone={standalone === '1'}
      onDone={() => router.back()}
    />
  );
}
