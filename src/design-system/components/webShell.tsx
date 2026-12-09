import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon, IconButton, Text } from 'react-native-paper';

import { FONT_FAMILY, display } from '../theme/fonts';
import { accent, palette, supporting } from '../theme/palette';
import { radius, spacing } from '../theme/theme';
import { IconTile } from './art';
import { BrandLogo } from './brand';
import { TextReveal } from './motion';
import { pageMaxWidth, ShellProvider } from './responsive';

export type ShellNavItem = { key: string; label: string; icon: string; active: boolean; onPress: () => void; badge?: number };
export type ShellNavSection = { title?: string; items: ShellNavItem[] };

const SIDEBAR_WIDTH = 250;

// The website's desktop layout: a deep teal sidebar with the brand, the current business and the
// navigation, beside the pale page. Only used on wide windows on the web.
export function WebShell({ heading, caption, sections, children }: { heading: string; caption?: string; sections: ShellNavSection[]; children: ReactNode }) {
  return (
    <View style={styles.shell}>
      <View style={styles.side} role="navigation">
        <ScrollView contentContainerStyle={styles.sideContent}>
          <View>
            <BrandLogo size={28} inverse />
            <Text style={styles.tagline}>INTELLIGENT BUSINESS</Text>
          </View>
          <View style={styles.bizbox}>
            <IconTile icon="storefront-outline" tone="coral" size={38} />
            <View style={styles.fill}>
              <Text style={styles.bizName} numberOfLines={2}>
                {heading}
              </Text>
              {caption ? <Text style={styles.bizCaption}>{caption}</Text> : null}
            </View>
          </View>
          {sections.map((section, index) => (
            <View key={section.title ?? index} style={styles.section}>
              {section.title ? <Text style={styles.sectionTitle}>{section.title.toUpperCase()}</Text> : null}
              {section.items.map((item) => (
                <NavButton key={item.key} item={item} />
              ))}
            </View>
          ))}
        </ScrollView>
      </View>
      <View style={styles.main} role="main">
        <ShellProvider value>{children}</ShellProvider>
      </View>
    </View>
  );
}

function NavButton({ item }: { item: ShellNavItem }) {
  return (
    <Pressable
      onPress={item.onPress}
      role="link"
      aria-current={item.active ? 'page' : undefined}
      accessibilityLabel={item.badge ? `${item.label}, ${item.badge} unread` : item.label}
      style={(state) => [styles.navButton, (state as { hovered?: boolean }).hovered && styles.navButtonHover, item.active && styles.navButtonActive]}
    >
      {item.active ? <View style={styles.activeBar} /> : null}
      <Icon source={item.icon} size={19} color={item.active ? palette.mutedCoral : supporting.navText} />
      <Text style={[styles.navLabel, item.active && styles.navLabelActive]} numberOfLines={1}>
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

// The top of each page on the website, in place of the app's header: a fine bar with where you are,
// then the page title in the display, rising in word by word.
export function PageHeader({ title, kicker, onBack, actions }: { title: string; kicker?: string; onBack?: () => void; actions?: ReactNode }) {
  return (
    <View>
      <View style={styles.topBar}>
        <Text style={styles.crumb} numberOfLines={1}>
          {kicker ? `${kicker}   /   ` : ''}
          <Text style={styles.crumbCurrent}>{title}</Text>
        </Text>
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
  shell: { flex: 1, flexDirection: 'row', backgroundColor: supporting.pageWash },
  side: { width: SIDEBAR_WIDTH, backgroundColor: palette.deepTeal },
  sideContent: { flexGrow: 1, paddingVertical: 28, paddingHorizontal: 14, gap: spacing.xl },
  tagline: { fontFamily: FONT_FAMILY, color: supporting.onDarkMuted, fontSize: 9, fontWeight: '600', letterSpacing: 1.8, marginTop: 8 },
  bizbox: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 14, backgroundColor: supporting.bizWash, borderWidth: 1, borderColor: supporting.bizBorder, borderRadius: radius.md },
  bizName: { ...display, color: supporting.onDark, fontSize: 16 },
  bizCaption: { fontFamily: FONT_FAMILY, color: supporting.onDarkMuted, fontSize: 11, marginTop: 3 },
  section: { gap: 2 },
  sectionTitle: { fontFamily: FONT_FAMILY, color: supporting.onDarkMuted, fontSize: 10, fontWeight: '700', letterSpacing: 1.6, paddingHorizontal: 14, marginBottom: 6 },
  navButton: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 12, paddingHorizontal: 14, borderRadius: radius.md, transitionProperty: 'background-color', transitionDuration: '180ms' },
  navButtonHover: { backgroundColor: supporting.navHover },
  navButtonActive: { backgroundColor: supporting.navActive },
  activeBar: { position: 'absolute', left: 0, top: 10, bottom: 10, width: 3, borderRadius: 2, backgroundColor: palette.mutedCoral },
  navLabel: { flex: 1, fontFamily: FONT_FAMILY, color: supporting.navText, fontSize: 13, fontWeight: '500' },
  navLabelActive: { color: supporting.onDark, fontWeight: '600' },
  badge: { minWidth: 20, paddingHorizontal: 6, height: 20, borderRadius: radius.pill, backgroundColor: accent.sun, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: FONT_FAMILY, color: palette.deepTeal, fontSize: 11, fontWeight: '700' },
  main: { flex: 1, minWidth: 0 },
  topBar: { height: 64, justifyContent: 'center', paddingHorizontal: 40, backgroundColor: supporting.pageWash, borderBottomWidth: 1, borderBottomColor: supporting.line },
  crumb: { fontFamily: FONT_FAMILY, color: supporting.mutedText, fontSize: 12, letterSpacing: 0.3 },
  crumbCurrent: { color: palette.deepTeal, fontWeight: '600' },
  header: { backgroundColor: supporting.pageWash, paddingTop: 36, alignItems: 'center' },
  headerInner: { width: '100%', maxWidth: pageMaxWidth, paddingHorizontal: spacing.xl, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  back: { marginLeft: -spacing.sm, borderRadius: radius.pill },
  fill: { flex: 1 },
  title: { ...display, fontSize: 40, lineHeight: 46, letterSpacing: -0.5, color: palette.deepTeal },
});
