import { Children, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Checkbox, Icon, IconButton, Menu, Text } from 'react-native-paper';

import { PAGE_SIZES, pageButtons, type Pager } from '@/core/lists/pagination';

import { bands, palette, supporting } from '../theme/palette';
import { radius, shadows, spacing } from '../theme/theme';
import { useWideLayout } from './responsive';
import { usePageCard } from './pageCard';

// Layouts for the website on a wide window. On a phone, and in the app, each one hands back its
// children unchanged, so the screens that use them look exactly as they did before.

// Panels side by side, each taking an equal share, or the shares given in `weights`.
export function Columns({ children, weights }: { children: ReactNode; weights?: number[] }) {
  const wide = useWideLayout();
  if (!wide) return <>{children}</>;
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.columns}>
      {items.map((child, index) => (
        <View key={index} style={[styles.column, { flex: weights?.[index] ?? 1 }]}>
          {child}
        </View>
      ))}
    </View>
  );
}

// Short form fields two to a row, as in the prototype's forms.
export function FieldGrid({ children }: { children: ReactNode }) {
  const wide = useWideLayout();
  // In the website's page card, the design's fields: as many 240-wide columns as fit.
  const inCard = usePageCard() !== null;
  if (!wide) return <>{children}</>;
  return (
    <View style={[styles.grid, inCard && styles.gridCard]}>
      {Children.toArray(children)
        .filter(Boolean)
        .map((child, index) => (
          <View key={index} style={inCard ? styles.fieldCard : styles.field}>
            {child}
          </View>
        ))}
    </View>
  );
}

// Cards in a grid of `columns` across.
export function CardGrid({ children, columns = 2 }: { children: ReactNode; columns?: number }) {
  const wide = useWideLayout();
  if (!wide) return <>{children}</>;
  return (
    <View style={styles.cardGrid}>
      {Children.toArray(children)
        .filter(Boolean)
        .map((child, index) => (
          <View key={index} style={[styles.card, { flexBasis: `${100 / columns - 2}%` }]}>
            {child}
          </View>
        ))}
    </View>
  );
}

export type TableColumn<T> = {
  key: string;
  title: string;
  render: (row: T) => ReactNode;
  // Share of the row's width. Numbers and amounts read best aligned to the right.
  flex?: number;
  align?: 'left' | 'right';
  // The heading becomes a button that sorts by this column.
  sortable?: boolean;
};

export type TableSort = { key: string; direction: 'asc' | 'desc'; onSort: (key: string) => void };

export type TableSelection<T> = { isSelected: (row: T) => boolean; toggle: (row: T) => void; allSelected: boolean; toggleAll: () => void; label: (row: T) => string; allLabel: string };

type DataTableProps<T> = {
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowPress?: (row: T) => void;
  // Shown for a row, such as a voided sale, that no longer counts.
  isMuted?: (row: T) => boolean;
  rowLabel?: (row: T) => string;
  // Inside a panel the table drops its own border, so it is not a card within a card.
  embedded?: boolean;
  // Rows that open beside the table rather than on a page of their own: the open one is tinted and
  // there is no arrow at the row's end.
  selectedKey?: string | null;
  // A checkbox at the start of each row, and one in the heading for every row.
  selection?: TableSelection<T>;
  // What sits in the Actions column at the end of each row, such as a menu button.
  rowActions?: (row: T) => ReactNode;
  sort?: TableSort;
};

// A table for the website, in the web design's style: sentence-case headings on a mint strip, a line
// between rows, and a highlight under the pointer for rows that open.
export function DataTable<T>({ columns, rows, rowKey, onRowPress, isMuted, rowLabel, embedded = false, selectedKey, selection, rowActions, sort }: DataTableProps<T>) {
  const chevron = onRowPress && selectedKey === undefined && !rowActions;
  return (
    <View style={embedded ? styles.embeddedTable : styles.table} role="table">
      <View style={[styles.tr, styles.thead]} role="row">
        {selection ? (
          <View style={styles.checkCell} role="columnheader">
            <Checkbox.Android status={selection.allSelected ? 'checked' : 'unchecked'} onPress={selection.toggleAll} color={palette.teal} uncheckedColor={supporting.mutedText} accessibilityLabel={selection.allLabel} />
          </View>
        ) : null}
        {columns.map((column) => {
          const active = sort?.key === column.key;
          if (sort && column.sortable) {
            return (
              <Pressable
                key={column.key}
                role="columnheader"
                aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
                onPress={() => sort.onSort(column.key)}
                style={[styles.thButton, { flex: column.flex ?? 1 }, column.align === 'right' && styles.thButtonRight]}
              >
                <Text style={styles.th}>{column.title}</Text>
                {active ? <Icon source={sort.direction === 'asc' ? 'arrow-up' : 'arrow-down'} size={14} color={supporting.mutedText} /> : null}
              </Pressable>
            );
          }
          return (
            <Text key={column.key} role="columnheader" style={[styles.th, { flex: column.flex ?? 1 }, column.align === 'right' && styles.right]}>
              {column.title}
            </Text>
          );
        })}
        {rowActions ? (
          <Text role="columnheader" style={[styles.th, styles.actionsCell]}>
            Actions
          </Text>
        ) : null}
        {chevron ? <View style={styles.chevron} /> : null}
      </View>
      {rows.map((row) => {
        const muted = isMuted?.(row) ?? false;
        const cells = columns.map((column) => {
          const content = column.render(row);
          return (
            <View key={column.key} role="cell" style={[styles.td, { flex: column.flex ?? 1 }, column.align === 'right' && styles.tdRight]}>
              {typeof content === 'string' || typeof content === 'number' ? (
                <Text style={[styles.cellText, muted && styles.muted, column.align === 'right' && styles.right]} numberOfLines={2}>
                  {content}
                </Text>
              ) : (
                content
              )}
            </View>
          );
        });
        const check = selection ? (
          <View style={styles.checkCell} role="cell">
            <Checkbox.Android status={selection.isSelected(row) ? 'checked' : 'unchecked'} onPress={() => selection.toggle(row)} color={palette.teal} uncheckedColor={supporting.mutedText} accessibilityLabel={selection.label(row)} />
          </View>
        ) : null;
        const actions = rowActions ? (
          <View style={styles.actionsCell} role="cell">
            {rowActions(row)}
          </View>
        ) : null;
        if (!onRowPress) {
          return (
            <View key={rowKey(row)} role="row" style={styles.tr}>
              {check}
              {cells}
              {actions}
            </View>
          );
        }
        const selected = selectedKey !== undefined && selectedKey === rowKey(row);
        return (
          <Pressable
            key={rowKey(row)}
            role="row"
            accessibilityLabel={rowLabel?.(row)}
            accessibilityState={selectedKey === undefined ? undefined : { selected }}
            onPress={() => onRowPress(row)}
            style={(state) => [styles.tr, (state as { hovered?: boolean }).hovered && styles.hovered, selected && styles.selected]}
          >
            {check}
            {cells}
            {actions}
            {chevron ? (
              <View style={styles.chevron}>
                <Icon source="chevron-right" size={18} color={supporting.mutedText} />
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

type SidePanelProps = {
  title: string;
  // A line above the title, such as the kind of record and its date.
  kicker?: string;
  onClose: () => void;
  children: ReactNode;
  // Shown under the title, such as a status pill.
  badge?: ReactNode;
  // Buttons along the foot of the panel. A Close button is the usual one.
  actions?: ReactNode;
};

// The detail of whatever is selected, docked beside the page rather than over it, as in the design.
// It is for wide windows only and draws nothing on a narrow one, where a screen shows a dialog or a
// page instead.
export function SidePanel({ title, kicker, onClose, children, badge, actions }: SidePanelProps) {
  const wide = useWideLayout();
  if (!wide) return null;
  return (
    <View style={styles.sidePanel} role="region" aria-label={title}>
      <View style={styles.sidePanelTop}>
        <View style={styles.sidePanelHeading}>
          {kicker ? <Text style={styles.sidePanelKicker}>{kicker.toUpperCase()}</Text> : null}
          <Text style={[styles.sidePanelTitle, kicker ? styles.sidePanelTitleLarge : null]} accessibilityRole="header">
            {title}
          </Text>
        </View>
        <IconButton icon="close" size={20} iconColor={palette.deepTeal} onPress={onClose} accessibilityLabel="Close panel" style={styles.sidePanelClose} />
      </View>
      {badge ? <View style={styles.sidePanelBadge}>{badge}</View> : null}
      <View style={styles.sidePanelBody}>{children}</View>
      {actions ? <View style={styles.sidePanelActions}>{actions}</View> : null}
    </View>
  );
}

// The line under a page's title on the website, as in the design: what the page is for and its
// actions on the left, and a control such as the reporting period on the right.
export function PageIntro({ description, actions, aside }: { description: string; actions?: ReactNode; aside?: ReactNode }) {
  return (
    <View style={styles.intro}>
      <View style={styles.introText}>
        <Text variant="bodyLarge" style={styles.introDescription}>
          {description}
        </Text>
        {actions}
      </View>
      {aside}
    </View>
  );
}

// A wide band in the brand teal for the one thing a page is about, such as this week's lesson, with
// its action on the right, as in the design.
export function FeatureBanner({ kicker, title, body, action }: { kicker: string; title: string; body?: string; action?: ReactNode }) {
  return (
    <View style={styles.banner}>
      <View style={styles.bannerText}>
        <Text style={styles.bannerKicker}>{kicker.toUpperCase()}</Text>
        <Text style={styles.bannerTitle} accessibilityRole="header">
          {title}
        </Text>
        {body ? <Text style={styles.bannerBody}>{body}</Text> : null}
      </View>
      {action}
    </View>
  );
}

type PaginationProps = {
  pager: Pager;
  // What the list holds, in the plural, for the count: "Showing 1–10 of 248 records".
  noun?: string;
};

// The foot of a long table, as in the design: the count on the left, then rows per page and the page
// buttons, the current one filled in the brand teal. Wide windows only; a phone shows the whole list.
export function Pagination({ pager, noun = 'records' }: PaginationProps) {
  const wide = useWideLayout();
  const [choosing, setChoosing] = useState(false);
  if (!wide || pager.total === 0) return null;
  const { page, pageCount } = pager;
  return (
    <View style={styles.pager} role="navigation" aria-label="Pages">
      <Text style={styles.pagerText}>{`Showing ${pager.from}–${pager.to} of ${pager.total} ${noun}`}</Text>
      <View style={styles.pagerControls}>
        <Text style={styles.pagerText}>Rows</Text>
        <Menu
          visible={choosing}
          onDismiss={() => setChoosing(false)}
          anchor={
            <Pressable onPress={() => setChoosing(true)} accessibilityRole="button" accessibilityLabel={`Rows per page: ${pager.pageSize}`} style={styles.pageSize}>
              <Text style={styles.pageLabel}>{pager.pageSize}</Text>
              <Icon source="chevron-down" size={16} color={supporting.mutedText} />
            </Pressable>
          }
        >
          {PAGE_SIZES.map((size) => (
            <Menu.Item
              key={size}
              title={String(size)}
              onPress={() => {
                setChoosing(false);
                pager.setPageSize(size);
              }}
            />
          ))}
        </Menu>
        <View style={styles.pageButtons}>
          <PageButton label="‹" accessibilityLabel="Previous page" disabled={page <= 1} onPress={() => pager.setPage(page - 1)} />
          {pageButtons(page, pageCount).map((item, index) =>
            item === 'gap' ? (
              <Text key={`gap-${index}`} style={[styles.pagerText, styles.pageGap]}>
                …
              </Text>
            ) : (
              <PageButton key={item} label={String(item)} accessibilityLabel={`Page ${item}`} current={item === page} onPress={() => pager.setPage(item)} />
            ),
          )}
          <PageButton label="›" accessibilityLabel="Next page" disabled={page >= pageCount} onPress={() => pager.setPage(page + 1)} />
        </View>
      </View>
    </View>
  );
}

function PageButton({ label, accessibilityLabel, onPress, current = false, disabled = false }: { label: string; accessibilityLabel: string; onPress: () => void; current?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || current}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected: current }}
      aria-current={current ? 'page' : undefined}
      style={(state) => [styles.pageButton, (state as { hovered?: boolean }).hovered && !disabled && !current && styles.hovered, current && styles.pageCurrent, disabled && styles.pageDisabled]}
    >
      <Text style={[styles.pageLabel, current && styles.pageLabelCurrent, disabled && styles.pagerText]}>{label}</Text>
    </Pressable>
  );
}

type SegmentedControlProps<V extends string> = { options: readonly { value: V; label: string }[]; value: V; onChange: (value: V) => void; label: string; stretch?: boolean; onBand?: boolean };

// The web design's segmented control: options on a pale mint track, the chosen one on white. On a
// coloured band it turns over: a white track with a hairline, the chosen option on pale mint.
export function SegmentedControl<V extends string>({ options, value, onChange, label, stretch = false, onBand = false }: SegmentedControlProps<V>) {
  return (
    <View style={[styles.segTrack, onBand && styles.segTrackBand, stretch && styles.segStretch]} role="radiogroup" aria-label={label}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable key={option.value} onPress={() => onChange(option.value)} role="radio" accessibilityState={{ checked: on }} style={[styles.segOption, stretch && styles.segOptionStretch, on && (onBand ? styles.segOnBand : styles.segOn)]}>
            <Text style={[styles.segLabel, on && styles.segLabelOn]} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

type PillTabsProps<V extends string> = { options: { value: V; label: string }[]; value: V; onChange: (value: V) => void };

// A row of pill-shaped tabs, as in the design's filters: the chosen one filled in the brand teal.
export function PillTabs<V extends string>({ options, value, onChange }: PillTabsProps<V>) {
  return (
    <View style={styles.pills} role="tablist">
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            role="tab"
            accessibilityState={{ selected: on }}
            style={(state) => [styles.pill, (state as { hovered?: boolean }).hovered && !on && styles.pillHover, on && styles.pillOn]}
          >
            <Text style={[styles.pillLabel, on && styles.pillLabelOn]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.lg },
  introText: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md, flexShrink: 1 },
  introDescription: { color: supporting.mutedText },
  banner: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xxl, padding: 40, borderRadius: radius.xxl - 4, backgroundColor: palette.teal },
  bannerText: { flexGrow: 1, flexShrink: 1, flexBasis: 520, minWidth: 0, gap: 10 },
  bannerKicker: { fontSize: 12, fontWeight: '600', letterSpacing: 1.9, color: supporting.white },
  bannerTitle: { fontSize: 32, lineHeight: 37, fontWeight: '600', letterSpacing: -0.6, color: supporting.white },
  bannerBody: { fontSize: 16, color: supporting.white },
  pager: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingTop: spacing.lg, paddingHorizontal: spacing.lg },
  pagerText: { fontSize: 14, color: supporting.mutedText },
  pagerControls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  pageSize: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: supporting.line, backgroundColor: supporting.white },
  pageButtons: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pageButton: { minWidth: 44, minHeight: 44, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: supporting.line, backgroundColor: supporting.white, alignItems: 'center', justifyContent: 'center' },
  pageCurrent: { backgroundColor: palette.teal, borderColor: palette.teal },
  pageDisabled: { backgroundColor: supporting.pageWash },
  pageLabel: { fontSize: 14.5, color: supporting.ink },
  pageLabelCurrent: { color: supporting.white, fontWeight: '600' },
  pageGap: { paddingHorizontal: 4 },
  segTrack: { flexDirection: 'row', alignSelf: 'flex-start', gap: 4, padding: 4, borderRadius: 11, backgroundColor: palette.softMint },
  segStretch: { alignSelf: 'stretch' },
  segOption: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, alignItems: 'center' },
  segOptionStretch: { flex: 1 },
  segOn: { backgroundColor: supporting.white },
  segTrackBand: { backgroundColor: supporting.white, borderWidth: 1, borderColor: bands.cardLine, borderRadius: 10 },
  segOnBand: { backgroundColor: bands.mint, borderRadius: 7 },
  segLabel: { fontSize: 14, color: supporting.mutedText },
  segLabelOn: { color: palette.deepTeal, fontWeight: '600' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pill: { minHeight: 40, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: palette.softMint, justifyContent: 'center' },
  pillHover: { backgroundColor: supporting.mintBorder },
  pillOn: { backgroundColor: palette.teal },
  pillLabel: { fontSize: 14.5, fontWeight: '500', color: supporting.ink },
  pillLabelOn: { color: supporting.white, fontWeight: '600' },
  sidePanel: {
    backgroundColor: supporting.white,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: supporting.line,
    padding: spacing.xl,
    ...shadows.raised,
  },
  sidePanelTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.md },
  sidePanelHeading: { flex: 1, gap: 6, paddingTop: 8 },
  sidePanelKicker: { fontSize: 12, fontWeight: '600', letterSpacing: 1.9, color: supporting.eyebrowText },
  sidePanelTitle: { fontSize: 20, lineHeight: 26, fontWeight: '600', color: palette.deepTeal },
  sidePanelTitleLarge: { fontSize: 24, lineHeight: 28 },
  sidePanelClose: { margin: 0, width: 44, height: 44, borderRadius: radius.md, backgroundColor: palette.softMint },
  sidePanelBadge: { flexDirection: 'row', marginTop: spacing.xs },
  sidePanelBody: { gap: spacing.md, marginTop: spacing.md },
  sidePanelActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.lg },
  column: { minWidth: 0, gap: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.md },
  field: { flexGrow: 1, flexBasis: '45%', minWidth: 220 },
  gridCard: { columnGap: 20, rowGap: 18 },
  fieldCard: { flexGrow: 1, flexBasis: 240, minWidth: 240 },
  cardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  card: { flexGrow: 1, minWidth: 280 },
  table: {
    padding: spacing.sm,
    backgroundColor: supporting.white,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: supporting.line,
    overflow: 'hidden',
    ...shadows.soft,
  },
  embeddedTable: { borderRadius: radius.md, overflow: 'hidden' },
  tr: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, borderBottomWidth: 1, borderBottomColor: supporting.line, minHeight: 52 },
  thead: { minHeight: 44, backgroundColor: supporting.mintWash, borderBottomWidth: 0, borderRadius: radius.md },
  th: { fontSize: 12.5, fontWeight: '600', color: supporting.mutedText, paddingHorizontal: spacing.sm },
  td: { paddingHorizontal: spacing.sm, paddingVertical: spacing.md, minWidth: 0, alignItems: 'flex-start' },
  tdRight: { alignItems: 'flex-end' },
  cellText: { fontSize: 14.5, color: supporting.ink },
  right: { textAlign: 'right' },
  muted: { color: supporting.mutedText, textDecorationLine: 'line-through' },
  // The page tone, as in the design. Not navHover, which is the dark teal of the navigation bar.
  hovered: { backgroundColor: supporting.pageWash },
  selected: { backgroundColor: palette.softMint },
  chevron: { width: 24, alignItems: 'flex-end' },
  checkCell: { width: 44, alignItems: 'flex-start', justifyContent: 'center' },
  actionsCell: { width: 64, alignItems: 'center', justifyContent: 'center', textAlign: 'center' },
  thButton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.sm, minHeight: 44 },
  thButtonRight: { justifyContent: 'flex-end' },
});

// The website's pages before the workspace exists, such as setting up a business, as in the web
// design: a white bar with the brand and whoever is signed in, then one card in the middle.
export function CenteredPage({ trailing, children }: { trailing?: ReactNode; children: ReactNode }) {
  return (
    <View style={centered.page}>
      <View style={centered.bar}>
        <View style={centered.brand} accessibilityRole="header" aria-label="Verida">
          <View style={centered.mark}>
            <Text style={centered.markText}>V</Text>
          </View>
          <Text style={centered.brandName}>Verida</Text>
        </View>
        {trailing}
      </View>
      <ScrollView contentContainerStyle={centered.scroll} keyboardShouldPersistTaps="handled">
        <View style={centered.card}>
          <View style={centered.inner}>{children}</View>
        </View>
      </ScrollView>
    </View>
  );
}

// A form's steps as the design draws them: a bar for each, filled up to the current one, and its name.
export function StepBars({ labels, current }: { labels: string[]; current: number }) {
  return (
    <View style={centered.steps} accessibilityLabel={`Step ${current + 1} of ${labels.length}: ${labels[current] ?? ''}`}>
      {labels.map((label, index) => (
        <View key={label} style={centered.step}>
          <View style={[centered.stepBar, index <= current && centered.stepBarOn]} />
          <Text style={[centered.stepLabel, index === current && centered.stepLabelOn]}>{`${index + 1}. ${label}`}</Text>
        </View>
      ))}
    </View>
  );
}

// One choice from a few, as the design's pale tiles, the chosen one filled.
export function TileChoices<V extends string>({ options, value, onChange }: { options: { value: V; label: string }[]; value: V | null; onChange: (value: V) => void }) {
  return (
    <View style={centered.tiles} role="radiogroup">
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable key={option.value} onPress={() => onChange(option.value)} role="radio" aria-checked={on} style={[centered.tile, on && centered.tileOn]}>
            <Text style={[centered.tileText, on && centered.tileTextOn]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Several choices as the design's rounded pills, each turning teal when chosen. A "none" pill, when
// given, clears the rest.
export function PillToggles({ label, hint, options, values, onChange, noneLabel, error }: {
  label: string;
  hint?: string;
  options: { value: string; label: string }[];
  values: string[];
  onChange: (values: string[]) => void;
  noneLabel?: string;
  error?: string;
}) {
  const toggle = (value: string) => onChange(values.includes(value) ? values.filter((v) => v !== value) : [...values, value]);
  return (
    <View style={centered.field} role="group" aria-label={label}>
      <Text style={centered.label}>{label}</Text>
      <View style={centered.pills}>
        {noneLabel ? <Pill label={noneLabel} on={values.length === 0} onPress={() => onChange([])} /> : null}
        {options.map((option) => (
          <Pill key={option.value} label={option.label} on={values.includes(option.value)} onPress={() => toggle(option.value)} />
        ))}
      </View>
      {error ? <Text style={centered.error}>{error}</Text> : hint ? <Text style={centered.hint}>{hint}</Text> : null}
    </View>
  );
}

function Pill({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} role="checkbox" aria-checked={on} style={[centered.pill, on && centered.tileOn]}>
      <Text style={[centered.pillText, on && centered.tileTextOn]}>{label}</Text>
    </Pressable>
  );
}

const centered = StyleSheet.create({
  page: { flex: 1, backgroundColor: supporting.pageWash },
  bar: { height: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 40, backgroundColor: supporting.white, boxShadow: `0px 1px 0px ${supporting.line}` },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 28, height: 28, borderRadius: 8, backgroundColor: bands.lagoon, alignItems: 'center', justifyContent: 'center' },
  markText: { fontSize: 14, fontWeight: '700', color: palette.deepTeal },
  brandName: { fontSize: 18, fontWeight: '700', letterSpacing: -0.45, color: palette.deepTeal },
  scroll: { flexGrow: 1, alignItems: 'center', paddingTop: 56, paddingHorizontal: 40, paddingBottom: 72 },
  card: { width: '100%', maxWidth: 760, backgroundColor: supporting.white, borderRadius: 20, paddingVertical: 48, paddingHorizontal: 56 },
  inner: { maxWidth: 560, gap: 16 },
  steps: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  step: { flex: 1, gap: 8 },
  stepBar: { height: 5, borderRadius: 3, backgroundColor: bands.aqua },
  stepBarOn: { backgroundColor: palette.teal },
  stepLabel: { fontSize: 13.5, fontWeight: '500', color: supporting.mutedText },
  stepLabelOn: { fontWeight: '600', color: palette.deepTeal },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexGrow: 1, flexBasis: 150, borderRadius: 12, padding: 14, backgroundColor: palette.softMint },
  tileOn: { backgroundColor: palette.teal },
  tileText: { fontSize: 14.5, fontWeight: '600', color: palette.deepTeal },
  tileTextOn: { color: supporting.white },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600', color: supporting.mutedText },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { borderRadius: radius.pill, paddingVertical: 10, paddingHorizontal: 16, backgroundColor: palette.softMint },
  pillText: { fontSize: 14.5, fontWeight: '500', color: palette.deepTeal },
  hint: { fontSize: 13.5, color: supporting.mutedText },
  error: { fontSize: 13.5, color: supporting.error },
});
