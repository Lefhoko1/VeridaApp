import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import Animated from 'react-native-reanimated';

import { display } from '../theme/fonts';
import { accent, bands, palette, supporting } from '../theme/palette';
import { radius, spacing } from '../theme/theme';
import { Illustration, type IllustrationName } from './art';
import { Button } from './button';
import { entrance, Skeleton } from './motion';
import { useWideLayout } from './responsive';

// sand, khaki and mint are web design chips that a phone already drew differently: on a phone they
// take the warn, neutral and ok colours, so a screen that asks for them looks as it did there.
export type StatusTone = 'ok' | 'warn' | 'neutral' | 'danger' | 'sand' | 'khaki' | 'mint';

const TONES: Record<StatusTone, { background: string; color: string }> = {
  ok: { background: palette.softMint, color: supporting.success },
  warn: { background: supporting.amberWash, color: supporting.amberText },
  neutral: { background: supporting.neutralWash, color: supporting.neutralText },
  danger: { background: supporting.coralWash, color: supporting.error },
  sand: { background: supporting.amberWash, color: supporting.amberText },
  khaki: { background: supporting.neutralWash, color: supporting.neutralText },
  mint: { background: palette.softMint, color: supporting.success },
};

// The web design's chips: teal for done, coral for attention, sand and khaki for the quieter states,
// sienna for what is owed or late, and the pale mint for the rest.
const WEB_TONES: Record<StatusTone, { background: string; color: string }> = {
  ok: { background: palette.teal, color: supporting.white },
  warn: { background: palette.mutedCoral, color: palette.deepTeal },
  neutral: { background: palette.softMint, color: palette.deepTeal },
  danger: { background: bands.sienna, color: supporting.white },
  sand: { background: accent.peachDeep, color: palette.deepTeal },
  khaki: { background: bands.khaki, color: palette.deepTeal },
  mint: { background: palette.softMint, color: palette.deepTeal },
};

export function StatusPill({ label, tone = 'neutral' }: { label: string; tone?: StatusTone }) {
  const wide = useWideLayout();
  const colors = (wide ? WEB_TONES : TONES)[tone];
  return (
    <View style={[styles.pill, wide && styles.pillWide, { backgroundColor: colors.background }]}>
      <Text style={[styles.pillText, wide && styles.pillTextWide, { color: colors.color }]}>{label}</Text>
    </View>
  );
}

const NOTICE_TONES = {
  warn: { background: supporting.coralWash, color: supporting.coralText, rule: accent.peachDeep, icon: 'alert-circle-outline' },
  info: { background: supporting.mintWash, color: palette.deepTeal, rule: palette.deepTeal, icon: 'information-outline' },
} as const;

// warn asks for attention and is announced straight away. info is quiet guidance, such as a disclaimer.
export function Notice({ children, title, tone = 'warn' }: { children: ReactNode; title?: string; tone?: keyof typeof NOTICE_TONES }) {
  const colors = NOTICE_TONES[tone];
  return (
    <View style={[styles.notice, { backgroundColor: colors.background, borderLeftColor: colors.rule }]} accessibilityRole={tone === 'warn' ? 'alert' : undefined}>
      <Icon source={colors.icon} size={18} color={colors.color} />
      <View style={styles.noticeBody}>
        {title ? <Text style={[styles.noticeTitle, { color: colors.color }]}>{title}</Text> : null}
        <Text style={[styles.noticeText, { color: colors.color }]}>{children}</Text>
      </View>
    </View>
  );
}

// Content is on its way: placeholder rows rather than a spinner, so the screen doesn't jump.
export function LoadingView({ label }: { label?: string }) {
  return (
    <View style={styles.loading} accessible accessibilityRole="progressbar" accessibilityLabel={label ?? 'Loading'}>
      <Skeleton height={88} style={styles.loadingBlock} />
      <Skeleton height={18} width="60%" delay={120} />
      <Skeleton height={18} delay={240} />
      <Skeleton height={18} width="80%" delay={360} />
    </View>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.centered}>
      <Icon source="alert-circle-outline" size={32} color={supporting.error} />
      <Text variant="bodyMedium" style={styles.stateText}>
        {message}
      </Text>
      {onRetry ? (
        <Button mode="outlined" onPress={onRetry}>
          Try again
        </Button>
      ) : null}
    </View>
  );
}

type EmptyStateProps = { illustration?: IllustrationName; icon?: string; title: string; description?: string; action?: ReactNode };

export function EmptyState({ illustration, icon, title, description, action }: EmptyStateProps) {
  return (
    <Animated.View entering={entrance()} style={styles.empty}>
      {illustration ? <Illustration name={illustration} size={112} /> : icon ? <Icon source={icon} size={28} color={palette.teal} /> : null}
      <Text style={styles.emptyTitle}>{title}</Text>
      {description ? (
        <Text variant="bodySmall" style={styles.stateText}>
          {description}
        </Text>
      ) : null}
      {action}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pill: { paddingHorizontal: spacing.sm + 3, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start' },
  pillText: { fontSize: 11, lineHeight: 16, fontWeight: '600', letterSpacing: 0.2 },
  pillWide: { paddingHorizontal: 10 },
  pillTextWide: { fontSize: 12.5, lineHeight: 18, letterSpacing: 0 },
  notice: { flexDirection: 'row', gap: spacing.sm, borderRadius: radius.sm, padding: spacing.md, borderLeftWidth: 3 },
  noticeBody: { flex: 1, gap: spacing.xs },
  noticeTitle: { fontWeight: '700', fontSize: 13 },
  noticeText: { fontSize: 12, lineHeight: 18 },
  loading: { paddingVertical: spacing.lg, gap: spacing.md, width: '100%' },
  loadingBlock: { borderRadius: radius.md, marginBottom: spacing.sm },
  centered: { padding: spacing.xxl, alignItems: 'center', justifyContent: 'center', gap: spacing.md, flexGrow: 1 },
  stateText: { textAlign: 'center', color: supporting.mutedText },
  empty: { paddingVertical: spacing.xl, paddingHorizontal: spacing.lg, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { ...display, color: palette.deepTeal, textAlign: 'center', fontSize: 20, lineHeight: 26 },
});
