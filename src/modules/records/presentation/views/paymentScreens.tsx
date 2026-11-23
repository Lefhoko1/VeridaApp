import { StyleSheet, View } from 'react-native';
import { Divider, IconButton, List, Text } from 'react-native-paper';

import { formatDate } from '@/core/format/format';
import {
  AttachmentGallery,
  AttachmentsField,
  Button,
  ConfirmDialog,
  DateField,
  DetailPanel,
  ErrorView,
  FieldGrid,
  FormField,
  LoadingView,
  Notice,
  Panel,
  ProfileHeader,
  Row,
  Screen,
  SectionHeader,
  SelectField,
  spacing,
  supporting,
} from '@/design-system';

import { usePaymentDetailViewModel, usePaymentFormViewModel, usePaymentMethodsViewModel, type PaymentFormArgs } from '../viewmodels/usePaymentViewModels';

// Section 7: the universal "Record a payment" form.
export function PaymentFormScreen(props: PaymentFormArgs) {
  const vm = usePaymentFormViewModel(props);
  const { values, errors, setValue } = vm.form;
  const standalone = values.mode === 'standalone';
  const s = vm.summary;

  return (
    <Screen variant="form">
      <Panel>
        {!vm.fixedRecord ? <SelectField label="What is this?" value={values.mode} options={vm.modeOptions} onChange={vm.setMode} /> : null}
        {!standalone ? (
          <>
            {!vm.fixedRecord ? (
              <>
                <SelectField label="Against" value={values.recordType} options={vm.recordTypeOptions} onChange={vm.setRecordType} />
                <SelectField label={values.recordType === 'sale' ? 'Sale' : 'Expense'} value={values.recordId} options={vm.recordOptions} onChange={(v) => setValue('recordId', v)} error={errors.recordId} hint={vm.recordOptions.length === 0 ? 'Nothing is waiting to be paid.' : undefined} />
              </>
            ) : null}
            <SelectField label="Money" value={values.kind} options={vm.kindOptions} onChange={(v) => setValue('kind', v)} />
            {vm.isRefund && vm.refundOfOptions.length > 1 ? <SelectField label="Refund of" value={values.refundOf} options={vm.refundOfOptions} onChange={(v) => setValue('refundOf', v)} /> : null}
          </>
        ) : (
          <>
            {/* PAY-05: a standalone transaction must say what it is, so a loan is never sales. */}
            <SelectField label="What is this money?" value={values.classification} options={vm.classificationOptions} onChange={(v) => setValue('classification', v)} error={errors.classification} />
            {vm.standaloneDirection ? <Text style={styles.muted}>{vm.standaloneDirection}. It is not counted as sales or as an expense.</Text> : null}
          </>
        )}
      </Panel>

      {s ? (
        <Panel>
          <SectionHeader title="Where it stands" />
          <DetailPanel
            rows={[
              { label: 'Original amount', value: s.original, half: true },
              { label: 'Already paid', value: s.paid, half: true },
              { label: 'Refunded', value: s.refunded, half: true },
              { label: 'Outstanding now', value: s.outstanding, half: true },
              ...(s.after ? [{ label: s.after.label, value: s.after.value, half: true }] : []),
            ]}
          />
          {s.exceeds ? <Notice title="Too much">{s.exceedsMessage}</Notice> : null}
          {vm.previous.length > 0 ? (
            <View>
              <Text style={styles.muted}>Earlier transactions</Text>
              {vm.previous.map((p) => (
                <Text key={p.id} style={[styles.muted, p.voided && styles.struck]}>{`${formatDate(p.occurredOn)} · ${p.label} · ${p.amount} · ${p.method}`}</Text>
              ))}
            </View>
          ) : null}
          <Button compact onPress={vm.fillRemaining}>
            {vm.isRefund ? 'Refund all that was paid' : 'Pay what is left'}
          </Button>
        </Panel>
      ) : null}

      <Panel>
        <FieldGrid>
          <FormField label="Amount" value={values.amount} onChangeText={(v) => setValue('amount', v)} error={errors.amount} keyboardType="decimal-pad" />
          <DateField label="Date" value={values.occurredOn} onChangeText={(v) => setValue('occurredOn', v)} error={errors.occurredOn} />
          <SelectField label="Payment method" value={values.method} options={vm.methodOptions} onChange={(v) => setValue('method', v)} error={errors.method} />
          <FormField label="Reference (optional)" value={values.reference} onChangeText={(v) => setValue('reference', v)} error={errors.reference} hint="Such as a slip or transaction number." />
        </FieldGrid>
        <FormField label="Notes (optional)" value={values.notes} onChangeText={(v) => setValue('notes', v)} error={errors.notes} multiline />
      </Panel>
      <Panel>
        <AttachmentsField
          label="Evidence (optional)"
          hint="A slip, proof of payment or receipt."
          files={vm.evidence.files}
          uploading={vm.evidence.uploading}
          error={vm.evidence.error}
          allowPdf
          full={vm.evidence.full}
          disabled={!vm.canSave}
          onTakePhoto={vm.evidence.takePhoto}
          onChoosePhoto={vm.evidence.choosePhoto}
          onChooseDocument={vm.evidence.chooseDocument}
          onRemove={vm.evidence.remove}
        />
      </Panel>
      {vm.canSave ? (
        <Button mode="contained" onPress={vm.submit} loading={vm.saving} disabled={vm.saving || (s?.exceeds ?? false)}>
          {vm.isRefund ? 'Record refund' : 'Record payment'}
        </Button>
      ) : null}
    </Screen>
  );
}

type PaymentProfileProps = { paymentId: string; onOpenSale: (id: string) => void; onOpenExpense: (id: string) => void; onRefund: (payment: { saleId: string | null; expenseId: string | null; id: string }) => void };

export function PaymentProfileScreen({ paymentId, onOpenSale, onOpenExpense, onRefund }: PaymentProfileProps) {
  const vm = usePaymentDetailViewModel(paymentId);
  if (vm.loading) return <LoadingView />;
  if (vm.error || !vm.payment) return <ErrorView message={vm.error ?? 'This payment could not be found.'} />;
  const p = vm.payment;
  const voided = p.status === 'voided';
  return (
    <Screen>
      <ProfileHeader
        icon={p.direction === 'in' ? 'cash-plus' : 'cash-minus'}
        tone={p.direction === 'in' ? 'neutral' : 'coral'}
        title={vm.title}
        subtitle={formatDate(p.occurredOn)}
        value={vm.amount}
        struckThrough={voided}
        status={voided ? { label: 'Voided', tone: 'danger' } : { label: p.direction === 'in' ? 'Money received' : 'Money paid', tone: 'ok' }}
      />
      {voided ? <Notice title="This payment was voided">{`It no longer counts. Reason: ${p.voidReason ?? 'not given'}.`}</Notice> : null}
      <DetailPanel
        rows={[
          { label: 'Method', value: p.method, half: true },
          { label: 'Reference', value: p.reference, half: true },
          { label: 'What it is', value: vm.classificationLabel, half: true },
          { label: 'Currency', value: p.currency, half: true },
          { label: 'Notes', value: p.notes },
        ]}
      />
      {p.saleId ? (
        <Button icon="arrow-right" onPress={() => onOpenSale(p.saleId ?? '')}>
          Open the sale
        </Button>
      ) : null}
      {p.expenseId ? (
        <Button icon="arrow-right" onPress={() => onOpenExpense(p.expenseId ?? '')}>
          Open the expense
        </Button>
      ) : null}
      {vm.receipts.length > 0 ? (
        <Panel>
          <AttachmentGallery label="Evidence" files={vm.receipts} />
        </Panel>
      ) : null}
      <Row wrap>
        {vm.canRefund ? (
          <Button mode="outlined" icon="cash-refund" onPress={() => onRefund({ saleId: p.saleId, expenseId: p.expenseId, id: p.id })}>
            Refund part or all of this
          </Button>
        ) : null}
      </Row>
      {vm.canVoid ? (
        <Button onPress={vm.askToVoid} textColor={supporting.error}>
          Void this payment
        </Button>
      ) : null}
      <Text style={styles.muted}>A payment is never edited. To correct one, void it and record it again; a refund is recorded as its own transaction.</Text>
      <ConfirmDialog
        visible={vm.confirmingVoid}
        title="Void this payment?"
        message="It stays in your history, and the record's balance goes back to what it was before it."
        confirmLabel="Void payment"
        destructive
        busy={vm.voiding}
        onDismiss={vm.cancelVoid}
        onConfirm={vm.confirmVoid}
        reason={{ label: 'Reason', value: vm.voidReason, onChange: vm.setVoidReason }}
      />
    </Screen>
  );
}

// PAY-03: standard methods, and the ones the owner adds.
export function PaymentMethodsScreen() {
  const vm = usePaymentMethodsViewModel();
  if (vm.loading) return <LoadingView />;
  return (
    <Screen variant="form">
      <Panel style={styles.list}>
        <SectionHeader title="Standard methods" />
        {vm.standard.map((name) => (
          <List.Item key={name} title={name} left={(p) => <List.Icon {...p} icon="check" />} />
        ))}
      </Panel>
      <Panel style={styles.list}>
        <SectionHeader title="Your methods" description="Others your business uses, such as a particular mobile wallet." />
        {vm.custom.length === 0 ? <Text style={styles.muted}>None added yet.</Text> : null}
        {vm.custom.map((method, index) => (
          <View key={method.id}>
            {index > 0 ? <Divider /> : null}
            <List.Item
              title={method.name}
              right={() => (vm.canManage ? <IconButton icon="close" size={18} onPress={() => vm.remove(method.id)} accessibilityLabel={`Remove ${method.name}`} /> : null)}
            />
          </View>
        ))}
        {vm.canManage ? (
          <View style={styles.inset}>
            <FormField label="New method" value={vm.name} onChangeText={vm.setName} />
            <Button mode="outlined" onPress={vm.add} loading={vm.adding} disabled={vm.adding}>
              Add method
            </Button>
          </View>
        ) : (
          <Text style={styles.muted}>Only the owner can add payment methods.</Text>
        )}
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  muted: { color: supporting.mutedText, fontSize: 12, paddingVertical: 2 },
  struck: { textDecorationLine: 'line-through' },
  list: { padding: spacing.xs, gap: 0 },
  inset: { padding: spacing.sm, gap: spacing.sm },
});
