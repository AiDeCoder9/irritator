// "Help me choose": three plain questions pick one look card. Pure, so it can be tested.
export type Belly = 'abs' | 'flat' | 'little' | 'big';
export type Lift = 'no' | 'bit' | 'yes';
export type Want = 'abs' | 'big' | 'both' | 'fit';
export type LookAnswers = { belly: Belly; lift: Lift; want: Want };
export type LookPick = { id: string; why: string; nextId: string | null; next: string | null };

export const BELLY_OPTS: [Belly, string][] = [['abs', 'I can see my abs'], ['flat', 'Flat, but no abs showing'], ['little', 'A little belly'], ['big', 'A bigger belly']];
export const LIFT_OPTS: [Lift, string][] = [['no', 'Not yet'], ['bit', 'A bit'], ['yes', 'Yes, clearly']];
export const WANT_OPTS: [Want, string][] = [['abs', 'Show my abs'], ['big', 'Look bigger and stronger'], ['both', 'Both'], ['fit', 'Stay fit and fast']];
export const CHIP: Record<string, string> = { abs: 'Abs showing', flat: 'Flat stomach', little: 'A little belly', big: 'Bigger belly', no: 'New to lifting', bit: 'Lifting a bit', yes: 'You lift' };
export const WANT_CHIP: Record<Want, string> = { abs: 'Wants abs', big: 'Wants size', both: 'Wants both', fit: 'Wants fitness' };
export const answerChips = (a: LookAnswers) => [CHIP[a.belly], CHIP[a.lift], WANT_CHIP[a.want]];

/** noLoss: under 18 or the eating-disorder answer. Fat-loss looks are never suggested then. */
export function pickLook(a: LookAnswers, set: 'm' | 'w', noLoss = false): LookPick {
  const m = set === 'm';
  const id = {
    lean: m ? 'm-lean' : 'w-lean', lbulk: m ? 'm-lbulk' : 'w-lgain', recomp: m ? 'm-recomp' : 'w-tone',
    hero: m ? 'm-hero' : 'w-strong', big: m ? 'm-big' : 'w-strong', fast: m ? 'm-fast' : 'w-fast',
  };
  const soft = a.belly === 'little' || a.belly === 'big';
  let k: keyof typeof id = 'fast';
  let why = 'You want fitness over a look, so this fits.';
  let next: keyof typeof id | null = null;
  let nextText: string | null = null;
  if (a.want === 'abs') {
    if (a.belly === 'big' && a.lift === 'no') { k = 'recomp'; why = 'You are new to lifting with some fat to lose. You can do both at once.'; }
    else { k = 'lean'; why = 'Abs show when fat comes off. You have the muscle, so cut first.'; }
  } else if (a.want === 'big') {
    if (a.belly === 'big') { k = 'recomp'; why = 'Lose some fat while you build, so you do not get softer.'; }
    else if (a.lift === 'yes' && !soft) { k = 'big'; why = 'You are lean and trained. Eat more and lift heavy.'; }
    else { k = 'lbulk'; why = 'Add muscle slowly so fat gain stays small.'; }
  } else if (a.want === 'both') {
    if (a.lift === 'no') { k = 'recomp'; why = 'You are new, so you can lose fat and gain muscle together.'; }
    else if (soft) { k = 'lean'; why = 'Cut the fat first so your abs show.'; next = 'lbulk'; nextText = m ? 'Then switch to Lean bulk to add size.' : 'Then switch to Lean muscle gain to add size.'; }
    else { k = 'hero'; why = m ? 'You are lean enough to build. Aim for wide shoulders and a narrow waist.' : 'You are lean enough to build. Lift for strength and shape.'; }
  }
  if (noLoss && k === 'lean') { k = 'recomp'; why = 'Build muscle and let your body settle. No fat-loss goal needed.'; next = null; nextText = null; }
  return { id: id[k], why, nextId: next ? id[next] : null, next: nextText };
}
