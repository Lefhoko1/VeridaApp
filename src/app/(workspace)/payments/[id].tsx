import { router, useLocalSearchParams } from 'expo-router';

import { PaymentProfileScreen } from '@/modules/records';

export default function PaymentRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <PaymentProfileScreen
      paymentId={id}
      onOpenSale={(sale) => router.push({ pathname: '/sales/[id]', params: { id: sale } })}
      onOpenExpense={(expense) => router.push({ pathname: '/expenses/[id]', params: { id: expense } })}
      onRefund={(payment) =>
        router.push({ pathname: '/payments/new', params: { ...(payment.saleId ? { sale: payment.saleId } : { expense: payment.expenseId ?? '' }), kind: 'refund', refundOf: payment.id } })
      }
    />
  );
}
