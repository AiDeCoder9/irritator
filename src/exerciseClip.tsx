import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

import { CLIPS } from './clipMap';
import { color } from './theme';

/** True when we have a finished demo clip for this exercise. */
export const hasClip = (name: string) => CLIPS[name] != null;

/** Looping demo clip: muted, no controls. Holds on the first frame when Reduce motion is on. */
export function ExerciseClip({ name }: { name: string }) {
  const source = CLIPS[name];
  const [calm, setCalm] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (alive) setCalm(v); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm);
    return () => { alive = false; sub.remove(); };
  }, []);
  const player = useVideoPlayer(source ?? null, (p) => {
    p.loop = true;
    p.muted = true;
    if (!calm) p.play();
  });
  useEffect(() => {
    if (calm) player.pause(); else player.play();
  }, [calm, player]);
  if (source == null) return null;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${name}: demo animation`} style={{ width: '100%', aspectRatio: 5 / 6, borderRadius: 16, overflow: 'hidden', backgroundColor: '#1F2021' }}>
      <VideoView player={player} nativeControls={false} contentFit="contain" allowsPictureInPicture={false} style={{ flex: 1 }} />
    </View>
  );
}
