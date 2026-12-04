// Shared pieces for the score screens and tutorial.
import { Feather } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { colors, font, radius, type } from '../theme';
import { Badge } from './ui';

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** Labels for the last 7 days, oldest first ("Fri" … "Thu" when today is Thursday). */
const lastWeek = () => Array.from({ length: 7 }, (_, i) => DAY[(new Date().getDay() + 1 + i) % 7]);

export function ScoreHero({ icon, value, tag, text }: { icon: 'target' | 'moon' | 'zap'; value: number | string; tag: string; text: string }) {
  return (
    <View style={{ backgroundColor: colors.butter, borderRadius: radius.lg, padding: 18, marginBottom: 18 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Badge icon={icon} size={30} bg={colors.white} />
        <View style={{ backgroundColor: colors.white, borderRadius: radius.pill, paddingHorizontal: 12, height: 26, minWidth: 64, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
          {/* HE #42: tag text sits in the exact middle of its bubble. */}
          <Text style={[type.caption, { color: colors.ink, textAlign: 'center', includeFontPadding: false }]}>{tag}</Text>
        </View>
      </View>
      <Text style={[type.bigStat, { marginTop: 10 }]}>{value}</Text>
      <Text style={[type.small, { color: colors.ink }]}>{text}</Text>
    </View>
  );
}

export const B = ({ children }: { children: string }) => <Text style={{ fontFamily: font.semibold, fontSize: 14, color: colors.ink }}>{children}</Text>;

/** Last 7 days, oldest first. Pass `days` (did each day hit the goal?) or `done` (the last N days are checked). */
export function WeekDots({ done = 0, days }: { done?: number; days?: boolean[] }) {
  const WEEK = lastWeek();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', backgroundColor: colors.white, borderRadius: radius.md, padding: 10 }}>
      {WEEK.map((d, i) => {
        const on = days ? !!days[i] : i >= WEEK.length - done;
        return (
          <View key={d} style={{ alignItems: 'center', gap: 4 }}>
            <View style={[dot, on && { backgroundColor: colors.butterDeep, borderColor: colors.butterDeep }]}>{on ? <Feather name="check" size={13} color={colors.ink} /> : null}</View>
            <Text style={{ fontFamily: font.regular, fontSize: 10, color: colors.inkSoft }}>{d}</Text>
          </View>
        );
      })}
    </View>
  );
}


const dot = { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: colors.inkMuted, alignItems: 'center' as const, justifyContent: 'center' as const };
