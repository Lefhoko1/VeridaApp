import type { ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';

import { bands, palette, supporting } from '../theme/palette';
import type { TableColumn } from './webLayout';

// The website's workspace pages drawn as sections, as in the Overview design: each section is a
// band of colour across the whole page, with its content in a centred column, and each band lays
// its content out in its own way. These parts are shared so every page can be built from bands.

export type BandTone = 'white' | 'mint' | 'aqua' | 'sky' | 'lagoon' | 'teal' | 'coralMist' | 'coralBlush';

const BAND_COLORS: Record<BandTone, string> = {
  white: supporting.white,
  mint: bands.mint,
  aqua: bands.aqua,
  sky: bands.sky,
  lagoon: bands.lagoon,
  teal: palette.teal,
  coralMist: bands.coralMist,
  coralBlush: bands.coralBlush,
};

const ink = palette.deepTeal;
const soft = supporting.mutedText;
const line = bands.cardLine;
const em = (size: number, tracking: number) => size * tracking;

// The page itself: bands stacked from top to bottom, scrolling together.
export function BandPage({ children, refreshing = false, onRefresh }: { children: ReactNode; refreshing?: boolean; onRefresh?: () => void }) {
  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.pageContent}
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.teal} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}

// One section: the colour runs edge to edge, the content keeps to the page's column.
export function Band({ tone = 'white', padding = 72, children, style }: { tone?: BandTone; padding?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ backgroundColor: BAND_COLORS[tone], paddingVertical: padding }]} role="region">
      <View style={[styles.wrap, style]}>{children}</View>
    </View>
  );
}

// The small capitals above a heading.
export function Eyebrow({ children, color = palette.teal, style }: { children: string; color?: string; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.eyebrow, { color }, style]}>{children.toUpperCase()}</Text>;
}

type HeadingProps = { eyebrow: string; title: string; lede?: string; eyebrowColor?: string; ledeColor?: string };

// A section's eyebrow, heading and one line of what it is about.
export function BandHeading({ eyebrow, title, lede, eyebrowColor, ledeColor }: HeadingProps) {
  return (
    <View style={styles.headText}>
      <Eyebrow color={eyebrowColor}>{eyebrow}</Eyebrow>
      <Text style={styles.h2} role="heading" aria-level={2}>
        {title}
      </Text>
      {lede ? <Text style={[styles.lede, ledeColor ? { color: ledeColor } : null]}>{lede}</Text> : null}
    </View>
  );
}

// The heading on the left and the section's action on the right, optionally ruled off below.
export function BandHead({ action, ruled = false, ...heading }: HeadingProps & { action?: ReactNode; ruled?: boolean }) {
  return (
    <View style={[styles.headRow, ruled && styles.headRuled]}>
      <BandHeading {...heading} />
      {action}
    </View>
  );
}

// The heading beside the content rather than above it; `reverse` puts the heading on the right.
export function BandSplit({ head, children, reverse = false }: { head: ReactNode; children: ReactNode; reverse?: boolean }) {
  return (
    <View style={[styles.split, reverse && styles.splitReverse]}>
      <View style={styles.splitHead}>{head}</View>
      <View style={styles.splitBody}>{children}</View>
    </View>
  );
}

// A row of cards that wrap onto further lines; each card says how wide it would like to be.
export function BandCards({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.cards, style]}>{children}</View>;
}

type BandCardProps = { children: ReactNode; min?: number; grow?: number; style?: StyleProp<ViewStyle>; onPress?: () => void; accessibilityLabel?: string };

// A white card on a band, with a hairline edge. With `onPress` the whole card is a button.
export function BandCard({ children, min = 280, grow = 1, style, onPress, accessibilityLabel }: BandCardProps) {
  const layout = [styles.card, { flexBasis: min, minWidth: Math.min(min, 240), flexGrow: grow }, style];
  if (!onPress) return <View style={layout}>{children}</View>;
  return (
    <Pressable onPress={onPress} role="button" accessibilityLabel={accessibilityLabel} style={(state) => [...layout, (state as { hovered?: boolean }).hovered && styles.cardHover]}>
      {children}
    </Pressable>
  );
}

export function CardTitle({ children }: { children: string }) {
  return (
    <Text style={styles.cardTitle} role="heading" aria-level={3}>
      {children}
    </Text>
  );
}

export function CardText({ children, muted = false, style }: { children: ReactNode; muted?: boolean; style?: StyleProp<TextStyle> }) {
  return <Text style={[muted ? styles.small : styles.cardText, style]}>{children}</Text>;
}

// A large figure, in tabular numbers.
export function BandFigure({ children, color = ink, size = 34 }: { children: string; color?: string; size?: number }) {
  return <Text style={[styles.figure, { color, fontSize: size, lineHeight: Math.round(size * 1.1), letterSpacing: em(size, -0.035) }]}>{children}</Text>;
}

export type BandTagTone = 'teal' | 'lagoon' | 'sky' | 'aqua' | 'mint' | 'coralBlush' | 'coralRose';

const TAG_COLORS: Record<BandTagTone, { background: string; color: string }> = {
  teal: { background: palette.teal, color: supporting.white },
  lagoon: { background: bands.lagoon, color: ink },
  sky: { background: bands.sky, color: ink },
  aqua: { background: bands.aqua, color: ink },
  mint: { background: bands.mint, color: soft },
  // Coral marks what needs doing.
  coralBlush: { background: bands.coralBlush, color: ink },
  coralRose: { background: bands.coralRose, color: ink },
};

export function BandTag({ label, tone = 'aqua' }: { label: string; tone?: BandTagTone }) {
  const colors = TAG_COLORS[tone];
  return (
    <View style={[styles.tag, { backgroundColor: colors.background }]}>
      <Text style={[styles.tagText, { color: colors.color }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export type BandButtonVariant = 'deep' | 'line' | 'light' | 'edge';

// The design's buttons: deep is the brand teal, line is white with a hairline, light is white on
// the teal band, and edge is an outline on the teal band.
export function BandButton({ label, onPress, variant = 'line', disabled = false }: { label: string; onPress: () => void; variant?: BandButtonVariant; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      role="button"
      style={(state) => [styles.button, BUTTON_STYLES[variant], (state as { hovered?: boolean }).hovered && styles.buttonHover, disabled && styles.buttonDisabled]}
    >
      <Text style={[styles.buttonText, { color: variant === 'deep' || variant === 'edge' ? supporting.white : variant === 'light' ? palette.teal : ink }]}>{label}</Text>
    </Pressable>
  );
}

// A label and its value on one line, ruled off from the next. Pressable when it opens something.
export function KeyValueRow({ label, value, onPress, last = false, muted = false }: { label: string; value: ReactNode; onPress?: () => void; last?: boolean; muted?: boolean }) {
  const body = (
    <>
      <Text style={[styles.kvLabel, muted && styles.kvMuted]}>{label}</Text>
      {typeof value === 'string' ? <Text style={styles.kvValue}>{value}</Text> : value}
    </>
  );
  if (!onPress) return <View style={[styles.kv, last && styles.kvLast]}>{body}</View>;
  return (
    <Pressable onPress={onPress} role="button" accessibilityLabel={label} style={(state) => [styles.kv, last && styles.kvLast, (state as { hovered?: boolean }).hovered && styles.kvHover]}>
      {body}
    </Pressable>
  );
}

// A thin bar filled to a share of its width.
export function BandBar({ ratio, color = palette.teal, track = bands.aqua }: { ratio: number; color?: string; track?: string }) {
  const share = `${Math.round(Math.min(Math.max(ratio, 0), 1) * 100)}%` as const;
  return (
    <View style={[styles.bar, { backgroundColor: track }]}>
      <View style={[styles.barFill, { width: share, backgroundColor: color }]} />
    </View>
  );
}

// A table in a card, as the design draws records: small capital headings, ruled rows.
export function BandTable<T>({ columns, rows, rowKey }: { columns: TableColumn<T>[]; rows: T[]; rowKey: (row: T) => string }) {
  return (
    <View style={styles.tableCard} role="table">
      <View style={[styles.tr, styles.thRow]} role="row">
        {columns.map((column) => (
          <Text key={column.key} role="columnheader" style={[styles.th, { flex: column.flex ?? 1 }, column.align === 'right' && styles.right]} numberOfLines={1}>
            {column.title.toUpperCase()}
          </Text>
        ))}
      </View>
      {rows.map((row, index) => (
        <Pressable key={rowKey(row)} role="row" style={(state) => [styles.tr, index < rows.length - 1 && styles.trRule, (state as { hovered?: boolean }).hovered && styles.trHover]}>
          {columns.map((column) => {
            const cell = column.render(row);
            return (
              <View key={column.key} role="cell" style={[styles.td, { flex: column.flex ?? 1 }, column.align === 'right' && styles.tdRight]}>
                {typeof cell === 'string' ? <Text style={styles.tdText}>{cell}</Text> : cell}
              </View>
            );
          })}
        </Pressable>
      ))}
    </View>
  );
}

const BUTTON_STYLES: Record<BandButtonVariant, ViewStyle> = {
  deep: { backgroundColor: palette.teal, borderColor: palette.teal },
  line: { backgroundColor: supporting.white, borderColor: line },
  light: { backgroundColor: supporting.white, borderColor: supporting.white },
  edge: { backgroundColor: 'transparent', borderColor: bands.tealEdge },
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: supporting.white },
  pageContent: { flexGrow: 1 },
  wrap: { width: '100%', maxWidth: 1440, alignSelf: 'center', paddingHorizontal: 48 },

  eyebrow: { fontSize: 11, lineHeight: 16, fontWeight: '600', letterSpacing: em(11, 0.18), marginBottom: 16 },
  h2: { fontSize: 32, lineHeight: 36, fontWeight: '600', letterSpacing: em(32, -0.03), color: ink, marginBottom: 14 },
  lede: { fontSize: 17, lineHeight: 27, color: soft, maxWidth: 440 },

  headRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', columnGap: 40, rowGap: 18, marginBottom: 30 },
  headRuled: { paddingBottom: 24, borderBottomWidth: 1, borderBottomColor: line },
  headText: { flexShrink: 1, minWidth: 0 },

  split: { flexDirection: 'row', flexWrap: 'wrap', gap: 56, alignItems: 'flex-start' },
  splitReverse: { flexDirection: 'row-reverse' },
  splitHead: { flexGrow: 1, flexShrink: 1, flexBasis: 300, minWidth: 0 },
  splitBody: { flexGrow: 1.7, flexShrink: 1, flexBasis: 560, minWidth: 0 },

  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'stretch' },
  card: { flexShrink: 1, backgroundColor: supporting.white, borderWidth: 1, borderColor: line, borderRadius: 14, paddingTop: 22, paddingHorizontal: 22, paddingBottom: 24 },
  cardHover: { borderColor: palette.teal },
  cardTitle: { fontSize: 18, lineHeight: 22, fontWeight: '600', letterSpacing: em(18, -0.022), color: ink, marginBottom: 7 },
  cardText: { fontSize: 15, lineHeight: 23, color: soft },
  small: { fontSize: 14, lineHeight: 22, color: soft },
  figure: { fontWeight: '600', fontVariant: ['tabular-nums'] },

  tag: { alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: 11, borderRadius: 999 },
  tagText: { fontSize: 12.5, lineHeight: 18, fontWeight: '600' },

  button: { minHeight: 44, paddingVertical: 11, paddingHorizontal: 24, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  buttonHover: { opacity: 0.9 },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { fontSize: 16, fontWeight: '600', letterSpacing: -0.16 },

  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: line },
  kvLast: { borderBottomWidth: 0 },
  kvHover: { backgroundColor: bands.mint },
  kvLabel: { fontSize: 16, color: ink, flexShrink: 1 },
  kvMuted: { color: soft },
  kvValue: { fontSize: 16, fontWeight: '700', color: ink, fontVariant: ['tabular-nums'] },

  bar: { height: 10, borderRadius: 5, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 5 },

  tableCard: { backgroundColor: supporting.white, borderWidth: 1, borderColor: line, borderRadius: 14, paddingTop: 22, paddingHorizontal: 6, paddingBottom: 6 },
  tr: { flexDirection: 'row', alignItems: 'center' },
  thRow: { borderBottomWidth: 1, borderBottomColor: line },
  th: { fontSize: 11, fontWeight: '600', letterSpacing: em(11, 0.16), color: soft, paddingHorizontal: 16, paddingBottom: 14 },
  trRule: { borderBottomWidth: 1, borderBottomColor: line },
  trHover: { backgroundColor: bands.mint },
  td: { padding: 16, minWidth: 0 },
  tdRight: { alignItems: 'flex-end' },
  tdText: { fontSize: 15.5, color: soft },
  right: { textAlign: 'right' },
});
