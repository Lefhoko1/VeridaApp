import { StyleSheet, View } from 'react-native';
import { Dialog, Divider, List, Portal, Text } from 'react-native-paper';

import { formatDate, formatQuantity } from '@/core/format/format';
import {
  Button,
  BarRow,
  Columns,
  DataTable,
  EmptyState,
  ErrorView,
  HeroCard,
  LabelValue,
  LoadingView,
  MetricCard,
  MetricGrid,
  Notice,
  PageIntro,
  Panel,
  PressableScale,
  Row,
  Screen,
  SectionHeader,
  SidePanel,
  StatusPill,
  palette,
  radius,
  spacing,
  supporting,
  IconTile,
  motion,
  useWideLayout,
  type TableColumn,
} from '@/design-system';

import { PeriodSelector } from '../components/PeriodSelector';
import { useDashboardViewModel, type PresentedKpi } from '../viewmodels/useAnalyticsViewModels';

const KIND_LABEL = {
  sale: 'Sale',
  expense: 'Expense',
  activity: 'Activity',
} as const;

const ACTIVITY_TILE = {
  sale: { icon: 'cash-plus', tone: 'mint' },
  expense: { icon: 'cash-minus', tone: 'coral' },
  activity: { icon: 'clipboard-text-outline', tone: 'neutral' },
} as const;

export function DashboardScreen({ onAddRecord, onViewRecords }: { onAddRecord: () => void; onViewRecords: () => void }) {
  const vm = useDashboardViewModel();
  const wide = useWideLayout();

  const chart = (
    <Panel>
      <SectionHeader
        title={vm.chartTitle}
        description={wide ? `A simple view of the information you have recorded, ${vm.period.label.toLowerCase()}.` : "A simple view of the information you've recorded"}
      />
      {vm.bars.hasData ? (
        <>
          <BarRow label="Revenue" ratio={vm.bars.revenue.ratio} value={vm.bars.revenue.display} />
          <BarRow label="Expenses" ratio={vm.bars.expenses.ratio} value={vm.bars.expenses.display} tone="coral" delay={motion.stagger * 2} />
        </>
      ) : (
        <EmptyState illustration="growth" title="Add your first record to see your activity here." />
      )}
    </Panel>
  );

  const more =
    vm.otherKpis.length > 0 ? (
      <Panel>
        <SectionHeader title="More measures" description={wide ? 'Select one to see how it is calculated.' : 'Tap one to see how it is calculated.'} />
        {vm.otherKpis.map((kpi, index) =>
          wide ? (
            <PressableScale
              key={kpi.code}
              onPress={() => vm.selectKpi(kpi.code)}
              accessibilityRole="button"
              accessibilityLabel={`${kpi.name}: ${kpi.display}, ${kpi.statusChip.label}`}
              style={[styles.measureRow, index > 0 && styles.rowRule, vm.selectedKpi?.code === kpi.code && styles.selectedRow]}
            >
              <Text variant="bodyMedium" style={styles.grow}>
                {kpi.name}
              </Text>
              <StatusPill label={kpi.statusChip.label} tone={kpi.statusChip.tone} />
              <Text style={styles.measureValue}>{kpi.display}</Text>
            </PressableScale>
          ) : (
            <View key={kpi.code}>
              {index > 0 ? <Divider /> : null}
              <List.Item title={kpi.name} description={kpi.note ?? undefined} onPress={() => vm.selectKpi(kpi.code)} right={() => <Text style={styles.kpiValue}>{kpi.display}</Text>} />
            </View>
          ),
        )}
      </Panel>
    ) : null;

  const health = (
    <Panel>
      <SectionHeader title="My Business Health" description="How complete is your business information?" />
      {vm.completeness.map((item) => (
        <Row key={item.item}>
          {wide ? null : <IconTile icon={item.isStarted ? 'check' : 'circle-outline'} tone={item.isStarted ? 'mint' : 'neutral'} size={32} />}
          <Text variant="bodyMedium" style={styles.grow}>
            {item.label}
          </Text>
          <StatusPill label={item.isStarted ? 'Started' : 'To set up'} tone={item.isStarted ? 'ok' : 'warn'} />
        </Row>
      ))}
    </Panel>
  );

  const amountOf = (item: (typeof vm.recent)[number]) => (item.amount !== null ? vm.money(item.amount) : `${formatQuantity(item.quantity ?? 0)} ${item.unit ?? ''}`.trim());

  const recentColumns: TableColumn<(typeof vm.recent)[number]>[] = [
    {
      key: 'record',
      title: 'Record',
      flex: 2,
      render: (item) => <Text style={styles.strongCell}>{item.label}</Text>,
    },
    { key: 'type', title: 'Type', render: (item) => KIND_LABEL[item.kind] },
    {
      key: 'date',
      title: 'Date',
      render: (item) => formatDate(item.occurredOn),
    },
    {
      key: 'amount',
      title: 'Amount or quantity',
      align: 'right',
      flex: 1.2,
      render: (item) => <Text style={styles.strongCell}>{amountOf(item)}</Text>,
    },
  ];

  // The website draws recent activity as a table in a card, with a count beneath it.
  const recentWide =
    vm.recent.length === 0 ? (
      <Panel>
        <SectionHeader title="Recent activity" description="The latest information you have recorded." />
        <EmptyState illustration="ledger" title="No records yet." description="Add your first business record to begin." />
      </Panel>
    ) : (
      <Panel>
        <SectionHeader
          title="Recent activity"
          description="The latest information you have recorded."
          action={
            <Button compact onPress={onViewRecords}>
              View records
            </Button>
          }
        />
        <DataTable embedded columns={recentColumns} rows={vm.recent} rowKey={(item) => item.id} />
        <Text variant="bodySmall" style={styles.muted}>
          {vm.recordTotal !== null
            ? `Showing the ${vm.recent.length} most recent of ${vm.recordTotal} records.`
            : vm.recent.length === 1
              ? 'Showing the most recent record.'
              : `Showing the ${vm.recent.length} most recent records.`}
        </Text>
      </Panel>
    );

  const recent = (
    <>
      <SectionHeader
        title="Recent activity"
        description="The latest information you've added"
        action={
          <Button mode="contained-tonal" compact onPress={onViewRecords}>
            View records
          </Button>
        }
      />
      {vm.recent.length === 0 ? (
        <EmptyState illustration="ledger" title="No records yet." description="Add your first business record to begin." />
      ) : (
        <Panel style={styles.list}>
          {vm.recent.map((item, index) => (
            <View key={item.id}>
              {index > 0 ? <Divider /> : null}
              <List.Item
                title={item.label}
                description={formatDate(item.occurredOn)}
                left={() => <IconTile icon={ACTIVITY_TILE[item.kind].icon} tone={ACTIVITY_TILE[item.kind].tone} />}
                right={() => <Text style={styles.kpiValue}>{amountOf(item)}</Text>}
              />
            </View>
          ))}
        </Panel>
      )}
    </>
  );

  return (
    <Screen refreshing={vm.refreshing} onRefresh={vm.refresh}>
      {wide ? (
        // The website: a line of welcome with the reporting period beside it, in place of the hero card.
        <PageIntro
          description="Understand your business. Grow with confidence."
          actions={
            vm.canCreateRecords ? (
              <Button mode="contained" icon="plus" compact onPress={onAddRecord}>
                Add a record
              </Button>
            ) : null
          }
          aside={<PeriodSelector control={vm.periodControl} />}
        />
      ) : (
        <HeroCard
          kicker="Welcome to Verida"
          title="Understand your business. Grow with confidence."
          body={`A clearer picture of ${vm.businessName} starts with a few simple records.`}
          action={
            vm.canCreateRecords ? (
              <Button mode="contained" icon="plus" onPress={onAddRecord}>
                Add a record
              </Button>
            ) : null
          }
        />
      )}

      {vm.isInactive ? <Notice title="This business is not active">Records and reports are paused. The owner can reactivate it under My business.</Notice> : null}

      {wide ? null : <PeriodSelector control={vm.periodControl} />}

      {vm.loading ? (
        <LoadingView />
      ) : vm.error ? (
        <ErrorView message={vm.error} onRetry={vm.refresh} />
      ) : (
        <>
          <MetricGrid>
            {vm.highlights.map((kpi, index) => (
              <MetricCard key={kpi.code} index={index} label={kpi.name} value={kpi.display} caption={wide ? undefined : (kpi.note ?? vm.period.label)} status={kpi.statusChip} onPress={() => vm.selectKpi(kpi.code)} />
            ))}
          </MetricGrid>

          {wide ? (
            // The website: the picture of the business on the left, what to look at next on the right.
            // A selected measure opens at the top of the right-hand column, just below the figures.
            <Columns weights={[1.6, 1]}>
              <>
                {chart}
                {recentWide}
              </>
              <>
                {vm.selectedKpi ? <KpiSidePanel kpi={vm.selectedKpi} onClose={() => vm.selectKpi(null)} /> : null}
                {health}
                {more}
              </>
            </Columns>
          ) : (
            <>
              {chart}
              {more}
              {health}
            </>
          )}
        </>
      )}

      {wide ? null : recent}

      {wide ? null : <KpiDetailDialog kpi={vm.selectedKpi} onDismiss={() => vm.selectKpi(null)} />}
    </Screen>
  );
}

// FR-E14 on the website: the same explanation as the dialog, docked beside the page.
function KpiSidePanel({ kpi, onClose }: { kpi: PresentedKpi; onClose: () => void }) {
  return (
    <SidePanel
      title={`${kpi.name}: ${kpi.display}`}
      onClose={onClose}
      badge={<StatusPill label={kpi.statusChip.label} tone={kpi.statusChip.tone} />}
      actions={
        <Button mode="contained-tonal" onPress={onClose}>
          Close
        </Button>
      }
    >
      <Text variant="bodyMedium" style={styles.muted}>
        {kpi.explanation}
      </Text>
      <LabelValue label="How it is calculated" value={kpi.formulaText} />
      <LabelValue label="What it needs" value={kpi.requiredData} />
      {kpi.note ? (
        <View style={styles.noteTile}>
          <Text variant="bodyMedium">{kpi.note}</Text>
        </View>
      ) : null}
    </SidePanel>
  );
}

// FR-E14: what a KPI means, how it is calculated, and what it needs.
function KpiDetailDialog({ kpi, onDismiss }: { kpi: PresentedKpi | null; onDismiss: () => void }) {
  return (
    <Portal>
      <Dialog visible={kpi !== null} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title>{kpi?.name}</Dialog.Title>
        <Dialog.Content style={styles.dialogBody}>
          {kpi ? (
            <>
              <Row>
                <Text variant="headlineSmall" style={styles.dialogValue}>
                  {kpi.display}
                </Text>
                <StatusPill label={kpi.statusChip.label} tone={kpi.statusChip.tone} />
              </Row>
              {kpi.note ? <Notice>{kpi.note}</Notice> : null}
              <Text variant="bodyMedium">{kpi.explanation}</Text>
              <LabelValue label="How it is calculated" value={kpi.formulaText} />
              <LabelValue label="What it needs" value={kpi.requiredData} />
            </>
          ) : null}
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>Close</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.xs, gap: 0 },
  grow: { flex: 1 },
  muted: { color: supporting.mutedText },
  noteTile: { backgroundColor: palette.softMint, borderRadius: 16, paddingVertical: 18, paddingHorizontal: 20 },
  measureRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48, paddingHorizontal: spacing.sm, borderRadius: radius.sm },
  rowRule: { borderTopWidth: 1, borderTopColor: supporting.line },
  selectedRow: { backgroundColor: palette.softMint },
  measureValue: { minWidth: 64, textAlign: 'right', fontWeight: '600', color: palette.deepTeal },
  strongCell: { fontSize: 14, fontWeight: '600', color: supporting.ink },
  kpiValue: { fontWeight: '700', color: palette.deepTeal, alignSelf: 'center', marginLeft: spacing.md },
  dialog: { backgroundColor: supporting.white, maxWidth: 480, width: '90%', alignSelf: 'center' },
  dialogBody: { gap: spacing.md },
  dialogValue: { fontWeight: '700', color: palette.deepTeal },
});
