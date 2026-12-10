import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Chip } from 'react-native-paper';

import { PillTabs, useWideLayout } from '@/design-system';
import { ActivityList } from '@/modules/operations';
import { AllRecordsList, ExpenseList, PaymentList, SalesList } from '@/modules/records';

type RecordTab = 'all' | 'sales' | 'expenses' | 'activity' | 'payments';

// REC-01: All records first, and the default.
const TABS: { value: RecordTab; label: string }[] = [
  { value: 'all', label: 'All records' },
  { value: 'sales', label: 'Sales' },
  { value: 'expenses', label: 'Expenses' },
  { value: 'activity', label: 'Activity' },
  { value: 'payments', label: 'Payments' },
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

// Records and operations are separate modules. This route is where they meet on one screen.
export default function RecordsRoute() {
  const [tab, setTab] = useState<RecordTab>('all');
  const wide = useWideLayout();
  const chips = TABS.map((item) => (
    <Chip key={item.value} selected={tab === item.value} showSelectedOverlay onPress={() => setTab(item.value)} accessibilityRole="tab" accessibilityState={{ selected: tab === item.value }}>
      {item.label}
    </Chip>
  ));
  // On a wide window the tabs are the design's pills, wrapping if need be. On a phone the row scrolls sideways.
  const header = wide ? (
    <PillTabs options={TABS} value={tab} onChange={setTab} />
  ) : (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabs} contentContainerStyle={styles.tabRow} accessibilityRole="tablist">
      {chips}
    </ScrollView>
  );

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
  tabs: { flexGrow: 0, flexShrink: 0 },
  tabRow: { flexDirection: 'row', gap: 6, paddingVertical: 4, alignItems: 'center' },
});
