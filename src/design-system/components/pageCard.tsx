import { createContext, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { FONT_FAMILY } from '../theme/fonts';
import { palette, supporting } from '../theme/palette';

// The website's pages inside the workspace, other than its tabs: as the web design draws them, one
// white card holding a small coloured line above the page's title, then the page. The navigator
// names the page, so each screen need not.
export type PageTitle = { eyebrow?: string; title: string };

const PageTitleContext = createContext<PageTitle | null>(null);
export const PageTitleProvider = PageTitleContext.Provider;
export const usePageTitle = () => useContext(PageTitleContext);

// Inside the card. A record's own heading, such as a sale's item, takes the place of the page's.
type CardState = { variant: 'page' | 'form'; claimHeading: () => () => void };
const CardContext = createContext<CardState | null>(null);
export const usePageCard = () => useContext(CardContext);

export function PageCardProvider({ variant, children, onClaimed }: { variant: 'page' | 'form'; children: ReactNode; onClaimed: (claimed: boolean) => void }) {
  const value = useMemo<CardState>(
    () => ({
      variant,
      claimHeading: () => {
        onClaimed(true);
        return () => onClaimed(false);
      },
    }),
    [variant, onClaimed],
  );
  return <CardContext.Provider value={value}>{children}</CardContext.Provider>;
}

export function useHeadingClaim() {
  const [claimed, setClaimed] = useState(false);
  return { claimed, setClaimed };
}

// A record's heading takes over the card's: call while it is shown.
export function useClaimHeading(active = true) {
  const card = usePageCard();
  useLayoutEffect(() => (active && card ? card.claimHeading() : undefined), [active, card]);
  return Boolean(active && card);
}

export function PageHeading({ eyebrow, title, size = 30, aside }: { eyebrow?: string; title: string; size?: number; aside?: ReactNode }) {
  return (
    <View style={styles.heading}>
      {eyebrow || aside ? (
        <View style={styles.eyebrowRow}>
          {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
          {aside}
        </View>
      ) : null}
      <Text style={[styles.title, { fontSize: size, lineHeight: Math.round(size * 1.15) }]} accessibilityRole="header" aria-level={1}>
        {title}
      </Text>
    </View>
  );
}

// The narrow column beside a record, as in the design: a label over its status, then its actions.
export function AsideGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.asideGroup}>
      <Text style={styles.asideLabel}>{label}</Text>
      {children}
    </View>
  );
}

// The design's row of figures on a record, each on a pale tile.
export function MoneyTiles({ items }: { items: { label: string; value: string }[] }) {
  return (
    <View style={styles.tiles}>
      {items.map((item) => (
        <View key={item.label} style={styles.tile}>
          <Text style={styles.tileLabel}>{item.label}</Text>
          <Text style={styles.tileValue}>{item.value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 6, marginBottom: 20 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  eyebrow: { fontFamily: FONT_FAMILY, fontSize: 12, fontWeight: '600', letterSpacing: 1.9, textTransform: 'uppercase', color: supporting.eyebrowText },
  title: { fontFamily: FONT_FAMILY, fontWeight: '600', letterSpacing: -0.75, color: palette.deepTeal },
  asideGroup: { gap: 8, marginBottom: 22 },
  asideLabel: { fontFamily: FONT_FAMILY, fontSize: 13, fontWeight: '600', color: supporting.mutedText },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginVertical: 4 },
  tile: { flexGrow: 1, flexBasis: 120, backgroundColor: palette.softMint, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16 },
  tileLabel: { fontFamily: FONT_FAMILY, fontSize: 13.5, color: supporting.mutedText },
  tileValue: { fontFamily: FONT_FAMILY, fontSize: 20, fontWeight: '600', letterSpacing: -0.4, color: palette.deepTeal },
});
