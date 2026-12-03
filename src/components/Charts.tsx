// Small charts used by the score screens and Progress (lavender card, indigo bars).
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
  children,
}: {
  title?: string;
  values: number[];
  labels: string[];
  highlightLast?: boolean;
  valueLabel?: string; // bubble over the last bar
  ghost?: number[];    // outlined bars behind (last period)
  height?: number;
  children?: React.ReactNode;
}) {
  const max = Math.max(1, ...values, ...(ghost ?? []));
  return (
    <View style={{ backgroundColor: colors.lavender, borderRadius: radius.lg, padding: 16, marginBottom: 14 }}>
      {title ? <Text style={{ fontFamily: font.semibold, fontSize: 15, color: colors.ink, marginBottom: 8 }}>{title}</Text> : null}
      {children}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: height + 24 }}>
        {values.map((v, i) => {
          const last = highlightLast && i === values.length - 1;
          return (
            <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
              {last && valueLabel ? (
                <View style={{ backgroundColor: colors.ink, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2, marginBottom: 4 }}>
                  <Text style={{ color: colors.white, fontFamily: font.semibold, fontSize: 10 }}>{valueLabel}</Text>
                </View>
              ) : null}
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
                {ghost ? <View style={{ width: 12, height: Math.max(6, (ghost[i] / max) * height), borderRadius: 6, borderWidth: 1.5, borderColor: colors.inkMuted, backgroundColor: colors.white }} /> : null}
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
          <Text key={i} style={{ flex: 1, textAlign: 'center', fontFamily: i === labels.length - 1 && highlightLast ? font.semibold : font.regular, fontSize: 10, color: colors.inkSoft }}>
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
