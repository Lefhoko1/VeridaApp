import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { Icon, IconButton, Text } from 'react-native-paper';

import { display, FONT_FAMILY } from '../theme/fonts';
import { accent, palette, supporting } from '../theme/palette';
import { radius, spacing } from '../theme/theme';
import { BrandLogo } from './brand';
import { TextReveal } from './motion';
import { pageMaxWidth, ShellProvider } from './responsive';

export type ShellNavItem = { key: string; label: string; icon: string; active: boolean; onPress: () => void; badge?: number };
export type ShellNavSection = { title?: string; items: ShellNavItem[] };

// CSS transitions are web-only and React Native's style types do not describe them, so they are
// cast once here rather than at each use.
const transition =
  Platform.OS === 'web' ? ({ transitionProperty: 'background-color, border-color, color', transitionDuration: '160ms' } as unknown as ViewStyle) : null;

// The website's desktop layout: a teal utility bar carrying the brand, the account links and the
// current business, over a white bar of the main destinations. Only used on wide windows on the web.
// The first section's items become the main bar; every later section's items become account links.
export function WebShell({ heading, caption, sections, children }: { heading: string; caption?: string; sections: ShellNavSection[]; children: ReactNode }) {
  const [primary, ...rest] = sections;
  const utility = rest.flatMap((section) => section.items);
  return (
    <View style={styles.shell}>
      <View style={styles.utilityBar} role="banner">
        <View style={styles.utilityInner}>
          <BrandLogo size={26} inverse />
          <View style={styles.fill} />
          {utility.map((item) => (
            <UtilityLink key={item.key} item={item} />
          ))}
          <View style={styles.bizbox}>
            <Text style={styles.bizName} numberOfLines={1}>
              {heading}
            </Text>
            {caption ? (
              <Text style={styles.bizCaption} numberOfLines={1}>
                {caption}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
      <View style={styles.navBar} role="navigation">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.navInner}>
          {(primary?.items ?? []).map((item) => (
            <NavTab key={item.key} item={item} />
          ))}
        </ScrollView>
      </View>
      <View style={styles.main} role="main">
        <ShellProvider value>{children}</ShellProvider>
      </View>
    </View>
  );
}

function Badge({ count, tone }: { count: number; tone: 'onTeal' | 'onWhite' }) {
  return (
    <View style={[styles.badge, tone === 'onWhite' && styles.badgeOnWhite]}>
      <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
    </View>
  );
}

// A destination in the white bar: the label underlined in the brand teal when it is the page.
function NavTab({ item }: { item: ShellNavItem }) {
  return (
    <Pressable
      onPress={item.onPress}
      role="link"
      aria-current={item.active ? 'page' : undefined}
      accessibilityLabel={item.badge ? `${item.label}, ${item.badge} unread` : item.label}
      style={(state) => [styles.tab, transition, (state as { hovered?: boolean }).hovered && styles.tabHover, item.active && styles.tabActive]}
    >
      <Icon source={item.icon} size={18} color={item.active ? palette.teal : supporting.mutedText} />
      <Text style={[styles.tabLabel, item.active && styles.tabLabelActive]} numberOfLines={1}>
        {item.label}
      </Text>
      {item.badge ? <Badge count={item.badge} tone="onWhite" /> : null}
    </Pressable>
  );
}

// An account link in the teal bar: white on teal, inverting to a white pill when it is the page.
function UtilityLink({ item }: { item: ShellNavItem }) {
  return (
    <Pressable
      onPress={item.onPress}
      role="link"
      aria-current={item.active ? 'page' : undefined}
      accessibilityLabel={item.badge ? `${item.label}, ${item.badge} unread` : item.label}
      style={(state) => [styles.util, transition, (state as { hovered?: boolean }).hovered && styles.utilHover, item.active && styles.utilActive]}
    >
      <Icon source={item.icon} size={17} color={item.active ? palette.teal : supporting.navText} />
      <Text style={[styles.utilLabel, item.active && styles.utilLabelActive]} numberOfLines={1}>
        {item.label}
      </Text>
      {item.badge ? <Badge count={item.badge} tone="onTeal" /> : null}
    </Pressable>
  );
}

// The top of each page on the website, under the navigation: a fine bar with where you are, then
// the page title, rising in word by word.
export function PageHeader({ title, kicker, onBack, actions }: { title: string; kicker?: string; onBack?: () => void; actions?: ReactNode }) {
  return (
    <View>
      <View style={styles.topBar}>
        <View style={styles.topBarInner}>
          <Text style={styles.crumb} numberOfLines={1}>
            {kicker ? `${kicker}   /   ` : ''}
            <Text style={styles.crumbCurrent}>{title}</Text>
          </Text>
        </View>
      </View>
      <View style={styles.header}>
        <View style={styles.headerInner}>
          {onBack ? <IconButton icon="arrow-left" iconColor={palette.deepTeal} onPress={onBack} accessibilityLabel="Back" style={styles.back} /> : null}
          <View style={styles.fill}>
            <TextReveal key={title} text={title} style={styles.title} />
          </View>
          {actions}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: supporting.pageWash },
  utilityBar: { backgroundColor: palette.teal },
  utilityInner: {
    width: '100%',
    maxWidth: pageMaxWidth,
    marginHorizontal: 'auto',
    paddingHorizontal: spacing.xl,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  fill: { flex: 1 },
  util: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: radius.md },
  utilHover: { backgroundColor: supporting.navHover },
  utilActive: { backgroundColor: supporting.navActive },
  utilLabel: { fontFamily: FONT_FAMILY, color: supporting.navText, fontSize: 14, fontWeight: '500' },
  utilLabelActive: { color: palette.teal, fontWeight: '600' },
  bizbox: {
    marginLeft: spacing.sm,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: supporting.bizWash,
    borderWidth: 1,
    borderColor: supporting.bizBorder,
    maxWidth: 240,
  },
  bizName: { fontFamily: FONT_FAMILY, color: supporting.onDark, fontSize: 13.5, fontWeight: '600' },
  bizCaption: { fontFamily: FONT_FAMILY, color: supporting.navText, fontSize: 12, marginTop: 1 },
  navBar: { backgroundColor: supporting.white, borderBottomWidth: 1, borderBottomColor: supporting.line },
  navInner: { width: '100%', maxWidth: pageMaxWidth, marginHorizontal: 'auto', paddingHorizontal: spacing.xl, flexDirection: 'row', alignItems: 'stretch' },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 9, height: 54, paddingHorizontal: 16, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabHover: { borderBottomColor: supporting.mintBorder },
  tabActive: { borderBottomColor: palette.teal },
  tabLabel: { fontFamily: FONT_FAMILY, color: supporting.mutedText, fontSize: 15, fontWeight: '500' },
  tabLabelActive: { color: palette.teal, fontWeight: '600' },
  badge: { minWidth: 20, paddingHorizontal: 6, height: 20, borderRadius: radius.pill, backgroundColor: accent.sun, alignItems: 'center', justifyContent: 'center' },
  badgeOnWhite: { backgroundColor: palette.mutedCoral },
  badgeText: { fontFamily: FONT_FAMILY, color: palette.deepTeal, fontSize: 11, fontWeight: '700' },
  main: { flex: 1, minWidth: 0 },
  topBar: { backgroundColor: supporting.pageWash },
  topBarInner: { width: '100%', maxWidth: pageMaxWidth, marginHorizontal: 'auto', paddingHorizontal: spacing.xl, height: 52, justifyContent: 'center' },
  crumb: { fontFamily: FONT_FAMILY, color: supporting.mutedText, fontSize: 12, letterSpacing: 0.3 },
  crumbCurrent: { color: palette.deepTeal, fontWeight: '600' },
  header: { backgroundColor: supporting.pageWash, paddingTop: 20, alignItems: 'center' },
  headerInner: { width: '100%', maxWidth: pageMaxWidth, paddingHorizontal: spacing.xl, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  back: { marginLeft: -spacing.sm, borderRadius: radius.pill },
  title: { ...display, fontSize: 30, lineHeight: 36, letterSpacing: -0.6, color: palette.deepTeal },
});
