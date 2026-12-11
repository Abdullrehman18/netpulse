import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { IconName } from './ui';

/** Big status icon with soft pulsing rings while connected; pops when the state changes. */
export function StatusOrb({ color, icon, pulsing }: { color: string; icon: IconName; pulsing: boolean }) {
  const pulse = useState(() => new Animated.Value(0))[0];
  const pop = useState(() => new Animated.Value(1))[0];

  useEffect(() => {
    pop.setValue(0.6);
    Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 10, bounciness: 12 }).start();
  }, [icon, color, pop]);

  useEffect(() => {
    pulse.setValue(0);
    if (!pulsing) return;
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulsing, pulse]);

  const ring = (offset: number) => {
    const p = Animated.modulo(Animated.add(pulse, offset), 1);
    return (
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ring,
          {
            borderColor: color,
            opacity: pulsing ? p.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }) : 0,
            transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }],
          },
        ]}
      />
    );
  };

  return (
    <View style={styles.wrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {ring(0)}
      {ring(0.5)}
      <Animated.View style={[styles.orb, { backgroundColor: color, transform: [{ scale: pop }] }]}>
        <Ionicons name={icon} size={46} color="#fff" />
      </Animated.View>
    </View>
  );
}

const SIZE = 96;
const styles = StyleSheet.create({
  wrap: { width: SIZE * 1.9, height: SIZE * 1.9, alignItems: 'center', justifyContent: 'center' },
  orb: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 2 },
});
