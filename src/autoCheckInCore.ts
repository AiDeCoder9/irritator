// Decides whether arriving at a gym should check you in on its own. Pure, so it can be tested.
import { kindOf } from './kinds';
import { phaseOf } from './phase';
import type { State } from './store';

/** Only after the alarm has gone off and today is not done. Run days need a note, so they stay manual. */
export function shouldAutoCheckIn(s: State, now: number): boolean {
  if (!s.autoCheckIn || !s.bgLeave) return false;
  const p = phaseOf(s, now);
  if (p === 'idle' || p === 'waiting' || p === 'cleared') return false;
  return kindOf(s) === 'gym';
}
