// Bubble design tokens, matched to the team's hi-fi Figma
// ("HIgh Fidelity Prototype - Bubble", page Lively 2). Change values here and every screen follows.

export const colors = {
  bg: '#FFFFFF',          // page
  card: '#F4F3F0',        // grey cards, list groups, inputs
  cardPressed: '#ECEAE6',
  butter: '#FDF1C9',      // duck cards, selected tiles, hero
  butterDeep: '#FBE3A1',  // icon circles, avatars
  marker: '#F8D654',      // yellow highlight under a word in titles
  ink: '#1C1A17',         // text, primary buttons, active tab
  inkSoft: '#5F5B55',     // body text
  inkMuted: '#9C978F',    // captions, placeholders
  line: '#E7E4DE',        // dividers
  switchOff: '#E3E0DA',   // switch track when off
  ice: '#D7E8F6',         // the sick duck's ice pack
  lavender: '#E8EDFA',    // chart cards
  indigo: '#5B63DB',      // chart bars, status dot
  indigoSoft: '#C9CDF3',
  green: '#4E7A45',       // positive change
  danger: '#B5482F',
  white: '#FFFFFF',
  scrim: 'rgba(28,26,23,0.35)',
} as const;

export const radius = { sm: 14, md: 20, lg: 28, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

// Lexend (the Figma font). Loaded in app/_layout.tsx with @expo-google-fonts/lexend.
export const font = {
  regular: 'Lexend_400Regular',
  medium: 'Lexend_500Medium',
  semibold: 'Lexend_600SemiBold',
  bold: 'Lexend_700Bold',
} as const;

export const type = {
  display: { fontFamily: font.semibold, fontSize: 34, lineHeight: 40, color: colors.ink },
  title: { fontFamily: font.semibold, fontSize: 28, lineHeight: 34, color: colors.ink },
  h2: { fontFamily: font.semibold, fontSize: 18, lineHeight: 24, color: colors.ink },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: colors.inkSoft },
  label: { fontFamily: font.medium, fontSize: 15, lineHeight: 20, color: colors.ink },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: colors.inkSoft },
  caption: { fontFamily: font.medium, fontSize: 12, lineHeight: 16, color: colors.inkMuted, letterSpacing: 0.6 },
  stat: { fontFamily: font.regular, fontSize: 34, lineHeight: 40, color: colors.ink },
  bigStat: { fontFamily: font.regular, fontSize: 56, lineHeight: 62, color: colors.ink },
};
