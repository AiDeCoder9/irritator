import { Image, View } from 'react-native';

import { color } from '../theme';
import { BODY } from './bodyAssets';
import type { Muscle } from './mannequin';

const RATIO = 336 / 840;

function Side({ view, primary, secondary }: { view: 'front' | 'back'; primary: Muscle[]; secondary: Muscle[] }) {
  const b = BODY[view];
  const layer = (m: Muscle, opacity: number, tint: string) => <Image key={`${m}${opacity}`} source={b.parts[m]} resizeMode="contain" tintColor={tint} style={{ position: 'absolute', width: '100%', height: '100%', opacity }} />;
  return (
    <View style={{ flex: 1, aspectRatio: RATIO }}>
      <Image source={b.base} resizeMode="contain" style={{ width: '100%', height: '100%', opacity: 0.9 }} />
      {secondary.filter((m) => !primary.includes(m)).map((m) => layer(m, 0.38, color.yellow))}
      {primary.map((m) => layer(m, 0.72, color.yellow))}
    </View>
  );
}

/** Front and back of the real muscle model with the working muscles lit in yellow. */
export function RealMuscleMap({ primary, secondary, label, mini }: { primary: Muscle[]; secondary: Muscle[]; label: string; mini?: boolean }) {
  return (
    <View accessibilityRole="image" accessibilityLabel={label} style={mini ? { flexDirection: 'row', gap: 2 } : { flexDirection: 'row', gap: 8, backgroundColor: '#0F0F11', borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 }}>
      <Side view="front" primary={primary} secondary={secondary} />
      <Side view="back" primary={primary} secondary={secondary} />
    </View>
  );
}
