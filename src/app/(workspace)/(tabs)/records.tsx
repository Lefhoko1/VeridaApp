import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip, SegmentedButtons } from 'react-native-paper';

import { PillTabs, SegmentedControl, spacing, useWideLayout } from '@/design-system';
import { ActivityList, ResourcesList } from '@/modules/operations';
import { AllRecordsList, ExpenseList, PartyList, PaymentList, ProductListScreen, SalesList, type PartyKind } from '@/modules/records';

// Records in four areas: what the business does with money, what it sells and keeps, who it deals
// with, and the people and things it works with.
type RecordArea = 'transactions' | 'inventory' | 'contacts' | 'resources';
type RecordTab = 'all' | 'sales' | 'expenses' | 'activity' | 'payments';

const AREAS: { value: RecordArea; label: string; short: string }[] = [
  { value: 'transactions', label: 'Financial Records & Transactions', short: 'Transactions' },
  { value: 'inventory', label: 'Products & Inventory', short: 'Products & Inventory' },
  { value: 'contacts', label: 'Customers & Suppliers', short: 'Customers & Suppliers' },
  { value: 'resources', label: 'People & Business Resources', short: 'People & Resources' },
];

// REC-01: All records first, and the default.
const TABS: { value: RecordTab; label: string }[] = [
  { value: 'all', label: 'All records' },
  { value: 'sales', label: 'Sales' },
  { value: 'expenses', label: 'Expenses' },
  { value: 'activity', label: 'Activity' },
  { value: 'payments', label: 'Payments' },
];

const PARTIES: { value: PartyKind; label: string }[] = [
  { value: 'customer', label: 'Customers' },
  { value: 'supplier', label: 'Suppliers' },
];

const openRecord = (type: 'sale' | 'expense' | 'activity', id: string) => {
  if (type === 'sale') router.push({ pathname: '/sales/[id]', params: { id } });
  else if (type === 'expense') router.push({ pathname: '/expenses/[id]', params: { id } });
  else router.push({ pathname: '/activities/[id]', params: { id } });
};

const addRecord = (type: 'sale' | 'expense' | 'activity' | 'payment') => {
  if (type === 'sale') router.push('/sales/new');
  else if (type === 'expense') router.push('/expenses/new');
  else if (type === 'activity') router.push('/activities/new');
  else router.push('/payments/new');
};

// On a wide window the choices are the design's pills, wrapping if need be. On a phone the row scrolls sideways.
function TabRow<V extends string>({ options, value, onChange, wide }: { options: { value: V; label: string }[]; value: V; onChange: (value: V) => void; wide: boolean }) {
  if (wide) return <PillTabs options={options} value={value} onChange={onChange} />;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabs} contentContainerStyle={styles.tabRow} accessibilityRole="tablist">
      {options.map((item) => (
        <Chip key={item.value} selected={value === item.value} showSelectedOverlay onPress={() => onChange(item.value)} accessibilityRole="tab" accessibilityState={{ selected: value === item.value }}>
          {item.label}
        </Chip>
      ))}
    </ScrollView>
  );
}

// Records and operations are separate modules. This route is where they meet on one screen.
export default function RecordsRoute() {
  const [area, setArea] = useState<RecordArea>('transactions');
  const [tab, setTab] = useState<RecordTab>('all');
  const [party, setParty] = useState<PartyKind>('customer');
  const wide = useWideLayout();

  const areaRow = <TabRow options={AREAS.map((item) => ({ value: item.value, label: wide ? item.label : item.short }))} value={area} onChange={setArea} wide={wide} />;
  const withSub = (sub: ReactNode) => (
    <View style={styles.header}>
      {areaRow}
      {sub}
    </View>
  );

  if (area === 'inventory') {
    return <ProductListScreen header={areaRow} onCreate={() => router.push('/products/new')} onOpen={(id) => router.push({ pathname: '/products/[id]', params: { id } })} />;
  }
  if (area === 'contacts') {
    const toggle = wide ? (
      <SegmentedControl options={PARTIES} value={party} onChange={setParty} label="Customers or suppliers" />
    ) : (
      <SegmentedButtons value={party} onValueChange={(value) => setParty(value as PartyKind)} buttons={PARTIES} density="small" />
    );
    const base = party === 'customer' ? '/customers' : '/suppliers';
    return (
      <PartyList
        key={party}
        kind={party}
        header={withSub(toggle)}
        onCreate={() => router.push(`${base}/new` as '/customers/new')}
        onOpen={(id) => router.push({ pathname: party === 'customer' ? '/customers/[id]' : '/suppliers/[id]', params: { id } })}
      />
    );
  }
  if (area === 'resources') {
    return (
      <ResourcesList
        header={areaRow}
        onNewStaff={() => router.push('/staff/new')}
        onOpenStaff={(id) => router.push({ pathname: '/staff/[id]', params: { id } })}
        onNewAsset={() => router.push('/assets/new')}
        onOpenAsset={(id) => router.push({ pathname: '/assets/[id]', params: { id } })}
        onNewFlock={() => router.push('/flocks/new')}
        onOpenFlock={(id) => router.push({ pathname: '/flocks/[id]', params: { id } })}
      />
    );
  }

  const header = withSub(<TabRow options={TABS} value={tab} onChange={setTab} wide={wide} />);
  switch (tab) {
    case 'sales':
      return <SalesList header={header} onCreate={() => router.push('/sales/new')} onImport={() => router.push('/import/sales')} onOpen={(id) => openRecord('sale', id)} />;
    case 'expenses':
      return <ExpenseList header={header} onCreate={() => router.push('/expenses/new')} onImport={() => router.push('/import/expenses')} onOpen={(id) => openRecord('expense', id)} />;
    case 'activity':
      return (
        <ActivityList
          header={header}
          onCreate={() => router.push('/activities/new')}
          onImport={() => router.push('/import/activity')}
          onOpen={(id) => openRecord('activity', id)}
          onOpenFlocks={() => router.push('/flocks')}
          onChooseActivities={() => router.push('/activities/settings')}
        />
      );
    case 'payments':
      return (
        <PaymentList
          header={header}
          onCreate={() => router.push('/payments/new')}
          onOpen={(id) => router.push({ pathname: '/payments/[id]', params: { id } })}
          onManageMethods={() => router.push('/payments/methods')}
        />
      );
    default:
      return (
        <AllRecordsList
          header={header}
          onAdd={addRecord}
          onOpen={openRecord}
          onEdit={(type, id) => router.push({ pathname: type === 'sale' ? '/sales/[id]/edit' : '/expenses/[id]/edit', params: { id } })}
          onRecordPayment={(type, id) => router.push({ pathname: '/payments/new', params: type === 'sale' ? { sale: id } : { expense: id } })}
        />
      );
  }
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm },
  tabs: { flexGrow: 0, flexShrink: 0 },
  tabRow: { flexDirection: 'row', gap: 6, paddingVertical: 4, alignItems: 'center' },
});
