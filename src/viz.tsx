import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';

import { color } from './theme';

/** The one ease-out curve used for everything that fills. */
const EASE = Easing.bezier(0.23, 1, 0.32, 1);

function useReduceMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((v) => alive && setR(v));
    return () => {
      alive = false;
    };
  }, []);
  return r;
}

/** Animated 0..1 that eases to `to`. Fills once on open and again when the number changes. */
function useFill(to: number) {
  const v = useRef(new Animated.Value(0)).current;
  const reduce = useReduceMotion();
  useEffect(() => {
    Animated.timing(v, { toValue: to, duration: reduce ? 0 : 600, easing: EASE, useNativeDriver: false }).start();
  }, [to, reduce, v]);
  return v;
}

const clamp = (p: number) => Math.max(0, Math.min(100, Number.isFinite(p) ? p : 0));

/** A rounded progress bar. pct is 0 to 100. */
export function FillBar({ pct, tint = color.yellow, track = color.surface2, height = 8, label }: { pct: number; tint?: string; track?: string; height?: number; label?: string }) {
  const v = useFill(clamp(pct) / 100);
  return (
    <View accessible={!!label} accessibilityLabel={label} style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={{ height, borderRadius: height / 2, backgroundColor: tint, width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

/** A glass that fills from the bottom. Water. */
export function Glass({ pct, tint = color.water, w = 34, h = 48 }: { pct: number; tint?: string; w?: number; h?: number }) {
  const v = useFill(clamp(pct) / 100);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: w, height: h, borderTopLeftRadius: 6, borderTopRightRadius: 6, borderBottomLeftRadius: w / 3, borderBottomRightRadius: w / 3, backgroundColor: color.surface2, overflow: 'hidden', justifyContent: 'flex-end' }}
    >
      <Animated.View style={{ backgroundColor: tint, width: '100%', height: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

/** A dumbbell, tilted, drawn from plain views. */
export function Dumbbell({ size = 56, tint = color.yellow }: { size?: number; tint?: string }) {
  const u = size / 56;
  const plate = (w: number, h: number, x: number) => (
    <View key={x} style={{ position: 'absolute', left: x * u, top: (56 - h) / 2 * u, width: w * u, height: h * u, borderRadius: 4 * u, backgroundColor: tint }} />
  );
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, transform: [{ rotate: '-25deg' }] }}>
      {plate(6, 18, 2)}
      {plate(7, 28, 9)}
      {plate(24, 5, 16)}
      {plate(7, 28, 40)}
      {plate(6, 18, 48)}
    </View>
  );
}

/** A crescent moon: two circles. `bg` must match what it sits on. */
export function Moon({ size = 20, bg = color.black, tint = color.text }: { size?: number; bg?: string; tint?: string }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <View style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: tint }} />
      <View style={{ position: 'absolute', left: size * 0.32, top: -size * 0.08, width: size * 0.86, height: size * 0.86, borderRadius: size * 0.43, backgroundColor: bg }} />
    </View>
  );
}

/** A low sun on the horizon, bleeding off a card corner. Decoration only. */
export function Sunrise({ tint, size = 150 }: { tint: string; size?: number }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', right: -size * 0.16, bottom: -size * 0.3, width: size, height: size, borderRadius: size / 2, backgroundColor: tint, opacity: 0.09 }} />
  );
}
