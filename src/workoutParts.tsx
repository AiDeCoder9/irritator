// Pieces of the workout screen: bottom sheet, set rows, edit sheet with its own keypad, and the bottom dock.
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { equipmentFor } from './exerciseInfo';
import { DEFAULT_PLATES, PLATE_CHOICES, plateLabel, plateLine, type PlateCfg } from './liftCore';
import { color, font } from './theme';
import { mmss, overBy, timeLeft, type HoldTimer } from './timerCore';
import { T, useKeyboardHeight } from './ui';
import { type Effort, EFFORTS, type ExLog, type SetKind } from './workoutCore';

export const LINE = color.line;
const DIM = '#5A5A62';

/** Does this exercise use weights? Body weight moves and holds do not, so they skip the weight box. */
export const usesWeight = (e: ExLog, timed: boolean) => !timed && (e.sets.some((x) => x.kg > 0) || equipmentFor(e.name).some((x) => /barbell|dumbbell|cable|machine|kettlebell|gym equipment/i.test(x)));

/** A sheet that slides up from the bottom. Tap outside or the back button to close. */
export function Sheet({ title, onClose, children }: { title?: string; onClose: () => void; children: ReactNode }) {
  const kb = useKeyboardHeight();
  const { height } = useWindowDimensions();
  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.72)' }]} />
        <View style={{ backgroundColor: color.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: Math.max(240, (kb ? height - kb - 24 : height * 0.92)), marginBottom: kb, paddingTop: 10 }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#555' }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 6 }}>
            <View style={{ flex: 1 }}>{title ? <T size={20} weight="bold" style={{ fontFamily: font.display }}>{title}</T> : null}</View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ minHeight: 48, minWidth: 56, alignItems: 'flex-end', justifyContent: 'center' }}>
              <T size={15} weight="bold" tint={color.yellow}>Close</T>
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 28, gap: 12 }}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function Pill({ label, onPress, on, a11y, tint }: { label: string; onPress: () => void; on?: boolean; a11y?: string; tint?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y ?? label} accessibilityState={{ selected: !!on }} onPress={onPress} style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 16, borderRadius: 24, borderWidth: on ? 0 : 1.5, borderColor: DIM, backgroundColor: on ? color.yellow : 'transparent', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
      <T size={15} weight="bold" tint={on ? color.ink : tint ?? color.text}>{label}</T>
    </Pressable>
  );
}

/** One big value box. Done values are solid, planned ones dashed and dim. */
function ValueBox({ text, done, onPress, a11y }: { text: string; done: boolean; onPress: () => void; a11y: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={onPress} style={{ flex: 1, minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? '#26262B' : 'transparent', borderWidth: done ? 0 : 1.5, borderStyle: 'dashed', borderColor: DIM }}>
      <T size={20} weight="bold" tint={done ? color.text : '#B0B0B8'} style={{ fontFamily: font.display }}>{text}</T>
    </Pressable>
  );
}

export function SetHeader({ weight, timed }: { weight: boolean; timed: boolean }) {
  const h = (t: string, w?: number) => <T size={12} weight="bold" tint={color.text2} style={{ textAlign: 'center', ...(w ? { width: w } : { flex: 1 }), letterSpacing: 0.6 }}>{t}</T>;
  return (
    <View style={{ flexDirection: 'row', gap: 8, paddingBottom: 2 }}>
      {h('SET', 34)}
      {h('LAST', 56)}
      {weight ? h('KG') : null}
      {h(timed ? 'SECONDS' : 'REPS')}
      <View style={{ width: 48 }} />
    </View>
  );
}

export function SetRow({ n, kind, last, kg, reps, weight, ok, onKg, onReps, onTick, onKind, name }: { n: number; kind: SetKind; last: string; kg: string; reps: string; weight: boolean; ok: boolean; onKg: () => void; onReps: () => void; onTick: () => void; onKind: () => void; name: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Set ${n}, ${kind === 'normal' ? 'normal' : kind === 'warmup' ? 'warm-up' : 'drop set'}. Change type`} onPress={onKind} onLongPress={onKind} style={{ width: 34, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
        {kind === 'normal' ? <T size={16} weight="bold" tint={color.text2}>{String(n)}</T> : (
          <View style={{ borderWidth: 1, borderColor: DIM, borderRadius: 6, paddingHorizontal: 5 }}><T size={14} weight="bold" tint={color.text2}>{kind === 'warmup' ? 'W' : 'D'}</T></View>
        )}
      </Pressable>
      <T size={13} tint={color.text2} style={{ width: 56, textAlign: 'center' }}>{last}</T>
      {weight ? <ValueBox text={kg} done={ok} onPress={onKg} a11y={`${name} set ${n} weight ${kg}. Edit`} /> : null}
      <ValueBox text={reps} done={ok} onPress={onReps} a11y={`${name} set ${n} reps ${reps}. Edit`} />
      <Pressable accessibilityRole="checkbox" accessibilityLabel={`${name} set ${n} done`} accessibilityState={{ checked: ok }} onPress={onTick} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: ok ? color.yellow : 'transparent', borderWidth: ok ? 0 : 2, borderColor: DIM, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
        <T size={22} weight="bold" tint={ok ? color.ink : DIM}>✓</T>
      </Pressable>
    </View>
  );
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'];

/** Set the weight and reps of one set with our own keypad. Changes apply at once; "Done and log" also ticks the set. */
export function EditSheet({ e, k, weight, timed, lastText, plates: cfg = DEFAULT_PLATES, onPlates, onEdit, onLog, onClose }: { e: ExLog; k: number; weight: boolean; timed: boolean; lastText: string | null; plates?: PlateCfg; onPlates?: (c: PlateCfg) => void; onEdit: (v: { kg?: number; reps?: number }) => void; onLog: () => void; onClose: () => void }) {
  const [buf, setBuf] = useState<string | null>(null);
  const x = e.sets[k];
  if (!x) return null;
  const press = (key: string) => {
    const cur = buf ?? '';
    let nb = cur;
    if (key === '⌫') nb = cur.slice(0, -1);
    else if (key === '.') nb = cur.includes('.') ? cur : `${cur || '0'}.`;
    else if (cur.replace('.', '').length < 5) nb = cur === '0' ? key : cur + key;
    setBuf(nb);
    onEdit({ kg: parseFloat(nb) || 0 });
  };
  const bump = (d: number) => { setBuf(null); onEdit({ kg: Math.max(0, Math.round((x.kg + d) * 100) / 100) }); };
  const lastKg = lastText ? parseFloat(lastText) : NaN;
  const barbell = /barbell/i.test(equipmentFor(e.name).join(' '));
  const plates = weight && barbell && x.kg > 0 ? plateLine(x.kg, cfg) : null;
  const btn = (label: string, onPress: () => void, a11y: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={onPress} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 12, backgroundColor: '#26262B', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <T size={22} weight="bold">{label}</T>
    </Pressable>
  );
  const step = timed ? 5 : 1;
  return (
    <Sheet title={`${e.name} · Set ${k + 1}`} onClose={onClose}>
      {lastText ? <T size={14} tint={color.text2}>{`Last time ${lastText}`}</T> : null}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {weight ? (
          <View style={{ flex: 1, borderWidth: 2, borderColor: color.yellow, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 6 }}>
            <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.8 }}>WEIGHT (KG)</T>
            <T size={36} weight="bold" style={{ fontFamily: font.display, lineHeight: 46 }}>{buf ?? (x.kg > 0 ? String(x.kg) : '—')}</T>
          </View>
        ) : null}
        <View style={{ flex: weight ? 0 : 1, minWidth: 150, borderWidth: 1.5, borderColor: '#444', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6 }}>
          <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.8 }}>{timed ? 'SECONDS' : 'REPS'}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            {btn('−', () => onEdit({ reps: x.reps - step }), `Less ${timed ? 'seconds' : 'reps'}`)}
            <T size={28} weight="bold" style={{ fontFamily: font.display }}>{String(x.reps)}</T>
            {btn('+', () => onEdit({ reps: x.reps + step }), `More ${timed ? 'seconds' : 'reps'}`)}
          </View>
        </View>
      </View>
      {weight ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Pill label="−2.5" onPress={() => bump(-2.5)} a11y="Take off 2.5 kilos" />
          <Pill label="+2.5" onPress={() => bump(2.5)} a11y="Add 2.5 kilos" />
          <Pill label="+5" onPress={() => bump(5)} a11y="Add 5 kilos" />
          {!Number.isNaN(lastKg) ? <Pill label={`Last: ${lastKg}`} onPress={() => { setBuf(null); onEdit({ kg: lastKg }); }} a11y={`Use last time's ${lastKg} kilos`} /> : null}
        </View>
      ) : null}
      {timed ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {[20, 30, 45, 60].map((sec) => <Pill key={sec} label={`${sec} s`} on={x.reps === sec} onPress={() => onEdit({ reps: sec })} />)}
        </View>
      ) : null}
      {plates ? <T size={14} tint={color.text2}>{plates}</T> : null}
      {weight && barbell && onPlates ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {PLATE_CHOICES.map((c) => <Pill key={plateLabel(c)} label={plateLabel(c)} on={c.unit === cfg.unit && c.bar === cfg.bar} onPress={() => onPlates(c)} a11y={`Use a ${plateLabel(c)} for the plate line`} />)}
        </View>
      ) : null}
      {weight ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {KEYS.map((key) => (
            <Pressable key={key} accessibilityRole="button" accessibilityLabel={key === '⌫' ? 'Delete' : key} onPress={() => press(key)} style={({ pressed }) => ({ width: '31.5%', height: 52, borderRadius: 12, backgroundColor: '#26262B', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
              <T size={22} weight="bold" style={{ fontFamily: font.display }}>{key}</T>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable accessibilityRole="button" onPress={onClose} style={{ width: 110, height: 56, borderRadius: 14, borderWidth: 1.5, borderColor: DIM, alignItems: 'center', justifyContent: 'center' }}>
          <T size={16} weight="bold">Save</T>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => { if (!x.ok) onLog(); onClose(); }} style={{ flex: 1, height: 56, borderRadius: 14, backgroundColor: color.yellow, alignItems: 'center', justifyContent: 'center' }}>
          <T size={17} weight="bold" tint={color.ink}>{x.ok ? 'DONE' : 'DONE AND LOG'}</T>
        </Pressable>
      </View>
    </Sheet>
  );
}

/** Choose what kind of set this is. Warm-ups and drop sets do not count for records. */
export function KindSheet({ kind, manual, onPick, onClose }: { kind: SetKind; manual: boolean; onPick: (t: 'normal' | 'warmup' | 'drop' | null) => void; onClose: () => void }) {
  const row = (label: string, note: string, t: 'normal' | 'warmup' | 'drop', on: boolean) => (
    <Pressable key={t} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { onPick(t); onClose(); }} style={{ minHeight: 60, borderRadius: 14, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: on ? color.yellow : '#26262B' }}>
      <T size={16} weight="bold" tint={on ? color.ink : color.text}>{label}</T>
      <T size={13} tint={on ? color.inkSoft : color.text2}>{note}</T>
    </Pressable>
  );
  return (
    <Sheet title="What kind of set?" onClose={onClose}>
      <T size={14} tint={color.text2}>{manual ? 'You chose this one.' : 'The app worked this out from your weights. Change it if it is wrong.'}</T>
      {row('Normal set', 'Counts for records and your next weights', 'normal', kind === 'normal')}
      {row('Warm-up', 'Light, to get ready. Not counted', 'warmup', kind === 'warmup')}
      {row('Drop set', 'Lighter weight straight after a set. Not counted for records', 'drop', kind === 'drop')}
      {manual ? <Pill label="Let the app decide again" onPress={() => { onPick(null); onClose(); }} tint={color.yellow} /> : null}
    </Sheet>
  );
}

/** "How many more reps could you have done?" once per exercise, after its last set. */
export function EffortCard({ name, summary, first, onPick, onSkip, onHelp }: { name: string; summary: string; first: boolean; onPick: (v: Effort) => void; onSkip: () => void; onHelp: () => void }) {
  return (
    <View style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14, gap: 10, borderWidth: 1, borderColor: '#5C4F00' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T size={18} weight="bold" style={{ fontFamily: font.display }}>{name}</T>
        <T size={14} tint={color.text2}>{summary}</T>
      </View>
      <T size={16} weight="semibold">How many more reps could you have done on the last set?</T>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {EFFORTS.map((f) => (
          <Pressable key={f.v} accessibilityRole="button" accessibilityLabel={`${f.big} more reps. ${f.small}`} onPress={() => onPick(f.v)} style={({ pressed }) => ({ flex: 1, minHeight: 64, borderRadius: 12, borderWidth: 1.5, borderColor: DIM, alignItems: 'center', justifyContent: 'center', paddingVertical: 6, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
            <T size={20} weight="bold" style={{ fontFamily: font.display }}>{f.big}</T>
            <T size={12} tint={color.text2}>{f.small}</T>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Pressable accessibilityRole="button" onPress={onHelp} style={{ flex: 1, minHeight: 48, justifyContent: 'center' }}>
          <T size={13} tint={color.text2}>{first ? 'Slower reps or a shaky form mean you are close to 0. Tap for more.' : 'What does this mean?'}</T>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Skip" onPress={onSkip} style={{ minHeight: 48, minWidth: 64, alignItems: 'center', justifyContent: 'center' }}>
          <T size={15} weight="bold" tint={color.text2}>Skip</T>
        </Pressable>
      </View>
    </View>
  );
}

export function EffortHelp({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="How many more reps?" onClose={onClose}>
      <T size={15} tint={color.text2}>After your last set, think about how many more good reps you could have done with the same form.</T>
      {EFFORTS.map((f) => (
        <View key={f.v} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <View style={{ width: 56, alignItems: 'center' }}><T size={20} weight="bold" tint={color.yellow} style={{ fontFamily: font.display }}>{f.big}</T></View>
          <T size={15} style={{ flex: 1 }}>{f.v === 0 ? 'Nothing left. The last rep was a fight, or you could not do another.' : f.v === 2 ? 'Hard. One or two more would have been possible, but slow.' : f.v === 4 ? 'Solid. It was work, but the reps stayed smooth.' : 'Easy. You had plenty left. Go heavier next time.'}</T>
        </View>
      ))}
      <T size={14} tint={color.text2}>It is fine to guess, and fine to skip. If you say 0, we keep the same weight next time.</T>
    </Sheet>
  );
}

const barBg = '#0F0F11';

/** The bottom dock: the next set, or the rest timer. Always on screen, wherever the list is scrolled. */
export function Dock({ timer, now, label, big, button, onMain, onEdit, onAdjust, onSkip, onRestSheet, next, sip }: {
  timer: HoldTimer | null; now: number; label: string; big: string; button: string; onMain: () => void; onEdit?: () => void;
  onAdjust: (d: number) => void; onSkip: () => void; onRestSheet: () => void; next?: string;
  /** A water prompt, shown while you rest. */
  sip?: { text: string; label: string; onDrink: () => void } | null;
}) {
  const over = !!timer && now >= timer.endAt;
  if (timer && !over) {
    const left = timeLeft(timer, now);
    const pct = Math.max(0, Math.min(100, (1 - (timer.endAt - now) / (timer.seconds * 1000)) * 100));
    const sm = (txt: string, d: number) => (
      <Pressable accessibilityRole="button" accessibilityLabel={`${d > 0 ? 'Add' : 'Take off'} 15 seconds`} onPress={() => onAdjust(d)} style={({ pressed }) => ({ width: 72, height: 48, borderRadius: 12, borderWidth: 1.5, borderColor: DIM, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
        <T size={16} weight="bold">{txt}</T>
      </Pressable>
    );
    return (
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: barBg, borderTopWidth: 1, borderColor: LINE, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 18, gap: 8 }}>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: LINE }}><View style={{ width: `${pct}%`, height: 6, borderRadius: 3, backgroundColor: color.yellow }} /></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {timer.rest ? sm('−15s', -15) : <View style={{ width: 72 }} />}
          <Pressable accessibilityRole="button" accessibilityLabel={`${timer.rest ? 'Rest' : 'Hold'} ${mmss(left)} left. Change rest time`} onPress={timer.rest ? onRestSheet : undefined} style={{ alignItems: 'center', minHeight: 48 }}>
            <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.8 }}>{timer.rest ? 'REST · TAP TO CHANGE' : 'HOLD'}</T>
            <T size={40} weight="bold" style={{ fontFamily: font.display, lineHeight: 46 }}>{mmss(left)}</T>
          </Pressable>
          {timer.rest ? sm('+15s', 15) : <View style={{ width: 72 }} />}
        </View>
        {timer.rest && sip ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 12, backgroundColor: '#26262B', paddingLeft: 14, paddingRight: 4, minHeight: 52 }}>
            <T size={14} tint={color.yellow} style={{ flex: 1 }}>{sip.text}</T>
            <Pressable accessibilityRole="button" accessibilityLabel={sip.label} onPress={sip.onDrink} style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 12, justifyContent: 'center' }}>
              <T size={15} weight="bold" tint={color.yellow}>{sip.label}</T>
            </Pressable>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <T size={14} tint={color.text2} style={{ flex: 1 }}>{timer.rest ? `Next: ${timer.next ?? 'your next set'}` : `${timer.exercise}, set ${timer.set + 1}`}</T>
          <Pressable accessibilityRole="button" accessibilityLabel={timer.rest ? 'Skip rest' : 'Stop timer'} onPress={onSkip} style={{ minHeight: 48, paddingHorizontal: 20, borderRadius: 12, backgroundColor: '#26262B', alignItems: 'center', justifyContent: 'center' }}>
            <T size={15} weight="bold">{timer.rest ? 'Skip' : 'Stop'}</T>
          </Pressable>
        </View>
      </View>
    );
  }
  const go = over;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: go ? color.yellow : barBg, borderTopWidth: go ? 0 : 1, borderColor: LINE, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 18, gap: 8 }}>
      {go && timer ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <T size={24} weight="bold" tint={color.ink} style={{ fontFamily: font.display }}>{timer.rest ? 'GO' : 'TIME IS UP'}</T>
          <T size={16} weight="bold" tint={color.ink}>{`+${mmss(overBy(timer, now))} over`}</T>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T size={14} tint={go ? color.inkSoft : color.text2} style={{ fontFamily: font.semibold }}>{go && timer?.rest && next ? next : label}</T>
          <T size={24} weight="bold" tint={go ? color.ink : color.text} style={{ fontFamily: font.display, lineHeight: 32 }}>{big}</T>
        </View>
        {onEdit ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Edit this set" onPress={onEdit} style={{ width: 48, height: 56, borderRadius: 14, borderWidth: 1.5, borderColor: go ? color.ink : DIM, alignItems: 'center', justifyContent: 'center' }}>
            <T size={18} weight="bold" tint={go ? color.ink : color.text}>✎</T>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" accessibilityLabel={button} onPress={onMain} style={({ pressed }) => ({ height: 56, paddingHorizontal: 22, borderRadius: 14, backgroundColor: go ? color.ink : color.yellow, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
          <T size={17} weight="bold" tint={go ? color.yellow : color.ink}>{button}</T>
        </Pressable>
      </View>
    </View>
  );
}
