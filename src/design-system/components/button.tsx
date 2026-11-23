import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import { Button as PaperButton } from 'react-native-paper';

import { palette } from '../theme/palette';
import { radius } from '../theme/theme';
import { useWideLayout } from './responsive';

// Paper's button with a comfortable touch target. Compact buttons stay small, for use inside rows.
// On the website a button fits its label, as buttons do on the web, rather than filling the column.
// Buttons are pills with a firm label, as in the design; an outlined one has a hairline edge.
export function Button({ compact, contentStyle, style, labelStyle, mode, ...props }: ComponentProps<typeof PaperButton>) {
  const wide = useWideLayout();
  return (
    <PaperButton
      compact={compact}
      mode={mode}
      contentStyle={[!compact && (wide ? styles.wideTall : styles.tall), contentStyle]}
      style={[styles.shape, mode === 'outlined' && styles.outlined, wide && styles.fit, style]}
      labelStyle={[styles.label, labelStyle]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  shape: { borderRadius: radius.pill },
  outlined: { borderColor: palette.deepTeal, borderWidth: 1 },
  label: { fontWeight: '600', letterSpacing: 0.2 },
  tall: { minHeight: 48, paddingHorizontal: 6 },
  wideTall: { minHeight: 46, paddingHorizontal: 12 },
  fit: { alignSelf: 'flex-start' },
});
