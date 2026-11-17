// Bubble design tokens, taken from the team's new design (cs 147 group chat, Nov 16).
// Change colors here and the whole app follows.

export const colors = {
  bg: '#F7F3EC',        // warm off-white page
  hero: '#EDE4D3',      // beige hero card behind the duck
  surface: '#FFFDF9',   // plain cards, tab bar
  ink: '#2A211B',       // headings, active tab, primary buttons
  inkSoft: '#6B6159',   // body text
  inkMuted: '#9A9087',  // captions, placeholders
  line: '#E6DED1',      // borders, dividers

  // stat cards
  butter: '#F3E3A6',    // Duck health
  sage: '#DCE5CF',      // Focus
  lavender: '#DEDAF0',  // Rest
  peach: '#F2DFD0',     // Streak

  // accents
  green: '#5B7A4A',     // positive change, streak dots
  brown: '#A0582D',     // charts
  danger: '#B5482F',    // destructive actions (log out, disconnect)
  duckYellow: '#F9C833',
  duckOrange: '#F08A24',
  white: '#FFFFFF',
} as const;

export const radius = { sm: 12, md: 20, lg: 28, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

// The design uses a rounded geometric sans (looks like Lexend). To use it:
//   npx expo install @expo-google-fonts/lexend expo-font
// then load it in app/_layout.tsx and set `fontFamily` below. System font until then.
export const type = {
  hero: { fontSize: 34, lineHeight: 40, color: colors.ink, fontWeight: '400' as const },
  heroBold: { fontWeight: '700' as const },
  title: { fontSize: 26, lineHeight: 32, color: colors.ink, fontWeight: '700' as const },
  h2: { fontSize: 18, lineHeight: 24, color: colors.ink, fontWeight: '700' as const },
  body: { fontSize: 16, lineHeight: 22, color: colors.inkSoft },
  label: { fontSize: 15, lineHeight: 20, color: colors.ink, fontWeight: '500' as const },
  caption: { fontSize: 13, lineHeight: 18, color: colors.inkMuted },
  stat: { fontSize: 36, lineHeight: 40, color: colors.ink, fontWeight: '600' as const },
};
