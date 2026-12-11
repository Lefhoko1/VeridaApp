// The Verida palette, in a clear "teal and sand" style: a deep teal ink, a brand teal for every
// action and for the navigation bar, pale cyan surfaces, an icy paper page, and sand as the one warm
// accent. The keys keep their roles from the first palette, so every screen follows the change:
//   deepTeal   the brand ink: headings, dark surfaces, text on pale surfaces
//   teal       actions: buttons, links, the navigation bar, progress, chart series
//   softMint   soft surfaces: selected states, tiles, chips, skeletons
//   warmIvory  the page
//   mutedCoral the warm accent: highlights, badges, the second chart series
export const palette = {
  deepTeal: '#0A3D3E',
  teal: '#008080',
  softMint: '#E0F7FA',
  warmIvory: '#F4FBFC',
  mutedCoral: '#F4A460',
} as const;

// Small details only, such as a rating star or a "new" dot.
export const accent = { sun: '#F4A460', peachDeep: '#D2B48C', moss: '#1D5254' } as const;

// Supporting tones that carry text and status on top of the palette, where the five colours alone
// would not meet contrast requirements.
export const supporting = {
  white: '#FFFFFF',
  ink: '#0A3D3E',
  mutedText: '#1D5254',
  // A hairline: the brand teal at about twenty per cent on white.
  line: '#CDEEF3',
  // Labels sit on the pale cyan, pages on paper.
  eyebrowWash: '#E0F7FA',
  eyebrowText: '#00706F',
  pageWash: palette.warmIvory,
  // The navigation bar on the website is the brand teal, so its text is white and the active item
  // inverts to a white pill or underline.
  navText: '#FFFFFF',
  // Hover darkens the bar rather than lightening it: white on a lighter teal would not reach AA.
  navHover: '#006B6B',
  navActive: '#FFFFFF',
  bizWash: 'transparent',
  bizBorder: '#33A0A0',
  gridLine: '#E0F7FA',
  axisLine: '#B2EBF2',
  mintBorder: '#B2EBF2',
  mintWash: '#E0F7FA',
  // Status fills are saturated, with the ink on top, except danger which carries white.
  coralWash: '#F4A460',
  coralText: '#0A3D3E',
  amberWash: '#D2B48C',
  amberText: '#0A3D3E',
  neutralWash: '#E0F7FA',
  neutralText: '#1D5254',
  success: '#008080',
  error: '#A0522D',
  // Text on the deep teal surfaces.
  onDark: '#FFFFFF',
  onDarkMuted: '#B2EBF2',
  darkLine: 'rgba(255, 255, 255, 0.14)',
} as const;

// The public landing page's bands, from the palest cyan to the deepest, as in the design, with the
// two warm tones its preview chart uses. Ink on each band is deepTeal, and supporting text mutedText.
export const bands = {
  mint: '#E0F7FA',
  aqua: '#B2EBF2',
  sky: '#80DEEA',
  lagoon: '#4DD0E1',
  // A card's hairline on the bands, and the outline of a button on the teal.
  cardLine: '#A9DDE4',
  tealEdge: '#33A0A0',
  khaki: '#C3B091',
  sienna: '#A0522D',
  // The workspace pages' bands, as in the Overview design: coral marks what needs doing. The
  // strongest coral is a fill only, since the ink on it falls short of AA for small text.
  coralMist: '#FFE6E6',
  coralBlush: '#FFCCCC',
  coralRose: '#FF9999',
  coralFill: '#FF6666',
  // The eyebrow on the coral band.
  coralEyebrow: '#00564F',
} as const;
