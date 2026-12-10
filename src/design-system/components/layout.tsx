import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { Surface, Text } from 'react-native-paper';
import Animated from 'react-native-reanimated';

import { display } from '../theme/fonts';
import { accent, bands, palette, supporting } from '../theme/palette';
import { contentMaxWidth, radius, shadows, spacing } from '../theme/theme';
import { entrance } from './motion';
import { pageMaxWidth, useInShell, useWideLayout } from './responsive';

type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  footer?: ReactNode;
  // A full-width picture above the content, which then sits on it as a rounded sheet.
  hero?: ReactNode;
  // On the website, a form is kept to a comfortable reading width rather than the whole page.
  variant?: 'page' | 'form';
};

export function Screen(props: ScreenProps) {
  const wide = useWideLayout();
  const inShell = useInShell();
  if (!wide) return <MobileScreen {...props} />;
  if (props.hero && !inShell) return <SplitScreen {...props} />;
  // Inside the sidebar layout the sidebar carries the brand, so the decorative picture is dropped.
  return <MobileScreen {...props} hero={undefined} wide />;
}

// The website on a wide window, for pages outside the workspace such as sign-in and setup, as in
// the web design: a teal panel with the brand on the left, and the form on white to the right. The
// phone's picture is not used here.
function SplitScreen({ children, footer }: ScreenProps) {
  return (
    <View style={[styles.screen, styles.split]}>
      <View style={styles.brandPanel}>
        <View style={styles.brandRow} accessibilityRole="header" aria-label="Verida">
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>V</Text>
          </View>
          <Text style={styles.brandName}>Verida</Text>
        </View>
        <View>
          <Text style={styles.brandHeadline}>Your intelligent business companion.</Text>
          <Text style={styles.brandLead}>Records, insights, planning and learning for the business you run.</Text>
        </View>
        <View style={styles.brandDashes}>
          <View style={[styles.dash, { width: 36, backgroundColor: palette.mutedCoral }]} />
          <View style={[styles.dash, { width: 18, backgroundColor: accent.peachDeep }]} />
          <View style={[styles.dash, { width: 10, backgroundColor: supporting.white }]} />
        </View>
      </View>
      <View style={[styles.fill, styles.formSide]}>
        <ScrollView contentContainerStyle={styles.splitScroll} keyboardShouldPersistTaps="handled">
          <View style={[styles.content, styles.splitContent]}>{children}</View>
        </ScrollView>
        {footer}
      </View>
    </View>
  );
}

function MobileScreen({ children, scroll = true, refreshing = false, onRefresh, footer, hero, variant, wide = false }: ScreenProps & { wide?: boolean }) {
  const body = <View style={[styles.content, wide && styles.wideContent, wide && variant === 'form' && styles.formContent]}>{children}</View>;
  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {scroll ? (
        <ScrollView
          contentContainerStyle={hero ? styles.scrollWithHero : styles.scroll}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.teal} /> : undefined}
        >
          {hero}
          {hero ? <View style={styles.sheet}>{body}</View> : body}
        </ScrollView>
      ) : (
        <View style={[styles.scroll, styles.fill]}>{body}</View>
      )}
      {footer}
    </KeyboardAvoidingView>
  );
}

export function Panel({ children, style, tone = 'plain' }: { children: ReactNode; style?: ViewStyle; tone?: 'plain' | 'mint' }) {
  const wide = useWideLayout();
  return (
    <Animated.View entering={entrance()}>
      <Surface mode="flat" style={[styles.panel, wide && styles.panelWide, tone === 'mint' && styles.panelMint, wide && tone === 'mint' && styles.panelMintWide, style]}>
        {children}
      </Surface>
    </Animated.View>
  );
}

export function SectionHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  const wide = useWideLayout();
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.fill}>
        <Text style={[styles.sectionTitle, wide && styles.sectionTitleWide]} accessibilityRole="header">
          {title}
        </Text>
        {description ? (
          <Text variant="bodySmall" style={[styles.muted, wide && styles.sectionDescriptionWide]}>
            {description}
          </Text>
        ) : null}
      </View>
      {action}
    </View>
  );
}

export function Row({ children, gap = spacing.md, wrap = false }: { children: ReactNode; gap?: number; wrap?: boolean }) {
  return <View style={[styles.row, { gap }, wrap && styles.wrap]}>{children}</View>;
}

export function Stack({ children, gap = spacing.md }: { children: ReactNode; gap?: number }) {
  return <View style={{ gap }}>{children}</View>;
}

// A short label above a heading: a peach dot and small spaced capitals, as in the design.
export function Kicker({ children, inverse = false }: { children: string; inverse?: boolean }) {
  return (
    <View style={styles.kickerRow}>
      <View style={styles.kickerDot} />
      <Text style={[styles.kicker, inverse && styles.kickerInverse]}>{children.replace(/^✦\s*/, '').toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: supporting.pageWash },
  scroll: { flexGrow: 1, alignItems: 'center', paddingBottom: spacing.xxl * 2 },
  scrollWithHero: { flexGrow: 1 },
  sheet: {
    flexGrow: 1,
    alignItems: 'center',
    marginTop: -radius.xxl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    backgroundColor: supporting.pageWash,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
  },
  content: { width: '100%', maxWidth: contentMaxWidth, padding: spacing.lg, gap: spacing.lg, flexGrow: 1 },
  wideContent: { maxWidth: pageMaxWidth, paddingHorizontal: 40, paddingTop: spacing.xl, gap: 20 },
  formContent: { maxWidth: 820, alignSelf: 'flex-start' },
  split: { flexDirection: 'row' },
  brandPanel: { flex: 1, maxWidth: 560, backgroundColor: palette.teal, padding: 48, justifyContent: 'space-between', gap: 40 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandMark: { width: 28, height: 28, borderRadius: 8, backgroundColor: bands.lagoon, alignItems: 'center', justifyContent: 'center' },
  brandMarkText: { fontSize: 14, fontWeight: '700', color: palette.deepTeal },
  brandName: { fontSize: 19, fontWeight: '700', letterSpacing: -0.5, color: supporting.white },
  brandHeadline: { fontSize: 38, lineHeight: 42, fontWeight: '600', letterSpacing: -1, color: supporting.white, marginBottom: 14, maxWidth: 440 },
  brandLead: { fontSize: 17, lineHeight: 27, color: supporting.white, maxWidth: 380 },
  brandDashes: { flexDirection: 'row', gap: 8 },
  dash: { height: 5, borderRadius: 3 },
  formSide: { flex: 1.2, backgroundColor: supporting.white },
  splitScroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: spacing.xxl },
  splitContent: { maxWidth: 452, flexGrow: 0 },
  fill: { flex: 1 },
  // A crisp card: white, a hairline edge and only a breath of shadow.
  panel: {
    backgroundColor: supporting.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: supporting.line,
    padding: spacing.lg + 2,
    gap: spacing.md,
    ...shadows.soft,
  },
  panelMint: { backgroundColor: supporting.mintWash, borderColor: supporting.mintBorder },
  // The web design's card: white, rounder, with no edge or shadow.
  panelWide: { borderRadius: 18, borderWidth: 0, padding: spacing.xl, boxShadow: 'none' },
  panelMintWide: { backgroundColor: palette.softMint },
  sectionTitleWide: { fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
  sectionDescriptionWide: { fontSize: 13.5 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  sectionTitle: { ...display, color: palette.deepTeal, fontSize: 21, lineHeight: 26, letterSpacing: -0.2 },
  muted: { color: supporting.mutedText },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  kickerDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: palette.mutedCoral },
  kicker: { fontSize: 11, lineHeight: 14, fontWeight: '700', letterSpacing: 1.6, color: supporting.mutedText },
  kickerInverse: { color: palette.mutedCoral },
});
