import { accent, bands, palette, supporting } from './palette';

function luminance(hex: string): number {
  const channel = (offset: number) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

const WCAG_AA_TEXT = 4.5;

describe('colour palette', () => {
  it('matches the approved palette exactly', () => {
    expect(palette).toEqual({
      deepTeal: '#0A3D3E',
      teal: '#008080',
      softMint: '#E0F7FA',
      warmIvory: '#F4FBFC',
      mutedCoral: '#F4A460',
    });
  });

  it.each([
    ['button text on teal', supporting.white, palette.teal],
    ['header text on deep teal', supporting.white, palette.deepTeal],
    ['body text on the page', supporting.ink, palette.warmIvory],
    ['muted text on white', supporting.mutedText, supporting.white],
    ['brand text on mint', palette.deepTeal, palette.softMint],
    ['coral notice text', supporting.coralText, supporting.coralWash],
    // Status fills are saturated now, so the pill pairs are text on the fill, not on a pale wash.
    ['success pill', supporting.white, supporting.success],
    ['warning pill', supporting.amberText, supporting.amberWash],
    ['neutral pill', supporting.neutralText, supporting.neutralWash],
    ['danger pill', supporting.white, supporting.error],
    ['snackbar error', supporting.white, supporting.error],
    ['badge on coral', palette.deepTeal, palette.mutedCoral],
    ['mint text on deep teal', palette.softMint, palette.deepTeal],
    ['information notice', palette.deepTeal, supporting.mintWash],
    ['selected tab on mint', palette.deepTeal, palette.softMint],
    ['header text at the bright end of the gradient', supporting.white, palette.teal],
    ['coral tile icon', supporting.coralText, supporting.coralWash],
    ['eyebrow label', supporting.eyebrowText, supporting.eyebrowWash],
    ['eyebrow label on the page', supporting.eyebrowText, supporting.pageWash],
    // The navigation bar is the brand teal, and the active item inverts to white.
    ['nav link on the teal bar', supporting.navText, palette.teal],
    ['nav link on hover', supporting.navText, supporting.navHover],
    ['active nav link', palette.teal, supporting.navActive],
    ['link text on white', palette.teal, supporting.white],
    ['link text on the page', palette.teal, supporting.pageWash],
    ['table header label on mint', supporting.mutedText, palette.softMint],
    ['muted text on a dark card', supporting.onDarkMuted, palette.deepTeal],
    ['unread badge', palette.deepTeal, accent.sun],
    ['tab label over the peach pill', palette.deepTeal, palette.mutedCoral],
    ['hero button on a dark card', palette.deepTeal, palette.mutedCoral],
    ['muted text on the page', supporting.mutedText, supporting.pageWash],
    ['user chat bubble', supporting.white, palette.deepTeal],
    // The landing page's bands.
    ['landing heading on mint', palette.deepTeal, bands.mint],
    ['landing heading on aqua', palette.deepTeal, bands.aqua],
    ['landing heading on sky', palette.deepTeal, bands.sky],
    ['landing heading on lagoon', palette.deepTeal, bands.lagoon],
    ['landing text on mint', supporting.mutedText, bands.mint],
    ['landing text on aqua', supporting.mutedText, bands.aqua],
    ['landing text on sky', supporting.mutedText, bands.sky],
    ['landing text on lagoon', supporting.mutedText, bands.lagoon],
    ['landing eyebrow on mint', supporting.eyebrowText, bands.mint],
    ['landing eyebrow on aqua', supporting.eyebrowText, bands.aqua],
    ['landing brand mark', palette.deepTeal, bands.lagoon],
    ['landing button text on white', palette.teal, supporting.white],
    // The workspace pages' bands.
    ['band text on coral mist', palette.deepTeal, bands.coralMist],
    ['band eyebrow on coral mist', bands.coralEyebrow, bands.coralMist],
    ['band text on coral blush', palette.deepTeal, bands.coralBlush],
    ['tag on coral rose', palette.deepTeal, bands.coralRose],
  ])('%s meets WCAG AA', (_name, foreground, background) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
  });
});
