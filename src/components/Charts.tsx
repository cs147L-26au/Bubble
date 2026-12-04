// Small charts used by the score screens and Progress (lavender card, indigo bars).
// Every bar shows its value (HE #39, #47), and the whole chart reads as one sentence to VoiceOver (HE #59).
import { Text, View } from 'react-native';
import { colors, font, radius } from '../theme';

export function BarCard({
  title,
  values,
  labels,
  highlightLast = true,
  valueLabel,
  ghost,
  height = 110,
  format = (v: number) => `${Math.round(v)}`,
  unit = '',
  children,
}: {
  title?: string;
  values: number[];
  labels: string[];
  highlightLast?: boolean;
  valueLabel?: string; // bubble over the last bar
  ghost?: number[];    // outlined bars behind (last period)
  height?: number;
  format?: (v: number) => string; // value shown above each bar
  unit?: string;                  // spoken after each value, e.g. "points"
  children?: React.ReactNode;
}) {
  const max = Math.max(1, ...values, ...(ghost ?? []));
  const summary = `${title ? `${title}. ` : ''}${labels.map((l, i) => `${l}: ${format(values[i] ?? 0)}${unit ? ` ${unit}` : ''}`).join(', ')}.`
    + (ghost ? ` Outlined bars show the period before.` : '');
  return (
    <View style={{ backgroundColor: colors.lavender, borderRadius: radius.lg, padding: 16, marginBottom: 14 }}>
      {title ? <Text style={{ fontFamily: font.semibold, fontSize: 15, color: colors.ink, marginBottom: 8 }}>{title}</Text> : null}
      {children}
      <View accessible accessibilityRole="image" accessibilityLabel={summary} style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: height + 40 }}>
        {values.map((v, i) => {
          const last = highlightLast && i === values.length - 1;
          return (
            <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
              {last && valueLabel ? (
                <View style={{ backgroundColor: colors.ink, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2, marginBottom: 4 }}>
                  <Text style={{ color: colors.white, fontFamily: font.semibold, fontSize: 10 }}>{valueLabel}</Text>
                </View>
              ) : (
                <Text style={{ fontFamily: font.semibold, fontSize: 11, color: colors.ink, marginBottom: 4 }}>{v > 0 ? format(v) : '0'}</Text>
              )}
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
                {ghost ? <View style={{ width: 12, height: Math.max(6, (ghost[i] / max) * height), borderRadius: 6, borderWidth: 1.5, borderColor: colors.inkSoft, backgroundColor: colors.white }} /> : null}
                <View
                  style={{
                    width: ghost ? 12 : 16,
                    height: v > 0 ? Math.max(8, (v / max) * height) : 8,
                    borderRadius: 8,
                    backgroundColor: v === 0 ? 'transparent' : last ? colors.ink : colors.indigo,
                    borderWidth: v === 0 ? 1.5 : 0,
                    borderColor: colors.inkMuted,
                  }}
                />
              </View>
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', marginTop: 6 }}>
        {labels.map((l, i) => (
          <Text key={i} style={{ flex: 1, textAlign: 'center', fontFamily: i === labels.length - 1 && highlightLast ? font.semibold : font.regular, fontSize: 11, color: colors.ink }}>
            {l}
          </Text>
        ))}
      </View>
    </View>
  );
}

export const lastDays = (n: number, now = new Date()) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (n - 1 - i));
    return i === n - 1 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' });
  });
