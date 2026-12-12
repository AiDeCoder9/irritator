import Storage from 'expo-sqlite/kv-store';
import { useState } from 'react';

import { emptyChallenges, load, type Challenges } from './challengeCore';

export const CHALLENGE_KEY = 'irritator.challenges.v1';

export function loadChallenges(): Challenges {
  try {
    return load(Storage.getItemSync(CHALLENGE_KEY));
  } catch {
    return emptyChallenges;
  }
}

export function saveChallenges(c: Challenges): void {
  try {
    Storage.setItemSync(CHALLENGE_KEY, JSON.stringify(c));
  } catch {
    // Never crash a screen over storage.
  }
}

export function useChallenges() {
  const [c, setC] = useState<Challenges>(() => loadChallenges());
  const change = (fn: (x: Challenges) => Challenges) => {
    setC((cur) => {
      const next = fn(cur);
      if (next !== cur) saveChallenges(next);
      return next;
    });
  };
  return { c, change };
}
