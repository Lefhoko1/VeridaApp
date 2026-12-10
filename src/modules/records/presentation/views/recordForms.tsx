import { StyleSheet } from 'react-native';
import { Checkbox, Text } from 'react-native-paper';

import { AttachmentField, AttachmentsField, Button, DateField, ErrorView, FieldGrid, FormField, LoadingView, Notice, Panel, Row, Screen, SelectField, palette } from '@/design-system';

import { CERTAINTY_OPTIONS, PRODUCT_KIND_OPTIONS, TRACK_STOCK_OPTIONS } from '../../domain/validation';
import { useExpenseFormViewModel, type ExpensePrefill } from '../viewmodels/useExpenseViewModels';
import { useProductFormViewModel } from '../viewmodels/useProductViewModels';
import type { ReceiptsViewModel } from '../viewmodels/useReceipt';
import type { SettlementViewModel } from '../viewmodels/useSettlement';
import { useSaleFormViewModel, type SalePrefill } from '../viewmodels/useSalesViewModels';

function VoidedNotice({ reason }: { reason: string | null }) {
  return <Notice title="This record has been voided">{`It no longer counts in your reports. Reason: ${reason ?? 'not given'}.`}</Notice>;
}

// Evidence for the record. The AI service can read any receipt into the form for checking.
function ReceiptsField({ receipts, disabled }: { receipts: ReceiptsViewModel; disabled: boolean }) {
  return (
    <Panel>
      <AttachmentsField
        label="Receipts or evidence (optional)"
        hint="Photos or PDFs of receipts, invoices or slips, up to 10. Only people in this business can see them."
        files={receipts.files}
        uploading={receipts.uploading}
        error={receipts.error}
        allowPdf={receipts.allowPdf}
        full={receipts.full}
        disabled={disabled}
        onTakePhoto={receipts.takePhoto}
        onChoosePhoto={receipts.choosePhoto}
        onChooseDocument={receipts.chooseDocument}
        onRemove={receipts.remove}
        fileAction={{ label: 'Fill in', busy: receipts.reading, onPress: receipts.readReceipt }}
      />
    </Panel>
  );
}

// SAL-04, PAY-10: money received or paid now is recorded as its own payment.
function SettlementFields({ settlement, options, kind }: { settlement: SettlementViewModel; options: { value: string; label: string }[]; kind: 'sale' | 'expense' }) {
  return (
    <Panel>
      <SelectField label={kind === 'sale' ? 'Has the customer paid?' : 'Have you paid for this?'} value={settlement.choice} options={options} onChange={settlement.setChoice} />
      {settlement.choice !== 'none' ? (
        <FieldGrid>
          {settlement.choice === 'part' ? <FormField label={settlement.amountLabel} value={settlement.amount} onChangeText={settlement.setAmount} keyboardType="decimal-pad" /> : null}
          <SelectField label="Payment method" value={settlement.method} options={settlement.methodOptions} onChange={settlement.setMethod} />
        </FieldGrid>
      ) : null}
      <Text style={styles.hint}>
        {kind === 'sale'
          ? 'A sale is what you sold; a payment is the money you actually received. You can record more payments later.'
          : 'An expense is the cost; a payment is the money you actually paid. You can record more payments later.'}
      </Text>
    </Panel>
  );
}

export function SaleFormScreen({ saleId, prefill, onDone }: { saleId?: string; prefill?: SalePrefill; onDone: () => void }) {
  const vm = useSaleFormViewModel({ saleId, prefill, onDone });
  if (vm.loading) return <LoadingView />;
  if (vm.loadError) return <ErrorView message={vm.loadError} />;
  const { values, errors, setValue } = vm.form;

  return (
    <Screen variant="form">
      {vm.isVoided ? <VoidedNotice reason={vm.voidedReason} /> : null}
      <Panel>
        {vm.productOptions.length > 1 ? <SelectField label="From my catalogue (optional)" value={values.productId} options={vm.productOptions} onChange={vm.selectProduct} disabled={vm.isVoided} /> : null}
        <FieldGrid>
          <FormField label="Item or service" value={values.itemName} onChangeText={(v) => setValue('itemName', v)} error={errors.itemName} disabled={vm.isVoided} />
          <DateField label="Date" value={values.occurredOn} onChangeText={(v) => setValue('occurredOn', v)} error={errors.occurredOn} disabled={vm.isVoided} />
          <SelectField label="Category" value={values.category} options={vm.categoryOptions} onChange={(v) => setValue('category', v)} error={errors.category} disabled={vm.isVoided} allowOther />
          <Row>
            <FormField style={styles.grow} label="Quantity" value={values.quantity} onChangeText={(v) => setValue('quantity', v)} error={errors.quantity} keyboardType="decimal-pad" disabled={vm.isVoided} />
            <FormField style={styles.grow} label="Unit (optional)" value={values.unit} onChangeText={(v) => setValue('unit', v)} error={errors.unit} placeholder="e.g. trays" disabled={vm.isVoided} />
          </Row>
          <FormField label="Unit price" value={values.unitPrice} onChangeText={(v) => setValue('unitPrice', v)} error={errors.unitPrice} keyboardType="decimal-pad" disabled={vm.isVoided} />
        </FieldGrid>
        <Text style={styles.total} accessibilityLiveRegion="polite">
          Total: {vm.totalPreview}
        </Text>
        {vm.canAddToCatalogue && values.itemName.trim() ? (
          <Checkbox.Item label="Save this item to my catalogue" status={vm.addToCatalogue ? 'checked' : 'unchecked'} onPress={vm.toggleCatalogue} mode="android" position="leading" />
        ) : null}
        <SelectField label="Customer (optional)" value={vm.customer} options={vm.customerOptions} onChange={vm.setCustomer} allowOther disabled={vm.isVoided} hint="Choose one, or type a new customer under Other." />
        <FormField label="Notes (optional)" value={values.notes} onChangeText={(v) => setValue('notes', v)} error={errors.notes} multiline placeholder="Context that will help you understand this later" disabled={vm.isVoided} />
      </Panel>
      {vm.settlement ? <SettlementFields settlement={vm.settlement} options={vm.settlementOptions} kind="sale" /> : null}
      <ReceiptsField receipts={vm.receipt} disabled={!vm.canSave} />
      {vm.canSave ? (
        <Button mode="contained" onPress={vm.submit} loading={vm.saving} disabled={vm.saving}>
          {vm.isEditing ? 'Save changes' : 'Save sale'}
        </Button>
      ) : null}
    </Screen>
  );
}

export function ExpenseFormScreen({ expenseId, prefill, onDone }: { expenseId?: string; prefill?: ExpensePrefill; onDone: () => void }) {
  const vm = useExpenseFormViewModel({ expenseId, prefill, onDone });
  if (vm.loading) return <LoadingView />;
  if (vm.loadError) return <ErrorView message={vm.loadError} />;
  const { values, errors, setValue } = vm.form;

  return (
    <Screen variant="form">
      {vm.isVoided ? <VoidedNotice reason={vm.voidedReason} /> : null}
      <Panel>
        <FieldGrid>
          <DateField label="Date" value={values.occurredOn} onChangeText={(v) => setValue('occurredOn', v)} error={errors.occurredOn} disabled={vm.isVoided} />
          <SelectField label="Category" value={values.category} options={vm.categoryOptions} onChange={(v) => setValue('category', v)} error={errors.category} disabled={vm.isVoided} allowOther />
          <FormField label="Description" value={values.description} onChangeText={(v) => setValue('description', v)} error={errors.description} disabled={vm.isVoided} />
          <FormField label="Amount" value={values.amount} onChangeText={(v) => setValue('amount', v)} error={errors.amount} keyboardType="decimal-pad" disabled={vm.isVoided} />
          <SelectField label="How sure is this amount?" value={values.certainty} options={CERTAINTY_OPTIONS} onChange={(v) => setValue('certainty', v)} error={errors.certainty} disabled={vm.isVoided} />
          <Row>
            <FormField style={styles.grow} label="Quantity (optional)" value={values.quantity} onChangeText={(v) => setValue('quantity', v)} error={errors.quantity} keyboardType="decimal-pad" disabled={vm.isVoided} />
            <FormField style={styles.grow} label="Unit (optional)" value={values.unit} onChangeText={(v) => setValue('unit', v)} error={errors.unit} placeholder="e.g. kg" disabled={vm.isVoided} />
          </Row>
        </FieldGrid>
        {/* EXP-06: quantity and unit describe the expense; they never multiply the amount. */}
        <Text style={styles.hint}>The amount is the total for this expense. Quantity and unit only describe it, so 5 items for P500 is P500.</Text>
        {vm.stockProduct !== null ? (
          <SelectField
            label="Stock bought (optional)"
            value={vm.stockProduct}
            options={vm.stockProductOptions}
            onChange={vm.setStockProduct}
            disabled={vm.isVoided}
            error={vm.stockNeedsQuantity ? 'Enter the quantity bought, so it is added to stock.' : undefined}
            hint="If this bought stock you keep count of, choose it. The quantity is added to what you have."
          />
        ) : null}
        <SelectField label="Supplier (optional)" value={vm.supplier} options={vm.supplierOptions} onChange={vm.setSupplier} allowOther disabled={vm.isVoided} hint="Choose one, or type a new supplier under Other." />
        <FormField label="Notes (optional)" value={values.notes} onChangeText={(v) => setValue('notes', v)} error={errors.notes} multiline disabled={vm.isVoided} />
      </Panel>
      {vm.settlement ? <SettlementFields settlement={vm.settlement} options={vm.settlementOptions} kind="expense" /> : null}
      <ReceiptsField receipts={vm.receipt} disabled={!vm.canSave} />
      {vm.canSave ? (
        <Button mode="contained" onPress={vm.submit} loading={vm.saving} disabled={vm.saving}>
          {vm.isEditing ? 'Save changes' : 'Save expense'}
        </Button>
      ) : null}
    </Screen>
  );
}

export function ProductFormScreen({ productId, onDone }: { productId?: string; onDone: () => void }) {
  const vm = useProductFormViewModel({ productId, onDone });
  if (vm.loading) return <LoadingView />;
  if (vm.loadError) return <ErrorView message={vm.loadError} />;
  const { values, errors, setValue } = vm.form;
  const readOnly = !vm.canManage;

  return (
    <Screen variant="form">
      <Panel>
        <FieldGrid>
          <SelectField label="Type" value={values.kind} options={PRODUCT_KIND_OPTIONS} onChange={(v) => setValue('kind', v)} error={errors.kind} disabled={readOnly} />
          <FormField label="Name" value={values.name} onChangeText={(v) => setValue('name', v)} error={errors.name} disabled={readOnly} />
          <FormField label="Category (optional)" value={values.category} onChangeText={(v) => setValue('category', v)} error={errors.category} disabled={readOnly} />
        </FieldGrid>
        <FormField label="Description (optional)" value={values.description} onChangeText={(v) => setValue('description', v)} error={errors.description} multiline disabled={readOnly} />
        <Row>
          <FormField style={styles.grow} label="Unit" value={values.unit} onChangeText={(v) => setValue('unit', v)} error={errors.unit} placeholder="e.g. tray" disabled={readOnly} />
          <FormField style={styles.grow} label="Selling price" value={values.sellingPrice} onChangeText={(v) => setValue('sellingPrice', v)} error={errors.sellingPrice} keyboardType="decimal-pad" disabled={readOnly} />
        </Row>
      </Panel>
      {values.kind === 'product' ? (
        <Panel>
          <SelectField
            label="Keep count of stock?"
            value={values.trackStock}
            options={TRACK_STOCK_OPTIONS}
            onChange={(v) => setValue('trackStock', v)}
            disabled={readOnly}
            hint="Sales take stock out and purchases bring it in, so you always know what is left."
          />
          {values.trackStock === 'yes' ? (
            <Row>
              <FormField style={styles.grow} label="Warn me when stock is at (optional)" value={values.reorderLevel} onChangeText={(v) => setValue('reorderLevel', v)} error={errors.reorderLevel} keyboardType="decimal-pad" placeholder="e.g. 10" disabled={readOnly} />
              <FormField style={styles.grow} label="Cost price (optional)" value={values.costPrice} onChangeText={(v) => setValue('costPrice', v)} error={errors.costPrice} keyboardType="decimal-pad" disabled={readOnly} />
            </Row>
          ) : null}
          {values.trackStock === 'yes' && !vm.isEditing ? <Text style={styles.hint}>Stock starts at 0. After saving, count what you have from the item&apos;s page.</Text> : null}
        </Panel>
      ) : null}
      <Panel>
        <AttachmentField
          label="Photo (optional)"
          hint="A picture of the product or service, or its logo. It shows in your catalogue."
          shape="square"
          hasFile={Boolean(vm.image.path)}
          previewUri={vm.image.previewUri}
          isPdf={false}
          uploading={vm.image.uploading}
          error={vm.image.error}
          disabled={readOnly}
          onTakePhoto={vm.image.takePhoto}
          onChoosePhoto={vm.image.choosePhoto}
          onRemove={vm.image.remove}
        />
      </Panel>
      {vm.canManage ? (
        <Button mode="contained" onPress={vm.submit} disabled={vm.busy} loading={vm.busy}>
          {vm.isEditing ? 'Save changes' : 'Add to catalogue'}
        </Button>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { color: palette.deepTeal, opacity: 0.75, fontSize: 12 },
  grow: { flex: 1, minWidth: 0 },
  total: { fontWeight: '700', color: palette.deepTeal },
});
