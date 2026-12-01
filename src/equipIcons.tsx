import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { color } from './theme';

/** Which drawing to use for an equipment name. */
export const iconKey = (label: string): 'barbell' | 'dumbbell' | 'bench' | 'cable' | 'machine' | 'bar' | 'mat' | 'body' | 'wheel' | 'wall' | 'step' | 'gear' => {
  const l = label.toLowerCase();
  if (l.startsWith('barbell')) return 'barbell';
  if (l.startsWith('dumbbell')) return 'dumbbell';
  if (l.startsWith('bench')) return 'bench';
  if (l.startsWith('cable')) return 'cable';
  if (l.startsWith('machine')) return 'machine';
  if (l.startsWith('pull-up')) return 'bar';
  if (l.startsWith('mat')) return 'mat';
  if (l.startsWith('bodyweight')) return 'body';
  if (l.startsWith('ab wheel')) return 'wheel';
  if (l.startsWith('a wall')) return 'wall';
  if (l.startsWith('step') || l.startsWith('table') || l.startsWith('backpack') || l.startsWith('towel')) return 'step';
  return 'gear';
};

/** Simple drawings of our own. 48 by 48, one colour. */
export function EquipIcon({ name, size = 48 }: { name: string; size?: number }) {
  const c = color.yellow;
  const k = iconKey(name);
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {k === 'barbell' ? (
        <>
          <Line x1="4" y1="24" x2="44" y2="24" stroke={c} strokeWidth="3" strokeLinecap="round" />
          <Rect x="8" y="12" width="5" height="24" rx="2" fill={c} />
          <Rect x="15" y="16" width="4" height="16" rx="2" fill={c} />
          <Rect x="35" y="12" width="5" height="24" rx="2" fill={c} />
          <Rect x="29" y="16" width="4" height="16" rx="2" fill={c} />
        </>
      ) : k === 'dumbbell' ? (
        <>
          <Line x1="14" y1="24" x2="34" y2="24" stroke={c} strokeWidth="4" strokeLinecap="round" />
          <Rect x="6" y="15" width="8" height="18" rx="3" fill={c} />
          <Rect x="34" y="15" width="8" height="18" rx="3" fill={c} />
        </>
      ) : k === 'bench' ? (
        <>
          <Rect x="6" y="20" width="36" height="7" rx="3" fill={c} />
          <Line x1="12" y1="27" x2="12" y2="40" stroke={c} strokeWidth="3" strokeLinecap="round" />
          <Line x1="36" y1="27" x2="36" y2="40" stroke={c} strokeWidth="3" strokeLinecap="round" />
        </>
      ) : k === 'cable' ? (
        <>
          <Line x1="12" y1="6" x2="12" y2="42" stroke={c} strokeWidth="3" strokeLinecap="round" />
          <Circle cx="12" cy="10" r="4" fill="none" stroke={c} strokeWidth="2.5" />
          <Path d="M12 14 L34 30" stroke={c} strokeWidth="2.5" fill="none" />
          <Path d="M30 26 L38 34 M38 26 L30 34" stroke={c} strokeWidth="3" strokeLinecap="round" />
        </>
      ) : k === 'machine' ? (
        <>
          <Rect x="8" y="6" width="8" height="36" rx="2" fill="none" stroke={c} strokeWidth="3" />
          <Rect x="20" y="30" width="20" height="8" rx="3" fill={c} />
          <Line x1="16" y1="14" x2="38" y2="14" stroke={c} strokeWidth="3" strokeLinecap="round" />
          <Line x1="38" y1="14" x2="38" y2="30" stroke={c} strokeWidth="3" strokeLinecap="round" />
        </>
      ) : k === 'bar' ? (
        <>
          <Line x1="6" y1="12" x2="42" y2="12" stroke={c} strokeWidth="4" strokeLinecap="round" />
          <Line x1="8" y1="12" x2="8" y2="42" stroke={c} strokeWidth="3" strokeLinecap="round" />
          <Line x1="40" y1="12" x2="40" y2="42" stroke={c} strokeWidth="3" strokeLinecap="round" />
        </>
      ) : k === 'mat' ? (
        <Rect x="5" y="20" width="38" height="9" rx="4" fill="none" stroke={c} strokeWidth="3" />
      ) : k === 'body' ? (
        <>
          <Circle cx="24" cy="10" r="5" fill={c} />
          <Path d="M24 16 L24 30 M24 20 L14 26 M24 20 L34 26 M24 30 L16 42 M24 30 L32 42" stroke={c} strokeWidth="3.5" strokeLinecap="round" fill="none" />
        </>
      ) : k === 'wheel' ? (
        <>
          <Circle cx="24" cy="24" r="11" fill="none" stroke={c} strokeWidth="4" />
          <Line x1="4" y1="24" x2="44" y2="24" stroke={c} strokeWidth="3" strokeLinecap="round" />
        </>
      ) : k === 'wall' ? (
        <>
          <Rect x="10" y="6" width="6" height="36" rx="1" fill={c} />
          <Path d="M22 14 L22 34 M22 24 L36 24" stroke={c} strokeWidth="3.5" strokeLinecap="round" fill="none" />
        </>
      ) : k === 'step' ? (
        <Path d="M6 38 L6 28 L18 28 L18 18 L30 18 L30 8 L42 8 L42 38 Z" fill="none" stroke={c} strokeWidth="3" strokeLinejoin="round" />
      ) : (
        <>
          <Circle cx="24" cy="24" r="12" fill="none" stroke={c} strokeWidth="3" />
          <Circle cx="24" cy="24" r="4" fill={c} />
        </>
      )}
    </Svg>
  );
}
