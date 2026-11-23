import { router, useLocalSearchParams } from 'expo-router';

import { ExpenseProfileScreen } from '@/modules/records';

export default function ExpenseProfileRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ExpenseProfileScreen
      expenseId={id}
      onEdit={() => router.push({ pathname: '/expenses/[id]/edit', params: { id } })}
      onRecordPayment={() => router.push({ pathname: '/payments/new', params: { expense: id } })}
      onRefund={() => router.push({ pathname: '/payments/new', params: { expense: id, kind: 'refund' } })}
      onOpenPayment={(payment) => router.push({ pathname: '/payments/[id]', params: { id: payment } })}
    />
  );
}
