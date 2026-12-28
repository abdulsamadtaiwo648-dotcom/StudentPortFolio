import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { colors } from '../theme/tokens';

interface WaveformProps {
  active: boolean;
  bars?: number;
  height?: number;
}

const IDLE_SCALE = 0.12;

/**
 * Voice waveform. Bars pulse with staggered, restrained motion while listening
 * and settle to a flat line when idle. Native driver keeps it smooth.
 */
export function Waveform({ active, bars = 31, height = 96 }: WaveformProps) {
  const [values] = useState(() => Array.from({ length: bars }, () => new Animated.Value(IDLE_SCALE)));

  useEffect(() => {
    if (!active) {
      const settle = Animated.parallel(
        values.map((value) =>
          Animated.timing(value, { toValue: IDLE_SCALE, duration: 260, useNativeDriver: true }),
        ),
      );
      settle.start();
      return () => settle.stop();
    }

    const loops = values.map((value, index) => {
      const peak = 0.35 + ((index * 37) % 65) / 100;
      return Animated.loop(
        Animated.sequence([
          Animated.timing(value, {
            toValue: peak,
            duration: 420 + ((index * 53) % 260),
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(value, {
            toValue: IDLE_SCALE + 0.08,
            duration: 380 + ((index * 29) % 240),
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      );
    });
    loops.forEach((loop, index) => {
      setTimeout(() => loop.start(), (index % 7) * 40);
    });
    return () => loops.forEach((loop) => loop.stop());
  }, [active, values]);

  return (
    <View style={[styles.container, { height }]} accessibilityElementsHidden importantForAccessibility="no">
      {values.map((value, index) => {
        const edgeFade = 1 - Math.abs(index - (bars - 1) / 2) / ((bars - 1) / 2) * 0.55;
        return (
          <Animated.View
            key={index}
            style={[
              styles.bar,
              {
                height: height,
                opacity: active ? 0.55 + edgeFade * 0.45 : 0.35,
                transform: [{ scaleY: value }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  bar: {
    width: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
    shadowColor: colors.accent,
    shadowOpacity: 0.6,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
});
