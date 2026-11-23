// The Verida palette, in an editorial "evergreen and peach" style: deep evergreen ink and dark
// surfaces, soft mist surfaces, a light paper page, and peach as the one warm accent. The keys keep
// their roles from the first palette, so every screen follows the change:
//   deepTeal   the brand ink: headings, dark surfaces, the header and sidebar
//   teal       actions: buttons, links, progress, chart series
//   softMint   soft surfaces: selected states, tiles, skeletons
//   warmIvory  the page
//   mutedCoral the warm accent: highlights, badges, the second chart series
export const palette = {
  deepTeal: '#1F3130',
  teal: '#354C4C',
  softMint: '#E5EBEA',
  warmIvory: '#F4F5F3',
  mutedCoral: '#F8D0B3',
} as const;

// Small details only, such as a rating star or a "new" dot.
export const accent = { sun: '#FDC93A', peachDeep: '#E9A97F', moss: '#506767' } as const;

// Supporting tones that carry text and status on top of the palette, where the five colours alone
// would not meet contrast requirements.
export const supporting = {
  white: '#FFFFFF',
  ink: '#1F3130',
  mutedText: '#506767',
  // A hairline: the evergreen at about ten per cent on white.
  line: '#DDE3E2',
  // Labels sit on a pale peach, pages on paper.
  eyebrowWash: '#FCE9DB',
  eyebrowText: '#1F3130',
  pageWash: palette.warmIvory,
  // The sidebar on the website is evergreen, so its text is light.
  navText: '#C9D3D2',
  navHover: 'rgba(255, 255, 255, 0.06)',
  navActive: 'rgba(248, 208, 179, 0.14)',
  bizWash: 'rgba(255, 255, 255, 0.06)',
  bizBorder: 'rgba(255, 255, 255, 0.12)',
  gridLine: '#E8ECEB',
  axisLine: '#CED6D5',
  mintBorder: '#D3DCDA',
  mintWash: '#EEF2F1',
  coralWash: '#FDEEE3',
  coralText: '#7A4A2C',
  amberWash: '#FFF4D6',
  amberText: '#6E5200',
  neutralWash: '#EEF1F0',
  neutralText: '#4C5D5C',
  success: '#1E6B4F',
  error: '#B3432B',
  // Text on the evergreen surfaces.
  onDark: '#FFFFFF',
  onDarkMuted: '#B7C4C3',
  darkLine: 'rgba(255, 255, 255, 0.12)',
} as const;
