import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { FONT_FAMILY, display } from '../theme/fonts';
import { accent, bands, palette, supporting } from '../theme/palette';
import { radius, shadows, spacing } from '../theme/theme';
import { CountUp, GrowBar, GrowColumn, motion, PressableScale, Reveal } from './motion';
import { IconTile, type TileTone } from './art';
import { Panel } from './layout';
import { PageHeading, useClaimHeading, usePageCard, usePageTitle } from './pageCard';
import { useWideLayout } from './responsive';
import { StatusPill, type StatusTone } from './status';

type MetricCardProps = {
  label: string;
  value: string;
  caption?: string;
  status?: { label: string; tone: StatusTone };
  onPress?: () => void;
  // Position in its grid, so that a row of cards arrives one after another.
  index?: number;
  // The website: the colour of the short bar at the top of the tile. By default it follows the
  // Overview design's order.
  accentColor?: string;
  // The website: some designs put the chip under the figure rather than beside the label.
  statusBelow?: boolean;
};

const WEB_ACCENTS = [palette.teal, bands.sienna, palette.mutedCoral, accent.peachDeep];

// A statistic as in the design: small spaced capitals, a large figure in the display face that counts up, and a
// hairline under the label. The first card of a row is the dark feature card.
export function MetricCard({ label, value, caption, status, onPress, index = 0, accentColor, statusBelow = false }: MetricCardProps) {
  const wide = useWideLayout();
  const dark = index === 0;
  if (wide) {
    // The web design's tile: white, a short coloured bar, the label with its chip, then the figure.
    return (
      <Reveal index={index} style={[styles.metricSlot, styles.metricSlotWide]}>
        <PressableScale lift onPress={onPress} disabled={!onPress} style={styles.metricWeb} accessibilityRole={onPress ? 'button' : undefined}>
          <View style={[styles.metricBar, { backgroundColor: accentColor ?? WEB_ACCENTS[index % WEB_ACCENTS.length] }]} />
          <View style={styles.metricTop}>
            <Text style={styles.metricLabelWeb}>{label}</Text>
            {status && !statusBelow ? <StatusPill label={status.label} tone={status.tone} /> : null}
          </View>
          <CountUp value={value} style={styles.metricValueWeb} numberOfLines={1} adjustsFontSizeToFit />
          {caption ? <Text style={styles.metricCaptionWeb}>{caption}</Text> : null}
          {status && statusBelow ? (
            <View style={styles.metricChipBelow}>
              <StatusPill label={status.label} tone={status.tone} />
            </View>
          ) : null}
        </PressableScale>
      </Reveal>
    );
  }
  return (
    <Reveal index={index} style={[styles.metricSlot, wide && styles.metricSlotWide]}>
      <PressableScale lift onPress={onPress} disabled={!onPress} style={[styles.metric, dark && styles.metricDark]} accessibilityRole={onPress ? 'button' : undefined}>
        <Text style={[styles.metricLabel, dark && styles.metricLabelDark]}>{label.toUpperCase()}</Text>
        <View style={[styles.metricRule, dark && styles.metricRuleDark]} />
        <CountUp value={value} style={[styles.metricValue, dark && styles.metricValueDark]} numberOfLines={1} adjustsFontSizeToFit />
        {caption ? <Text style={[styles.metricCaption, dark && styles.metricCaptionDark]}>{caption}</Text> : null}
        {status ? <StatusPill label={status.label} tone={status.tone} /> : null}
      </PressableScale>
    </Reveal>
  );
}

export function MetricGrid({ children }: { children: React.ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

export function BarRow({ label, ratio, value, tone = 'teal', delay = 0 }: { label: string; ratio: number; value: string; tone?: 'teal' | 'coral'; delay?: number }) {
  const wide = useWideLayout();
  if (wide) {
    // The web design: the label and figure on one line, a thick flat bar beneath.
    return (
      <View style={styles.barStack} accessibilityLabel={`${label}: ${value}`}>
        <View style={styles.barHead}>
          <Text style={styles.barHeadLabel}>{label}</Text>
          <Text style={styles.barHeadValue}>{value}</Text>
        </View>
        <View style={styles.barTrackRow}>
        <GrowBar ratio={ratio} height={14} delay={delay} color={tone === 'teal' ? palette.teal : accent.peachDeep} />
        </View>
      </View>
    );
  }
  return (
    <View style={styles.barRow} accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.barLabel}>{label}</Text>
      <GrowBar ratio={ratio} tone={tone} delay={delay} />
      <Text style={styles.barValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export type GroupedBar = { key: string; label: string; primary: number; secondary: number };

const CHART_HEIGHT = 120;
// Faint guide lines behind the bars, as in the updated design. LABEL_SPACE is the period label's row under the bars.
const GRID_LINES = [1, 2, 3, 4];
const LABEL_SPACE = 19;

// Revenue against expenses by period, as in the prototype's monthly pattern chart.
// `height` is the bars' area; the website draws it taller.
export function GroupedBarChart({ data, primaryLabel, secondaryLabel, height = CHART_HEIGHT }: { data: GroupedBar[]; primaryLabel: string; secondaryLabel: string; height?: number }) {
  const max = Math.max(1, ...data.flatMap((item) => [item.primary, item.secondary]));
  const heightOf = (value: number) => (value <= 0 ? 0 : Math.max(2, (value / max) * height));
  return (
    <View accessibilityRole="image" accessibilityLabel={data.map((d) => `${d.label}: ${primaryLabel} ${d.primary}, ${secondaryLabel} ${d.secondary}`).join('. ')}>
      <View style={styles.chart}>
        {GRID_LINES.map((step) => (
          <View key={step} style={[styles.gridLine, { bottom: LABEL_SPACE + (height * step) / GRID_LINES.length }]} />
        ))}
        {data.map((item, index) => (
          <View key={item.key} style={styles.chartGroup}>
            <View style={[styles.chartBars, { height }]}>
              <GrowColumn height={heightOf(item.primary)} color={palette.teal} delay={index * motion.stagger} />
              <GrowColumn height={heightOf(item.secondary)} color={palette.mutedCoral} delay={index * motion.stagger} />
            </View>
            <Text style={styles.chartLabel}>{item.label}</Text>
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        <LegendDot color={palette.teal} label={primaryLabel} />
        <LegendDot color={palette.mutedCoral} label={secondaryLabel} />
      </View>
    </View>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.metricCaption}>{label}</Text>
    </View>
  );
}

// half lays pairs out side by side inside a wrapping row.
export function LabelValue({ label, value, half = false }: { label: string; value: string; half?: boolean }) {
  const wide = useWideLayout();
  return (
    <View style={[styles.labelValue, half && styles.labelValueHalf]}>
      <Text style={wide ? styles.labelTextWide : styles.labelText}>{wide ? label : label.toUpperCase()}</Text>
      <Text variant="bodyMedium" style={wide ? styles.valueTextWide : styles.valueText}>
        {value}
      </Text>
    </View>
  );
}

type ProfileHeaderProps = {
  icon: string;
  tone?: TileTone;
  title: string;
  subtitle?: string;
  // The figure this record is about, such as a sale's total.
  value?: string;
  status?: { label: string; tone: StatusTone };
  struckThrough?: boolean;
};

// The top of a profile page: what this is, its main figure and its state.
export function ProfileHeader(props: ProfileHeaderProps) {
  const wide = useWideLayout();
  const card = usePageCard();
  if (wide && card) return <CardProfileHeading {...props} />;
  return <PhoneProfileHeader {...props} />;
}

// The website's page card: the record's own heading in place of the page's, as in the design, with
// the kind of page and its date above it.
function CardProfileHeading({ title, subtitle, value, status, struckThrough }: ProfileHeaderProps) {
  const page = usePageTitle();
  useClaimHeading();
  const eyebrow = [page?.title, subtitle].filter(Boolean).join(' · ');
  return (
    <View>
      <PageHeading eyebrow={eyebrow} title={title} aside={status ? <StatusPill label={status.label} tone={status.tone} /> : undefined} />
      {value ? <Text style={[styles.profileValueCard, struckThrough && styles.struck]}>{value}</Text> : null}
    </View>
  );
}

function PhoneProfileHeader({ icon, tone, title, subtitle, value, status, struckThrough }: ProfileHeaderProps) {
  return (
    <Panel>
      <View style={styles.profileTop}>
        <IconTile icon={icon} tone={tone} size={48} />
        <View style={styles.profileText}>
          <Text style={styles.profileHeading} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? <Text style={styles.metricCaption}>{subtitle}</Text> : null}
        </View>
        {status ? <StatusPill label={status.label} tone={status.tone} /> : null}
      </View>
      {value ? <CountUp value={value} style={[styles.profileValue, struckThrough && styles.struck]} numberOfLines={1} adjustsFontSizeToFit /> : null}
    </Panel>
  );
}

type DetailRow = { label: string; value: string | null | undefined; half?: boolean };

// A profile's facts. A blank optional detail is left out rather than shown empty.
export function DetailPanel({ title, rows }: { title?: string; rows: DetailRow[] }) {
  const wide = useWideLayout();
  const card = usePageCard();
  const shown = rows.filter((row) => row.value);
  if (shown.length === 0) return null;
  if (wide && card) {
    // The website's page card: the design's facts, three to a row.
    return (
      <Panel>
        {title ? (
          <Text style={styles.detailTitleCard} accessibilityRole="header">
            {title}
          </Text>
        ) : null}
        <View style={styles.factGrid}>
          {shown.map((row) => (
            <View key={row.label} style={styles.fact}>
              <LabelValue label={row.label} value={row.value ?? ''} />
            </View>
          ))}
        </View>
      </Panel>
    );
  }
  return (
    <Panel>
      {title ? (
        <Text style={styles.detailTitle} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      <View style={styles.detailRows}>
        {shown.map((row) => (
          <LabelValue key={row.label} label={row.label} value={row.value ?? ''} half={row.half} />
        ))}
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  profileText: { flex: 1, gap: 2 },
  profileTitle: { color: palette.deepTeal },
  profileHeading: { ...display, color: palette.deepTeal, fontSize: 26, lineHeight: 31, letterSpacing: -0.3 },
  detailTitle: { ...display, color: palette.deepTeal, fontSize: 20, lineHeight: 25 },
  profileValue: { ...display, color: palette.deepTeal, fontSize: 40, lineHeight: 46, letterSpacing: -0.8 },
  struck: { textDecorationLine: 'line-through', color: supporting.mutedText },
  profileValueCard: { fontFamily: FONT_FAMILY, fontSize: 20, fontWeight: '600', letterSpacing: -0.4, color: palette.deepTeal, marginTop: -8 },
  detailTitleCard: { fontFamily: FONT_FAMILY, fontSize: 15, fontWeight: '600', color: palette.deepTeal },
  factGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18, columnGap: 24 },
  fact: { flexBasis: '28%', flexGrow: 1, minWidth: 160 },
  detailRows: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  metricSlot: { flexGrow: 1, flexBasis: '45%', minWidth: 140 },
  // Four to a row on a wide window, as in the prototype.
  metricSlotWide: { flexBasis: '22%' },
  metric: {
    flexGrow: 1,
    backgroundColor: supporting.white,
    borderWidth: 1,
    borderColor: supporting.line,
    borderRadius: radius.md,
    padding: spacing.lg + 2,
    gap: spacing.xs + 2,
    ...shadows.soft,
  },
  metricWeb: { flexGrow: 1, backgroundColor: supporting.white, borderRadius: 18, paddingVertical: 20, paddingHorizontal: 22 },
  metricBar: { width: 28, height: 4, borderRadius: 2, marginBottom: 14 },
  metricTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  metricLabelWeb: { flexShrink: 1, fontFamily: FONT_FAMILY, fontSize: 13.5, fontWeight: '500', color: supporting.mutedText },
  metricValueWeb: { fontFamily: FONT_FAMILY, fontSize: 30, lineHeight: 36, fontWeight: '600', letterSpacing: -0.9, color: palette.deepTeal, marginTop: 6 },
  metricChipBelow: { flexDirection: 'row' },
  metricCaptionWeb: { fontFamily: FONT_FAMILY, fontSize: 13.5, color: supporting.mutedText, marginTop: 4 },
  metricDark: { backgroundColor: palette.deepTeal, borderColor: palette.deepTeal, ...shadows.raised },
  metricLabel: { fontFamily: FONT_FAMILY, color: supporting.mutedText, fontSize: 10.5, fontWeight: '700', letterSpacing: 1.4 },
  metricLabelDark: { color: palette.mutedCoral },
  metricRule: { height: 1, width: 28, backgroundColor: palette.mutedCoral, marginVertical: 2 },
  metricRuleDark: { backgroundColor: 'rgba(244, 164, 96, 0.5)' },
  metricValue: { ...display, color: palette.deepTeal, fontSize: 36, lineHeight: 42, letterSpacing: -0.6 },
  metricValueDark: { color: supporting.onDark },
  metricCaption: { fontFamily: FONT_FAMILY, color: supporting.mutedText, fontSize: 11.5, lineHeight: 16 },
  metricCaptionDark: { color: supporting.onDarkMuted },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  barStack: { gap: 6, marginBottom: 10 },
  barTrackRow: { flexDirection: 'row' },
  barHead: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  barHeadLabel: { fontFamily: FONT_FAMILY, fontSize: 16, fontWeight: '500', color: supporting.ink },
  barHeadValue: { fontFamily: FONT_FAMILY, fontSize: 16, fontWeight: '700', color: supporting.ink },
  barLabel: { width: 72, fontSize: 12, color: supporting.ink },
  barValue: { width: 88, textAlign: 'right', fontSize: 12, fontWeight: '700', color: palette.deepTeal },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', gap: spacing.xs, paddingTop: spacing.sm },
  chartGroup: { alignItems: 'center', gap: spacing.xs, flex: 1 },
  chartBars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: CHART_HEIGHT, borderBottomWidth: 1, borderBottomColor: supporting.axisLine, alignSelf: 'stretch', justifyContent: 'center' },
  gridLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: supporting.gridLine },
  chartLabel: { fontSize: 11, color: supporting.mutedText },
  legend: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  labelValue: { gap: 2, width: '100%' },
  labelValueHalf: { width: 'auto', flexBasis: '45%', flexGrow: 1 },
  valueText: { fontWeight: '600', color: supporting.ink },
  // The web design's label and value: a small semibold label in sentence case over the value.
  labelTextWide: { fontFamily: FONT_FAMILY, color: supporting.mutedText, fontSize: 13, fontWeight: '600' },
  valueTextWide: { fontFamily: FONT_FAMILY, fontSize: 15.5, fontWeight: '500', color: supporting.ink },
  labelText: { fontFamily: FONT_FAMILY, color: supporting.mutedText, fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2 },
});
