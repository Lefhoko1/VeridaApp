import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { formatDate, formatQuantity } from '@/core/format/format';
import {
  Band,
  BandBar,
  BandButton,
  BandCard,
  BandCards,
  BandFigure,
  BandHead,
  BandHeading,
  BandPage,
  BandSplit,
  BandTable,
  BandTag,
  CardText,
  CardTitle,
  EmptyState,
  ErrorView,
  Eyebrow,
  KeyValueRow,
  LoadingView,
  bands,
  palette,
  supporting,
  type BandTagTone,
  type TableColumn,
} from '@/design-system';

import type { InsightKind, RecentPaymentStatus } from '../../domain/models';
import { PeriodSelector } from '../components/PeriodSelector';
import type { useDashboardViewModel } from '../viewmodels/useAnalyticsViewModels';

// The Overview on the website, as the "sections and bands" design draws it: a pale welcome band
// with the business and the period, then one band per section, each laid out in its own way.

const HERO_IMAGE = require('../../../../../assets/scenes/overview-seedling.jpg');

type Vm = ReturnType<typeof useDashboardViewModel>;
type RecentItem = Vm['recent'][number];

export type OverviewActions = {
  onAddRecord: () => void;
  onViewRecords: () => void;
  onOpenInsights: () => void;
  onOpenBusiness: () => void;
};

const KIND_LABEL = { sale: 'Sale', expense: 'Expense', activity: 'Activity' } as const;

const READING_TAG: Record<InsightKind, { label: string; tone: BandTagTone }> = {
  fact: { label: 'Observed', tone: 'teal' },
  interpretation: { label: 'Interpretation', tone: 'sky' },
  data_quality: { label: 'Data quality', tone: 'mint' },
  recommendation: { label: 'Recommendation', tone: 'aqua' },
};

// Coral marks what is still owed.
const PAYMENT_TAG: Record<RecentPaymentStatus, { label: string; tone: BandTagTone }> = {
  paid: { label: 'Paid', tone: 'teal' },
  partly_paid: { label: 'Partly paid', tone: 'coralBlush' },
  unpaid: { label: 'Unpaid', tone: 'coralRose' },
};

export function OverviewSections({ vm, onAddRecord, onViewRecords, onOpenInsights, onOpenBusiness }: { vm: Vm } & OverviewActions) {
  return (
    <BandPage refreshing={vm.refreshing} onRefresh={vm.refresh}>
      <Welcome vm={vm} onAddRecord={onAddRecord} />
      {vm.loading ? (
        <Band>
          <LoadingView />
        </Band>
      ) : vm.error ? (
        <Band>
          <ErrorView message={vm.error} onRetry={vm.refresh} />
        </Band>
      ) : (
        <>
          <AtAGlance vm={vm} onOpenInsights={onOpenInsights} />
          <Readings vm={vm} onOpenInsights={onOpenInsights} />
          <Provenance vm={vm} />
          <RecentActivity vm={vm} onViewRecords={onViewRecords} />
          <SettingUp vm={vm} />
        </>
      )}
      {vm.isInactive ? <Inactive onOpenBusiness={onOpenBusiness} /> : null}
    </BandPage>
  );
}

function Welcome({ vm, onAddRecord }: { vm: Vm; onAddRecord: () => void }) {
  return (
    <Band tone="mint" padding={56}>
      <View style={styles.hero}>
        <View style={styles.heroCopy}>
          <View style={styles.heroTag}>
            <View style={styles.logoTile}>
              {vm.logoUrl ? (
                <Image source={{ uri: vm.logoUrl }} style={styles.logo} contentFit="contain" accessible accessibilityLabel={`${vm.businessName} logo`} />
              ) : (
                <Text style={styles.logoInitial}>{vm.businessName.slice(0, 1).toUpperCase()}</Text>
              )}
            </View>
            <Eyebrow color={supporting.eyebrowText} style={styles.flush}>{`Overview · ${vm.period.label}`}</Eyebrow>
          </View>
          <Text style={styles.h1} role="heading" aria-level={1}>
            {vm.businessName}
          </Text>
          <Text style={styles.heroLede}>Understand your business. Grow with confidence.</Text>
          <View style={styles.heroControls}>
            <PeriodSelector control={vm.periodControl} onBand />
            {vm.canCreateRecords ? <BandButton label="Add a record" variant="deep" onPress={onAddRecord} /> : null}
          </View>
        </View>
        <View style={styles.heroFigure}>
          <Image source={HERO_IMAGE} style={styles.heroImage} contentFit="cover" accessible accessibilityLabel="A seedling growing in dark soil" />
        </View>
      </View>
    </Band>
  );
}

// Section 01: the balance on a large teal card, the highlighted measures beside it.
function AtAGlance({ vm, onOpenInsights }: { vm: Vm; onOpenInsights: () => void }) {
  const balance = vm.balance;
  return (
    <Band>
      <BandHead
        eyebrow="Section 01"
        title="At a glance"
        lede="The headline figures for the period, taken straight from the records you have entered."
        action={<BandButton label="See all measures" onPress={onOpenInsights} />}
      />
      <View style={styles.glance}>
        {balance ? (
          <View style={styles.balance}>
            <View>
              <Eyebrow color={supporting.white} style={styles.balanceEyebrow}>
                Recorded balance
              </Eyebrow>
              <BandFigure color={supporting.white} size={50}>
                {balance.display}
              </BandFigure>
              <View style={styles.balanceNote}>
                <Text style={styles.onTeal}>Revenue less expenses</Text>
                {balance.status !== 'actual' ? <BandTag label={balance.statusChip.label} tone="sky" /> : null}
              </View>
            </View>
            <View style={styles.balanceBars}>
              <BalanceBar label="Revenue" display={vm.bars.revenue.display} ratio={vm.bars.revenue.ratio} color={bands.lagoon} />
              <BalanceBar label="Expenses" display={vm.bars.expenses.display} ratio={vm.bars.expenses.ratio} color={bands.coralFill} />
            </View>
          </View>
        ) : null}
        <BandCards style={styles.glanceCards}>
          {vm.highlights.map((kpi) => (
            <BandCard key={kpi.code} min={240} onPress={() => vm.selectKpi(kpi.code)} accessibilityLabel={`${kpi.name}: ${kpi.display}, ${kpi.statusChip.label}`}>
              <Eyebrow style={styles.cardEyebrow}>{kpi.name}</Eyebrow>
              <BandFigure>{kpi.display}</BandFigure>
              <CardText muted style={styles.caption}>
                {kpi.note ?? kpi.formulaText}
              </CardText>
            </BandCard>
          ))}
        </BandCards>
      </View>
    </Band>
  );
}

function BalanceBar({ label, display, ratio, color }: { label: string; display: string; ratio: number; color: string }) {
  return (
    <View>
      <View style={styles.balanceLine}>
        <Text style={styles.onTealSmall}>{label}</Text>
        <Text style={styles.onTealStrong}>{display}</Text>
      </View>
      <BandBar ratio={ratio} color={color} track={bands.tealEdge} />
    </View>
  );
}

// Section 02: three readings from the period, the heading on the right.
function Readings({ vm, onOpenInsights }: { vm: Vm; onOpenInsights: () => void }) {
  return (
    <Band tone="aqua">
      <BandSplit
        reverse
        head={
          <>
            <BandHeading eyebrow="Section 02" eyebrowColor={supporting.eyebrowText} title="What the records show" lede="Three readings from this period, each one tied back to the records it came from." />
            <View style={styles.spaced}>
              <BandButton label="Open insights" onPress={onOpenInsights} />
            </View>
          </>
        }
      >
        <BandCards>
          {vm.insights.map((insight) => (
            <BandCard key={insight.id} min={240}>
              <View style={styles.tagRow}>
                <BandTag label={READING_TAG[insight.kind].label} tone={READING_TAG[insight.kind].tone} />
              </View>
              <CardTitle>{insight.title}</CardTitle>
              <CardText>{insight.body}</CardText>
              <CardText muted style={styles.evidence}>
                {insight.evidence}
              </CardText>
            </BandCard>
          ))}
        </BandCards>
      </BandSplit>
    </Band>
  );
}

// The teal band: where every figure comes from, and how many records there are.
function Provenance({ vm }: { vm: Vm }) {
  const count = (value: number | null) => (value === null ? '—' : formatQuantity(value));
  return (
    <Band tone="teal" padding={60}>
      <View style={styles.statement}>
        <Text style={styles.statementText}>Every figure here comes from a record you entered.</Text>
        <View style={styles.stats}>
          <View>
            <Eyebrow color={supporting.white} style={styles.statLabel}>
              Records in all
            </Eyebrow>
            <BandFigure color={supporting.white}>{count(vm.recordTotal)}</BandFigure>
          </View>
          <View>
            <Eyebrow color={supporting.white} style={styles.statLabel}>
              This period
            </Eyebrow>
            <BandFigure color={supporting.white}>{count(vm.recordsThisPeriod)}</BandFigure>
          </View>
        </View>
      </View>
    </Band>
  );
}

// Section 03: the latest records as a table, newest first.
function RecentActivity({ vm, onViewRecords }: { vm: Vm; onViewRecords: () => void }) {
  const amountOf = (item: RecentItem) => (item.amount !== null ? vm.money(item.amount) : `${formatQuantity(item.quantity ?? 0)} ${item.unit ?? ''}`.trim());
  const statusOf = (item: RecentItem) => (item.paymentStatus ? PAYMENT_TAG[item.paymentStatus] : { label: 'Recorded', tone: 'mint' as const });
  const columns: TableColumn<RecentItem>[] = [
    { key: 'record', title: 'Record', flex: 2, render: (item) => <Text style={styles.strongCell}>{item.label}</Text> },
    { key: 'type', title: 'Type', render: (item) => KIND_LABEL[item.kind] },
    { key: 'date', title: 'Date', render: (item) => formatDate(item.occurredOn) },
    { key: 'status', title: 'Status', render: (item) => <BandTag label={statusOf(item).label} tone={statusOf(item).tone} /> },
    { key: 'amount', title: 'Amount', align: 'right', render: (item) => <Text style={styles.strongCell}>{amountOf(item)}</Text> },
  ];
  return (
    <Band>
      <BandHead ruled eyebrow="Section 03" title="Recent activity" lede="The latest information you have recorded, newest first." action={<BandButton label="View all records" onPress={onViewRecords} />} />
      {vm.recent.length === 0 ? (
        <EmptyState illustration="ledger" title="No records yet." description="Add your first business record to begin." />
      ) : (
        <>
          <BandTable columns={columns} rows={vm.recent} rowKey={(item) => item.id} />
          <Text style={styles.footnote}>
            {vm.recordTotal !== null
              ? `Showing the ${vm.recent.length} most recent of ${formatQuantity(vm.recordTotal)} records.`
              : vm.recent.length === 1
                ? 'Showing the most recent record.'
                : `Showing the ${vm.recent.length} most recent records.`}
          </Text>
        </>
      )}
    </Band>
  );
}

// Section 04: how complete the workspace is, and the other measures, side by side.
function SettingUp({ vm }: { vm: Vm }) {
  const { started, total } = vm.completenessSummary;
  return (
    <Band tone="coralMist">
      <BandHead eyebrow="Section 04" eyebrowColor={bands.coralEyebrow} title="Setting up and measures" lede="What is complete in your workspace, and what else is being calculated for you." ledeColor={palette.deepTeal} />
      <View style={styles.pair}>
        <BandCard min={380}>
          <CardTitle>My Business Health</CardTitle>
          <CardText style={styles.below12}>{`${started} of ${total} started`}</CardText>
          <View style={styles.below10}>
            <BandBar ratio={total > 0 ? started / total : 0} />
          </View>
          {vm.completeness.map((item, index) => (
            <KeyValueRow
              key={item.item}
              label={item.label}
              last={index === vm.completeness.length - 1}
              value={<BandTag label={item.isStarted ? 'Started' : 'To set up'} tone={item.isStarted ? 'teal' : 'coralRose'} />}
            />
          ))}
        </BandCard>
        {vm.measures.length > 0 ? (
          <BandCard min={380}>
            <CardTitle>Other measures</CardTitle>
            <CardText style={styles.below12}>Select one to see how it is calculated.</CardText>
            {vm.measures.map((kpi, index) => (
              <KeyValueRow
                key={kpi.code}
                label={kpi.name}
                muted={kpi.status === 'unavailable'}
                last={index === vm.measures.length - 1}
                onPress={() => vm.selectKpi(kpi.code)}
                value={kpi.status === 'unavailable' ? <BandTag label="Unavailable" tone="mint" /> : kpi.display}
              />
            ))}
          </BandCard>
        ) : null}
      </View>
    </Band>
  );
}

function Inactive({ onOpenBusiness }: { onOpenBusiness: () => void }) {
  return (
    <Band tone="coralBlush" padding={48}>
      <View style={styles.notice}>
        <View style={styles.noticeText}>
          <Text style={styles.noticeTitle}>This business is not active</Text>
          <Text style={styles.noticeBody}>Records and reports are paused. The owner can reactivate it under My business.</Text>
        </View>
        <BandButton label="Go to My business" variant="deep" onPress={onOpenBusiness} />
      </View>
    </Band>
  );
}

const ink = palette.deepTeal;
const soft = supporting.mutedText;

const styles = StyleSheet.create({
  flush: { marginBottom: 0 },
  hero: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 56, rowGap: 32 },
  heroCopy: { flexGrow: 1, flexShrink: 1, flexBasis: 400, minWidth: 0 },
  heroTag: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 20 },
  logoTile: { width: 60, height: 60, borderRadius: 13, backgroundColor: supporting.white, borderWidth: 1, borderColor: bands.cardLine, padding: 9, alignItems: 'center', justifyContent: 'center' },
  logo: { width: '100%', height: '100%' },
  logoInitial: { fontSize: 24, fontWeight: '700', color: palette.teal },
  h1: { fontSize: 44, lineHeight: 49, fontWeight: '600', letterSpacing: -1.32, color: ink },
  heroLede: { fontSize: 17, lineHeight: 27, color: soft, maxWidth: 440, marginTop: 14 },
  heroControls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 14, marginTop: 26 },
  heroFigure: { flexGrow: 1, flexShrink: 1, flexBasis: 440, minWidth: 0 },
  heroImage: { width: '100%', aspectRatio: 16 / 10, borderRadius: 16, backgroundColor: bands.aqua },

  glance: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'stretch' },
  glanceCards: { flexGrow: 2, flexShrink: 1, flexBasis: 520, minWidth: 0 },
  balance: { flexGrow: 2, flexShrink: 1, flexBasis: 520, minWidth: 0, backgroundColor: palette.teal, borderRadius: 14, padding: 28, justifyContent: 'space-between', gap: 24 },
  balanceEyebrow: { marginBottom: 12 },
  balanceNote: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 10 },
  balanceBars: { gap: 16 },
  balanceLine: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 },
  onTeal: { fontSize: 15, color: supporting.white },
  onTealSmall: { fontSize: 14.5, color: supporting.white },
  onTealStrong: { fontSize: 14.5, fontWeight: '700', color: supporting.white, fontVariant: ['tabular-nums'] },
  cardEyebrow: { marginBottom: 12 },
  caption: { marginTop: 10 },

  spaced: { marginTop: 22 },
  tagRow: { marginBottom: 12 },
  evidence: { marginTop: 14 },

  statement: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 56, rowGap: 28 },
  statementText: { flexGrow: 1, flexShrink: 1, flexBasis: 420, minWidth: 0, maxWidth: 460, fontSize: 30, lineHeight: 38, fontWeight: '600', letterSpacing: -0.9, color: supporting.white },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 48 },
  statLabel: { marginBottom: 6 },

  strongCell: { fontSize: 15.5, fontWeight: '600', color: ink },
  footnote: { marginTop: 14, fontSize: 14, color: soft },

  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'flex-start' },
  below12: { marginBottom: 12 },
  below10: { marginBottom: 10 },

  notice: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 32, rowGap: 18 },
  noticeText: { flexShrink: 1, minWidth: 0 },
  noticeTitle: { fontSize: 18, fontWeight: '600', color: ink },
  noticeBody: { fontSize: 14, lineHeight: 22, color: ink, marginTop: 4 },
});
