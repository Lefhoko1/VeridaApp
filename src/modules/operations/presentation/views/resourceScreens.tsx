import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Chip, Divider, Icon, List, SegmentedButtons, Text } from 'react-native-paper';

import {
  Button,
  DataTable,
  DateField,
  DetailPanel,
  EmptyState,
  ErrorView,
  FieldGrid,
  FormField,
  LoadingView,
  Panel,
  ProfileHeader,
  Row,
  Screen,
  SectionHeader,
  SegmentedControl,
  SelectField,
  StatusPill,
  palette,
  spacing,
  supporting,
  useWideLayout,
} from '@/design-system';

import { PAY_PERIOD_OPTIONS } from '../../domain/validation';
import {
  ASSET_KIND_OPTIONS,
  ASSET_STATUS_OPTIONS,
  CONDITION_OPTIONS,
  EMPLOYMENT_OPTIONS,
  STAFF_STATUS_OPTIONS,
  useAssetDetailViewModel,
  useAssetFormViewModel,
  useAssetListViewModel,
  useResourceKinds,
  useStaffDetailViewModel,
  useStaffFormViewModel,
  useStaffListViewModel,
  type ResourceKind,
} from '../viewmodels/useResourceViewModels';
import { FlockListScreen } from './operationsScreens';

export type { ResourceKind };

type ResourcesListProps = {
  header?: ReactNode;
  onNewStaff: () => void;
  onOpenStaff: (id: string) => void;
  onNewAsset: () => void;
  onOpenAsset: (id: string) => void;
  onNewFlock: () => void;
  onOpenFlock: (id: string) => void;
};

// People & Business Resources: who works in the business and what it owns. Flocks are one kind of
// resource, shown where the business keeps them.
export function ResourcesList({ header, onNewStaff, onOpenStaff, onNewAsset, onOpenAsset, onNewFlock, onOpenFlock }: ResourcesListProps) {
  const options = useResourceKinds();
  const wide = useWideLayout();
  const [chosen, setKind] = useState<ResourceKind | null>(null);
  // Until a choice is made, or if the choice is no longer offered, the first kind shows.
  const kind: ResourceKind = chosen && options.some((option) => option.value === chosen) ? chosen : (options[0]?.value ?? 'assets');
  const toggle =
    options.length > 1 ? (
      wide ? (
        <SegmentedControl options={options} value={kind} onChange={setKind} label="Resources" />
      ) : (
        <SegmentedButtons value={kind} onValueChange={(value) => setKind(value as ResourceKind)} buttons={options} density="small" />
      )
    ) : null;
  const top = (
    <>
      {header}
      {toggle}
    </>
  );
  if (kind === 'flocks') return <FlockListScreen header={top} onCreate={onNewFlock} onOpen={onOpenFlock} />;
  if (kind === 'staff') return <StaffList header={top} onCreate={onNewStaff} onOpen={onOpenStaff} />;
  return <AssetList header={top} onCreate={onNewAsset} onOpen={onOpenAsset} />;
}

function Figures({ items }: { items: { label: string; value: string; warn?: boolean }[] }) {
  return (
    <Panel>
      <View style={styles.tiles}>
        {items.map((item) => (
          <View key={item.label} style={styles.tile}>
            <Text variant="labelMedium" style={styles.muted}>{item.label}</Text>
            <Text variant="titleLarge" style={[styles.figure, item.warn && styles.warn]}>{item.value}</Text>
          </View>
        ))}
      </View>
    </Panel>
  );
}

function StaffList({ header, onCreate, onOpen }: { header: ReactNode; onCreate: () => void; onOpen: (id: string) => void }) {
  const vm = useStaffListViewModel();
  const wide = useWideLayout();
  if (vm.loading) return <LoadingView />;
  if (vm.error) return <ErrorView message={vm.error} onRetry={vm.retry} />;
  return (
    <Screen>
      {header}
      {vm.activeCount > 0 ? (
        <Figures
          items={[
            { label: 'Working here', value: String(vm.activeCount) },
            ...(vm.monthlyPay ? [{ label: 'Monthly pay', value: vm.monthlyPay }] : []),
            ...(vm.leftCount > 0 ? [{ label: 'Have left', value: String(vm.leftCount) }] : []),
          ]}
        />
      ) : null}
      <Row wrap gap={spacing.sm}>
        {vm.canCreate ? (
          <Button mode="contained" icon="account-plus-outline" onPress={onCreate}>
            Add staff member
          </Button>
        ) : null}
        {vm.leftCount > 0 ? (
          <Chip selected={vm.showLeft} showSelectedOverlay onPress={() => vm.setShowLeft(!vm.showLeft)}>
            Include {vm.leftCount} who left
          </Chip>
        ) : null}
      </Row>
      {vm.items.length === 0 ? (
        <EmptyState illustration="people" title="No staff yet." description="Add the people who work in the business, with their role and pay." />
      ) : wide ? (
        <DataTable
          rows={vm.items}
          rowKey={(item) => item.id}
          rowLabel={(item) => item.name}
          onRowPress={(item) => onOpen(item.id)}
          columns={[
            { key: 'name', title: 'Name', flex: 1.6, render: (item) => <Text style={styles.strong}>{item.name}</Text> },
            { key: 'role', title: 'Role', flex: 1.6, render: (item) => item.role },
            { key: 'phone', title: 'Phone', render: (item) => item.phone ?? '—' },
            { key: 'pay', title: 'Pay', render: (item) => item.pay ?? '—' },
            { key: 'status', title: 'Status', render: (item) => <StatusPill label={item.left ? 'Has left' : 'Active'} tone={item.left ? 'neutral' : 'ok'} /> },
          ]}
        />
      ) : (
        <Panel style={styles.list}>
          {vm.items.map((item, index) => (
            <View key={item.id}>
              {index > 0 ? <Divider /> : null}
              <List.Item
                title={item.name}
                description={[item.role, item.pay].filter(Boolean).join(' · ')}
                onPress={() => onOpen(item.id)}
                left={(props) => <List.Icon {...props} icon="account-outline" />}
                right={() => (item.left ? <StatusPill label="Has left" tone="neutral" /> : null)}
              />
            </View>
          ))}
        </Panel>
      )}
    </Screen>
  );
}

function AssetList({ header, onCreate, onOpen }: { header: ReactNode; onCreate: () => void; onOpen: (id: string) => void }) {
  const vm = useAssetListViewModel();
  const wide = useWideLayout();
  if (vm.loading) return <LoadingView />;
  if (vm.error) return <ErrorView message={vm.error} onRetry={vm.retry} />;
  return (
    <Screen>
      {header}
      {vm.inUseCount > 0 ? (
        <Figures
          items={[
            { label: 'Assets in use', value: String(vm.inUseCount) },
            { label: 'Worth', value: vm.value },
            { label: 'Need attention', value: String(vm.needsAttention), warn: vm.needsAttention > 0 },
          ]}
        />
      ) : null}
      <Row wrap gap={spacing.sm}>
        {vm.canCreate ? (
          <Button mode="contained" icon="plus" onPress={onCreate}>
            Add asset
          </Button>
        ) : null}
        {vm.disposedCount > 0 ? (
          <Chip selected={vm.showDisposed} showSelectedOverlay onPress={() => vm.setShowDisposed(!vm.showDisposed)}>
            Include {vm.disposedCount} disposed
          </Chip>
        ) : null}
      </Row>
      {vm.items.length === 0 ? (
        <EmptyState illustration="other" title="No assets yet." description="Add the equipment, vehicles, buildings, land and animals the business owns, so you know what you have and what it is worth." />
      ) : wide ? (
        <DataTable
          rows={vm.items}
          rowKey={(item) => item.id}
          rowLabel={(item) => item.name}
          onRowPress={(item) => onOpen(item.id)}
          columns={[
            {
              key: 'name',
              title: 'Name',
              flex: 2,
              render: (item) => (
                <Row gap={spacing.sm}>
                  <Icon source={item.icon} size={20} color={palette.deepTeal} />
                  <Text style={styles.strong}>{item.name}</Text>
                </Row>
              ),
            },
            { key: 'kind', title: 'Kind', render: (item) => item.kind },
            { key: 'condition', title: 'Condition', render: (item) => <StatusPill label={item.condition.label} tone={item.condition.tone} /> },
            { key: 'value', title: 'Value', align: 'right', render: (item) => <Text style={styles.figure}>{item.valueText}</Text> },
          ]}
        />
      ) : (
        <Panel style={styles.list}>
          {vm.items.map((item, index) => (
            <View key={item.id}>
              {index > 0 ? <Divider /> : null}
              <List.Item
                title={item.name}
                description={`${item.detail} · ${item.valueText}`}
                onPress={() => onOpen(item.id)}
                left={(props) => <List.Icon {...props} icon={item.icon} />}
                right={() => <StatusPill label={item.condition.label} tone={item.condition.tone} />}
              />
            </View>
          ))}
        </Panel>
      )}
    </Screen>
  );
}

export function StaffProfileScreen({ staffId, onEdit, onOpenAsset }: { staffId: string; onEdit: () => void; onOpenAsset: (id: string) => void }) {
  const vm = useStaffDetailViewModel(staffId);
  if (vm.loading) return <LoadingView />;
  if (vm.error || !vm.person) return <ErrorView message={vm.error ?? 'This person could not be found.'} />;
  const { person } = vm;
  return (
    <Screen>
      <ProfileHeader
        icon="account-outline"
        title={person.fullName}
        subtitle={[person.jobTitle, vm.employment].filter(Boolean).join(' · ')}
        value={vm.pay ?? undefined}
        status={person.status === 'active' ? { label: 'Active', tone: 'ok' } : { label: 'Has left', tone: 'neutral' }}
      />
      <DetailPanel
        rows={[
          { label: 'Phone', value: person.phone, half: true },
          { label: 'Pay', value: vm.pay, half: true },
          { label: 'Started', value: vm.startOn, half: true },
          { label: 'Last day', value: vm.endOn, half: true },
          { label: 'Notes', value: person.notes },
        ]}
      />
      {vm.keeps.length > 0 ? (
        <Panel>
          <SectionHeader title="Looks after" />
          {vm.keeps.map((asset) => (
            <Pressable key={asset.id} onPress={() => onOpenAsset(asset.id)} style={styles.linkRow} accessibilityRole="button">
              <Text style={styles.strong}>{asset.name}</Text>
            </Pressable>
          ))}
        </Panel>
      ) : null}
      {vm.canEdit ? (
        <Button mode="contained" icon="pencil-outline" onPress={onEdit}>
          Edit details
        </Button>
      ) : null}
    </Screen>
  );
}

export function StaffFormScreen({ staffId, onDone }: { staffId?: string; onDone: (id: string) => void }) {
  const vm = useStaffFormViewModel({ staffId, onDone });
  if (vm.loading) return <LoadingView />;
  if (vm.loadError) return <ErrorView message={vm.loadError} />;
  const { values, errors, setValue } = vm.form;
  const readOnly = !vm.canSave;
  return (
    <Screen variant="form">
      <Panel>
        <FieldGrid>
          <FormField label="Full name" value={values.fullName} onChangeText={(v) => setValue('fullName', v)} error={errors.fullName} disabled={readOnly} />
          <FormField label="Job or role (optional)" value={values.jobTitle} onChangeText={(v) => setValue('jobTitle', v)} error={errors.jobTitle} placeholder="e.g. Shop assistant" disabled={readOnly} />
          <FormField label="Phone (optional)" value={values.phone} onChangeText={(v) => setValue('phone', v)} error={errors.phone} keyboardType="phone-pad" disabled={readOnly} />
          <SelectField label="Works as" value={values.employmentType} options={EMPLOYMENT_OPTIONS} onChange={(v) => setValue('employmentType', v)} disabled={readOnly} />
        </FieldGrid>
      </Panel>
      <Panel>
        <FieldGrid>
          <FormField label="Pay (optional)" value={values.payAmount} onChangeText={(v) => setValue('payAmount', v)} error={errors.payAmount} keyboardType="decimal-pad" disabled={readOnly} />
          <SelectField label="How often" value={values.payPeriod} options={PAY_PERIOD_OPTIONS} onChange={(v) => setValue('payPeriod', v)} error={errors.payPeriod} disabled={readOnly} />
          <DateField label="Started (optional)" value={values.startOn} onChangeText={(v) => setValue('startOn', v)} error={errors.startOn} disabled={readOnly} />
          <SelectField label="Status" value={values.status} options={STAFF_STATUS_OPTIONS} onChange={(v) => setValue('status', v)} disabled={readOnly} />
          {values.status === 'left' ? <DateField label="Last day (optional)" value={values.endOn} onChangeText={(v) => setValue('endOn', v)} error={errors.endOn} disabled={readOnly} /> : null}
        </FieldGrid>
        <FormField label="Notes (optional)" value={values.notes} onChangeText={(v) => setValue('notes', v)} error={errors.notes} multiline disabled={readOnly} />
      </Panel>
      {vm.canSave ? (
        <Button mode="contained" onPress={vm.submit} loading={vm.busy} disabled={vm.busy}>
          {vm.isEditing ? 'Save changes' : 'Add staff member'}
        </Button>
      ) : null}
    </Screen>
  );
}

export function AssetProfileScreen({ assetId, onEdit, onOpenStaff }: { assetId: string; onEdit: () => void; onOpenStaff: (id: string) => void }) {
  const vm = useAssetDetailViewModel(assetId);
  if (vm.loading) return <LoadingView />;
  if (vm.error || !vm.asset) return <ErrorView message={vm.error ?? 'This asset could not be found.'} />;
  const { asset } = vm;
  return (
    <Screen>
      <ProfileHeader icon={vm.icon} title={asset.name} subtitle={vm.kind} value={vm.currentValue ?? vm.purchaseValue ?? undefined} status={vm.condition ?? undefined} />
      <DetailPanel
        rows={[
          { label: 'Bought or acquired', value: vm.acquiredOn, half: true },
          { label: 'What it cost', value: vm.purchaseValue, half: true },
          { label: 'Worth now', value: vm.currentValue, half: true },
          { label: 'Where it is', value: asset.location, half: true },
          { label: 'Sold or got rid of', value: vm.disposedOn },
          { label: 'Notes', value: asset.notes },
        ]}
      />
      {vm.keeper ? (
        <Panel>
          <SectionHeader title="Looked after by" />
          <Pressable onPress={() => onOpenStaff(vm.keeper?.id ?? '')} style={styles.linkRow} accessibilityRole="button">
            <Text style={styles.strong}>{vm.keeper.name}</Text>
          </Pressable>
        </Panel>
      ) : null}
      {vm.canEdit ? (
        <Button mode="contained" icon="pencil-outline" onPress={onEdit}>
          Edit asset
        </Button>
      ) : null}
    </Screen>
  );
}

export function AssetFormScreen({ assetId, onDone }: { assetId?: string; onDone: (id: string) => void }) {
  const vm = useAssetFormViewModel({ assetId, onDone });
  if (vm.loading) return <LoadingView />;
  if (vm.loadError) return <ErrorView message={vm.loadError} />;
  const { values, errors, setValue } = vm.form;
  const readOnly = !vm.canSave;
  return (
    <Screen variant="form">
      <Panel>
        <FieldGrid>
          <FormField label="Name" value={values.name} onChangeText={(v) => setValue('name', v)} error={errors.name} placeholder="e.g. Delivery bakkie" disabled={readOnly} />
          <SelectField label="Kind" value={values.kind} options={ASSET_KIND_OPTIONS} onChange={(v) => setValue('kind', v)} disabled={readOnly} />
          <SelectField label="Condition" value={values.condition} options={CONDITION_OPTIONS} onChange={(v) => setValue('condition', v)} disabled={readOnly} />
          <FormField label="Where it is (optional)" value={values.location} onChangeText={(v) => setValue('location', v)} error={errors.location} disabled={readOnly} />
          {vm.keeperOptions ? <SelectField label="Looked after by (optional)" value={values.keeperId} options={vm.keeperOptions} onChange={(v) => setValue('keeperId', v)} disabled={readOnly} /> : null}
        </FieldGrid>
      </Panel>
      <Panel>
        <FieldGrid>
          <DateField label="Bought or acquired (optional)" value={values.acquiredOn} onChangeText={(v) => setValue('acquiredOn', v)} error={errors.acquiredOn} disabled={readOnly} />
          <FormField label="What it cost (optional)" value={values.purchaseValue} onChangeText={(v) => setValue('purchaseValue', v)} error={errors.purchaseValue} keyboardType="decimal-pad" disabled={readOnly} />
          <FormField label="What it is worth now (optional)" value={values.currentValue} onChangeText={(v) => setValue('currentValue', v)} error={errors.currentValue} keyboardType="decimal-pad" disabled={readOnly} />
          <SelectField label="Status" value={values.status} options={ASSET_STATUS_OPTIONS} onChange={(v) => setValue('status', v)} disabled={readOnly} />
          {values.status === 'disposed' ? <DateField label="When" value={values.disposedOn} onChangeText={(v) => setValue('disposedOn', v)} error={errors.disposedOn} disabled={readOnly} /> : null}
        </FieldGrid>
        <FormField label="Notes (optional)" value={values.notes} onChangeText={(v) => setValue('notes', v)} error={errors.notes} multiline disabled={readOnly} />
      </Panel>
      {vm.canSave ? (
        <Button mode="contained" onPress={vm.submit} loading={vm.busy} disabled={vm.busy}>
          {vm.isEditing ? 'Save changes' : 'Add asset'}
        </Button>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.xs, gap: 0 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: '30%', minWidth: 120, backgroundColor: palette.softMint, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16 },
  muted: { color: supporting.mutedText },
  figure: { fontWeight: '700', color: palette.deepTeal },
  warn: { color: supporting.coralText },
  strong: { color: supporting.ink, fontWeight: '600' },
  linkRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: supporting.line },
});
