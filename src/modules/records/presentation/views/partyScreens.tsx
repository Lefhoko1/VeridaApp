import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Divider, List, Text } from 'react-native-paper';

import {
  Button,
  DataTable,
  DetailPanel,
  EmptyState,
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
  StatusPill,
  palette,
  spacing,
  supporting,
  useWideLayout,
} from '@/design-system';

import type { PartyKind } from '../../domain/payments';
import { usePartyDetailViewModel, usePartyFormViewModel, usePartyListViewModel } from '../viewmodels/usePartyViewModels';
import { ListShell } from './recordLists';

// Customers & Suppliers: who the business sells to and buys from, and what each still owes or is owed.
export function PartyList({ kind, header, onCreate, onOpen }: { kind: PartyKind; header?: ReactNode; onCreate: () => void; onOpen: (id: string) => void }) {
  const vm = usePartyListViewModel(kind);
  const wide = useWideLayout();
  const filter = <SelectField label="Show" hideLabel={wide} value={vm.filter} options={vm.filterOptions} onChange={(value) => vm.setFilter(value as typeof vm.filter)} />;
  return (
    <ListShell
      header={header}
      searchPlaceholder={`Search ${vm.words.many.toLowerCase()}`}
      search={vm.search}
      onSearch={vm.setSearch}
      loading={vm.loading}
      error={vm.error}
      onRetry={vm.retry}
      filters={
        <>
          {wide ? <View style={styles.filter}>{filter}</View> : filter}
          {vm.owed ? <Text style={styles.owed}>{kind === 'customer' ? `Customers owe you ${vm.owed}` : `You owe suppliers ${vm.owed}`}</Text> : null}
        </>
      }
      isEmpty={vm.items.length === 0}
      empty={
        vm.totalCount === 0 ? (
          <EmptyState
            illustration="people"
            title={`No ${vm.words.many.toLowerCase()} yet.`}
            description={kind === 'customer' ? 'Add the people and businesses you sell to, or choose one when you record a sale.' : 'Add who you buy from, or choose one when you record an expense.'}
          />
        ) : (
          <EmptyState illustration="people" title="No one matches." description="Try another search or show all." />
        )
      }
      actions={
        vm.canCreate ? (
          <Button mode="contained" icon="plus" onPress={onCreate}>
            {vm.words.add}
          </Button>
        ) : null
      }
    >
      {wide ? (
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
                <View>
                  <Text style={styles.strong}>{item.name}</Text>
                  {item.contact ? <Text style={styles.muted}>{item.contact}</Text> : null}
                </View>
              ),
            },
            { key: 'count', title: vm.words.Activity, render: (item) => String(item.count) },
            { key: 'last', title: vm.words.last, render: (item) => item.lastOn },
            { key: 'owed', title: 'Owing', render: (item) => (item.outstanding ? <StatusPill label={item.outstanding} tone="warn" /> : item.isActive ? '—' : <StatusPill label="Inactive" tone="neutral" />) },
            { key: 'total', title: vm.words.total, align: 'right', render: (item) => <Text style={styles.amount}>{item.total}</Text> },
          ]}
        />
      ) : (
        vm.items.map((item, index) => (
          <View key={item.id}>
            {index > 0 ? <Divider /> : null}
            <List.Item
              title={item.name}
              description={[item.activity, item.contact].filter(Boolean).join('\n')}
              descriptionNumberOfLines={2}
              onPress={() => onOpen(item.id)}
              right={() => (item.outstanding ? <StatusPill label={`Owing ${item.outstanding}`} tone="warn" /> : item.isActive ? null : <StatusPill label="Inactive" tone="neutral" />)}
            />
          </View>
        ))
      )}
    </ListShell>
  );
}

export function PartyProfileScreen({
  kind,
  partyId,
  onEdit,
  onRecord,
  onOpenRecord,
}: {
  kind: PartyKind;
  partyId: string;
  onEdit: () => void;
  onRecord: (name: string) => void;
  onOpenRecord: (id: string) => void;
}) {
  const vm = usePartyDetailViewModel({ kind, partyId });
  if (vm.loading) return <LoadingView />;
  if (vm.error || !vm.party) return <ErrorView message={vm.error ?? `This ${vm.words.one} could not be found.`} />;
  const { party, figures } = vm;
  return (
    <Screen>
      <ProfileHeader
        icon={kind === 'customer' ? 'account-heart-outline' : 'truck-outline'}
        title={party.name}
        subtitle={vm.words.One}
        value={figures.total}
        status={party.isActive ? { label: 'Active', tone: 'ok' } : { label: 'Inactive', tone: 'neutral' }}
      />
      {figures.owes ? (
        <Notice title={vm.words.owed} tone="info">
          {figures.outstanding} is unpaid on recorded {vm.words.activity}.
        </Notice>
      ) : null}
      <DetailPanel
        rows={[
          { label: kind === 'customer' ? 'Sales' : 'Purchases', value: figures.count, half: true },
          { label: vm.words.last, value: figures.lastOn, half: true },
          { label: 'Phone', value: party.phone, half: true },
          { label: 'Email', value: party.email, half: true },
          { label: 'Location', value: party.location },
          { label: 'Notes', value: party.notes },
        ]}
      />
      <Panel>
        <SectionHeader
          title={kind === 'customer' ? 'Sales' : 'Purchases'}
          action={
            vm.canRecord && party.isActive ? (
              <Button compact icon="plus" onPress={() => onRecord(party.name)}>
                {kind === 'customer' ? 'Record a sale' : 'Record an expense'}
              </Button>
            ) : undefined
          }
        />
        {vm.history.loading ? (
          <LoadingView />
        ) : vm.history.error ? (
          <ErrorView message={vm.history.error} />
        ) : vm.history.items.length === 0 ? (
          <Text style={styles.muted}>Nothing recorded yet.</Text>
        ) : (
          vm.history.items.map((item) => (
            <Pressable key={item.id} onPress={() => onOpenRecord(item.id)} style={styles.historyRow} accessibilityRole="button">
              <View style={styles.historyText}>
                <Text style={[styles.strong, item.voided && styles.struck]}>{item.title}</Text>
                <Text style={styles.muted}>{item.date}</Text>
              </View>
              {item.voided ? <StatusPill label="Voided" tone="danger" /> : <Text style={styles.amount}>{item.amount}</Text>}
            </Pressable>
          ))
        )}
      </Panel>
      {vm.canEdit ? (
        <Row wrap gap={spacing.sm}>
          <Button mode="contained" icon="pencil-outline" onPress={onEdit}>
            Edit details
          </Button>
          <Button onPress={vm.toggleActive} disabled={vm.busy}>
            {party.isActive ? 'No longer active' : 'Make active again'}
          </Button>
        </Row>
      ) : null}
    </Screen>
  );
}

export function PartyFormScreen({ kind, partyId, onDone }: { kind: PartyKind; partyId?: string; onDone: (id: string) => void }) {
  const vm = usePartyFormViewModel({ kind, partyId, onDone });
  if (vm.loading) return <LoadingView />;
  if (vm.loadError) return <ErrorView message={vm.loadError} />;
  const { values, errors, setValue } = vm.form;
  const readOnly = !vm.canSave;
  return (
    <Screen variant="form">
      <Panel>
        <FormField label="Name" value={values.name} onChangeText={(v) => setValue('name', v)} error={errors.name} disabled={readOnly} />
        <FieldGrid>
          <FormField label="Phone (optional)" value={values.phone} onChangeText={(v) => setValue('phone', v)} error={errors.phone} keyboardType="phone-pad" disabled={readOnly} />
          <FormField label="Email (optional)" value={values.email} onChangeText={(v) => setValue('email', v)} error={errors.email} keyboardType="email-address" autoCapitalize="none" disabled={readOnly} />
        </FieldGrid>
        <FormField label="Location (optional)" value={values.location} onChangeText={(v) => setValue('location', v)} error={errors.location} placeholder="e.g. Mogoditshane, plot 123" disabled={readOnly} />
        <FormField label="Notes (optional)" value={values.notes} onChangeText={(v) => setValue('notes', v)} error={errors.notes} multiline disabled={readOnly} />
      </Panel>
      {vm.canSave ? (
        <Button mode="contained" onPress={vm.submit} loading={vm.busy} disabled={vm.busy}>
          {vm.isEditing ? 'Save changes' : vm.words.add}
        </Button>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filter: { width: 180 },
  owed: { color: supporting.coralText, fontWeight: '600', alignSelf: 'center' },
  strong: { color: supporting.ink, fontWeight: '600' },
  muted: { color: supporting.mutedText },
  amount: { fontWeight: '700', color: palette.deepTeal },
  struck: { textDecorationLine: 'line-through' },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: supporting.line },
  historyText: { flex: 1, minWidth: 0, gap: 2 },
});
