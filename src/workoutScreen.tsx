import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { DayPlan } from './plan';
import { ymd } from './progressCore';
import { color, font } from './theme';
import { Button, Card, LinkButton, T, Titled, topInset } from './ui';
import { addExtra, addSet, doneCount, finish, loadWorkouts, markAllDone, prText, removeExtra, removeSet, saveWorkouts, setSet, setsText, startSession, syncWithPlan, toggleDone, type Session, type Workouts } from './workout';

export function useWorkouts() {
  const [w, setW] = useState<Workouts>(() => loadWorkouts());
  const change = (fn: (x: Workouts) => Workouts) => {
    setW((cur) => {
      const next = fn(cur);
      saveWorkouts(next);
      return next;
    });
  };
  return { w, change };
}
export type WorkoutApi = ReturnType<typeof useWorkouts>;

function Stepper({ label, value, step, unit, onChange }: { label: string; value: number; step: number; unit: string; onChange: (v: number) => void }) {
  const btn = (txt: string, d: number, a11y: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={() => onChange(Math.round((value + d) * 100) / 100)} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 14, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <Text style={{ fontFamily: font.bold, fontSize: 22, color: color.text }}>{txt}</Text>
    </Pressable>
  );
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
      <T size={12} tint={color.text2}>{label}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {btn('−', -step, `Less ${label}`)}
        <View style={{ minWidth: 46, alignItems: 'center' }}>
          <T size={17} weight="bold">{`${value}`}</T>
          <T size={11} tint={color.text2}>{unit}</T>
        </View>
        {btn('+', step, `More ${label}`)}
      </View>
    </View>
  );
}

/** Log today's workout: tick what you did, change sets, reps and weight, add extras, and see your records. */
export function WorkoutScreen({ api, day, onBack, onExercise }: { api: WorkoutApi; day: DayPlan | null; onBack: () => void; onExercise?: (name: string) => void }) {
  const date = ymd(Date.now());
  const stored = api.w.sessions[date];
  const [open, setOpen] = useState<number | null>(null);
  const [name, setName] = useState('');
  // A logged workout opens as a summary. Editing is a deliberate step.
  const [editing, setEditing] = useState(false);
  const s: Session = stored ? syncWithPlan(stored, day) : startSession(date, day);
  const prs = api.w.prs;

  const save = (next: Session) => api.change((x) => ({ ...x, sessions: { ...x.sessions, [date]: next } }));
  const done = doneCount(s);
  const finished = s.finishedAt != null;
  const history = Object.values(api.w.sessions).filter((x) => x.finishedAt && x.date !== date).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5);
  const records = Object.entries(prs).sort((a, b) => (a[1].date < b[1].date ? 1 : -1)).slice(0, 15);

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 40, gap: 16 }}>
        <View>
          <LinkButton label="‹ Back" onPress={onBack} />
          <Titled art="dumbbell">Log workout</Titled>
        </View>

        {finished && !editing ? (
          <>
            <Card pad={20} style={{ gap: 6 }}>
              <T size={14} weight="bold" tint={color.ok}>✓ Logged today</T>
              <T size={22} weight="bold">{s.title}</T>
              <T size={15} tint={color.text2}>{`${done} of ${s.exercises.length} exercises done`}</T>
              {s.newPRs.map((p) => <T key={p} size={15} weight="bold" tint={color.yellow}>{`New PR  ${p}`}</T>)}
            </Card>
            <Card pad={18} style={{ gap: 10 }}>
              {s.exercises.map((e, i) => (
                <View key={e.name} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, ...(i ? { borderTopWidth: 1, borderColor: color.line, paddingTop: 10 } : {}) }}>
                  <View style={{ flex: 1 }}>
                    <T size={15} weight="semibold" tint={e.done ? color.text : color.text2}>{e.name}</T>
                    {!e.planned ? <T size={12} tint={color.text2}>Extra</T> : null}
                  </View>
                  <T size={14} weight="bold" tint={e.done ? color.yellow : color.text2}>{e.done ? setsText(e.sets) : 'Skipped'}</T>
                </View>
              ))}
            </Card>
            <Button label="Edit workout" onPress={() => setEditing(true)} bg={color.surface2} fg={color.text} />
          </>
        ) : (
          <>
        <Card bg={finished ? color.surface : color.yellow} pad={20} style={{ gap: 6 }}>
          <T size={14} weight="bold" tint={finished ? color.ok : color.inkSoft}>{finished ? '✓ Logged today' : s.title}</T>
          <T size={22} weight="bold" tint={finished ? color.text : color.ink}>{`${done} of ${s.exercises.length} exercises done`}</T>
          {s.newPRs.length ? s.newPRs.map((p) => <T key={p} size={15} weight="bold" tint={color.yellow}>{`New PR  ${p}`}</T>) : null}
        </Card>

        {s.exercises.some((e) => !e.done) ? <Button label="I did all of it" onPress={() => save(markAllDone(s))} bg={color.surface2} fg={color.text} height={52} /> : null}

        {s.exercises.map((e, i) => {
          const isOpen = open === i;
          const pr = prs[e.name];
          return (
            <Card key={e.name} pad={16} style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Pressable accessibilityRole="checkbox" accessibilityLabel={`${e.name} done`} accessibilityState={{ checked: e.done }} onPress={() => save(toggleDone(s, i))} style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: e.done ? color.yellow : color.surface2 }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 20, color: color.ink }}>{e.done ? '✓' : ''}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => setOpen(isOpen ? null : i)} style={{ flex: 1 }}>
                  <T size={16} weight="semibold">{e.name}</T>
                  <T size={13} tint={color.text2}>{`${e.planned ? e.dose : 'Extra'}${pr ? `  ·  PR ${prText(pr)}` : ''}`}</T>
                </Pressable>
                {onExercise ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`How to do ${e.name}`} onPress={() => onExercise(e.name)} style={{ minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <T size={13} weight="semibold" tint={color.yellow}>How</T>
                  </Pressable>
                ) : null}
              </View>
              {isOpen ? (
                <View style={{ gap: 12 }}>
                  {e.sets.map((x, k) => (
                    <View key={k} style={{ gap: 6 }}>
                      <T size={13} weight="semibold" tint={color.text2}>{`Set ${k + 1}`}</T>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Stepper label="Weight" value={x.kg} step={2.5} unit="kg" onChange={(v) => save(setSet(s, i, k, { kg: v }))} />
                        <Stepper label="Reps" value={x.reps} step={1} unit="reps" onChange={(v) => save(setSet(s, i, k, { reps: v }))} />
                      </View>
                    </View>
                  ))}
                  <View style={{ flexDirection: 'row', gap: 16 }}>
                    <LinkButton label="Add a set" onPress={() => save(addSet(s, i))} tint={color.yellow} />
                    {e.sets.length > 1 ? <LinkButton label="Remove last set" onPress={() => save(removeSet(s, i))} /> : null}
                    {!e.planned ? <LinkButton label="Remove exercise" onPress={() => save(removeExtra(s, i))} /> : null}
                  </View>
                </View>
              ) : null}
            </Card>
          );
        })}

        <Card pad={16} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>Did something extra? Add it.</T>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Exercise name, like Cable curl"
            placeholderTextColor={color.text2}
            accessibilityLabel="Extra exercise name"
            returnKeyType="done"
            onSubmitEditing={() => { save(addExtra(s, name, prs)); setName(''); }}
            style={{ minHeight: 52, borderRadius: 16, backgroundColor: color.surface2, color: color.text, fontFamily: font.body, fontSize: 16, paddingHorizontal: 16 }}
          />
          <Button label="Add exercise" height={52} disabled={!name.trim()} bg={color.surface2} fg={color.text} onPress={() => { save(addExtra(s, name, prs)); setName(''); }} />
        </Card>

        <Button label={finished ? 'Save changes' : 'Finish workout'} disabled={done === 0} onPress={() => { api.change((x) => finish(x, s, Date.now())); setEditing(false); setOpen(null); }} />

          </>
        )}

        {records.length ? (
          <Card pad={18} style={{ gap: 10 }}>
            <T size={14} weight="semibold" tint={color.text2}>Your records</T>
            {records.map(([n, p]) => (
              <View key={n} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderColor: color.line, paddingTop: 10 }}>
                <T size={15} style={{ flex: 1 }}>{n}</T>
                <T size={15} weight="bold" tint={color.yellow}>{prText(p)}</T>
              </View>
            ))}
          </Card>
        ) : null}

        {history.length ? (
          <Card pad={18} style={{ gap: 10 }}>
            <T size={14} weight="semibold" tint={color.text2}>Recent workouts</T>
            {history.map((h) => (
              <View key={h.date} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderColor: color.line, paddingTop: 10 }}>
                <T size={15} style={{ flex: 1 }}>{`${h.date}  ${h.title}`}</T>
                <T size={14} tint={color.text2}>{`${doneCount(h)} done`}</T>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>
    </View>
  );
}
