import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import { chartPoints } from './liftCore';
import { color } from './theme';
import { Card, T } from './ui';
import type { SetLog } from './workoutCore';

const H = 130;
const PAD = 14;

/** Best weight (or reps) per session over time. Yellow dots are new records. */
export function ProgressChart({ hist }: { hist: { date: string; sets: SetLog[] }[] }) {
  const [w, setW] = useState(0);
  const { unit, points } = chartPoints(hist);
  if (points.length < 2) return null;
  const vs = points.map((p) => p.v);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const span = hi - lo || 1;
  const x = (i: number) => PAD + (i / (points.length - 1)) * Math.max(1, w - PAD * 2);
  const y = (v: number) => PAD + (1 - (v - lo) / span) * (H - PAD * 2);
  const first = points[0];
  const last = points[points.length - 1];
  const change = Math.round((last.v - first.v) * 100) / 100;
  return (
    <Card pad={18} style={{ gap: 10 }}>
      <T size={13} weight="semibold" tint={color.text2}>{unit === 'kg' ? 'Best weight per session' : 'Most reps per session'}</T>
      <T size={22} weight="bold" tint={change >= 0 ? color.yellow : color.text}>{`${last.v} ${unit}  ·  ${change > 0 ? '+' : ''}${change} ${unit} since ${first.date}`}</T>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={`Progress chart. ${first.v} ${unit} on ${first.date}, now ${last.v} ${unit}.`}>
        {w > 0 ? (
          <Svg width={w} height={H}>
            <Line x1={PAD} y1={H - PAD} x2={w - PAD} y2={H - PAD} stroke={color.line} strokeWidth={1} />
            <Polyline points={points.map((p, i) => `${x(i)},${y(p.v)}`).join(' ')} fill="none" stroke={color.text2} strokeWidth={2} />
            {points.map((p, i) => (
              <Circle key={p.date} cx={x(i)} cy={y(p.v)} r={p.pr ? 6 : 3.5} fill={p.pr ? color.yellow : color.text2} />
            ))}
          </Svg>
        ) : (
          <View style={{ height: H }} />
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T size={12} tint={color.text2}>{first.date}</T>
        <T size={12} tint={color.text2}>{last.date}</T>
      </View>
    </Card>
  );
}
