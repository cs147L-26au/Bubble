import { Image, ImageSourcePropType } from 'react-native';

const icons: Record<string, ImageSourcePropType> = {
  instagram: require('../../assets/apps/instagram.jpg'),
  youtube: require('../../assets/apps/youtube.jpg'),
  tiktok: require('../../assets/apps/tiktok.jpg'),
  x: require('../../assets/apps/x.jpg'),
  linkedin: require('../../assets/apps/linkedin.jpg'),
  snapchat: require('../../assets/apps/snapchat.jpg'),
  reddit: require('../../assets/apps/reddit.jpg'),
  phone: require('../../assets/apps/phone.jpg'),
  messages: require('../../assets/apps/messages.jpg'),
  calendar: require('../../assets/apps/calendar.jpg'),
  maps: require('../../assets/apps/maps.jpg'),
  mail: require('../../assets/apps/mail.jpg'),
};

export default function AppIcon({ id, size = 28 }: { id: string; size?: number }) {
  const source = icons[id];
  if (!source) return null;
  return <Image source={source} accessible={false} style={{ width: size, height: size, borderRadius: size * 0.23 }} />;
}
