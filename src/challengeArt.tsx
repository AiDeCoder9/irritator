import Svg, { Circle, Defs, G, LinearGradient, Path, Stop, Line } from 'react-native-svg';
import { View } from 'react-native';

import type { Def } from './challengeCore';
import { color } from './theme';

const hide = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

const GLYPH: Record<Def['glyph'], string> = {
  check: 'M-16 1L-6 11L16 -11',
  bolt: 'M3 -17L-10 3H-1L-4 17L10 -3H1Z',
  arrow: 'M-15 0H13M3 -11L14 0L3 11',
  door: 'M-10 -16H10V16H-10ZM5 0H5.1',
  plate: 'M-14 0A14 14 0 1 0 14 0A14 14 0 1 0 -14 0ZM-5 0A5 5 0 1 0 5 0A5 5 0 1 0 -5 0Z',
  peak: 'M-16 14L-4 -8L2 2L8 -14L16 14Z',
  cog: 'M0 -16V-10M0 16V10M-16 0H-10M16 0H10M-11 -11L-7 -7M11 11L7 7M-11 11L-7 7M11 -11L7 -7M-6 0A6 6 0 1 0 6 0A6 6 0 1 0 -6 0Z',
  one: 'M-6 -10L2 -16V16M-8 16H12',
  compass: 'M-15 0A15 15 0 1 0 15 0A15 15 0 1 0 -15 0ZM6 -6L-2 2L-6 6L2 -2Z',
  stretch: 'M-14 14V-2C-14 -10 -8 -14 0 -14H14M8 -20L14 -14L8 -8',
  sun: 'M-7 0A7 7 0 1 0 7 0A7 7 0 1 0 -7 0ZM0 -17V-12M0 17V12M-17 0H-12M17 0H12M-12 -12L-9 -9M12 12L9 9M-12 12L-9 9M12 -12L9 -9',
  spark: 'M0 -16L4 -4L16 0L4 4L0 16L-4 4L-16 0L-4 -4Z',
};
const FILLED: Def['glyph'][] = ['bolt', 'spark'];

/** Points of a serrated seal: `teeth` points between an outer and inner radius. */
function seal(cx: number, cy: number, outer: number, inner: number, teeth: number): string {
  const pts: string[] = [];
  for (let i = 0; i < teeth * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / teeth - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
}
const SEAL = seal(60, 60, 58, 52, 24);
const TICKS = Array.from({ length: 36 }, (_, i) => i);

/** A serrated seal with a metal rim and one symbol. Earned is gold; not yet earned is a dark outline. */
export function Badge({ def, size = 64, earned = true }: { def: Def; size?: number; earned?: boolean }) {
  const id = `g${def.id}${earned ? 'e' : 'n'}`;
  const sym = earned ? color.ink : color.text2;
  return (
    <View {...hide} style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFF0A0" />
            <Stop offset="0.45" stopColor={color.yellow} />
            <Stop offset="1" stopColor="#B88F00" />
          </LinearGradient>
        </Defs>
        {earned ? (
          <>
            <Path d={SEAL} fill={`url(#${id})`} />
            <Circle cx={60} cy={60} r={44} fill="#3A3000" />
            <Circle cx={60} cy={60} r={41} fill={color.yellow} />
            <Circle cx={60} cy={60} r={36} fill={`url(#${id})`} />
            {TICKS.map((i) => {
              const a = (Math.PI * 2 * i) / 36;
              return <Line key={i} x1={60 + 38 * Math.cos(a)} y1={60 + 38 * Math.sin(a)} x2={60 + 41 * Math.cos(a)} y2={60 + 41 * Math.sin(a)} stroke="#3A3000" strokeOpacity={0.5} strokeWidth={1} />;
            })}
          </>
        ) : (
          <>
            <Path d={SEAL} fill={color.surface2} stroke={color.line} strokeWidth={2} strokeLinejoin="round" />
            <Circle cx={60} cy={60} r={40} fill="none" stroke={color.line} strokeWidth={2} />
          </>
        )}
        <G transform="translate(60 60) scale(1.25)">
          <Path d={GLYPH[def.glyph]} stroke={sym} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill={FILLED.includes(def.glyph) ? sym : 'none'} />
        </G>
      </Svg>
    </View>
  );
}
