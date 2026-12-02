import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Image, View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { ease, renderFigure, type El, type Muscle } from './mannequin';
import { EXERCISES, FRAME, poseAt } from './poses';
import { RealMuscleMap } from './RealMap';
import { ANIM, FRAME_COUNT, FRAME_SIZE } from './animAssets';
import { MAP_H, MAP_W, PAIR_H, PAIR_W, renderMapPair } from './musclemap';

const camel = (k: string) => k.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());
const attrs = (a: El['a']) => Object.fromEntries(Object.entries(a).map(([k, v]) => [camel(k), v])) as Record<string, string | number>;

/** Draws a list of element descriptors with react-native-svg. */
export function Els({ els }: { els: El[] }) {
  return (
    <>
      {els.map((e, i) => {
        const p = attrs(e.a);
        if (e.tag === 'path') return <Path key={i} {...p} />;
        if (e.tag === 'circle') return <Circle key={i} {...p} />;
        if (e.tag === 'ellipse') return <Ellipse key={i} {...p} />;
        if (e.tag === 'rect') return <Rect key={i} {...p} />;
        if (e.tag === 'line') return <Line key={i} {...p} />;
        if (e.tag === 'text') return <SvgText key={i} {...p}>{e.text ?? ''}</SvgText>;
        return null;
      })}
    </>
  );
}

export const figureIds = () => EXERCISES.map((e) => e.id);

const CYCLE_MS = 2800;

/** primary/secondary: the exercise's own muscles, when they differ from the pose's defaults. */
type FigureProps = { id: string; label: string; primary?: Muscle[]; secondary?: Muscle[]; sex?: 'male' | 'female' | null };
const FRAME_MS = 70;

/** The rooster-man doing one exercise. Loops start, end, start. Holds still when reduced motion is on. */
function Figure2({ id, label, primary, secondary }: FigureProps) {
  const ex = useMemo(() => EXERCISES.find((e) => e.id === id), [id]);
  const [t, setT] = useState(0);
  useEffect(() => {
    let still = false;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => (still = v)).catch(() => {});
    const t0 = Date.now();
    const timer = setInterval(() => {
      if (still) return setT(0);
      const p = ((Date.now() - t0) % CYCLE_MS) / CYCLE_MS;
      const tri = p < 0.5 ? p * 2 : 2 - p * 2;
      // Short holds at both ends so the position reads clearly.
      setT(ease(Math.min(1, Math.max(0, (tri - 0.08) / 0.84))));
    }, FRAME_MS);
    return () => clearInterval(timer);
  }, []);
  if (!ex) return null;
  const pose = t <= 0 ? ex.start : t >= 1 ? ex.end : poseAt(ex, t);
  const els = renderFigure(pose, { unit: FRAME.unit, primary: primary ?? ex.primary, secondary: secondary ?? ex.secondary, head: 'human', roosterMan: true, floorY: FRAME.floor, attach: ex.attach });
  return (
    <Svg width="100%" viewBox={`0 0 ${FRAME.w} ${FRAME.h}`} accessibilityRole="image" accessibilityLabel={label} style={{ aspectRatio: FRAME.w / FRAME.h }}>
      <Rect x={0} y={FRAME.floor} width={FRAME.w} height={FRAME.h - FRAME.floor} fill="#2C2C31" />
      <Els els={els} />
    </Svg>
  );
}

/** Rendered frames of a rigged human (Quaternius Universal Base Characters, CC0). All frames stay mounted so playback never flickers. */
function FramePlayer({ id, label, sex }: { id: string; label: string; sex: 'male' | 'female' }) {
  const seq = ANIM[id][sex];
  const [k, setK] = useState(0);
  useEffect(() => {
    let still = false;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => (still = v)).catch(() => {});
    const t0 = Date.now();
    const timer = setInterval(() => {
      if (still) return setK(0);
      const p = ((Date.now() - t0) % CYCLE_MS) / CYCLE_MS;
      const tri = p < 0.5 ? p * 2 : 2 - p * 2;
      // Short holds at both ends so the position reads clearly.
      setK(Math.round(Math.min(1, Math.max(0, (tri - 0.08) / 0.84)) * (FRAME_COUNT - 1)));
    }, FRAME_MS);
    return () => clearInterval(timer);
  }, []);
  return (
    <View accessibilityRole="image" accessibilityLabel={label} style={{ width: '100%', aspectRatio: FRAME_SIZE.w / FRAME_SIZE.h, backgroundColor: '#2C2C31', borderRadius: 12, overflow: 'hidden' }}>
      {seq.map((src, i) => (
        <Image key={i} source={src as number} resizeMode="contain" style={{ position: 'absolute', width: '100%', height: '100%', opacity: i === k ? 1 : 0 }} />
      ))}
    </View>
  );
}

/** Exercises with rendered human frames use them (body picked by sex); the rest keep the drawn side-view figure. */
export function Figure(p: FigureProps) {
  if (ANIM[p.id]) return <FramePlayer id={p.id} label={p.label} sex={p.sex === 'female' ? 'female' : 'male'} />;
  return <Figure2 {...p} />;
}

/** Front and back view with the working muscles tinted. */
export function MuscleMap({ primary, secondary, label }: { primary: Muscle[]; secondary: Muscle[]; label: string }) {
  return <RealMuscleMap primary={primary} secondary={secondary} label={label} />;
}

/** The old drawn map, kept as a fallback. */
export function DrawnMuscleMap({ primary, secondary, label }: { primary: Muscle[]; secondary: Muscle[]; label: string }) {
  const els = useMemo(() => renderMapPair({ primary, secondary }), [primary.join(), secondary.join()]);
  return (
    <Svg width="100%" viewBox={`0 0 ${PAIR_W} ${PAIR_H}`} accessibilityRole="image" accessibilityLabel={label} style={{ aspectRatio: PAIR_W / PAIR_H }}>
      <Els els={els} />
    </Svg>
  );
}

export const MAP_SIZE = { MAP_W, MAP_H };
