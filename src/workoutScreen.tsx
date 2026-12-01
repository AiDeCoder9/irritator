import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Fragment, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { DayPlan } from './plan';
import { ymd } from './progressCore';
import { color, font } from './theme';
import { isTimed, mmss, timeLeft, type HoldTimer } from './timerCore';
import { cancelTimer, scheduleTimer } from './timerNotify';
import { alternativesFor, findExercises, isKnown, muscleShare } from './exercisePick';
import type { Avoid, Equipment } from './planCore';
import { FillBar } from './viz';
import { plateText } from './liftCore';
import { Button, Card, LinkButton, T, Titled, topInset, useNow } from './ui';
import { goalOf, mlText, totalOf } from './waterCore';
import type { WaterApi } from './waterScreens';
import { lastNote, restFor, setNote, startWorkout, swapExercise, toggleSetOk, addExtra, addSet, circuitItems, circuitRounds, doneCount, finish, finishRound, undoRound, loadWorkouts, markAllDone, prText, removeExtra, removeSet, saveWorkouts, setBody, RPE_VALUES, SET_TYPES, working, setSet, sweatLoss, setsText, startSession, syncWithPlan, toggleDone, type Session, type Workouts } from './workout';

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

let activeTimer: HoldTimer | null = null;

/** Log today's workout: tick what you did, change sets, reps and weight, add extras, and see your records. */
function WaterStrip({ water, now, compact }: { water: WaterApi; now: number; compact?: boolean }) {
  const w = water.w;
  const total = totalOf(w, now);
  const goal = goalOf(w, now);
  const last = w.drinks.length ? w.drinks[w.drinks.length - 1].t : 0;
  const ago = last ? Math.floor((now - last) / 60_000) : null;
  const dry = ago == null || ago >= 20;
  const sip = w.sizeMl || 250;
  return (
    <Card pad={compact ? 14 : 18} style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <T size={compact ? 15 : 18} weight="bold">Water</T>
        <T size={14} weight="bold" tint={total >= goal ? color.ok : color.yellow}>{`${mlText(total)} of ${mlText(goal)}`}</T>
      </View>
      <T size={13} tint={dry ? color.yellow : color.text2}>
        {ago == null ? 'No drink yet today. Take a few sips between sets.' : ago >= 20 ? `It has been ${ago} min since your last drink. Have some now.` : `Last drink ${ago} min ago.`}
      </T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Button label={`+${sip} ml`} height={48} bg={color.surface2} fg={color.yellow} onPress={() => water.drink(sip)} /></View>
        <View style={{ flex: 1 }}><Button label="+500 ml" height={48} bg={color.surface2} fg={color.yellow} onPress={() => water.drink(500)} /></View>
      </View>
      {w.drinks.length && !compact ? <LinkButton label="Undo last drink" onPress={water.undo} /> : null}
    </Card>
  );
}

function BodyWeight({ s, last, onChange }: { s: Session; last: number | null; onChange: (which: 'before' | 'after', kg: number) => void }) {
  const loss = sweatLoss(s);
  const one = (which: 'before' | 'after', label: string, v: number | undefined) =>
    v == null ? (
      <View style={{ flex: 1 }}><Button label={`${label}${last ? `  ${last} kg` : ''}`} height={52} bg={color.surface2} fg={color.text} onPress={() => onChange(which, last ?? (which === 'after' && s.bodyBefore ? s.bodyBefore : 70))} /></View>
    ) : (
      <Stepper label={label} value={v} step={0.1} unit="kg" onChange={(x) => onChange(which, x)} />
    );
  return (
    <Card pad={18} style={{ gap: 12 }}>
      <T size={18} weight="bold">Body weight</T>
      <T size={13} tint={color.text2}>Weigh yourself before and after. The difference is mostly sweat.</T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {one('before', 'Before', s.bodyBefore)}
        {one('after', 'After', s.bodyAfter)}
      </View>
      {loss ? (
        <T size={14} weight="semibold" tint={loss.lossKg > 0 ? color.yellow : color.text2}>
          {loss.lossKg > 0 ? `Down ${loss.lossKg} kg. Drink about ${mlText(loss.drinkMl)} over the next few hours to replace it.` : loss.lossKg < 0 ? `Up ${Math.abs(loss.lossKg)} kg. Probably the water you drank or a meal.` : 'No change.'}
        </T>
      ) : null}
    </Card>
  );
}

const clockText = (ms: number) => {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  return `${h ? `${h}:` : ''}${h ? String(m).padStart(2, '0') : m}:${String(sec).padStart(2, '0')}`;
};

export function WorkoutScreen({ api, day, onBack, onExercise, water, equipment, avoid }: { api: WorkoutApi; day: DayPlan | null; onBack: () => void; onExercise?: (name: string) => void; water?: WaterApi; equipment?: Equipment; avoid?: Avoid[] }) {
  const date = ymd(Date.now());
  const stored = api.w.sessions[date];
  const [open, setOpen] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [swap, setSwap] = useState<number | null>(null);
  // A logged workout opens as a summary. Editing is a deliberate step.
  const [editing, setEditing] = useState(false);
  const s: Session = stored ? syncWithPlan(stored, day, api.w) : startSession(date, day, api.w);
  const prs = api.w.prs;
  const [timer, setTimerState] = useState<HoldTimer | null>(activeTimer && activeTimer.endAt > Date.now() - 60_000 ? activeTimer : null);
  const now = useNow(timer ? 250 : s.startedAt && s.finishedAt == null ? 1000 : 60_000);
  const setTimer = (t: HoldTimer | null) => { activeTimer = t; setTimerState(t); };
  const startTimer = (exercise: string, set: number, seconds: number, rest = false) => {
    const t = { exercise, set, seconds, endAt: Date.now() + seconds * 1000, rest };
    setTimer(t);
    scheduleTimer(t.endAt, exercise, set + 1 + (rest ? 1 : 0), rest);
  };
  const stopTimer = () => { setTimer(null); cancelTimer(); };
  const running = timer != null && now < timer.endAt;
  useEffect(() => {
    if (!running) return;
    activateKeepAwakeAsync('hold-timer').catch(() => {});
    return () => { deactivateKeepAwake('hold-timer').catch(() => {}); };
  }, [running]);
  const buzzed = timer?.endAt;
  useEffect(() => {
    if (!buzzed) return;
    const wait = Math.max(0, buzzed - Date.now());
    const id = setTimeout(() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }, wait);
    return () => clearTimeout(id);
  }, [buzzed]);

  const save = (next: Session) => api.change((x) => ({ ...x, sessions: { ...x.sessions, [date]: next } }));
  const done = doneCount(s);
  const finished = s.finishedAt != null;
  const history = Object.values(api.w.sessions).filter((x) => x.finishedAt && x.date !== date).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5);
  const records = Object.entries(prs).sort((a, b) => (a[1].date < b[1].date ? 1 : -1)).slice(0, 15);

  const finishNow = () => { api.change((x) => finish(x, s, Date.now())); setEditing(false); setOpen(null); };
  const barOn = !finished && !!s.startedAt;
  const fresh = !finished && !s.startedAt && done === 0 && s.exercises.length > 0;
  const share = muscleShare(s.exercises.map((e) => ({ name: e.name, sets: e.sets.length })));
  const totalSets = s.exercises.reduce((a, e) => a + e.sets.length, 0);

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: barOn ? 120 : 40, gap: 16 }}>
        <View>
          <LinkButton label="‹ Back" onPress={onBack} />
          <Titled art="dumbbell">Log workout</Titled>
        </View>

        {fresh ? (
          <Card pad={20} style={{ gap: 12 }}>
            <T size={14} weight="semibold" tint={color.text2}>Today's workout</T>
            <T size={24} weight="bold">{s.title}</T>
            <T size={15} tint={color.text2}>{`${s.exercises.length} exercises  ·  about ${Math.max(10, Math.round((totalSets * 3) / 5) * 5)} min`}</T>
            {share.length ? (
              <View style={{ gap: 8 }}>
                <T size={13} weight="semibold" tint={color.text2}>Muscles worked</T>
                {share.slice(0, 5).map((m) => (
                  <View key={m.label} style={{ gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <T size={15} weight="semibold">{m.label}</T>
                      <T size={15} weight="bold" tint={color.yellow}>{`${m.pct}%`}</T>
                    </View>
                    <FillBar pct={m.pct} tint={color.yellow} height={8} label={`${m.label} ${m.pct} percent`} />
                  </View>
                ))}
              </View>
            ) : null}
            <Button label="Start workout" onPress={() => save(startWorkout(s, Date.now()))} />
          </Card>
        ) : null}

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
                <View key={e.name} style={{ gap: 4, ...(i ? { borderTopWidth: 1, borderColor: color.line, paddingTop: 10 } : {}) }}>
                  <T size={15} weight="semibold" tint={e.done ? color.text : color.text2}>{e.planned ? e.name : `${e.name}  ·  Extra`}</T>
                  <T size={14} weight="bold" tint={e.done ? color.yellow : color.text2}>{e.done ? setsText(working(e.sets).length ? working(e.sets) : e.sets) : 'Skipped'}</T>
                </View>
              ))}
            </Card>
            {water ? <BodyWeight s={s} last={water.w.weightKg ?? null} onChange={(which, kg) => save(setBody(s, which, kg))} /> : null}
            <Button label="Edit workout" onPress={() => setEditing(true)} bg={color.surface2} fg={color.text} />
          </>
        ) : (
          <>
        <Card bg={finished ? color.surface : color.yellow} pad={20} style={{ gap: 6 }}>
          <T size={14} weight="bold" tint={finished ? color.ok : color.inkSoft}>{finished ? '✓ Logged today' : s.title}</T>
          <T size={22} weight="bold" tint={finished ? color.text : color.ink}>{`${done} of ${s.exercises.length} exercises done`}</T>
          {s.newPRs.length ? s.newPRs.map((p) => <T key={p} size={15} weight="bold" tint={color.yellow}>{`New PR  ${p}`}</T>) : null}
        </Card>

        {water && !finished ? <WaterStrip water={water} now={now} /> : null}
        {water ? <BodyWeight s={s} last={water.w.weightKg ?? null} onChange={(which, kg) => save(setBody(s, which, kg))} /> : null}

        {s.exercises.some((e) => !e.done) ? <Button label="I did all of it" onPress={() => save(markAllDone(s))} bg={color.surface2} fg={color.text} height={52} /> : null}

        {timer ? (
          <Card pad={18} style={{ gap: 10, backgroundColor: running ? color.yellow : color.okBg }}>
            <T size={14} weight="bold" tint={running ? color.ink : color.ok}>{running ? (timer.rest ? `Rest, then ${timer.exercise} set ${timer.set + 2}` : `${timer.exercise}, set ${timer.set + 1}`) : timer.rest ? 'Rest is over' : 'Time is up'}</T>
            <T size={64} weight="bold" tint={running ? color.ink : color.ok}>{running ? mmss(timeLeft(timer, now)) : 'Done'}</T>
            <Button label={running ? 'Stop timer' : 'Close'} height={52} onPress={stopTimer} bg={running ? color.ink : color.surface2} fg={running ? color.yellow : color.text} />
          </Card>
        ) : null}

        {s.exercises.map((e, i) => {
          if (e.circuit) return null;
          const isOpen = open === i;
          const pr = prs[e.name];
          const timed = isTimed(e.name, e.dose);
          const plainCount = s.exercises.filter((x) => !x.circuit).length;
          return (
            <Fragment key={e.name}>
            <Card pad={16} style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Pressable accessibilityRole="checkbox" accessibilityLabel={`${e.name} done`} accessibilityState={{ checked: e.done }} onPress={() => save(toggleDone(s, i))} style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: e.done ? color.yellow : color.surface2 }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 20, color: color.ink }}>{e.done ? '✓' : ''}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => setOpen(isOpen ? null : i)} style={{ flex: 1 }}>
                  <T size={16} weight="semibold">{e.name}</T>
                  <T size={13} tint={color.text2}>{`${e.planned ? e.dose : 'Extra'}${pr ? `  ·  PR ${prText(pr)}` : ''}`}</T>
                  {e.target && !e.done ? <T size={13} weight="semibold" tint={color.yellow}>{`Try ${Math.max(...e.target.kgs)} kg  ·  ${e.target.why}`}</T> : null}
                </Pressable>
                {timed && !finished ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Timer for ${e.name}`} onPress={() => setOpen(i)} style={{ minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <T size={13} weight="semibold" tint={color.yellow}>Timer</T>
                  </Pressable>
                ) : null}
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
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <T size={13} weight="semibold" tint={x.type === 'warmup' ? color.yellow : color.text2}>{`Set ${k + 1}${x.type ? `  ·  ${SET_TYPES.find((t) => t[0] === x.type)?.[1]}` : ''}${x.rpe ? `  ·  RPE ${x.rpe}` : ''}`}</T>
                        <Pressable accessibilityRole="checkbox" accessibilityLabel={`Set ${k + 1} done`} accessibilityState={{ checked: !!x.ok }} onPress={() => { save(toggleSetOk(s, i, k)); if (!x.ok && !timed && !finished && k < e.sets.length - 1) startTimer(e.name, k, restFor(api.w, e.name), true); }} style={({ pressed }) => ({ minWidth: 88, height: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: x.ok ? color.yellow : color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
                          <T size={14} weight="bold" tint={x.ok ? color.ink : color.text}>{x.ok ? '✓ Done' : 'Done'}</T>
                        </Pressable>
                      </View>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Stepper label="Weight" value={x.kg} step={2.5} unit="kg" onChange={(v) => save(setSet(s, i, k, { kg: v }))} />
                        <Stepper label={timed ? 'Seconds' : 'Reps'} value={x.reps} step={timed ? 5 : 1} unit={timed ? 'sec' : 'reps'} onChange={(v) => save(setSet(s, i, k, { reps: v }))} />
                      </View>
                      {!timed && !finished ? (
                        <View style={{ gap: 8 }}>
                          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                            {SET_TYPES.map(([t, label]) => (
                              <Pressable key={t} accessibilityRole="button" accessibilityState={{ selected: x.type === t }} accessibilityLabel={`${label} set`} onPress={() => save(setSet(s, i, k, { type: x.type === t ? null : t }))} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 14, borderRadius: 14, backgroundColor: x.type === t ? color.yellow : color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
                                <T size={13} weight="bold" tint={x.type === t ? color.ink : color.text}>{label}</T>
                              </Pressable>
                            ))}
                          </View>
                          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                            <T size={13} tint={color.text2}>RPE</T>
                            {RPE_VALUES.map((r) => (
                              <Pressable key={r} accessibilityRole="button" accessibilityState={{ selected: x.rpe === r }} accessibilityLabel={`RPE ${r}`} onPress={() => save(setSet(s, i, k, { rpe: x.rpe === r ? null : r }))} style={({ pressed }) => ({ minWidth: 44, minHeight: 44, borderRadius: 14, backgroundColor: x.rpe === r ? color.yellow : color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
                                <T size={14} weight="bold" tint={x.rpe === r ? color.ink : color.text}>{`${r}`}</T>
                              </Pressable>
                            ))}
                          </View>
                          {x.kg > 0 && plateText(x.kg) ? <T size={13} tint={color.text2}>{plateText(x.kg)}</T> : null}
                          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                            <T size={13} tint={color.text2}>Rest after set</T>
                            {[60, 90, 120, 180].map((sec) => {
                              const chosen = restFor(api.w, e.name) === sec;
                              return (
                                <Pressable key={sec} accessibilityRole="button" accessibilityState={{ selected: chosen }} accessibilityLabel={`Rest ${mmss(sec)} after each set of ${e.name}`} onPress={() => api.change((x) => ({ ...x, rest: { ...(x.rest ?? {}), [e.name]: sec } }))} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 12, borderRadius: 14, backgroundColor: chosen ? color.yellow : color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
                                  <T size={14} weight="bold" tint={chosen ? color.ink : color.yellow}>{mmss(sec)}</T>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      ) : null}
                      {timed && x.reps > 0 ? <Button label={`Start ${x.reps} second timer`} height={48} bg={color.surface2} fg={color.yellow} onPress={() => startTimer(e.name, k, x.reps)} /> : null}
                    </View>
                  ))}
                  <View style={{ gap: 6 }}>
                    <TextInput
                      key={`${e.name}-note`}
                      defaultValue={e.note ?? ''}
                      onChangeText={(t) => save(setNote(s, i, t))}
                      placeholder="Note, like seat 4 or felt easy"
                      placeholderTextColor={color.text2}
                      accessibilityLabel={`Note for ${e.name}`}
                      multiline
                      style={{ minHeight: 48, borderRadius: 14, backgroundColor: color.surface2, color: color.text, fontFamily: font.body, fontSize: 15, paddingHorizontal: 14, paddingVertical: 10 }}
                    />
                    {!e.note && lastNote(api.w, e.name, date) ? <T size={13} tint={color.text2}>{`Last time: ${lastNote(api.w, e.name, date)}`}</T> : null}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
                    {!finished && !e.circuit ? <LinkButton label={swap === i ? 'Close replace' : 'Replace exercise'} onPress={() => setSwap(swap === i ? null : i)} tint={color.yellow} /> : null}
                    <LinkButton label="Add a set" onPress={() => save(addSet(s, i))} tint={color.yellow} />
                    {e.sets.length > 1 ? <LinkButton label="Remove last set" onPress={() => save(removeSet(s, i))} /> : null}
                    {!e.planned ? <LinkButton label="Remove exercise" onPress={() => save(removeExtra(s, i))} /> : null}
                  </View>
                  {swap === i && !finished ? (() => {
                    const alts = alternativesFor(e.name, equipment ?? 'gym', avoid ?? [], s.exercises.map((x) => x.name));
                    return (
                      <View style={{ gap: 8 }}>
                        <T size={13} weight="semibold" tint={color.text2}>Same muscle, fits your equipment</T>
                        {alts.map((a) => (
                          <Pressable key={a.name} accessibilityRole="button" accessibilityLabel={`Swap ${e.name} for ${a.name}`} onPress={() => { save(swapExercise(s, i, a.name, api.w)); setSwap(null); setOpen(i); }} style={({ pressed }) => ({ minHeight: 56, borderRadius: 16, backgroundColor: color.surface2, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.7 : 1 })}>
                            <View style={{ flex: 1 }}>
                              <T size={16} weight="semibold">{a.name}</T>
                              <T size={13} tint={color.text2}>{a.group}</T>
                            </View>
                            <T size={14} weight="bold" tint={color.yellow}>Swap</T>
                          </Pressable>
                        ))}
                        {!alts.length ? <T size={14} tint={color.text2}>No other exercise for this muscle fits your equipment and joints.</T> : null}
                      </View>
                    );
                  })() : null}
                </View>
              ) : null}
            </Card>
            {water && !finished && plainCount >= 5 && i === Math.floor(plainCount / 2) - 1 ? <WaterStrip water={water} now={now} compact /> : null}
            </Fragment>
          );
        })}

        {circuitItems(s).length ? (() => {
          const items = circuitItems(s);
          const total = circuitRounds(s);
          const allDone = items.every((x) => x.e.done);
          const rounds = allDone ? total : Math.min(total, s.rounds ?? 0);
          return (
            <Card pad={18} style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <T size={18} weight="bold">Core circuit</T>
                <T size={14} weight="bold" tint={allDone ? color.ok : color.yellow}>{allDone ? `${total} of ${total} rounds done` : `Round ${rounds + 1} of ${total}`}</T>
              </View>
              <T size={13} tint={color.text2}>One of each, then go round again. No weights needed.</T>
              {items.map(({ e }, n) => {
                const timed = isTimed(e.name, e.dose);
                const amount = e.sets[0]?.reps ?? 10;
                return (
                  <View key={e.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderColor: color.line, paddingTop: 10 }}>
                    <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center' }}>
                      <T size={13} weight="bold" tint={color.text2}>{String(n + 1)}</T>
                    </View>
                    <View style={{ flex: 1 }}>
                      <T size={16} weight="semibold">{e.name}</T>
                      <T size={13} tint={color.text2}>{timed ? `${amount} seconds` : `${amount} reps`}</T>
                    </View>
                    {timed && !allDone ? (
                      <Pressable accessibilityRole="button" accessibilityLabel={`Start ${amount} second timer for ${e.name}`} onPress={() => startTimer(e.name, rounds, amount)} style={{ minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                        <T size={13} weight="semibold" tint={color.yellow}>Timer</T>
                      </Pressable>
                    ) : null}
                    {onExercise ? (
                      <Pressable accessibilityRole="button" accessibilityLabel={`How to do ${e.name}`} onPress={() => onExercise(e.name)} style={{ minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                        <T size={13} weight="semibold" tint={color.yellow}>How</T>
                      </Pressable>
                    ) : null}
                  </View>
                );
              })}
              {!allDone ? <Button label={`Finish round ${rounds + 1}`} height={52} onPress={() => save(finishRound(s))} /> : null}
              {rounds > 0 || allDone ? <LinkButton label="Undo last round" onPress={() => save(undoRound(allDone ? { ...s, rounds: total } : s))} /> : null}
            </Card>
          );
        })() : null}

        <Card pad={16} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>Did something extra? Search our list first.</T>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Search, like curl or chest"
            placeholderTextColor={color.text2}
            accessibilityLabel="Search for an extra exercise"
            autoCorrect={false}
            returnKeyType="search"
            style={{ minHeight: 52, borderRadius: 16, backgroundColor: color.surface2, color: color.text, fontFamily: font.body, fontSize: 16, paddingHorizontal: 16 }}
          />
          {(() => {
            const text = name.trim();
            if (!text) return null;
            const picks = findExercises(text, Object.keys(prs), s.exercises.map((x) => x.name));
            const add = (n: string) => { save(addExtra(s, n, prs)); setName(''); };
            return (
              <View style={{ gap: 8 }}>
                {picks.map((p) => (
                  <Pressable key={p.name} accessibilityRole="button" accessibilityLabel={`Add ${p.name}`} onPress={() => add(p.name)} style={({ pressed }) => ({ minHeight: 56, borderRadius: 16, backgroundColor: color.surface2, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.7 : 1 })}>
                    <View style={{ flex: 1 }}>
                      <T size={16} weight="semibold">{p.name}</T>
                      <T size={13} tint={color.text2}>{p.group}</T>
                    </View>
                    <T size={14} weight="bold" tint={color.yellow}>Add</T>
                  </Pressable>
                ))}
                {!picks.length ? (
                  <>
                    <T size={14} tint={color.text2}>{isKnown(text, Object.keys(prs)) ? 'That one is already in today\'s workout.' : 'Nothing in our list matches. You can add it yourself.'}</T>
                    {!isKnown(text, Object.keys(prs)) ? <Button label={`Add "${text}" as a new exercise`} height={52} bg={color.surface2} fg={color.text} onPress={() => add(text)} /> : null}
                  </>
                ) : null}
              </View>
            );
          })()}
        </Card>

        <Button label={finished ? 'Save changes' : 'Finish workout'} disabled={done === 0} onPress={finishNow} />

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
      {barOn ? (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: 16, borderRadius: 28, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ paddingLeft: 8 }}>
            <T size={12} tint={color.text2}>Workout time</T>
            <T size={24} weight="bold" tint={color.yellow}>{clockText(now - (s.startedAt as number))}</T>
          </View>
          <View style={{ flex: 1 }}>
            <Button label={done === 0 ? 'Tick something to finish' : 'Finish'} height={52} disabled={done === 0} onPress={finishNow} />
          </View>
        </View>
      ) : null}
    </View>
  );
}
