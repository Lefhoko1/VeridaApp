import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { IconButton, Text } from 'react-native-paper';

import { display, FONT_FAMILY } from '../theme/fonts';
import { bands, palette, supporting } from '../theme/palette';
import { radius, spacing } from '../theme/theme';
import { TextReveal } from './motion';
import { pageMaxWidth, ShellProvider } from './responsive';

export type ShellNavItem = { key: string; label: string; icon: string; active: boolean; onPress: () => void; badge?: number };
export type ShellNavSection = { title?: string; items: ShellNavItem[] };

// CSS transitions are web-only and React Native's style types do not describe them, so they are
// cast once here rather than at each use.
const transition =
  Platform.OS === 'web' ? ({ transitionProperty: 'background-color, color', transitionDuration: '160ms' } as unknown as ViewStyle) : null;

export const SIDEBAR_WIDTH = 248;

// The website's desktop layout, as in the web design: a teal sidebar with the brand, the main
// destinations, each later section under its small heading, and the current business at the foot,
// beside the page. Only used on wide windows on the web. The first section has no heading.
// The Verida team's area is drawn with a line under the brand and a link back to the business at the
// foot in place of the business box.
type WebShellProps = {
  heading: string;
  caption?: string;
  onHeadingPress?: () => void;
  sections: ShellNavSection[];
  children: ReactNode;
  brandCaption?: string;
  foot?: ShellNavItem | null;
};

export function WebShell({ heading, caption, onHeadingPress, sections, children, brandCaption, foot }: WebShellProps) {
  const [primary, ...rest] = sections;
  return (
    <View style={styles.shell}>
      <View style={styles.sidebar} role="navigation" aria-label="Main navigation">
        <ScrollView style={styles.fill} contentContainerStyle={[styles.sidebarInner, foot !== undefined && styles.sidebarTeam]} showsVerticalScrollIndicator={false}>
          <View style={styles.brandBlock}>
            <View style={styles.brand} accessibilityRole="header" aria-label="Verida">
              <View style={styles.mark}>
                <Text style={styles.markText}>V</Text>
              </View>
              <Text style={styles.brandName}>Verida</Text>
            </View>
            {brandCaption ? <Text style={styles.brandCaption}>{brandCaption}</Text> : null}
          </View>
          <NavGroup items={primary?.items ?? []} />
          {rest.map((section, index) => (
            <View key={section.title ?? index}>
              {section.title ? <Text style={styles.groupLabel}>{section.title.toUpperCase()}</Text> : null}
              <NavGroup items={section.items} />
            </View>
          ))}
          {foot !== undefined ? (
            foot ? (
              <View style={styles.foot}>
                <NavLink item={foot} />
              </View>
            ) : null
          ) : (
            <Pressable style={styles.bizbox} onPress={onHeadingPress} disabled={!onHeadingPress} role={onHeadingPress ? 'link' : undefined}>
              <Text style={styles.bizName} numberOfLines={1}>
                {heading}
              </Text>
              {caption ? (
                <Text style={styles.bizCaption} numberOfLines={1}>
                  {caption}
                </Text>
              ) : null}
            </Pressable>
          )}
        </ScrollView>
      </View>
      <View style={styles.main} role="main">
        <ShellProvider value>{children}</ShellProvider>
      </View>
    </View>
  );
}

function NavGroup({ items }: { items: ShellNavItem[] }) {
  return (
    <View style={styles.group}>
      {items.map((item) => (
        <NavLink key={item.key} item={item} />
      ))}
    </View>
  );
}

// A destination: white on teal, turning to a white pill with teal text when it is the page, as in
// the design.
function NavLink({ item }: { item: ShellNavItem }) {
  return (
    <Pressable
      onPress={item.onPress}
      role="link"
      aria-current={item.active ? 'page' : undefined}
      accessibilityLabel={item.badge ? `${item.label}, ${item.badge} unread` : item.label}
      style={(state) => [styles.link, transition, (state as { hovered?: boolean }).hovered && !item.active && styles.linkHover, item.active && styles.linkActive]}
    >
      <Text style={[styles.linkLabel, item.active && styles.linkLabelActive]} numberOfLines={1}>
        {item.label}
      </Text>
      {item.badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{item.badge > 99 ? '99+' : item.badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

// The top of each page on the website, beside the sidebar: a white bar with where you are, then the
// page title, rising in word by word.
// The white bar along the top of the page, as in the web design: where the page sits, and on the
// right whoever is signed in. A page drawn as a card names itself inside the card, so it leaves out
// the large title below the bar.
export function PageHeader({ title, kicker, onBack, actions, showTitle = true, trailing }: { title: string; kicker?: string; onBack?: () => void; actions?: ReactNode; showTitle?: boolean; trailing?: ReactNode }) {
  return (
    <View>
      <View style={styles.topBar}>
        <View style={styles.topBarInner}>
          <Text style={styles.crumb} numberOfLines={1}>
            {kicker ? `${kicker} / ${title}` : title}
          </Text>
          {trailing}
        </View>
      </View>
      {showTitle ? (
        <View style={styles.header}>
          <View style={styles.headerInner}>
            {onBack ? <IconButton icon="arrow-left" iconColor={palette.deepTeal} onPress={onBack} accessibilityLabel="Back" style={styles.back} /> : null}
            <View style={styles.fill}>
              <TextReveal key={title} text={title} style={styles.title} />
            </View>
            {actions}
          </View>
        </View>
      ) : null}
    </View>
  );
}

// The top bar's right-hand side: the signed-in person's name and a way to sign out.
export function TopBarUser({ name, onSignOut, signingOut }: { name: string; onSignOut: () => void; signingOut?: boolean }) {
  return (
    <View style={styles.user}>
      {name ? (
        <Text style={styles.crumb} numberOfLines={1}>
          {name}
        </Text>
      ) : null}
      <Pressable onPress={onSignOut} disabled={signingOut} accessibilityRole="button" style={styles.signOut}>
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, flexDirection: 'row', backgroundColor: supporting.pageWash },
  fill: { flex: 1 },
  sidebar: { width: SIDEBAR_WIDTH, flexShrink: 0, backgroundColor: palette.teal },
  sidebarInner: { flexGrow: 1, paddingVertical: 22, paddingHorizontal: 14, gap: 26 },
  brandBlock: { gap: 4, paddingHorizontal: 8 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandCaption: { fontFamily: FONT_FAMILY, fontSize: 12.5, color: supporting.navText, paddingLeft: 38 },
  sidebarTeam: { gap: 22 },
  foot: { marginTop: 'auto' },
  mark: { width: 28, height: 28, borderRadius: 8, backgroundColor: bands.lagoon, alignItems: 'center', justifyContent: 'center' },
  markText: { fontFamily: FONT_FAMILY, fontSize: 14, fontWeight: '700', color: palette.deepTeal },
  brandName: { fontFamily: FONT_FAMILY, fontSize: 18, fontWeight: '700', letterSpacing: -0.45, color: supporting.white },
  group: { gap: 2 },
  groupLabel: { fontFamily: FONT_FAMILY, fontSize: 11.5, fontWeight: '600', letterSpacing: 1.4, color: supporting.navText, opacity: 0.8, paddingHorizontal: 12, marginBottom: 6 },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, minHeight: 40, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 9 },
  linkHover: { backgroundColor: bands.tealEdge },
  linkActive: { backgroundColor: supporting.navActive },
  linkLabel: { flexShrink: 1, fontFamily: FONT_FAMILY, fontSize: 14.5, fontWeight: '500', color: supporting.navText },
  linkLabelActive: { color: palette.teal, fontWeight: '600' },
  badge: { minWidth: 22, height: 22, paddingHorizontal: 7, borderRadius: radius.pill, backgroundColor: palette.mutedCoral, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: FONT_FAMILY, fontSize: 12, fontWeight: '600', color: palette.deepTeal },
  bizbox: { marginTop: 'auto', padding: 14, borderRadius: 12, backgroundColor: bands.tealEdge },
  bizName: { fontFamily: FONT_FAMILY, fontSize: 14, fontWeight: '600', color: supporting.white },
  bizCaption: { fontFamily: FONT_FAMILY, fontSize: 13, color: supporting.white, marginTop: 2 },
  main: { flex: 1, minWidth: 0 },
  topBar: { backgroundColor: supporting.white, boxShadow: `0px 1px 0px ${supporting.line}` },
  topBarInner: { width: '100%', paddingHorizontal: 40, height: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  crumb: { flexShrink: 1, fontFamily: FONT_FAMILY, color: supporting.mutedText, fontSize: 13.5 },
  user: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  signOut: { paddingHorizontal: 6, paddingVertical: 4, borderRadius: 6 },
  signOutText: { fontFamily: FONT_FAMILY, fontSize: 13.5, fontWeight: '600', color: palette.teal },
  header: { backgroundColor: supporting.pageWash, paddingTop: 32, alignItems: 'center' },
  headerInner: { width: '100%', maxWidth: pageMaxWidth, paddingHorizontal: 40, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  back: { marginLeft: -spacing.sm, borderRadius: radius.pill },
  title: { ...display, fontSize: 30, lineHeight: 36, letterSpacing: -0.6, color: palette.deepTeal },
});
