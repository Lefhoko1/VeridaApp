import { useLocalSearchParams } from 'expo-router';

import { goBack } from '@/composition/navigation';
import { ExpenseFormScreen } from '@/modules/records';

// Parameters come from Ask Verida, or supplier from a supplier's page. The user reviews them in the form before saving.
export default function NewExpenseRoute() {
  const { description, category, amount, quantity, unit, occurredOn, supplier } = useLocalSearchParams<Record<string, string>>();
  const prefill = {
    ...(description ? { description } : {}),
    ...(category ? { category } : {}),
    ...(amount ? { amount } : {}),
    ...(quantity ? { quantity } : {}),
    ...(unit ? { unit } : {}),
    ...(occurredOn ? { occurredOn } : {}),
    ...(supplier ? { supplier } : {}),
  };
  return <ExpenseFormScreen prefill={prefill} onDone={goBack} />;
}
