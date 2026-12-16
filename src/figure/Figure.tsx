import { memo, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { liftFirst, smoothTempoAt } from './tempo';
import { FIGURE_DEFS, FLAT_STYLE, renderFigure, type El, type Muscle, type Pose } from './mannequin';
import { EXERCISES, FRAME, poseAt } from './poses';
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
/** ~30 fps; drops to 20 fps if the phone cannot keep up. */
const FRAME_MS = 33;
const SLOW_FRAME_MS = 50;

/**
 * Loop clock for the figures: ms of animation time, advanced on requestAnimationFrame by the real elapsed time.
 * Each step is capped, so a slow frame or a return from the background never makes the figure jump.
 * Stops while the app is in the background; stays at 0 with Reduce motion on.
 */
function useLoopClock(): [number, boolean] {
  const [ms, setMs] = useState(0);
  const [still, setStill] = useState(false);
  useEffect(() => {
    let alive = true, raf = 0, last = 0, acc = 0, budget = FRAME_MS, slow = 0, reduce = false;
    let active = AppState.currentState === 'active';
    AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (alive) { reduce = v; setStill(v); setMs(0); } }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => { reduce = v; setStill(v); setMs(0); });
    const tick = (now: number) => {
      if (!alive || !active) return;
      raf = requestAnimationFrame(tick);
      if (reduce) { last = now; return; }
      if (!last) { last = now; return; }
      const dt = now - last;
      if (dt < budget - 4) return;
      last = now;
      // Throttle when frames keep arriving late.
      slow = dt > budget * 1.8 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 8) { budget = SLOW_FRAME_MS; slow = 0; }
      acc += Math.min(dt, 100);
      setMs(acc);
    };
    raf = requestAnimationFrame(tick);
    const app = AppState.addEventListener('change', (s) => {
      const on = s === 'active';
      if (on && !active) { active = true; last = 0; raf = requestAnimationFrame(tick); }
      else if (!on) { active = false; cancelAnimationFrame(raf); }
    });
    return () => { alive = false; cancelAnimationFrame(raf); app.remove(); sub.remove(); };
  }, []);
  return [ms, still];
}
const BREATH_MS = 3600;
/** Look of the drawn figure: 'clay' (grey sculpt on dark) is what the app shows; 'flat' is the flat illustration on light blue. */
const FIGURE_STYLE: 'clay' | 'flat' = 'clay';
const HOLD_KEYS = ['torso', 'shoulderR', 'elbowR', 'hipR', 'kneeR', 'ankleR'] as const;
const isHold = (ex: { start: Pose; end: Pose }) => HOLD_KEYS.every((k) => Math.abs(ex.start[k] - ex.end[k]) < 3) && Math.abs(ex.start.root.y - ex.end.root.y) < 4;

/** The drawn figure doing one exercise (no muscle tint: the muscle map shows the muscles). Loops start, end, start. Holds still when reduced motion is on. */
function Figure2({ id, label, primary, secondary }: FigureProps) {
  const ex = useMemo(() => EXERCISES.find((e) => e.id === id), [id]);
  const [ms, still] = useLoopClock();
  const lift = useMemo(() => (ex ? liftFirst(ex.id, ex.start, ex.end, FRAME.unit) : null), [ex]);
  // Slow, controlled lowering; quicker lift; a short eased pause at each end.
  const t = still ? 0 : smoothTempoAt(ms, lift);
  if (!ex) return null;
  let pose = t <= 0 ? ex.start : t >= 1 ? ex.end : poseAt(ex, t);
  // Holds (plank) barely change between start and end: show slow breathing instead of a frozen figure.
  if (isHold(ex) && !still) {
    const b = Math.sin((ms / BREATH_MS) * Math.PI * 2);
    pose = { ...ex.start, torso: ex.start.torso + b * 1.4, neck: (ex.start.neck ?? 0) + b * 2.5, shrug: (ex.start.shrug ?? 0) + b * 0.05 };
  }
  const els = renderFigure(pose, { unit: FRAME.unit, primary: primary ?? ex.primary, secondary: secondary ?? ex.secondary, head: 'human', roosterMan: true, floorY: FRAME.floor, attach: ex.attach, style: FIGURE_STYLE });
  return (
    <Svg width="100%" viewBox={`0 0 ${FRAME.w} ${FRAME.h}`} accessibilityRole="image" accessibilityLabel={label} style={{ aspectRatio: FRAME.w / FRAME.h }}>
      <FigureDefs />
      {FIGURE_STYLE === 'flat'
        ? <Rect x={0} y={0} width={FRAME.w} height={FRAME.h} fill={FLAT_STYLE.bg} />
        : <Rect x={0} y={FRAME.floor} width={FRAME.w} height={FRAME.h - FRAME.floor} fill="#2C2C31" />}
      <Els els={els} />
    </Svg>
  );
}

const STEPS = 60;

/** Three-quarter view of the bench press. Frames are drawn once, then played back. */
function Figure3({ label }: { label: string }) {
  const frames = useMemo(() => Array.from({ length: STEPS + 1 }, (_, i) => renderExercise3(benchPress3, i / STEPS)), []);
  const [ms, still] = useLoopClock();
  // Bench press: start is lockout, so start -> end is the slow lowering.
  const k = still ? 0 : Math.round(smoothTempoAt(ms, false) * STEPS);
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
