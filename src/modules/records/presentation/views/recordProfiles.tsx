import { Pressable, StyleSheet, View } from 'react-native';
import { Divider, List, Text } from 'react-native-paper';

import {
  AsideGroup,
  AttachmentGallery,
  AttachmentPreview,
  Button,
  ConfirmDialog,
  DetailPanel,
  ErrorView,
  LoadingView,
  MoneyTiles,
  Notice,
  Panel,
  ProfileHeader,
  Row,
  Screen,
  SectionHeader,
  StatusPill,
  spacing,
  supporting,
  useWideLayout,
} from '@/design-system';
import { formatDate, formatQuantity } from '@/core/format/format';

import { CERTAINTY_OPTIONS, PRODUCT_KIND_OPTIONS } from '../../domain/validation';
import { useExpenseDetailViewModel } from '../viewmodels/useExpenseViewModels';
import { useProductDetailViewModel } from '../viewmodels/useProductViewModels';
import { useRecordPayments } from '../viewmodels/usePaymentViewModels';
import { useSaleDetailViewModel } from '../viewmodels/useSalesViewModels';
import { StockPanel } from './stockScreens';

type PaymentActions = { onRecordPayment: () => void; onRefund: () => void; onOpenPayment: (id: string) => void };

// SAL-03 to SAL-05, PAY-10, PAY-11: the record's value, what has been paid against it and what
// remains, all from its separate payment transactions.
function RecordPaymentsPanel({ record, currency, voided, kind, onRecordPayment, onRefund, onOpenPayment }: { record: { saleId?: string; expenseId?: string }; currency: string; voided: boolean; kind: 'sale' | 'expense' } & PaymentActions) {
  const vm = useRecordPayments(record, currency);
  const wide = useWideLayout();
  const b = vm.balance;
  if (!b) return null;
  if (wide) {
    // The website, as in the design: the figures sit above the record's facts, so here only the
    // payments themselves, a line each, and what to do next.
    return (
      <Panel>
        <SectionHeader title="Payments" description={kind === 'sale' ? 'Money actually received. An unpaid sale is not cash.' : 'Money actually paid. An unpaid expense is still owed.'} />
        <View>
          {vm.payments.map((payment) => (
            <Pressable key={payment.id} onPress={() => onOpenPayment(payment.id)} accessibilityRole="button" style={styles.paymentRow}>
              <Text style={[styles.paymentTitle, payment.voided && styles.struck]}>{payment.title}</Text>
              <Text style={styles.paymentDate}>{formatDate(payment.occurredOn)}</Text>
              {payment.voided ? <StatusPill label="Voided" tone="khaki" /> : <Text style={styles.paymentAmount}>{payment.amount}</Text>}
            </Pressable>
          ))}
        </View>
        {vm.canRecord && !voided && (b.canPay || b.canRefund) ? (
          <Row wrap gap={10}>
            {b.canPay ? (
              <Button mode="contained" onPress={onRecordPayment}>
                {kind === 'sale' ? 'Record money received' : 'Record a payment'}
              </Button>
            ) : null}
            {b.canRefund ? (
              <Button mode="contained-tonal" onPress={onRefund}>
                {kind === 'sale' ? 'Refund the customer' : 'Record a supplier refund'}
              </Button>
            ) : null}
          </Row>
        ) : null}
      </Panel>
    );
  }
  return (
    <Panel>
      <SectionHeader
        title="Payments"
        description={kind === 'sale' ? 'Money actually received. An unpaid sale is not cash.' : 'Money actually paid. An unpaid expense is still owed.'}
        action={<StatusPill label={b.statusLabel} tone={b.status === 'paid' ? 'ok' : b.status === 'partly_paid' ? 'warn' : 'neutral'} />}
      />
      <DetailPanel
        rows={[
          { label: kind === 'sale' ? 'Sale total' : 'Expense amount', value: b.original, half: true },
          { label: kind === 'sale' ? 'Received' : 'Paid', value: b.paid, half: true },
          { label: 'Refunded', value: b.refunded, half: true },
          { label: 'Outstanding', value: b.outstanding, half: true },
        ]}
      />
      {vm.payments.map((payment, index) => (
        <View key={payment.id}>
          {index > 0 ? <Divider /> : null}
          <List.Item
            title={payment.title}
            description={payment.detail}
            titleStyle={payment.voided ? { textDecorationLine: 'line-through' } : undefined}
            right={() => (payment.voided ? <StatusPill label="Voided" tone="danger" /> : <Text>{payment.amount}</Text>)}
            onPress={() => onOpenPayment(payment.id)}
          />
        </View>
      ))}
      {vm.canRecord && !voided ? (
        <Row wrap>
          {b.canPay ? (
            <Button mode="contained" icon="cash-check" onPress={onRecordPayment}>
              {kind === 'sale' ? 'Record money received' : 'Record a payment'}
            </Button>
          ) : null}
          {b.canRefund ? (
            <Button mode="outlined" icon="cash-refund" onPress={onRefund}>
              {kind === 'sale' ? 'Refund the customer' : 'Record a supplier refund'}
            </Button>
          ) : null}
        </Row>
      ) : null}
    </Panel>
  );
}

// The website: the record's money on pale tiles under its title, as in the design.
function PaymentTiles({ record, currency, kind }: { record: { saleId?: string; expenseId?: string }; currency: string; kind: 'sale' | 'expense' }) {
  const vm = useRecordPayments(record, currency);
  const b = vm.balance;
  if (!b) return null;
  return (
    <MoneyTiles
      items={[
        { label: kind === 'sale' ? 'Sale total' : 'Expense amount', value: b.original },
        { label: kind === 'sale' ? 'Received' : 'Paid', value: b.paid },
        { label: 'Refunded', value: b.refunded ?? vm.zero },
        { label: 'Outstanding', value: b.outstanding },
      ]}
    />
  );
}

// The website: the narrow column beside a record, with where it stands and what can be done.
function RecordAside({ voided, children }: { voided: boolean; children: React.ReactNode }) {
  return (
    <>
      <AsideGroup label="Status">
        <Row>
          <StatusPill label={voided ? 'Voided' : 'Recorded'} tone={voided ? 'khaki' : 'ok'} />
        </Row>
      </AsideGroup>
      <AsideGroup label="Actions">
        <Row wrap gap={10}>
          {children}
        </Row>
      </AsideGroup>
    </>
  );
}

const labelOf = (options: { value: string; label: string }[], value: string) => options.find((option) => option.value === value)?.label ?? value;

function VoidedNotice({ reason }: { reason: string | null }) {
  return <Notice title="This record has been voided">{`It no longer counts in your reports. Reason: ${reason ?? 'not given'}.`}</Notice>;
}

export function SaleProfileScreen({ saleId, onEdit, ...payments }: { saleId: string; onEdit: () => void } & PaymentActions) {
  const vm = useSaleDetailViewModel(saleId);
  const wide = useWideLayout();
  if (vm.loading) return <LoadingView />;
  if (vm.error || !vm.sale) return <ErrorView message={vm.error ?? 'This sale could not be found.'} />;
  const { sale } = vm;
  const quantity = `${formatQuantity(sale.quantity)}${sale.unit ? ` ${sale.unit}` : ''}`;

  const aside = (
    <RecordAside voided={vm.isVoided}>
      {vm.canEdit ? (
        <Button mode="contained-tonal" onPress={onEdit}>
          Edit sale
        </Button>
      ) : null}
      {vm.canVoid ? <Button onPress={vm.askToVoid}>Void this sale</Button> : null}
    </RecordAside>
  );

  return (
    <Screen aside={wide ? aside : undefined}>
      <ProfileHeader
        icon="cash-plus"
        title={sale.itemName}
        subtitle={formatDate(sale.occurredOn)}
        value={wide ? undefined : vm.money(sale.totalAmount)}
        struckThrough={vm.isVoided}
        status={wide ? undefined : vm.isVoided ? { label: 'Voided', tone: 'danger' } : { label: 'Recorded', tone: 'ok' }}
      />
      {vm.isVoided ? <VoidedNotice reason={sale.voidReason} /> : null}
      {wide ? <PaymentTiles record={{ saleId }} currency={sale.currency} kind="sale" /> : null}
      <DetailPanel
        rows={[
          { label: 'Category', value: sale.category, half: true },
          { label: 'Date', value: formatDate(sale.occurredOn), half: true },
          { label: 'Quantity', value: quantity, half: true },
          { label: 'Unit price', value: vm.money(sale.unitPrice), half: true },
          { label: 'Customer', value: vm.customerName, half: true },
          { label: 'Notes', value: sale.notes },
        ]}
      />
      <RecordPaymentsPanel record={{ saleId }} currency={sale.currency} voided={vm.isVoided} kind="sale" {...payments} />
      {vm.receipts.length > 0 ? (
        <Panel>
          <AttachmentGallery label="Receipts" files={vm.receipts} />
        </Panel>
      ) : null}
      {!wide && vm.canEdit ? (
        <Button mode="contained" icon="pencil-outline" onPress={onEdit}>
          Edit sale
        </Button>
      ) : null}
      {!wide && vm.canVoid ? (
        <Button onPress={vm.askToVoid} textColor={supporting.error}>
          Void this sale
        </Button>
      ) : null}
      <ConfirmDialog
        visible={vm.confirmingVoid}
        title="Void this sale?"
        message="It stays in your history for audit purposes but stops counting in your reports. This cannot be undone."
        confirmLabel="Void sale"
        destructive
        busy={vm.voiding}
        onDismiss={vm.cancelVoid}
        onConfirm={vm.confirmVoid}
        reason={{ label: 'Reason', value: vm.voidReason, onChange: vm.setVoidReason }}
      />
    </Screen>
  );
}

export function ExpenseProfileScreen({ expenseId, onEdit, ...payments }: { expenseId: string; onEdit: () => void } & PaymentActions) {
  const vm = useExpenseDetailViewModel(expenseId);
  const wide = useWideLayout();
  if (vm.loading) return <LoadingView />;
  if (vm.error || !vm.expense) return <ErrorView message={vm.error ?? 'This expense could not be found.'} />;
  const { expense } = vm;
  const quantity = expense.quantity === null ? null : `${formatQuantity(expense.quantity)}${expense.unit ? ` ${expense.unit}` : ''}`;

  const aside = (
    <RecordAside voided={vm.isVoided}>
      {vm.canEdit ? (
        <Button mode="contained-tonal" onPress={onEdit}>
          Edit expense
        </Button>
      ) : null}
      {vm.canVoid ? <Button onPress={vm.askToVoid}>Void this expense</Button> : null}
    </RecordAside>
  );

  return (
    <Screen aside={wide ? aside : undefined}>
      <ProfileHeader
        icon="cash-minus"
        tone="coral"
        title={expense.description}
        subtitle={formatDate(expense.occurredOn)}
        value={wide ? undefined : vm.money(expense.amount)}
        struckThrough={vm.isVoided}
        status={wide ? undefined : vm.isVoided ? { label: 'Voided', tone: 'danger' } : { label: 'Recorded', tone: 'ok' }}
      />
      {vm.isVoided ? <VoidedNotice reason={expense.voidReason} /> : null}
      {wide ? <PaymentTiles record={{ expenseId }} currency={expense.currency} kind="expense" /> : null}
      <DetailPanel
        rows={[
          { label: 'Category', value: expense.category, half: true },
          { label: 'Date', value: formatDate(expense.occurredOn), half: true },
          { label: 'Amount certainty', value: labelOf(CERTAINTY_OPTIONS, expense.certainty), half: true },
          // EXP-06: descriptive only; the amount is the total.
          { label: 'Quantity', value: quantity, half: true },
          { label: 'Supplier', value: vm.supplierName, half: true },
          { label: 'Notes', value: expense.notes },
        ]}
      />
      <RecordPaymentsPanel record={{ expenseId }} currency={expense.currency} voided={vm.isVoided} kind="expense" {...payments} />
      {vm.receipts.length > 0 ? (
        <Panel>
          <AttachmentGallery label="Receipts" files={vm.receipts} />
        </Panel>
      ) : null}
      {!wide && vm.canEdit ? (
        <Button mode="contained" icon="pencil-outline" onPress={onEdit}>
          Edit expense
        </Button>
      ) : null}
      {!wide && vm.canVoid ? (
        <Button onPress={vm.askToVoid} textColor={supporting.error}>
          Void this expense
        </Button>
      ) : null}
      <ConfirmDialog
        visible={vm.confirmingVoid}
        title="Void this expense?"
        message="It stays in your history for audit purposes but stops counting in your reports. This cannot be undone."
        confirmLabel="Void expense"
        destructive
        busy={vm.voiding}
        onDismiss={vm.cancelVoid}
        onConfirm={vm.confirmVoid}
        reason={{ label: 'Reason', value: vm.voidReason, onChange: vm.setVoidReason }}
      />
    </Screen>
  );
}

export function ProductProfileScreen({
  productId,
  onEdit,
  onRemoved,
  onAdjustStock,
  onOpenSale,
  onOpenExpense,
}: {
  productId: string;
  onEdit: () => void;
  onRemoved: () => void;
  onAdjustStock: () => void;
  onOpenSale?: (id: string) => void;
  onOpenExpense?: (id: string) => void;
}) {
  const vm = useProductDetailViewModel({ productId, onRemoved });
  if (vm.loading) return <LoadingView />;
  if (vm.error || !vm.product) return <ErrorView message={vm.error ?? 'This item could not be found.'} />;
  const { product } = vm;

  return (
    <Screen>
      <ProfileHeader
        icon={product.kind === 'service' ? 'room-service-outline' : 'tag-outline'}
        title={product.name}
        subtitle={labelOf(PRODUCT_KIND_OPTIONS, product.kind)}
        value={`${vm.money(product.sellingPrice)} per ${product.unit}`}
        status={vm.isActive ? { label: 'Active', tone: 'ok' } : { label: 'Inactive', tone: 'neutral' }}
      />
      <DetailPanel
        rows={[
          { label: 'Category', value: product.category, half: true },
          { label: 'Unit', value: product.unit, half: true },
          { label: 'Description', value: product.description },
        ]}
      />
      <StockPanel product={product} onAdjust={onAdjustStock} onOpenSale={onOpenSale} onOpenExpense={onOpenExpense} />
      {vm.image.url ? (
        <Panel>
          <AttachmentPreview label="Photo" url={vm.image.url} isPdf={false} shape="square" />
        </Panel>
      ) : null}
      {vm.canManage ? (
        <>
          <Button mode="contained" icon="pencil-outline" onPress={onEdit}>
            Edit item
          </Button>
          <Row wrap gap={spacing.sm}>
            <Button onPress={vm.toggleActive} disabled={vm.busy}>
              {vm.isActive ? 'Deactivate' : 'Reactivate'}
            </Button>
            <Button onPress={vm.askToRemove} disabled={vm.busy} textColor={supporting.error}>
              Delete
            </Button>
          </Row>
        </>
      ) : null}
      <ConfirmDialog
        visible={vm.confirmingRemove}
        title="Delete this item?"
        message="Items with recorded sales cannot be deleted. Deactivate them instead to keep your history intact."
        confirmLabel="Delete"
        destructive
        busy={vm.busy}
        onDismiss={vm.cancelRemove}
        onConfirm={vm.confirmRemove}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  paymentRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 6, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: supporting.line },
  paymentTitle: { flex: 1, minWidth: 160, fontSize: 15, color: supporting.ink },
  paymentDate: { fontSize: 13.5, color: supporting.mutedText },
  paymentAmount: { fontSize: 15, fontWeight: '700', color: supporting.ink },
  struck: { textDecorationLine: 'line-through' },
});
