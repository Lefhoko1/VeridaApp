import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { newClientId } from '@/core/ids/newClientId';
import { businessScope } from '@/core/query/queryClient';
import { useFeedback } from '@/design-system';
import { useActiveBusiness } from '@/modules/business';

import { useRecordsDependencies } from '../di';

export type Settlement = 'none' | 'full' | 'part';

// SAL-04, PAY-10: money paid or received when a sale or expense is first recorded. It is saved as
// its own payment after the record, never folded into it, so an unpaid sale is never cash (SAL-06).
export function useSettlement(kind: 'sale' | 'expense') {
  const { payments } = useRecordsDependencies();
  const { business } = useActiveBusiness();
  const feedback = useFeedback();
  const [choice, setChoice] = useState<Settlement>('none');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('Cash');
  // One id per form, so saving twice records one payment.
  const [clientId] = useState(newClientId);
  const methods = useQuery({ queryKey: [...businessScope(business.id), 'payment-methods'], queryFn: () => payments.methods(business.id) });
  const value = (total: number) => (choice === 'full' ? total : Number(amount));

  return {
    choice,
    setChoice: (next: string) => setChoice(next as Settlement),
    amount,
    setAmount,
    method,
    setMethod,
    methodOptions: (methods.data ?? ['Cash']).map((name) => ({ value: name, label: name })),
    amountLabel: kind === 'sale' ? 'Amount received now' : 'Amount paid now',
    // Checked before saving so the record is not saved with a payment that would be refused.
    check(total: number): boolean {
      if (choice !== 'part') return true;
      const part = Number(amount);
      if (!Number.isFinite(part) || part <= 0) {
        feedback.error(`Enter the ${kind === 'sale' ? 'amount received' : 'amount paid'}.`);
        return false;
      }
      if (part > total) {
        feedback.error(`That is more than the ${kind === 'sale' ? 'sale total' : 'expense amount'}.`);
        return false;
      }
      return true;
    },
    // On the record's own date. A retry sends the same client id, so it is recorded once.
    async record(target: { saleId?: string; expenseId?: string }, total: number, occurredOn: string) {
      if (choice === 'none' || total <= 0) return;
      await payments.create(business.id, {
        kind: 'payment',
        saleId: target.saleId ?? null,
        expenseId: target.expenseId ?? null,
        refundOf: null,
        classification: null,
        occurredOn,
        amount: value(total),
        method,
        reference: null,
        notes: null,
        receiptPaths: [],
        clientId,
      });
    },
  };
}

export type SettlementViewModel = ReturnType<typeof useSettlement>;
