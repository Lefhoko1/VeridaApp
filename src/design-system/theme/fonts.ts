import { useFonts } from 'expo-font';

// Inter for everything: body copy, labels, and the headlines, which are set in the same family at a
// heavier weight with tight tracking rather than in a second face. Each face is required by path,
// because the package's index would bundle every weight. One family with several faces lets
// fontWeight choose between them.
export const FONT_FAMILY = 'Inter';
export const DISPLAY_FAMILY = FONT_FAMILY;

const SANS_FACES = [
  { path: require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'), weight: 400 },
  { path: require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'), weight: 500 },
  { path: require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'), weight: 600 },
  { path: require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf'), weight: 700 },
];

// True once the app can render: a font that fails to load falls back to the system font rather
// than keeping the person out of the app.
export function useBrandFonts(): boolean {
  const [loaded, error] = useFonts([{ fontFamily: FONT_FAMILY, fontDefinitions: SANS_FACES }]);
  return loaded || error !== null;
}

// A headline or big figure: Inter at the semibold weight, which the design pairs with negative
// tracking at large sizes.
export const display = { fontFamily: DISPLAY_FAMILY, fontWeight: '600' } as const;
