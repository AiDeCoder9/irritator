import Storage from 'expo-sqlite/kv-store';

/**
 * Crash guard for the live 3D figure. A native GL crash cannot be caught in JavaScript, so each attempt
 * records the step it reached. If the last attempt never reached 'ok' the app died there: 3D stays off and
 * the exercise page says where it stopped, until the person taps "try again".
 */
const KEY = 'figure3d.guard';
type Guard = { stage: string; err?: string };

const read = (): Guard | null => {
  try {
    const raw = Storage.getItemSync(KEY);
    return raw ? (JSON.parse(raw) as Guard) : null;
  } catch {
    return null;
  }
};
const write = (g: Guard | null) => {
  try {
    if (g) Storage.setItemSync(KEY, JSON.stringify(g));
    else Storage.removeItemSync(KEY);
  } catch {
    /* storage unavailable: run without the guard */
  }
};

/** Null: go ahead. Text: 3D is off, and why. */
export function offReason(): string | null {
  const g = read();
  if (!g || g.stage === 'ok') return null;
  return g.err ? `3D stopped with an error at "${g.stage}": ${g.err}` : `3D crashed the app at step "${g.stage}"`;
}
export const stage = (s: string) => write({ stage: s });
export const stageOk = () => write({ stage: 'ok' });
export const stageError = (s: string, e: unknown) => write({ stage: s, err: String((e as { message?: string })?.message ?? e).slice(0, 160) });
export const resetGuard = () => write(null);
