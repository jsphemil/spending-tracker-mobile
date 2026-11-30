import { useEffect } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { Icon } from "./Icon";

// Christmas edition (5.2.1): light snow over the Dashboard. A fixed set of
// 15 flakes, each falling on the UI thread (Reanimated), so scrolling and
// taps stay smooth. Pointer-events are off, so taps reach the screen under
// it. Not shown with the phone's reduced-motion setting.
export const SNOW_COLOR = "#A9DCFF";

// [left %, size dp, fall seconds, start delay seconds] — fixed, so the
// layout is the same every time the Dashboard opens.
const FLAKES: [number, number, number, number][] = [
  [8, 14, 9, 0],
  [17, 8, 12, 5],
  [26, 12, 10, 3],
  [34, 9, 13, 8],
  [42, 11, 9.5, 2],
  [50, 14, 11, 6],
  [58, 8, 14, 4],
  [65, 16, 10.5, 7],
  [72, 10, 9, 0.5],
  [79, 9, 12.5, 9],
  [86, 13, 11.5, 3.5],
  [93, 8, 13.5, 6.5],
  [12, 12, 15, 10],
  [47, 8, 12, 11],
  [82, 11, 10, 2.5],
];

function Flake({ x, size, seconds, delaySec, height }: { x: number; size: number; seconds: number; delaySec: number; height: number }) {
  const fall = useSharedValue(0);

  useEffect(() => {
    fall.value = withDelay(
      delaySec * 1000,
      withRepeat(withTiming(1, { duration: seconds * 1000, easing: Easing.linear }), -1, false),
    );
    return () => cancelAnimation(fall);
  }, [fall, seconds, delaySec]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: -size + fall.value * (height + size) },
      { rotate: `${fall.value * 360}deg` },
    ],
  }));

  return (
    <Animated.View style={[styles.flake, { left: `${x}%`, width: size, height: size }, style]}>
      <Icon name="snowflake" size={size} color={SNOW_COLOR} />
    </Animated.View>
  );
}

export function SnowFall() {
  const reduceMotion = useReducedMotion();
  const { height } = useWindowDimensions();
  if (reduceMotion) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {FLAKES.map(([x, size, seconds, delaySec], i) => (
        <Flake key={i} x={x} size={size} seconds={seconds} delaySec={delaySec} height={height} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flake: { position: "absolute", top: 0, opacity: 0.85 },
});
