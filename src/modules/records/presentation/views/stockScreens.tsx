import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { formatDate } from '@/core/format/format';
import { Button, DateField, ErrorView, FormField, LoadingView, Notice, Panel, Row, Screen, SectionHeader, SelectField, StatusPill, palette, spacing, supporting } from '@/design-system';

import type { Product } from '../../domain/models';
import { STOCK_ADJUST_OPTIONS } from '../../domain/validation';
import { useStockAdjustViewModel, useStockHistory } from '../viewmodels/useProductViewModels';

type StockLinks = { onAdjust: () => void; onOpenSale?: (id: string) => void; onOpenExpense?: (id: string) => void };

// Products & Inventory: what is on hand, the warning level, and every change that led there.
export function StockPanel({ product, onAdjust, onOpenSale, onOpenExpense }: { product: Product } & StockLinks) {
  const vm = useStockHistory(product);
  if (!vm) return null;
  return (
    <Panel>
      <SectionHeader title="Stock" />
      <Row wrap gap={spacing.lg}>
        <View style={styles.figure}>
          <Text variant="labelMedium" style={styles.label}>On hand</Text>
          <Text variant="headlineSmall" style={styles.value}>{vm.onHand}</Text>
        </View>
        {vm.reorderLevel ? (
          <View style={styles.figure}>
            <Text variant="labelMedium" style={styles.label}>Warn at</Text>
            <Text variant="titleMedium" style={styles.value}>{vm.reorderLevel}</Text>
          </View>
        ) : null}
        {vm.value ? (
          <View style={styles.figure}>
            <Text variant="labelMedium" style={styles.label}>Value at cost</Text>
            <Text variant="titleMedium" style={styles.value}>{vm.value}</Text>
          </View>
        ) : null}
        <StatusPill label={vm.state.label} tone={vm.state.tone} />
      </Row>
      {vm.canAdjust ? (
        <Button mode="contained-tonal" icon="counter" onPress={onAdjust}>
          Count or adjust stock
        </Button>
      ) : null}
      <SectionHeader title="Stock history" />
      {vm.loading ? (
        <LoadingView />
      ) : vm.error ? (
        <ErrorView message={vm.error} />
      ) : vm.movements.length === 0 ? (
        <Text style={styles.label}>No changes yet. Count your stock to set the starting level.</Text>
      ) : (
        vm.movements.map((movement) => {
          const open = movement.saleId && onOpenSale ? () => onOpenSale(movement.saleId ?? '') : movement.expenseId && onOpenExpense ? () => onOpenExpense(movement.expenseId ?? '') : undefined;
          return (
            <Pressable key={movement.id} onPress={open} disabled={!open} style={styles.movement} accessibilityRole={open ? 'button' : undefined}>
              <View style={styles.movementText}>
                <Text style={styles.movementTitle}>{movement.title}</Text>
                <Text style={styles.label}>{formatDate(movement.occurredOn)} · {movement.after}</Text>
              </View>
              <StatusPill label={movement.change} tone={movement.tone} />
            </Pressable>
          );
        })
      )}
    </Panel>
  );
}

export function StockAdjustScreen({ productId, onDone }: { productId: string; onDone: () => void }) {
  const vm = useStockAdjustViewModel({ productId, onDone });
  if (vm.loading) return <LoadingView />;
  if (vm.loadError || !vm.product) return <ErrorView message={vm.loadError ?? 'This item could not be found.'} />;
  const { values, errors, setValue } = vm.form;
  return (
    <Screen variant="form">
      <Panel>
        <Text variant="titleMedium">{vm.product.name}</Text>
        <Text style={styles.label}>On hand now: {vm.onHand}</Text>
        <SelectField label="What happened?" value={values.mode} options={STOCK_ADJUST_OPTIONS} onChange={(v) => setValue('mode', v)} />
        <Row>
          <FormField style={styles.grow} label={vm.quantityLabel} value={values.quantity} onChangeText={(v) => setValue('quantity', v)} error={errors.quantity} keyboardType="decimal-pad" />
          <DateField style={styles.grow} label="Date" value={values.occurredOn} onChangeText={(v) => setValue('occurredOn', v)} error={errors.occurredOn} />
        </Row>
        <FormField label={vm.reasonLabel} value={values.reason} onChangeText={(v) => setValue('reason', v)} error={errors.reason} placeholder={values.mode === 'count' ? 'e.g. Month-end count' : 'e.g. Damaged, expired, a gift'} />
        {vm.preview ? <Text style={styles.preview}>{vm.preview}</Text> : null}
        {vm.goesNegative ? <Notice>This takes out more than you have on record. Check the count, or count the stock instead.</Notice> : null}
      </Panel>
      {vm.canSave ? (
        <Button mode="contained" onPress={vm.submit} loading={vm.busy} disabled={vm.busy}>
          Save
        </Button>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  figure: { gap: 2 },
  label: { color: supporting.mutedText },
  value: { fontWeight: '700', color: palette.deepTeal },
  movement: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: supporting.line },
  movementText: { flex: 1, minWidth: 0, gap: 2 },
  movementTitle: { color: supporting.ink },
  preview: { fontWeight: '700', color: palette.deepTeal },
  grow: { flex: 1, minWidth: 0 },
});
