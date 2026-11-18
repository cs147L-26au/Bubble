// The 3D duck from the Figma (assets/duck/duck.png).
// Healthy = full color, okay = a little faded, sick = pale and green-grey,
// so the duck's state reads at a glance (HE #1, #13).

import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, View } from 'react-native';

export type DuckLook = 'healthy' | 'okay' | 'sick' | 'searching' | 'found';

const DUCK = require('../../assets/duck/duck.png');
const RATIO = 600 / 558; // height / width of the image

export default function Duck({ look = 'healthy', size = 120, still }: { look?: DuckLook; size?: number; still?: boolean }) {
  const bob = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (still || look === 'sick') return;
    const speed = look === 'searching' ? 600 : 1600;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: speed, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: speed, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [look, still, bob]);

  const w = size;
  const h = size * RATIO;
  const translateY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.03] });
  const tint = look === 'sick' ? '#C9CDB4' : look === 'okay' ? '#F3E3B0' : undefined;
  const tintOpacity = look === 'sick' ? 0.75 : 0.45;

  return (
    <Animated.View style={{ width: w, height: h, transform: [{ translateY }] }} accessibilityRole="image" accessibilityLabel={`Duck, ${look}`}>
      <Image source={DUCK} style={{ width: w, height: h }} resizeMode="contain" />
      {tint ? (
        <View style={{ position: 'absolute', left: 0, top: 0, opacity: tintOpacity }}>
          <Image source={DUCK} style={{ width: w, height: h, tintColor: tint }} resizeMode="contain" />
        </View>
      ) : null}
    </Animated.View>
  );
}
