import { useFonts } from 'expo-font';

// DM Sans for everything people read and tap; DM Serif Display for headlines and big figures, as
// in the editorial design. Each face is required by path, because the packages' indexes would
// bundle every weight. One family with several faces lets fontWeight choose between them.
export const FONT_FAMILY = 'DMSans';
export const SERIF_FAMILY = 'DMSerifDisplay';

const SANS_FACES = [
  { path: require('@expo-google-fonts/dm-sans/400Regular/DMSans_400Regular.ttf'), weight: 400 },
  { path: require('@expo-google-fonts/dm-sans/500Medium/DMSans_500Medium.ttf'), weight: 500 },
  { path: require('@expo-google-fonts/dm-sans/600SemiBold/DMSans_600SemiBold.ttf'), weight: 600 },
  { path: require('@expo-google-fonts/dm-sans/700Bold/DMSans_700Bold.ttf'), weight: 700 },
];

const SERIF_FACES = [
  { path: require('@expo-google-fonts/dm-serif-display/400Regular/DMSerifDisplay_400Regular.ttf'), weight: 400 },
  { path: require('@expo-google-fonts/dm-serif-display/400Regular_Italic/DMSerifDisplay_400Regular_Italic.ttf'), weight: 400, style: 'italic' as const },
];

// True once the app can render: a font that fails to load falls back to the system font rather
// than keeping the person out of the app.
export function useBrandFonts(): boolean {
  const [loaded, error] = useFonts([
    { fontFamily: FONT_FAMILY, fontDefinitions: SANS_FACES },
    { fontFamily: SERIF_FAMILY, fontDefinitions: SERIF_FACES },
  ]);
  return loaded || error !== null;
}

// A headline or big figure. The serif has one weight, so bold is never asked of it.
export const serif = { fontFamily: SERIF_FAMILY, fontWeight: '400' } as const;
