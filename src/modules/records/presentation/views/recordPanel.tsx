import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { formatDate, formatQuantity } from '@/core/format/format';
import { Button, LabelValue, SidePanel, StatusPill, palette, spacing, supporting } from '@/design-system';

import { CERTAINTY_OPTIONS } from '../../domain/validation';
import type { FeedRow } from '../viewmodels/useAllRecordsViewModel';
import { useExpenseDetailViewModel } from '../viewmodels/useExpenseViewModels';
import { useRecordPayments } from '../viewmodels/usePaymentViewModels';
import { useSaleDetailViewModel } from '../viewmodels/useSalesViewModels';

export type RecordPanelActions = {
  onOpen: () => void;
  onEdit: () => void;
  onRecordPayment: () => void;
};

// The website, as in the Records design: the chosen record docked beside the table, with its money,
// its facts, its payments, and the ways to change it.
export function RecordPanel({ row, onClose, ...actions }: { row: FeedRow; onClose: () => void } & RecordPanelActions) {
  if (row.type === 'sale') return <SalePanel key={row.key} id={row.id} row={row} onClose={onClose} {...actions} />;
  if (row.type === 'expense') return <ExpensePanel key={row.key} id={row.id} row={row} onClose={onClose} {...actions} />;
  return (
    <Shell row={row} onClose={onClose} status={<StatusPill label={row.voided ? 'Voided' : (row.status ?? 'Recorded')} tone={row.voided ? 'khaki' : 'neutral'} />} actions={
      <Button mode="contained" onPress={actions.onOpen}>
        Open activity
      </Button>
    }>
      <Facts
        items={[
          { label: 'Category', value: row.category },
          { label: 'Date', value: formatDate(row.occurredOn) },
          { label: 'Quantity', value: row.figure },
        ]}
      />
    </Shell>
  );
}

function SalePanel({ id, row, onClose, onEdit, onRecordPayment }: { id: string; row: FeedRow; onClose: () => void } & RecordPanelActions) {
  const vm = useSaleDetailViewModel(id);
  const sale = vm.sale;
  return (
    <Shell row={row} onClose={onClose} status={<StatusPill label={vm.isVoided ? 'Voided' : 'Recorded'} tone={vm.isVoided ? 'khaki' : 'ok'} />} actions={
      <>
        {vm.canEdit ? (
          <Button mode="contained" onPress={onEdit}>
            Edit sale
          </Button>
        ) : null}
        {!vm.isVoided ? (
          <Button mode="contained-tonal" onPress={onRecordPayment}>
            Record payment
          </Button>
        ) : null}
      </>
    }>
      {sale ? (
        <>
          <Money saleId={id} currency={sale.currency} kind="sale" />
          <Facts
            items={[
              { label: 'Category', value: sale.category },
              { label: 'Date', value: formatDate(sale.occurredOn) },
              { label: 'Quantity', value: `${formatQuantity(sale.quantity)}${sale.unit ? ` ${sale.unit}` : ''}` },
              { label: 'Unit price', value: vm.money(sale.unitPrice) },
              { label: 'Customer', value: vm.customerName },
              { label: 'Notes', value: sale.notes },
            ]}
          />
          <Payments saleId={id} currency={sale.currency} kind="sale" />
        </>
      ) : null}
    </Shell>
  );
}

function ExpensePanel({ id, row, onClose, onEdit, onRecordPayment }: { id: string; row: FeedRow; onClose: () => void } & RecordPanelActions) {
  const vm = useExpenseDetailViewModel(id);
  const expense = vm.expense;
  return (
    <Shell row={row} onClose={onClose} status={<StatusPill label={vm.isVoided ? 'Voided' : 'Recorded'} tone={vm.isVoided ? 'khaki' : 'ok'} />} actions={
      <>
        {vm.canEdit ? (
          <Button mode="contained" onPress={onEdit}>
            Edit expense
          </Button>
        ) : null}
        {!vm.isVoided ? (
          <Button mode="contained-tonal" onPress={onRecordPayment}>
            Record payment
          </Button>
        ) : null}
      </>
    }>
      {expense ? (
        <>
          <Money expenseId={id} currency={expense.currency} kind="expense" />
          <Facts
            items={[
              { label: 'Category', value: expense.category },
              { label: 'Date', value: formatDate(expense.occurredOn) },
              { label: 'Amount certainty', value: CERTAINTY_OPTIONS.find((option) => option.value === expense.certainty)?.label ?? expense.certainty },
              { label: 'Quantity', value: expense.quantity === null ? null : `${formatQuantity(expense.quantity)}${expense.unit ? ` ${expense.unit}` : ''}` },
              { label: 'Supplier', value: vm.supplierName },
              { label: 'Notes', value: expense.notes },
            ]}
          />
          <Payments expenseId={id} currency={expense.currency} kind="expense" />
        </>
      ) : null}
    </Shell>
  );
}

function Shell({ row, onClose, status, actions, children }: { row: FeedRow; onClose: () => void; status: ReactNode; actions: ReactNode; children: ReactNode }) {
  return (
    <SidePanel kicker={`${row.typeLabel} · ${formatDate(row.occurredOn)}`} title={row.title} onClose={onClose} badge={status} actions={actions}>
      {children}
    </SidePanel>
  );
}

// Sale total, received, refunded and outstanding, as four tiles.
function Money({ saleId, expenseId, currency, kind }: { saleId?: string; expenseId?: string; currency: string; kind: 'sale' | 'expense' }) {
  const vm = useRecordPayments({ saleId, expenseId }, currency);
  const b = vm.balance;
  if (!b) return null;
  const tiles = [
    { label: kind === 'sale' ? 'Sale total' : 'Expense total', value: b.original },
    { label: kind === 'sale' ? 'Received' : 'Paid', value: b.paid },
    { label: 'Refunded', value: b.refunded ?? vm.zero },
    { label: 'Outstanding', value: b.outstanding },
  ];
  return (
    <View style={styles.tiles}>
      {tiles.map((tile) => (
        <View key={tile.label} style={styles.tile}>
          <Text style={styles.tileLabel}>{tile.label}</Text>
          <Text style={styles.tileValue}>{tile.value}</Text>
        </View>
      ))}
    </View>
  );
}

// The facts in two columns. A blank optional one is left out.
function Facts({ items }: { items: { label: string; value: string | null | undefined }[] }) {
  return (
    <View style={styles.facts}>
      {items
        .filter((item) => item.value)
        .map((item) => (
          <View key={item.label} style={styles.fact}>
            <LabelValue label={item.label} value={item.value ?? ''} />
          </View>
        ))}
    </View>
  );
}

function Payments({ saleId, expenseId, currency, kind }: { saleId?: string; expenseId?: string; currency: string; kind: 'sale' | 'expense' }) {
  const vm = useRecordPayments({ saleId, expenseId }, currency);
  return (
    <View style={styles.payments}>
      <Text style={styles.paymentsTitle}>Payments</Text>
      <Text style={styles.small}>{kind === 'sale' ? 'Money actually received. An unpaid sale is not cash.' : 'Money actually paid. An unpaid expense is still owed.'}</Text>
      {vm.payments.map((payment) => (
        <View key={payment.id} style={styles.paymentRow}>
          <Text style={[styles.paymentText, payment.voided && styles.struck]}>{[formatDate(payment.occurredOn), payment.method].filter(Boolean).join(' · ')}</Text>
          <Text style={[styles.paymentAmount, payment.voided && styles.struck]}>{payment.amount}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginVertical: spacing.xs },
  tile: { flexGrow: 1, flexBasis: '45%', backgroundColor: palette.softMint, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16 },
  tileLabel: { fontSize: 13.5, color: supporting.mutedText },
  tileValue: { fontSize: 20, fontWeight: '600', letterSpacing: -0.4, color: palette.deepTeal },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18, columnGap: 24 },
  fact: { flexBasis: '45%', flexGrow: 1 },
  payments: { marginTop: spacing.sm },
  paymentsTitle: { fontSize: 15, fontWeight: '600', color: palette.deepTeal, marginBottom: 4 },
  small: { fontSize: 13.5, color: supporting.mutedText },
  paymentRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: supporting.line },
  paymentText: { flex: 1, fontSize: 16, color: supporting.ink },
  paymentAmount: { fontSize: 16, fontWeight: '700', color: supporting.ink },
  struck: { textDecorationLine: 'line-through', color: supporting.mutedText },
});
