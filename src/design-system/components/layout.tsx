import { Children, isValidElement, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { Surface, Text } from 'react-native-paper';
import Animated from 'react-native-reanimated';

import { display } from '../theme/fonts';
import { accent, bands, palette, supporting } from '../theme/palette';
import { contentMaxWidth, radius, shadows, spacing } from '../theme/theme';
import { Button } from './button';
import { entrance } from './motion';
import { PageCardProvider, PageHeading, usePageCard, usePageTitle } from './pageCard';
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
  // The website: the narrow column beside a record, holding its status and actions.
  aside?: ReactNode;
};

export function Screen(props: ScreenProps) {
  const wide = useWideLayout();
  const inShell = useInShell();
  const pageTitle = usePageTitle();
  if (!wide) return <MobileScreen {...props} />;
  if (props.hero && !inShell) return <SplitScreen {...props} />;
  if (inShell && pageTitle) return <CardScreen {...props} />;
  // Inside the sidebar layout the sidebar carries the brand, so the decorative picture is dropped.
  return <MobileScreen {...props} hero={undefined} wide />;
}

// The website on a wide window, for pages outside the workspace such as sign-in and setup, as in
// the web design: a teal panel with the brand on the left, and the form on white to the right. The
// phone's picture is not used here.
// The website's pages inside the workspace other than its tabs, as the web design draws them: one
// white card with the page's title, its sections divided by hairlines, and for a record a narrow
// column beside it.
function CardScreen({ children, refreshing = false, onRefresh, footer, variant = 'page', aside }: ScreenProps) {
  const pageTitle = usePageTitle();
  const [claimed, setClaimed] = useState(false);
  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.cardScroll}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.teal} /> : undefined}
      >
        <View style={styles.cardPage}>
          <View style={[styles.pageCard, variant === 'form' && styles.pageCardForm]}>
            {pageTitle && !claimed ? <PageHeading eyebrow={pageTitle.eyebrow} title={pageTitle.title} /> : null}
            <PageCardProvider variant={variant} onClaimed={setClaimed}>
              <View style={styles.cardBody}>{variant === 'form' ? Children.map(children, footButton) : children}</View>
            </PageCardProvider>
          </View>
          {aside ? <View style={styles.asideCard}>{aside}</View> : null}
        </View>
      </ScrollView>
      {footer}
    </View>
  );
}

// A form's own buttons sit at its foot on the right, as in the design, rather than across the card.
function footButton(child: ReactNode) {
  if (isValidElement(child) && child.type === Button) return <View style={styles.formFoot}>{child}</View>;
  return child;
}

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
  const card = usePageCard();
  if (wide && card && tone === 'plain') {
    // Inside the website's page card a section is not a card of its own: a hairline above it, and
    // on a form the design's empty label column to its left.
    return (
      <View style={card.variant === 'form' ? styles.cardSectionForm : styles.cardSection}>
        {card.variant === 'form' ? <View style={styles.cardSectionGutter} /> : null}
        <View style={[styles.cardSectionBody, style]}>{children}</View>
      </View>
    );
  }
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
  const inCard = usePageCard() !== null;
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.fill}>
        <Text style={[styles.sectionTitle, wide && styles.sectionTitleWide, wide && inCard && styles.sectionTitleCard]} accessibilityRole="header">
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
  cardScroll: { flexGrow: 1 },
  cardPage: { width: '100%', maxWidth: 1180, paddingTop: 32, paddingHorizontal: 40, paddingBottom: 56, flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  pageCard: { flex: 1, minWidth: 0, backgroundColor: supporting.white, borderRadius: 18, padding: 36 },
  pageCardForm: { paddingHorizontal: 40 },
  cardBody: { gap: spacing.md },
  formFoot: { alignSelf: 'flex-end' },
  asideCard: { width: 300, flexShrink: 0, backgroundColor: supporting.white, borderRadius: 18, padding: 24 },
  cardSection: { marginTop: 8 },
  cardSectionForm: { flexDirection: 'row', gap: 32, borderTopWidth: 1, borderTopColor: supporting.line, paddingVertical: 26 },
  cardSectionGutter: { width: 220, flexShrink: 0 },
  cardSectionBody: { flex: 1, minWidth: 0, gap: spacing.md },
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
  sectionTitleCard: { fontSize: 15, lineHeight: 21, letterSpacing: 0 },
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
