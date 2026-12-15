import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { liftFirst, tempoAt } from './tempo';
import { FIGURE_DEFS, ease, renderFigure, type El, type Muscle, type Pose } from './mannequin';
import { EXERCISES, FRAME, poseAt } from './poses';
import { ease as ease3 } from '../figure3d/mannequin3d';
import { FRAME3, benchPress3, renderExercise3 } from '../figure3d/poses3d';
import { RealMuscleMap } from './RealMap';
import { MAP_H, MAP_W, PAIR_H, PAIR_W, renderMapPair } from './musclemap';

const camel = (k: string) => k.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());
const attrs = (a: El['a']) => Object.fromEntries(Object.entries(a).map(([k, v]) => [camel(k), v])) as Record<string, string | number>;

const stops = (e: El) => (e.children ?? []).map((c, i) => <Stop key={i} {...attrs(c.a)} />);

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
        if (e.tag === 'g') return <G key={i} {...p}><Els els={e.children ?? []} /></G>;
        if (e.tag === 'defs') return <Defs key={i}><Els els={e.children ?? []} /></Defs>;
        if (e.tag === 'linearGradient') return <LinearGradient key={i} {...(p as { id: string })}>{stops(e)}</LinearGradient>;
        if (e.tag === 'radialGradient') return <RadialGradient key={i} {...(p as { id: string })}>{stops(e)}</RadialGradient>;
        if (e.tag === 'stop') return <Stop key={i} {...p} />;
        return null;
      })}
    </>
  );
}

/** The figure's shared gradients. Never re-renders, so the per-frame cost is only the shapes. */
const FigureDefs = memo(function FigureDefs() { return <Els els={[FIGURE_DEFS]} />; });

export const figureIds = () => EXERCISES.map((e) => e.id);


/** primary/secondary: the exercise's own muscles, when they differ from the pose's defaults. */
type FigureProps = { id: string; label: string; primary?: Muscle[]; secondary?: Muscle[]; sex?: 'male' | 'female' | null };
const FRAME_MS = 70;
const BREATH_MS = 3600;
const HOLD_KEYS = ['torso', 'shoulderR', 'elbowR', 'hipR', 'kneeR', 'ankleR'] as const;
const isHold = (ex: { start: Pose; end: Pose }) => HOLD_KEYS.every((k) => Math.abs(ex.start[k] - ex.end[k]) < 3) && Math.abs(ex.start.root.y - ex.end.root.y) < 4;

/** The drawn figure doing one exercise (no muscle tint: the muscle map shows the muscles). Loops start, end, start. Holds still when reduced motion is on. */
function Figure2({ id, label, primary, secondary }: FigureProps) {
  const ex = useMemo(() => EXERCISES.find((e) => e.id === id), [id]);
  const [t, setT] = useState(0);
  const calm = useRef(false);
  useEffect(() => {
    let still = false;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => { still = v; calm.current = v; }).catch(() => {});
    const t0 = Date.now();
    const lift = ex ? liftFirst(ex.id, ex.start, ex.end, FRAME.unit) : null;
    const timer = setInterval(() => {
      if (still) return setT(0);
      // Slow, controlled lowering; quicker lift; a short pause at each end.
      setT(ease(tempoAt(Date.now() - t0, lift)));
    }, FRAME_MS);
    return () => clearInterval(timer);
  }, [ex]);
  if (!ex) return null;
  let pose = t <= 0 ? ex.start : t >= 1 ? ex.end : poseAt(ex, t);
  // Holds (plank) barely change between start and end: show slow breathing instead of a frozen figure.
  if (isHold(ex) && !calm.current) {
    const b = Math.sin((Date.now() / BREATH_MS) * Math.PI * 2);
    pose = { ...ex.start, torso: ex.start.torso + b * 1.4, neck: (ex.start.neck ?? 0) + b * 2.5, shrug: (ex.start.shrug ?? 0) + b * 0.05 };
  }
  const els = renderFigure(pose, { unit: FRAME.unit, primary: primary ?? ex.primary, secondary: secondary ?? ex.secondary, head: 'human', roosterMan: true, floorY: FRAME.floor, attach: ex.attach });
  return (
    <Svg width="100%" viewBox={`0 0 ${FRAME.w} ${FRAME.h}`} accessibilityRole="image" accessibilityLabel={label} style={{ aspectRatio: FRAME.w / FRAME.h }}>
      <FigureDefs />
      <Rect x={0} y={FRAME.floor} width={FRAME.w} height={FRAME.h - FRAME.floor} fill="#2C2C31" />
      <Els els={els} />
    </Svg>
  );
}

const STEPS = 30;

/** Three-quarter view of the bench press. Frames are drawn once, then played back. */
function Figure3({ label }: { label: string }) {
  const frames = useMemo(() => Array.from({ length: STEPS + 1 }, (_, i) => renderExercise3(benchPress3, ease3(i / STEPS))), []);
  const [k, setK] = useState(0);
  useEffect(() => {
    let still = false;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => (still = v)).catch(() => {});
    const t0 = Date.now();
    const timer = setInterval(() => {
      if (still) return setK(0);
      // Bench press: start is lockout, so start -> end is the slow lowering.
      setK(Math.round(tempoAt(Date.now() - t0, false) * STEPS));
    }, FRAME_MS);
    return () => clearInterval(timer);
  }, []);
  return (
    <Svg width="100%" viewBox={`0 0 ${FRAME3.w} ${FRAME3.h}`} accessibilityRole="image" accessibilityLabel={label} style={{ aspectRatio: FRAME3.w / FRAME3.h }}>
      <Els els={frames[k]} />
    </Svg>
  );
}

/** Bench press uses the new three-quarter figure; every other exercise keeps the side-view one. */
export function Figure(p: FigureProps) {
  const drawn = p.id === 'bench-press' ? <Figure3 label={p.label} /> : <Figure2 {...p} />;
  // Live 3D where a baked clip exists; the drawn figure is the fallback if the phone cannot run it.
  return drawn;
}

/** Front and back view with the working muscles tinted. */
export function MuscleMap({ primary, secondary, label, mini }: { primary: Muscle[]; secondary: Muscle[]; label: string; mini?: boolean }) {
  return <RealMuscleMap primary={primary} secondary={secondary} label={label} mini={mini} />;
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
