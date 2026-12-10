import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';

import {
  BarRow,
  Button,
  CardGrid,
  EmptyState,
  ErrorView,
  GroupedBarChart,
  HeroCard,
  IconTile,
  Kicker,
  LoadingView,
  MetricCard,
  MetricGrid,
  Notice,
  PageIntro,
  Panel,
  PillTabs,
  Row,
  Screen,
  SectionHeader,
  StatusPill,
  spacing,
  supporting,
  useWideLayout,
  type StatusTone,
  type TileTone,
} from '@/design-system';

import type { Insight, InsightKind } from '../../domain/models';
import { PeriodSelector } from '../components/PeriodSelector';
import { useInsightsViewModel } from '../viewmodels/useAnalyticsViewModels';

// `chip` is the website's label for each kind, as a coloured chip in place of the icon.
const KIND: Record<InsightKind, { label: string; icon: string; tone: TileTone; chip: StatusTone }> = {
  fact: { label: 'Observed fact', icon: 'check-circle-outline', tone: 'mint', chip: 'ok' },
  interpretation: { label: 'Interpretation', icon: 'lightbulb-on-outline', tone: 'mint', chip: 'sand' },
  recommendation: { label: 'Recommendation', icon: 'arrow-top-right', tone: 'coral', chip: 'neutral' },
  data_quality: { label: 'Data quality', icon: 'database-alert-outline', tone: 'neutral', chip: 'khaki' },
};

// Plan journey 5.3: from an insight to planned actions. The routes decide where these open.
type InsightsProps = { onPlanAction?: (insight: Insight) => void; onPlanFromFigures?: () => void };

type Vm = ReturnType<typeof useInsightsViewModel>;
type Tile = { label: string; value: string; caption?: string; status?: { label: string; tone: StatusTone }; warn?: boolean };
type Bar = { label: string; ratio: number; value: string };

function AreaPicker({ vm }: { vm: Vm }) {
  const wide = useWideLayout();
  if (wide) return <PillTabs options={[...vm.areas]} value={vm.area} onChange={vm.setArea} />;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabs} contentContainerStyle={styles.tabRow} accessibilityRole="tablist">
      {vm.areas.map((area) => (
        <Chip key={area.value} selected={vm.area === area.value} showSelectedOverlay onPress={() => vm.setArea(area.value)} accessibilityRole="tab" accessibilityState={{ selected: vm.area === area.value }}>
          {area.label}
        </Chip>
      ))}
    </ScrollView>
  );
}

function Tiles({ items }: { items: Tile[] }) {
  if (items.length === 0) return null;
  return (
    <MetricGrid>
      {items.map((item, index) => (
        <MetricCard key={item.label} index={index} label={item.label} value={item.value} caption={item.caption} status={item.status ?? (item.warn ? { label: 'Check', tone: 'warn' } : undefined)} />
      ))}
    </MetricGrid>
  );
}

// What made up a total, as bars against the largest.
function Bars({ title, description, items, empty, tone = 'teal' }: { title: string; description?: string; items: Bar[]; empty: string; tone?: 'teal' | 'coral' }) {
  return (
    <Panel>
      <SectionHeader title={title} description={description} />
      {items.length === 0 ? <Text style={styles.muted}>{empty}</Text> : items.map((item, index) => <BarRow key={item.label} label={item.label} ratio={item.ratio} value={item.value} tone={tone} delay={index * 40} />)}
    </Panel>
  );
}

function FinancialArea({ vm }: { vm: Vm }) {
  const wide = useWideLayout();
  const f = vm.financial;
  return (
    <>
      <Tiles items={f.tiles} />
      <Panel>
        <SectionHeader title="Monthly pattern" description="Recorded revenue and expenses by month" />
        {f.hasChartData ? (
          <GroupedBarChart data={f.chart} primaryLabel="Revenue" secondaryLabel="Expenses" height={wide ? 240 : undefined} />
        ) : (
          <EmptyState illustration="growth" title="As you record sales and expenses, Verida will show patterns over time." />
        )}
      </Panel>
      <CardGrid columns={2}>
        <Bars title="Where sales came from" description="By category, with the number of sales" items={f.saleCategories} empty="No sales in this period." />
        <Bars title="Where the money went" description="By category, with the number of expenses" items={f.expenseCategories} empty="No expenses in this period." tone="coral" />
      </CardGrid>
    </>
  );
}

function SalesArea({ vm }: { vm: Vm }) {
  const s = vm.sales;
  if (s.loading) return <LoadingView />;
  return (
    <>
      <Tiles items={[...s.tiles, ...s.owed]} />
      {s.unnamedSales > 0 ? (
        <Notice tone="info">
          {s.unnamedSales === 1 ? '1 sale has' : `${s.unnamedSales} sales have`} no customer named, so they are not counted in the customer figures. Choose a customer when you record a sale to see who buys.
        </Notice>
      ) : null}
      <CardGrid columns={2}>
        <Bars title="Best-selling products" description="By value, with the number of sales" items={s.products} empty="No sales in this period." />
        <Bars title="Top customers" description="By value, with the number of sales" items={s.customers} empty="No sales to named customers in this period." />
      </CardGrid>
    </>
  );
}

function OperationsArea({ vm }: { vm: Vm }) {
  const o = vm.operations;
  if (o.loading) return <LoadingView />;
  const nothing = o.kpis.length === 0 && o.activities.length === 0 && !o.stock && !o.assets && !o.staff;
  return (
    <>
      {o.kpis.length > 0 ? (
        <>
          <SectionHeader title="How the work is going" description="Your industry's measures for this period" />
          <Tiles items={o.kpis} />
        </>
      ) : null}
      <CardGrid columns={2}>
        <Bars title="Work recorded" description="Activities by quantity, with the number of records" items={o.activities} empty="No activities recorded in this period." />
        <Bars title="Main suppliers" description="By value bought, with the number of expenses" items={o.suppliers} empty="No expenses with a supplier named in this period." tone="coral" />
      </CardGrid>
      {o.stock ? (
        <>
          <SectionHeader title="Stock" description="As it stands today" />
          <Tiles items={o.stock} />
        </>
      ) : null}
      {o.assets ? (
        <>
          <SectionHeader title="Assets" description="What the business owns and uses" />
          <Tiles items={o.assets} />
        </>
      ) : null}
      {o.staff ? (
        <>
          <SectionHeader title="Staff" />
          <Tiles items={o.staff} />
        </>
      ) : null}
      {nothing ? <EmptyState illustration="growth" title="Record activities, count stock or add assets and staff in Records to see how operations are going." /> : null}
    </>
  );
}

function HealthArea({ vm, onPlanAction }: { vm: Vm; onPlanAction?: (insight: Insight) => void }) {
  const wide = useWideLayout();
  const h = vm.health;
  return (
    <>
      <Panel>
        <SectionHeader title="Health check" description="Each check reads your own records. There is no overall score." />
        {h.loading ? (
          <LoadingView />
        ) : (
          h.checks.map((check) => (
            <View key={check.id} style={styles.check}>
              <View style={styles.checkText}>
                <Text variant="titleSmall">{check.title}</Text>
                <Text style={styles.muted}>{check.detail}</Text>
              </View>
              <StatusPill label={check.label} tone={check.pill} />
            </View>
          ))
        )}
      </Panel>
      {h.missingData.length > 0 ? <Notice title="Missing from this period">{h.missingData.join(', ')}. Recording these makes the figures more complete.</Notice> : null}
      <SectionHeader title="What your records are saying" />
      <CardGrid columns={3}>
        {vm.insights.map((insight) => (
          <Panel key={insight.id}>
            {wide ? (
              <Row>
                <StatusPill label={KIND[insight.kind].label} tone={KIND[insight.kind].chip} />
              </Row>
            ) : (
              <Row gap={spacing.sm}>
                <IconTile icon={KIND[insight.kind].icon} tone={KIND[insight.kind].tone} size={32} />
                <Kicker>{KIND[insight.kind].label}</Kicker>
              </Row>
            )}
            <Text variant="titleMedium">{insight.title}</Text>
            <Text variant="bodySmall" style={styles.muted}>
              {insight.body}
            </Text>
            <Text style={styles.evidence}>Based on: {insight.evidence}</Text>
            {onPlanAction && vm.canPlan ? (
              <Button compact mode={wide ? 'text' : 'outlined'} icon="calendar-check-outline" onPress={() => onPlanAction(insight)}>
                Plan an action
              </Button>
            ) : null}
          </Panel>
        ))}
      </CardGrid>
    </>
  );
}

export function InsightsScreen({ onPlanAction, onPlanFromFigures }: InsightsProps) {
  const vm = useInsightsViewModel();
  const wide = useWideLayout();
  const planFromFigures =
    onPlanFromFigures && vm.canPlan ? (
      <Button mode="contained" icon="calendar-check-outline" compact={wide} onPress={onPlanFromFigures}>
        Plan actions from my figures
      </Button>
    ) : null;

  return (
    <Screen refreshing={vm.refreshing} onRefresh={vm.refresh}>
      {wide ? (
        // The website: a line under the title with the reporting period beside it, in place of the hero card.
        <PageIntro description="See what your records are telling you." actions={planFromFigures} aside={<PeriodSelector control={vm.periodControl} />} />
      ) : (
        <>
          <HeroCard kicker="My insights" title="See what your records are telling you." body="Patterns and suggestions, drawn only from what you have entered." />
          <PeriodSelector control={vm.periodControl} />
          {planFromFigures}
        </>
      )}
      <AreaPicker vm={vm} />

      {vm.loading ? (
        <LoadingView />
      ) : vm.error ? (
        <ErrorView message={vm.error} onRetry={vm.refresh} />
      ) : vm.area === 'sales' ? (
        <SalesArea vm={vm} />
      ) : vm.area === 'operations' ? (
        <OperationsArea vm={vm} />
      ) : vm.area === 'health' ? (
        <HealthArea vm={vm} onPlanAction={onPlanAction} />
      ) : (
        <FinancialArea vm={vm} />
      )}

      <Notice tone="info">Insights are generated from the records entered in Verida. They are not financial advice and do not infer missing information.</Notice>
    </Screen>
  );
}

const styles = StyleSheet.create({
  muted: { color: supporting.mutedText },
  evidence: { fontSize: 12, color: supporting.neutralText, fontStyle: 'italic' },
  tabs: { flexGrow: 0, flexShrink: 0 },
  tabRow: { flexDirection: 'row', gap: 6, paddingVertical: 4, alignItems: 'center' },
  check: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: supporting.line },
  checkText: { flex: 1, minWidth: 0, gap: 2 },
});
