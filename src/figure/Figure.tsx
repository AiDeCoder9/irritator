import type { Muscle } from './mannequin';
import { RealMuscleMap } from './RealMap';

/** Front and back view with the working muscles tinted. */
export function MuscleMap({ primary, secondary, label, mini }: { primary: Muscle[]; secondary: Muscle[]; label: string; mini?: boolean }) {
  return <RealMuscleMap primary={primary} secondary={secondary} label={label} mini={mini} />;
}
