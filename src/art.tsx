import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { color } from './theme';

/** Drawn pictures. Decorative: hidden from screen readers; the numbers beside them say the same thing. */
const hide = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;
const EASE = Easing.bezier(0.23, 1, 0.32, 1);
const ACircle = Animated.createAnimatedComponent(Circle);
const ARect = Animated.createAnimatedComponent(Rect);
const clamp = (p: number) => Math.max(0, Math.min(1, Number.isFinite(p) ? p : 0));

function useFill(to: number) {
  const v = useRef(new Animated.Value(0)).current;
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce, () => {});
  }, []);
  useEffect(() => {
    Animated.timing(v, { toValue: to, duration: reduce ? 0 : 600, easing: EASE, useNativeDriver: false }).start();
  }, [to, reduce, v]);
  return v;
}

/** A progress ring. pct 0 to 100. Fills once, then follows the number. */
export function Ring({ pct, size = 64, stroke = 8, tint = color.yellow, track = color.surface2, children }: { pct: number; size?: number; stroke?: number; tint?: string; track?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = useFill(clamp(pct / 100));
  return (
    <View {...hide} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <ACircle cx={size / 2} cy={size / 2} r={r} stroke={tint} strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={`${c} ${c}`} strokeDashoffset={v.interpolate({ inputRange: [0, 1], outputRange: [c, 0] })} />
        </G>
      </Svg>
      {children}
    </View>
  );
}

const DROP = 'M60 8C60 8 22 54 22 78a38 38 0 0 0 76 0C98 54 60 8 60 8Z';

/** A water drop that fills from the bottom. */
export function Drop({ pct, w = 44, tint = color.water }: { pct: number; w?: number; tint?: string }) {
  const v = useFill(clamp(pct / 100));
  return (
    <View {...hide}>
      <Svg width={w} height={w * 1.1} viewBox="0 0 120 120">
        <Defs>
          <ClipPath id="drop">
            <Path d={DROP} />
          </ClipPath>
        </Defs>
        <Path d={DROP} fill={color.surface2} />
        <G clipPath="url(#drop)">
          <ARect x={0} width={120} height={120} fill={tint} y={v.interpolate({ inputRange: [0, 1], outputRange: [116, 8] })} />
        </G>
      </Svg>
    </View>
  );
}

/** A mountain with a flag. `pct` places the climber on the way up. */
export function Mountain({ pct = 0, w = 150 }: { pct?: number; w?: number }) {
  const t = clamp(pct / 100);
  const x = 12 + (96 - 12) * t;
  const y = 94 - (94 - 22) * t;
  return (
    <View {...hide}>
      <Svg width={w} height={w * 0.72} viewBox="0 0 150 108">
        <Path d="M0 108L44 46L66 74L96 18L150 108Z" fill={color.surface2} />
        <Path d="M96 18L82 36L92 33L96 41L102 33L113 36Z" fill={color.text} fillOpacity={0.85} />
        <Path d="M96 18V2" stroke={color.text} strokeWidth={3} strokeLinecap="round" />
        <Path d="M96 3l18 6-18 6z" fill={color.ok} />
        <Circle cx={x} cy={y} r={6} fill={color.yellow} />
      </Svg>
    </View>
  );
}

/** A lightning bolt, big and faint, behind a number. */
export function Bolt({ size = 190, tint = color.ink, opacity = 0.16 }: { size?: number; tint?: string; opacity?: number }) {
  return (
    <View {...hide} pointerEvents="none" style={{ position: 'absolute', right: 6, top: 8, opacity }}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Path d="M70 8L28 66h28l-8 46 44-62H64z" fill={tint} />
      </Svg>
    </View>
  );
}

/** A person walking. Thick round strokes. */
export function Walker({ size = 120, tint = color.ink, opacity = 1 }: { size?: number; tint?: string; opacity?: number }) {
  return (
    <View {...hide} pointerEvents="none" style={{ opacity }}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Circle cx={62} cy={22} r={11} fill={tint} />
        <G stroke={tint} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <Path d="M60 38L56 70" />
          <Path d="M58 46L40 58L34 72" />
          <Path d="M58 46L78 56L90 50" />
          <Path d="M56 70L40 92L30 108" />
          <Path d="M56 70L74 86L80 108" />
        </G>
      </Svg>
    </View>
  );
}

/** An empty plate with a fork and knife: meals. */
export function Plate({ size = 44, tint = color.yellow }: { size?: number; tint?: string }) {
  return (
    <View {...hide}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Circle cx={60} cy={60} r={38} fill="none" stroke={color.line} strokeWidth={6} />
        <Circle cx={60} cy={60} r={26} fill="none" stroke={color.line} strokeWidth={4} />
        <G stroke={tint} strokeWidth={4} strokeLinecap="round" fill="none">
          <Path d="M14 30v24a6 6 0 0 0 6 6v30M20 30v14M8 30v14" />
          <Path d="M106 30c-8 4-8 24 0 28v32" />
        </G>
      </Svg>
    </View>
  );
}

export function Bell({ size = 36, tint = color.yellow }: { size?: number; tint?: string }) {
  return (
    <View {...hide}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4" stroke={tint} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </View>
  );
}

export type TabName = 'today' | 'progress' | 'settings';

/** Tab bar icons. */
export function TabIcon({ name, tint, size = 22 }: { name: TabName; tint: string; size?: number }) {
  const d =
    name === 'today'
      ? 'M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9v4l3 2M4 5l3-2M20 5l-3-2'
      : name === 'progress'
        ? 'M4 19V9M10 19V5M16 19v-7M21 19H3'
        : 'M4 7h16M4 12h16M4 17h16';
  return (
    <View {...hide}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d={d} stroke={tint} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </View>
  );
}

/** Weight over time: a yellow line with dots, oldest on the left, and a dashed line from the first weigh-in toward the goal. */
export function WeightLine({ values, goalKg, height = 96 }: { values: number[]; goalKg?: number | null; height?: number }) {
  const W = 320;
  const H = 96;
  const pad = 10;
  if (values.length < 1) return null;
  const all = goalKg != null ? [...values, goalKg] : values;
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const span = hi - lo || 1;
  const n = values.length;
  const x = (i: number) => (n === 1 ? W / 2 : pad + (i / (n - 1)) * (W - pad * 2));
  const y = (kg: number) => pad + (1 - (kg - lo) / span) * (H - pad * 2);
  const last = n - 1;
  return (
    <View {...hide}>
      <Svg width="100%" height={height} viewBox={`0 0 ${W} ${H}`}>
        {goalKg != null ? <Path d={`M${pad} ${y(values[0]).toFixed(1)}L${W - pad} ${y(goalKg).toFixed(1)}`} stroke={color.line} strokeWidth={3} strokeDasharray="2 8" strokeLinecap="round" /> : null}
        {n > 1 ? <Path d={`M${values.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('L')}`} stroke={color.yellow} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
        {values.map((v, i) => (i === last ? null : <Circle key={i} cx={x(i)} cy={y(v)} r={3} fill={color.yellow} />))}
        <Circle cx={x(last)} cy={y(values[last])} r={9} fill={color.yellow} fillOpacity={0.2} />
        <Circle cx={x(last)} cy={y(values[last])} r={6} fill={color.yellow} />
      </Svg>
    </View>
  );
}

export type FoodKind = 'bowl' | 'egg' | 'momo' | 'cup' | 'plate';

/** Pick a picture from a meal's name. Anything unknown gets the plate. */
export function foodKind(name: string): FoodKind {
  const n = name.toLowerCase();
  if (/momo|dumpling|samosa|dim sum/.test(n)) return 'momo';
  if (/egg|omelet|omelette|toast|bread|sandwich/.test(n)) return 'egg';
  if (/tea|coffee|milk|lassi|juice|oat|shake|smoothie|yogurt|yoghurt|curd/.test(n)) return 'cup';
  if (/dal|bhat|rice|soup|thukpa|noodle|curry|khichdi|stew|pasta|sabji|salad/.test(n)) return 'bowl';
  return 'plate';
}

/** A small picture for a meal, on a dark tile. */
export function FoodIcon({ name, size = 48 }: { name: string; size?: number }) {
  const k = foodKind(name);
  return (
    <View {...hide} style={{ width: size, height: size, borderRadius: size / 3, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size * 0.72} height={size * 0.64} viewBox="0 0 64 56">
        {k === 'bowl' ? (
          <>
            <Path d="M6 24h52a26 26 0 0 1-52 0z" fill={color.yellow} />
            <Path d="M20 16c-4-4 4-6 0-11M32 16c-4-4 4-6 0-11M44 16c-4-4 4-6 0-11" stroke={color.text2} strokeWidth={3} strokeLinecap="round" fill="none" />
          </>
        ) : k === 'egg' ? (
          <>
            <Path d="M10 30C8 14 22 6 34 8s24 8 20 24-24 20-34 12S11 40 10 30z" fill={color.text} />
            <Circle cx={32} cy={28} r={10} fill={color.yellow} />
          </>
        ) : k === 'momo' ? (
          <>
            <Path d="M6 40C6 20 20 10 32 10s26 10 26 30z" fill={color.ok} />
            <Path d="M18 24l4 16M28 18l2 22M38 18l-2 22M46 24l-4 16" stroke={color.black} strokeOpacity={0.35} strokeWidth={3} strokeLinecap="round" />
          </>
        ) : k === 'cup' ? (
          <>
            <Path d="M14 14h30l-4 34H18z" fill={color.water} />
            <Path d="M44 20h6a6 6 0 0 1 0 14h-8" stroke={color.water} strokeWidth={4} fill="none" />
          </>
        ) : (
          <>
            <Circle cx={32} cy={28} r={22} fill="none" stroke={color.text2} strokeWidth={4} />
            <Circle cx={32} cy={28} r={12} fill={color.yellow} fillOpacity={0.9} />
          </>
        )}
      </Svg>
    </View>
  );
}

/** A flag with confetti: the plan is locked in. */
export function Flag({ size = 96 }: { size?: number }) {
  return (
    <View {...hide}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Path d="M40 108V24" stroke={color.text} strokeWidth={4} strokeLinecap="round" />
        <Path d="M40 24l44 14-44 14z" fill={color.yellow} />
        <Rect x={82} y={10} width={8} height={14} rx={2} fill={color.water} rotation={25} origin="86, 17" />
        <Rect x={100} y={48} width={8} height={14} rx={2} fill={color.ok} rotation={-30} origin="104, 55" />
        <Rect x={16} y={40} width={8} height={14} rx={2} fill={color.yellow} rotation={40} origin="20, 47" />
        <Circle cx={96} cy={86} r={5} fill={color.text} />
        <Circle cx={18} cy={84} r={5} fill={color.water} />
      </Svg>
    </View>
  );
}

const GLYPHS = {
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  pin: 'M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  backup: 'M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9zM12 17v-6M9 13l3-3 3 3',
  download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  chart: 'M4 19V9M10 19V5M16 19v-7M21 19H3',
  clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  moon: 'M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z',
  bolt: 'M13 3L5 13h6l-1 8 8-11h-6z',
  shield: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z',
  dumbbell: 'M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12',
  food: 'M5 3v8a2 2 0 0 0 2 2v8M9 3v6M3 3v6M17 3c-2 2-2 8 0 10v8',
  drop: 'M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z',
  bell: 'M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4',
  walk: 'M13 4a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM11 8l-2 5 3 2 1 6M11 8l4 2 3 1M9 13l-3 6',
} as const;
export type GlyphName = keyof typeof GLYPHS;
export const hasGlyph = (n: string): n is GlyphName => n in GLYPHS;

/** A small line icon. */
export function Glyph({ name, size = 22, tint = color.yellow }: { name: GlyphName; size?: number; tint?: string }) {
  return (
    <View {...hide}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d={GLYPHS[name]} stroke={tint} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </View>
  );
}

/** A rounded dark tile with a glyph: the icon used on rows and next to screen titles. */
export function GlyphTile({ name, size = 40 }: { name: GlyphName; size?: number }) {
  return (
    <View {...hide} style={{ width: size, height: size, borderRadius: size * 0.36, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center' }}>
      <Glyph name={name} size={size * 0.55} />
    </View>
  );
}
