// Powerlifting screens: set it up, see your lifts, and rate the top set in a workout.
import { useState } from 'react';
import { Pressable, ScrollView, Switch, TextInput, View } from 'react-native';

import { e1rmFrom } from './rpeCore';
import { kgText, liftRows, MAIN_LIFTS, totalOf } from './liftsCore';
import { makePlan } from './plan';
import type { PlanApi } from './planScreens';
import { loadSport, saveSport } from './sport';
import { LEVELS, newProfile, setProfile, type Level, type LiftId, type SportProfile } from './sportCore';
import { color, font } from './theme';
import { Button, T, topInset } from './ui';

type Prs = Record<string, { kg: number; reps: number; date: string }>;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const LEVEL_LABEL: Record<Level, string> = { new: 'New to the barbell', some: 'Up to 2 years', experienced: '2+ years' };
const METHODS: { id: 'recommended' | 'linear' | 'rpe'; label: string; sub: string }[] = [
  { id: 'recommended', label: 'Recommended', sub: 'Simple adding for new lifters, effort-based for the rest' },
  { id: 'linear', label: 'Add every session', sub: 'A little more weight each time you get every rep' },
  { id: 'rpe', label: 'By effort', sub: 'Weight follows how hard the top set felt' },
];

function Pill({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={onPress} style={{ minHeight: 48, borderRadius: 24, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? color.yellow : color.surface }}>
      <T size={14} weight="bold" tint={on ? color.ink : color.text}>{label}</T>
    </Pressable>
  );
}
function Top({ onBack, title }: { onBack: () => void; title: string }) {
  return (
    <View style={{ paddingTop: topInset, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center' }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <T size={28} tint={color.text2}>‹</T>
      </Pressable>
      <T size={18} weight="bold" style={{ fontFamily: font.display }}>{title}</T>
    </View>
  );
}
const num = (t: string) => { const n = Number(t.replace(',', '.')); return Number.isFinite(n) && n > 0 && n <= 600 ? Math.round(n * 2) / 2 : null; };

function MaxInput({ label, value, hint, onChange }: { label: string; value: string; hint: string; onChange: (t: string) => void }) {
  return (
    <View style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <T size={16} weight="bold">{label}</T>
        <T size={12} tint={color.text2}>{hint}</T>
      </View>
      <TextInput accessibilityLabel={`${label} best lift in kilograms`} value={value} onChangeText={onChange} keyboardType="decimal-pad" placeholder="kg" placeholderTextColor={color.text2} maxLength={6}
        style={{ width: 96, height: 48, borderRadius: 12, backgroundColor: color.black, color: color.text, fontFamily: font.display, fontSize: 20, textAlign: 'center' }} />
    </View>
  );
}

/** Level, how to progress, your best lifts, and whether a coach plans your sessions. */
export function PowerliftingSetup({ api, prs, onBack, onDone }: { api: PlanApi; prs: Prs; onBack: () => void; onDone: () => void }) {
  const store = loadSport();
  const cur = store.profile?.sport === 'powerlifting' ? store.profile : null;
  const now = Date.now();
  const rows = liftRows(cur, prs, now, MAIN_LIFTS.slice(0, 3));
  const [level, setLevel] = useState<Level>(cur?.level ?? 'some');
  const [method, setMethod] = useState<'recommended' | 'linear' | 'rpe'>((cur?.pl?.method === 'wave' ? 'rpe' : cur?.pl?.method) ?? 'recommended');
  const [coach, setCoach] = useState<boolean>(cur?.trackOnly ?? false);
  const [typed, setTyped] = useState<Record<string, string>>(() => Object.fromEntries(rows.map((r) => [r.id, r.e1rm != null ? String(r.e1rm) : ''])));
  const input = api.saved?.input;

  const save = () => {
    if (!input) return;
    const base: SportProfile = cur ?? newProfile('powerlifting', now);
    const maxes: NonNullable<SportProfile['pl']>['maxes'] = {};
    for (const r of rows) {
      const kg = num(typed[r.id] ?? '');
      if (kg == null) continue;
      // A number that matches what the logs already say keeps its source.
      maxes[r.id] = r.e1rm === kg && r.src === 'log' ? { kg, reps: 1, date: r.date ?? today(), src: 'log' } : { kg, reps: 1, date: today(), src: 'typed' };
    }
    const profile: SportProfile = { ...base, sport: 'powerlifting', level, trackOnly: coach, pl: { method, tmPct: base.pl?.tmPct ?? 0.9, maxes } };
    saveSport(setProfile(store, profile));
    const nextInput = { ...input, sport: { id: 'powerlifting' }, style: 'strength' as const };
    api.change((c) => (c ? { ...c, input: nextInput, plan: makePlan(nextInput, c.tune) } : c));
    onDone();
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <Top onBack={onBack} title="Powerlifting" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, gap: 12 }} keyboardShouldPersistTaps="handled">
        <T size={14} tint={color.text2}>Your days and exercises stay yours. This sets how the weights on your main lifts are chosen.</T>
        <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9 }}>EXPERIENCE</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {LEVELS.map((l) => <Pill key={l} label={LEVEL_LABEL[l]} on={level === l} onPress={() => setLevel(l)} />)}
        </View>
        <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9, marginTop: 6 }}>BEST RECENT LIFTS, KG</T>
        {rows.map((r) => (
          <MaxInput key={r.id} label={r.label} value={typed[r.id] ?? ''} hint={r.src === 'log' ? 'From your logs, last 90 days' : r.src === 'typed' ? 'The number you typed' : 'Not logged yet. A rough number is fine, or leave it empty'} onChange={(t) => setTyped((x) => ({ ...x, [r.id]: t }))} />
        ))}
        <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9, marginTop: 6 }}>HOW TO PROGRESS</T>
        <View style={{ gap: 8 }}>
          {METHODS.map((m) => (
            <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`${m.label}. ${m.sub}`} accessibilityState={{ selected: method === m.id }} onPress={() => setMethod(m.id)} style={{ borderRadius: 16, padding: 14, backgroundColor: color.surface, borderWidth: method === m.id ? 2 : 0, borderColor: color.yellow }}>
              <T size={16} weight="bold">{m.label}</T>
              <T size={13} tint={color.text2}>{m.sub}</T>
            </Pressable>
          ))}
        </View>
        <View style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 }}>
          <View style={{ flex: 1 }}>
            <T size={15} weight="bold">My coach has a plan</T>
            <T size={13} tint={color.text2}>Track only. The app will not change your weights.</T>
          </View>
          <Switch accessibilityLabel="My coach has a plan" value={coach} onValueChange={setCoach} trackColor={{ true: color.yellow, false: color.line }} thumbColor={color.text} />
        </View>
        <T size={13} tint={color.text2}>Estimated maxes come from your best sets. The app never asks for a true max test.</T>
        <Button label={cur ? 'Save' : 'Turn on powerlifting'} onPress={save} />
      </ScrollView>
    </View>
  );
}

/** The estimated max of each main lift, the total, and the training max. Tap a lift to type a better number. */
export function LiftsScreen({ api, prs, onBack }: { api: PlanApi; prs: Prs; onBack: () => void }) {
  const [store, setStore] = useState(() => loadSport());
  const [edit, setEdit] = useState<LiftId | null>(null);
  const [text, setText] = useState('');
  const rows = liftRows(store.profile, prs, Date.now());
  const total = totalOf(rows);
  void api;
  const saveOne = () => {
    const kg = num(text);
    if (!edit || kg == null || !store.profile) return setEdit(null);
    const p = store.profile;
    const next = setProfile(store, { ...p, pl: { method: p.pl?.method ?? 'recommended', tmPct: p.pl?.tmPct ?? 0.9, maxes: { ...(p.pl?.maxes ?? {}), [edit]: { kg, reps: 1, date: today(), src: 'typed' } } } });
    saveSport(next);
    setStore(next);
    setEdit(null);
  };
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <Top onBack={onBack} title="My lifts" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, gap: 10 }} keyboardShouldPersistTaps="handled">
        <T size={14} tint={color.text2}>Estimated from your best sets. Not a max test.</T>
        <View style={{ backgroundColor: color.surface, borderRadius: 20, padding: 18 }}>
          <T size={12} tint={color.text2}>{total?.partial ? 'Total so far (a lift is missing)' : 'Total, estimated'}</T>
          <T size={34} weight="bold" tint={color.yellow} style={{ fontFamily: font.display }}>{total ? kgText(total.kg) : '—'}</T>
        </View>
        {rows.map((r) => (
          <View key={r.id} style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14, gap: 8 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${r.label}. ${r.e1rm != null ? kgText(r.e1rm) : 'no number'}. Tap to change`} onPress={() => { setEdit(r.id); setText(r.e1rm != null ? String(r.e1rm) : ''); }} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}>
              <View style={{ flex: 1 }}>
                <T size={16} weight="bold">{r.label}</T>
                <T size={13} tint={color.text2}>{r.tm != null ? `Training max ${r.tm} kg · ${r.src === 'log' ? 'from your logs' : 'typed by you'}` : 'No number yet. Log it or tap to type one.'}</T>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <T size={22} weight="bold" style={{ fontFamily: font.display }}>{r.e1rm != null ? String(r.e1rm) : '—'}</T>
                <T size={11} tint={color.text2}>e1RM kg</T>
              </View>
            </Pressable>
            {edit === r.id ? (
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput accessibilityLabel={`${r.label} estimated max in kilograms`} autoFocus value={text} onChangeText={setText} keyboardType="decimal-pad" maxLength={6} style={{ flex: 1, height: 48, borderRadius: 12, backgroundColor: color.black, color: color.text, fontFamily: font.display, fontSize: 20, textAlign: 'center' }} />
                <View style={{ width: 110 }}><Button label="Save" height={48} onPress={saveOne} /></View>
              </View>
            ) : null}
          </View>
        ))}
        <T size={13} tint={color.text2}>A number you type counts until a newer logged set beats it.</T>
      </ScrollView>
    </View>
  );
}

const CHIPS = [6, 7, 8, 9, 10];
/** Under a lift's sets: how hard was the top set? Shows the estimated max it implies. */
export function TopSetRpe({ kg, reps, rpe, onPick }: { kg: number; reps: number; rpe: number | undefined; onPick: (v: number | null) => void }) {
  const e = e1rmFrom(kg, reps, rpe ?? 8);
  return (
    <View style={{ backgroundColor: color.surface2, borderRadius: 16, padding: 12, gap: 8, marginTop: 6 }}>
      <T size={14} weight="semibold">How hard was the top set?</T>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {CHIPS.map((v) => (
          <Pressable key={v} accessibilityRole="button" accessibilityLabel={`Effort ${v}${v === 10 ? ', nothing left' : v === 8 ? ', two reps left' : ''}`} accessibilityState={{ selected: rpe === v }} onPress={() => onPick(rpe === v ? null : v)}
            style={{ flex: 1, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: rpe === v ? color.yellow : color.surface }}>
            <T size={16} weight="bold" tint={rpe === v ? color.ink : color.text}>{String(v)}</T>
          </Pressable>
        ))}
      </View>
      <T size={13} tint={color.text2}>{e != null ? `About e1RM ${Math.round(e * 2) / 2} kg${rpe == null ? ' (if it felt like an 8)' : ''}. 10 means nothing left, 8 means two reps left.` : '10 means nothing left, 8 means two reps left.'}</T>
    </View>
  );
}
