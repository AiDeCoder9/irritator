import { useKeepAwake } from 'expo-keep-awake';
import { View } from 'react-native';

import { activeGym } from './gym';
import type { State } from './store';
import { color } from './theme';
import { Button, Hero, LinkButton, T, topInset } from './ui';
import { endsAt, timerText } from './verifyCore';

/** Shown after "I'm at the gym": the timer, the steps so far, and a Finish button once the time is up. */
export function VerifyScreen({
  s,
  now,
  steps,
  canFallback,
  onFinish,
  onFallback,
  onCancel,
  onWorkout,
}: {
  s: State;
  now: number;
  /** Steps since the check started, or null when they cannot be read. */
  steps: number | null;
  canFallback: boolean;
  onFinish: () => void;
  onFallback: () => void;
  onCancel: () => void;
  onWorkout: () => void;
}) {
  useKeepAwake();
  const v = s.verify!;
  const done = now >= endsAt(v);
  const gym = activeGym(s);
  return (
    <View style={{ flex: 1, backgroundColor: color.black, paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 28, gap: 14 }}>
      <View style={{ alignSelf: 'flex-start', height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: color.okBg, justifyContent: 'center' }}>
        <T size={14} weight="bold" tint={color.ok}>
          {`✓ At ${gym ? gym.label : 'the gym'}`}
        </T>
      </View>

      <View style={{ gap: 2, marginTop: 8 }}>
        <T size={20} weight="semibold" tint={color.text2}>
          {done ? 'Time is up' : 'Train. Day is not done yet.'}
        </T>
        <Hero size={done ? 120 : 150} tint={color.yellow} fit>
          {timerText(v, now)}
        </Hero>
      </View>

      <View style={{ flex: 1 }} />
      <Button label="Open today's workout" onPress={onWorkout} />
      <Button label={done ? 'Finish check-in' : 'Finish unlocks when the time is up'} onPress={onFinish} disabled={!done} />
      <LinkButton label="I left. Cancel this check" onPress={onCancel} tint={color.text2} />
    </View>
  );
}
