import { configureFonts, MD3LightTheme, type MD3Theme } from 'react-native-paper';

import { FONT_FAMILY, SERIF_FAMILY } from './fonts';
import { palette, supporting } from './palette';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
// Crisp, editorial corners on cards and fields; buttons and labels are pills.
export const radius = { sm: 6, md: 10, lg: 14, xl: 18, xxl: 24, pill: 999 } as const;
export const contentMaxWidth = 720;

// Written out because LinearGradient needs a tuple of at least two colours.
export const gradients = {
  brand: [palette.deepTeal, '#2A403F'],
  bar: ['#506767', palette.teal],
  barCoral: ['#FBE0CC', palette.mutedCoral],
  // A dark wash over photographs, so light text stays readable.
  photo: ['rgba(31, 49, 48, 0.15)', 'rgba(31, 49, 48, 0.78)'],
} as const;

// Shadows are barely there: surfaces are told apart by hairlines and tone, as in the design.
export const shadows = {
  soft: { boxShadow: '0px 1px 2px rgba(31, 49, 48, 0.04), 0px 8px 24px rgba(31, 49, 48, 0.04)' },
  raised: { boxShadow: '0px 18px 48px rgba(31, 49, 48, 0.10)' },
} as const;

const sans = configureFonts({ config: { fontFamily: FONT_FAMILY } });
const serifFace = { fontFamily: SERIF_FAMILY, fontWeight: '400' } as const;

// Headlines in the serif, everything else in DM Sans.
const fonts: MD3Theme['fonts'] = {
  ...sans,
  displayLarge: { ...sans.displayLarge, ...serifFace, letterSpacing: -1 },
  displayMedium: { ...sans.displayMedium, ...serifFace, letterSpacing: -0.8 },
  displaySmall: { ...sans.displaySmall, ...serifFace, letterSpacing: -0.6 },
  headlineLarge: { ...sans.headlineLarge, ...serifFace, letterSpacing: -0.5 },
  headlineMedium: { ...sans.headlineMedium, ...serifFace, letterSpacing: -0.4 },
  headlineSmall: { ...sans.headlineSmall, ...serifFace, letterSpacing: -0.2 },
  titleLarge: { ...sans.titleLarge, ...serifFace, fontSize: 24, lineHeight: 30, letterSpacing: -0.2 },
  titleMedium: { ...sans.titleMedium, fontWeight: '600', letterSpacing: -0.1 },
  titleSmall: { ...sans.titleSmall, fontWeight: '600', letterSpacing: 0 },
  labelLarge: { ...sans.labelLarge, fontWeight: '600', letterSpacing: 0.1 },
  bodyLarge: { ...sans.bodyLarge, letterSpacing: 0 },
  bodyMedium: { ...sans.bodyMedium, letterSpacing: 0 },
};

export const veridaTheme: MD3Theme = {
  ...MD3LightTheme,
  roundness: 3,
  fonts,
  colors: {
    ...MD3LightTheme.colors,
    // Buttons and selections in the evergreen ink, as in the design.
    primary: palette.deepTeal,
    onPrimary: supporting.white,
    primaryContainer: palette.softMint,
    onPrimaryContainer: palette.deepTeal,
    secondary: palette.teal,
    onSecondary: supporting.white,
    secondaryContainer: palette.mutedCoral,
    onSecondaryContainer: palette.deepTeal,
    tertiary: palette.mutedCoral,
    onTertiary: palette.deepTeal,
    tertiaryContainer: supporting.coralWash,
    onTertiaryContainer: supporting.coralText,
    background: supporting.pageWash,
    onBackground: supporting.ink,
    surface: supporting.white,
    onSurface: supporting.ink,
    surfaceVariant: palette.softMint,
    onSurfaceVariant: supporting.mutedText,
    outline: supporting.mintBorder,
    outlineVariant: supporting.line,
    error: supporting.error,
    onError: supporting.white,
    errorContainer: supporting.coralWash,
    onErrorContainer: supporting.coralText,
    elevation: {
      ...MD3LightTheme.colors.elevation,
      level0: 'transparent',
      level1: supporting.white,
      level2: supporting.white,
      level3: supporting.mintWash,
      level4: supporting.mintWash,
      level5: supporting.mintWash,
    },
  },
};
