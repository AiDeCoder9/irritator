import * as Haptics from 'expo-haptics';
import { plateauHint } from './plateauCore';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { infoFor } from './exerciseInfo';
import { isStretch } from './stretchTag';
import { muscleShare } from './exercisePick';
import { onOutsideSave, WORKOUTS_KEY } from './outsideSave';
import { MuscleMap } from './figure/Figure';
import { plannedMuscles } from './muscleStats';
import type { Avoid, DayPlan, Equipment } from './planCore';
import { ymd } from './progressCore';
import { color, font } from './theme';
import { adjustTimer, isTimed, mmss, type HoldTimer } from './timerCore';
import { cancelTimer, scheduleTimer } from './timerNotify';
import { Button, Card, Chip, LinkButton, T, topInset, useNow } from './ui';
import { FillBar } from './viz';
import { goalOf, GYM_SIPS, gymSip, mlText, nextSipAt, sessionMl, setWeight, totalOf, workoutNudge } from './waterCore';
import { cancelSipNudge, scheduleSipNudge } from './workoutNotify';
import type { WaterApi } from './waterScreens';
import { FinishSummary, MuscleRecap } from './workoutFinish';
import { ShareScreen } from './shareCard';
import { liftIdOf } from './liftIdCore';
import { modeLift } from './plCore';
import { TopSetRpe } from './plScreens';
import { Dock, EditSheet, EffortCard, EffortHelp, KindSheet, SetHeader, SetRow, usesWeight } from './workoutParts';
import { bodyWeightOf, lastLabel } from './workoutCore';
import { AddSheet, ExerciseMenu, ExerciseSheet, MenuRow, ReplaceSheet, RestSheet } from './workoutSheets';
import {
  addDropSet, addExtra, addSet, circuitItems, circuitRounds, complete, currentIndex, doneCount, doneSets, editSet, finish, finishRound, groupOf, historyOf, kindsOf, linkSuperset, loadWorkouts, markAllDone,
  prText, addWarmups, hasWarmups, warmupPlan, workingTop, removeExtra, removeSet, restAfter, restFor, roundDone, saveWorkouts, setBody, setEffort, setSetRpe, topSetIndex, setKind, setNote, setsText, startSession, startWorkout, supersetRounds, swapExercise, sweatLoss,
  syncWithPlan, toggleRound, toggleSetOk, undoRound, unlinkSuperset, volumeSets, type Effort, type Session, type SetLog, type Workouts,
} from './workout';

export function useWorkouts() {
  const [w, setW] = useState<Workouts>(() => loadWorkouts());
  // The background geofence task starts and ends gym visits while the app may be open. Take its saves.
  useEffect(() => onOutsideSave<Workouts>(WORKOUTS_KEY, setW), []);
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

let activeTimer: HoldTimer | null = null;

function Stepper({ label, value, step, unit, onChange }: { label: string; value: number; step: number; unit: string; onChange: (v: number) => void }) {
  const btn = (txt: string, d: number, a11y: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={() => onChange(Math.round((value + d) * 100) / 100)} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 14, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <T size={22} weight="bold">{txt}</T>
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

function WaterStrip({ water, now }: { water: WaterApi; now: number }) {
  const w = water.w;
  const total = totalOf(w, now);
  const goal = goalOf(w, now);
  const last = w.drinks.length ? w.drinks[w.drinks.length - 1].t : 0;
  const ago = last ? Math.floor((now - last) / 60_000) : null;
  const dry = ago == null || ago >= 20;
  const sip = gymSip(w);
  return (
    <Card pad={14} bg="#26262B" style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <T size={15} weight="bold">Water</T>
        <T size={14} weight="bold" tint={total >= goal ? color.ok : color.yellow}>{`${mlText(total)} of ${mlText(goal)}`}</T>
      </View>
      <T size={13} tint={dry ? color.yellow : color.text2}>
        {ago == null ? 'No drink yet today. Take a sip between sets.' : ago >= 20 ? `It has been ${ago} min since your last drink. Have some now.` : `Last drink ${ago} min ago.`}
      </T>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <T size={13} tint={color.text2}>One sip</T>
        {GYM_SIPS.map((m) => (
          <Chip key={m} label={String(m)} a11y={`${m} milliliters per sip`} on={sip === m} onPress={() => water.change((x) => ({ ...x, gymSipMl: m }))} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Button label={`+${sip} ml`} height={48} bg={color.surface} fg={color.yellow} onPress={() => water.drink(sip)} /></View>
        <View style={{ flex: 1 }}><Button label="+500 ml" height={48} bg={color.surface} fg={color.yellow} onPress={() => water.drink(500)} /></View>
      </View>
      {w.drinks.length ? <LinkButton label="Undo last drink" onPress={water.undo} /> : null}
    </Card>
  );
}

function BodyBefore({ s, last, onChange }: { s: Session; last: number | null; onChange: (kg: number) => void }) {
  return (
    <Card pad={14} bg="#26262B" style={{ gap: 8 }}>
      <T size={15} weight="bold">Body weight before</T>
      <T size={13} tint={color.text2}>Weigh yourself before and after. The difference is mostly sweat. You set the after weight at the end.</T>
      {s.bodyBefore == null ? (
        <Button label={`Set before${last ? `  ${last} kg` : ''}`} height={48} bg={color.surface} fg={color.text} onPress={() => onChange(last ?? 70)} />
      ) : (
        <Stepper label="Before" value={s.bodyBefore} step={0.1} unit="kg" onChange={onChange} />
      )}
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

type SheetState =
  | { k: 'edit'; i: number; set: number }
  | { k: 'kind'; i: number; set: number }
  | { k: 'muscles'; i: number }
  | { k: 'menu'; i: number }
  | { k: 'replace'; i: number }
  | { k: 'rest'; i: number }
  | { k: 'wmenu' }
  | { k: 'add' }
  | { k: 'effort'; i: number }
  | { k: 'effortHelp' }
  | null;

const lastText = (sets: SetLog[] | undefined, k: number) => {
  const x = sets?.[k] ?? sets?.[sets.length - 1];
  if (!x) return null;
  return lastLabel(x);
};

/** Log today's workout: see the muscles first, then check off sets one tap at a time. */
export function WorkoutScreen({ api, day, nextDay, onBack, onExercise, water, equipment, avoid }: { api: WorkoutApi; day: DayPlan | null; nextDay?: DayPlan | null; onBack: () => void; onExercise?: (name: string) => void; water?: WaterApi; equipment?: Equipment; avoid?: Avoid[] }) {
  const date = ymd(Date.now());
  const stored = api.w.sessions[date];
  const [open, setOpen] = useState<number | null>(null);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [editing, setEditing] = useState(false);
  const [stage, setStage] = useState<'summary' | 'recap'>('summary');
  const [sharing, setSharing] = useState(false);
  const [effortFor, setEffortFor] = useState<number | null>(null);
  const [ticked, setTicked] = useState<string[]>([]);
  const s: Session = stored ? syncWithPlan(stored, day, api.w) : startSession(date, day, api.w);
  const prs = api.w.prs;
  const [timer, setTimerState] = useState<HoldTimer | null>(activeTimer && activeTimer.endAt > Date.now() - 600_000 ? activeTimer : null);
  const now = useNow(timer ? 250 : s.startedAt && s.finishedAt == null ? 1000 : 60_000);
  const setTimer = (t: HoldTimer | null) => { activeTimer = t; setTimerState(t); };
  const startTimer = (t: Omit<HoldTimer, 'endAt'>) => {
    const full: HoldTimer = { ...t, endAt: Date.now() + t.seconds * 1000 };
    setTimer(full);
    scheduleTimer(full.endAt, full.exercise, full.set + 1 + (full.rest ? 1 : 0), full.rest, full.next);
  };
  const stopTimer = () => { setTimer(null); cancelTimer(); };
  const adjust = (d: number) => {
    if (!timer) return;
    const t = adjustTimer(timer, d, Date.now());
    setTimer(t);
    scheduleTimer(t.endAt, t.exercise, t.set + 1 + (t.rest ? 1 : 0), t.rest, t.next);
  };
  const finished = s.finishedAt != null;
  const barOn = !finished && !!s.startedAt;
  // Water while you train: a prompt in the rest bar, a buzz when it appears, and a nudge if the app is closed.
  const nudge = water && barOn ? workoutNudge(water.w, s.startedAt as number, now) : null;
  const sipDue = !!nudge;
  useEffect(() => {
    if (sipDue) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  }, [sipDue]);
  const nextSip = water && barOn && water.w.workoutNudge ? nextSipAt(water.w, s.startedAt as number) : null;
  useEffect(() => {
    if (nextSip == null) return;
    if (nextSip > Date.now()) scheduleSipNudge(nextSip, water ? gymSip(water.w) : 0).catch(() => {});
    return () => { cancelSipNudge().catch(() => {}); };
  }, [nextSip]);
  useEffect(() => {
    if (!barOn) return;
    activateKeepAwakeAsync('workout').catch(() => {});
    return () => { deactivateKeepAwake('workout').catch(() => {}); };
  }, [barOn]);
  const buzzed = timer?.endAt;
  useEffect(() => {
    if (!buzzed) return;
    const wait = Math.max(0, buzzed - Date.now());
    const id = setTimeout(() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }, wait);
    return () => clearTimeout(id);
  }, [buzzed]);

  const save = (next: Session) => api.change((x) => ({ ...x, sessions: { ...x.sessions, [date]: next } }));
  /** Saves the session, and copies a weight set here into your body weight (today's workout only). */
  const saveWithBody = (next: Session) => {
    save(next);
    const kg = bodyWeightOf(next);
    if (water && kg != null && next.date === date && kg !== water.w.weightKg) water.change((x) => setWeight(x, kg));
  };
  const done = doneCount(s);
  const history = useMemo(() => Object.fromEntries(s.exercises.map((e) => [e.name, historyOf(api.w, e.name, 3).filter((h) => h.date !== date)])), [api.w.sessions, s.exercises.map((e) => e.name).join('|'), date]);
  const ys = useRef<Record<number, number>>({});
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const cur = currentIndex(s);
  const focus = open != null && s.exercises[open] && !s.exercises[open].circuit && !complete(s.exercises[open]) ? open : cur;
  useEffect(() => {
    if (focus < 0 || ys.current[focus] == null) return;
    scroller.current?.scrollTo({ y: Math.max(0, ys.current[focus] - 8), animated: true });
  }, [focus]);

  const unfinishedSets = s.exercises.reduce((a, e) => (e.circuit ? a : a + (e.sets.some((x) => x.ok) ? e.sets.filter((x) => !x.ok).length : e.done ? 0 : e.sets.length)), 0);
  const finishNow = () => {
    const go = () => { api.change((x) => finish(x, s, Date.now())); setEditing(false); setOpen(null); setStage('summary'); stopTimer(); };
    if (unfinishedSets > 0 && !finished) {
      Alert.alert(`${unfinishedSets} ${unfinishedSets === 1 ? 'set' : 'sets'} not done`, 'Sets you did not tick will not be logged.', [{ text: 'Keep going', style: 'cancel' }, { text: 'Finish anyway', onPress: go }]);
    } else go();
  };

  /** Tick or untick one set. Ticking starts the rest, and after the last set asks how hard it was. */
  const logSet = (i: number, k: number) => {
    const was = !!s.exercises[i]?.sets[k]?.ok;
    // Ticking a set is starting: the clock, the rest timer and the dock all begin with it.
    const next = toggleSetOk(!finished && !was ? startWorkout(s, Date.now()) : s, i, k, Date.now());
    save(next);
    if (was || finished) return;
    const e = next.exercises[i];
    const r = restAfter(next, i, k, api.w);
    if (r && r.sec > 0) startTimer({ exercise: e.name, set: k, seconds: r.sec, rest: true, next: r.next });
    else stopTimer();
    if (complete(e) && !isTimed(e.name, e.dose) && !e.ss && e.effort == null && !modeLift(e.name, liftIdOf)) { setEffortFor(i); setOpen(null); }
    else if (complete(e)) setOpen(null);
  };
  const logRound = (idx: number[], r: number) => {
    const next = toggleRound(finished ? s : startWorkout(s, Date.now()), idx, r, Date.now());
    save(next);
    if (!roundDone(next, idx, r) || finished) return;
    const last = idx[idx.length - 1];
    const rest = restAfter(next, last, r, api.w);
    if (rest && rest.sec > 0) startTimer({ exercise: next.exercises[last].name, set: r, seconds: rest.sec, rest: true, next: rest.next });
    else stopTimer();
    if (idx.every((j) => complete(next.exercises[j]))) setOpen(null);
  };

  const unitLetters: Record<string, string> = {};
  s.exercises.forEach((e) => { if (e.ss && !unitLetters[e.ss]) unitLetters[e.ss] = String.fromCharCode(65 + Object.keys(unitLetters).length); });

  // The dock follows the exercise you are on: the open one, else the first with sets left.
  let dock: { label: string; big: string; button: string; onMain: () => void; onEdit?: () => void; next?: string } | null = null;
  const holdOver = !!timer && !timer.rest && now >= timer.endAt;
  if (barOn) {
    if (focus >= 0) {
      const g = groupOf(s, focus);
      let member = focus;
      let k = 0;
      let label = '';
      if (g.length > 1) {
        const rounds = supersetRounds(s, g);
        let r = 0;
        while (r < rounds - 1 && roundDone(s, g, r)) r++;
        member = g.find((j) => !s.exercises[j].sets[r]?.ok) ?? g[0];
        k = r;
        label = `Round ${r + 1} · ${unitLetters[s.exercises[member].ss as string]}${g.indexOf(member) + 1} ${s.exercises[member].name}`;
      } else {
        k = Math.max(0, s.exercises[member].sets.findIndex((x) => !x.ok));
        label = `${s.exercises[member].name} · Set ${k + 1} of ${s.exercises[member].sets.length}`;
      }
      const e = s.exercises[member];
      const x = e.sets[k];
      const timed = isTimed(e.name, e.dose);
      const weighted = usesWeight(e, timed);
      const edit = () => setSheet({ k: 'edit', i: member, set: k });
      if (timed) {
        dock = { label, big: mmss(x.reps), button: holdOver ? 'DONE' : `START ${x.reps}s`, onEdit: edit, onMain: () => { if (holdOver) logSet(member, k); else startTimer({ exercise: e.name, set: k, seconds: x.reps, rest: false }); } };
      } else if (weighted && x.kg === 0) {
        dock = { label, big: 'Choose a weight', button: 'ENTER KG', onMain: edit, onEdit: edit };
      } else {
        dock = { label, big: weighted ? `${x.kg} kg × ${x.reps}` : `${x.reps} reps`, button: g.length > 1 ? `DONE ${unitLetters[e.ss as string]}${g.indexOf(member) + 1}` : 'DONE', onEdit: edit, onMain: () => logSet(member, k) };
      }
    } else if (circuitItems(s).length && !circuitItems(s).every((c) => c.e.done)) {
      dock = { label: `Core circuit · Round ${Math.min(circuitRounds(s), (s.rounds ?? 0) + 1)} of ${circuitRounds(s)}`, big: 'Finish the round', button: 'DONE ROUND', onMain: () => { save(finishRound(s)); setTicked([]); stopTimer(); } };
    } else {
      dock = { label: 'All sets done', big: 'Finish workout', button: 'FINISH', onMain: finishNow };
    }
  }
  const overRest = !!timer && timer.rest && now >= timer.endAt;
  const mainAction = dock?.onMain ?? (() => {});

  // ---- Logged: summary, then muscles worked ----
  if (finished && !editing) {
    const records = Object.entries(prs).sort((a, b) => (a[1].date < b[1].date ? 1 : -1)).slice(0, 10);
    return (
      <View style={{ flex: 1, backgroundColor: color.black }}>
        {stage === 'recap' ? (
          <MuscleRecap s={s} w={api.w} nextDay={nextDay ?? null} onDone={onBack} onShare={() => setSharing(true)} />
        ) : (
          <FinishSummary s={s} w={api.w} nextDay={nextDay ?? null} lastKg={water?.w.weightKg ?? null} onSave={() => setStage('recap')} onEdit={() => setEditing(true)} onRate={(i) => setSheet({ k: 'effort', i })} onChange={saveWithBody}
            footer={records.length ? (
              <Card pad={16} style={{ gap: 8 }}>
                <T size={14} weight="semibold" tint={color.text2}>Your records</T>
                {records.map(([n, p]) => (
                  <View key={n} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderColor: color.line, paddingTop: 8 }}>
                    <T size={15} style={{ flex: 1 }}>{n}</T>
                    <T size={15} weight="bold" tint={color.yellow}>{prText(p)}</T>
                  </View>
                ))}
              </Card>
            ) : null}
          />
        )}
        {sharing ? <ShareScreen s={s} onClose={() => setSharing(false)} /> : null}
        {sheet?.k === 'effort' ? (
          <Sheet2Effort s={s} i={sheet.i} onPick={(v) => { save(setEffort(s, sheet.i, v)); setSheet(null); }} onClose={() => setSheet(null)} />
        ) : null}
      </View>
    );
  }

  // ---- Before you start: the muscles, the list, one Start button ----
  const fresh = !finished && !s.startedAt && done === 0 && s.exercises.length > 0;
  if (fresh) {
    const share = muscleShare(s.exercises.map((e) => ({ name: e.name, sets: e.sets.length })));
    const totalSets = s.exercises.reduce((a, e) => a + e.sets.length, 0);
    const pm = plannedMuscles(s.exercises);
    return (
      <View style={{ flex: 1, backgroundColor: color.black }}>
        <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 130, gap: 16 }}>
          <LinkButton label="‹ Back" onPress={onBack} />
          <View>
            <T size={30} weight="bold" style={{ fontFamily: font.display, lineHeight: 38 }}>{s.title}</T>
            <T size={15} tint={color.text2}>{`About ${Math.max(10, Math.round((totalSets * 3) / 5) * 5)} min · ${s.exercises.length} exercises · ${totalSets} sets`}</T>
          </View>
          {pm.primary.length ? (
            <Card pad={14} style={{ gap: 12 }}>
              <MuscleMap primary={pm.primary} secondary={pm.secondary} label={`Muscles in this workout: ${share.slice(0, 3).map((m) => m.label).join(', ')}`} />
              {share.slice(0, 5).map((m) => (
                <View key={m.label} style={{ gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <T size={15} weight="semibold">{m.label}</T>
                    <T size={15} weight="bold" tint={color.yellow}>{`${m.pct}%`}</T>
                  </View>
                  <FillBar pct={m.pct} tint={color.yellow} height={8} label={`${m.label} ${m.pct} percent`} />
                </View>
              ))}
            </Card>
          ) : null}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T size={17} weight="bold" style={{ fontFamily: font.display }}>Exercises</T>
            <LinkButton label="+ Add" onPress={() => setSheet({ k: 'add' })} tint={color.yellow} />
          </View>
          {s.exercises.map((e, i) => (
            <View key={e.name} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, borderRadius: 14, backgroundColor: color.surface, paddingLeft: 14, paddingRight: 4 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`${e.name}. Muscles and details`} onPress={() => setSheet({ k: 'muscles', i })} style={{ flex: 1, minHeight: 56, justifyContent: 'center' }}>
                <T size={16} weight="semibold">{e.name}</T>
                <T size={13} tint={color.text2}>{`${e.planned ? e.dose : 'Extra'} · ${infoFor(e.name).primary.slice(0, 2).map((m) => m).join(', ') || 'muscle info soon'}${isStretch(e.name) ? ' · Stretch' : ''}`}</T>
              </Pressable>
              {!e.circuit ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Replace ${e.name}`} onPress={() => setSheet({ k: 'replace', i })} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
                  <T size={20} weight="bold" tint={color.text2}>⇄</T>
                </Pressable>
              ) : null}
            </View>
          ))}
        </ScrollView>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: '#0F0F11', borderTopWidth: 1, borderColor: color.line }}>
          <Button label="Start workout" onPress={() => save(startWorkout(s, Date.now()))} />
        </View>
        {renderSheets()}
      </View>
    );
  }

  // ---- The workout ----
  const units: number[][] = [];
  s.exercises.forEach((e, i) => {
    if (e.circuit) return;
    const g = groupOf(s, i);
    if (g.length > 1 && g[0] !== i) return;
    units.push(g);
  });

  const setRows = (i: number) => {
    const e = s.exercises[i];
    const timed = isTimed(e.name, e.dose);
    const weighted = usesWeight(e, timed);
    const kinds = kindsOf(e.sets);
    const hist = history[e.name]?.[0]?.sets;
    return (
      <View style={{ gap: 2 }}>
        <SetHeader weight={weighted} timed={timed} />
        {e.sets.map((x, k) => (
          <SetRow key={k} name={e.name} n={k + 1} kind={kinds[k]} last={lastText(hist, k) ?? '—'} weight={weighted} kg={x.kg > 0 ? String(x.kg) : '—'} reps={String(x.reps)} ok={!!x.ok}
            onKg={() => setSheet({ k: 'edit', i, set: k })} onReps={() => setSheet({ k: 'edit', i, set: k })} onTick={() => logSet(i, k)} onKind={() => setSheet({ k: 'kind', i, set: k })} />
        ))}
        {modeLift(e.name, liftIdOf) && topSetIndex(e) >= 0 && e.sets[topSetIndex(e)].ok ? (
          <TopSetRpe kg={e.sets[topSetIndex(e)].kg} reps={e.sets[topSetIndex(e)].reps} rpe={e.sets[topSetIndex(e)].rpe} onPick={(v) => save(setSetRpe(s, i, topSetIndex(e), v))} />
        ) : null}
      </View>
    );
  };

  const headerRow = (i: number) => {
    const e = s.exercises[i];
    const plateau = plateauHint(historyOf(api.w, e.name, 10).filter((h) => h.date !== date));
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${e.name}. Collapse`} onPress={() => setOpen(null)} style={{ flex: 1, minHeight: 48, justifyContent: 'center' }}>
          <T size={18} weight="bold" style={{ fontFamily: font.display, lineHeight: 24 }}>{e.name}</T>
          <T size={13} tint={color.text2}>{`${e.planned ? e.dose : 'Extra'} · rest ${mmss(restFor(api.w, e.name, e.dose))}${prs[e.name] ? ` · PR ${prText(prs[e.name])}` : ''}`}</T>
          {plateau ? <T size={12} weight="semibold" tint={color.yellow}>{`${plateau.headline}. ${plateau.tip}`}</T> : null}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Muscles worked by ${e.name}`} onPress={() => setSheet({ k: 'muscles', i })} style={{ minWidth: 52, height: 56, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 48 }}>
            <MuscleMap mini primary={infoFor(e.name).primary} secondary={infoFor(e.name).secondary} label={`Muscles worked by ${e.name}`} />
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`${e.name} menu`} onPress={() => setSheet({ k: 'menu', i })} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <T size={22} weight="bold" tint={color.text2}>⋯</T>
        </Pressable>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <View style={{ paddingTop: topInset - 4, paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: color.line }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={{ minWidth: 44, minHeight: 48, justifyContent: 'center' }}>
          <T size={22} weight="bold" tint={color.text2}>‹</T>
        </Pressable>
        <View style={{ flex: 1 }}>
          <T size={18} weight="bold" style={{ fontFamily: font.display, lineHeight: 24 }}>{s.title}</T>
          <T size={14} tint={color.text2}>{barOn ? `${clockText(now - (s.startedAt as number))} elapsed${water ? ` · ${mlText(sessionMl(water.w, s.startedAt as number))} water` : ''}` : finished ? 'Editing a logged workout' : 'Not started'}</T>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Workout menu" onPress={() => setSheet({ k: 'wmenu' })} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <T size={22} weight="bold" tint={color.text2}>⋯</T>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={done === 0 ? 'Finish, tick something first' : 'Finish workout'} disabled={done === 0} onPress={finishNow} style={{ height: 44, paddingHorizontal: 18, borderRadius: 22, borderWidth: 2, borderColor: color.yellow, alignItems: 'center', justifyContent: 'center', opacity: done === 0 ? 0.4 : 1 }}>
          <T size={15} weight="bold" tint={color.yellow}>{finished ? 'Save' : 'Finish'}</T>
        </Pressable>
      </View>

      <ScrollView ref={scroller} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: barOn ? 230 : 40, gap: 8 }}>
        {units.map((g) => {
          const i = g[0];
          const e = s.exercises[i];
          const place = (n: number) => (e2: { nativeEvent: { layout: { y: number } } }) => { ys.current[n] = e2.nativeEvent.layout.y; };
          // A superset: rounds in one table.
          if (g.length > 1) {
            const rounds = supersetRounds(s, g);
            const allDone = g.every((j) => complete(s.exercises[j]));
            const isOpen = focus === i || (open != null && g.includes(open));
            const L = unitLetters[e.ss as string];
            const title = g.map((j) => s.exercises[j].name).join(' + ');
            if (!isOpen) {
              return (
                <Pressable key={e.ss} onLayout={place(i)} accessibilityRole="button" accessibilityLabel={`Superset ${title}`} onPress={() => setOpen(i)} style={{ minHeight: 56, borderRadius: 12, backgroundColor: allDone ? color.surface : 'transparent', borderWidth: allDone ? 0 : 1, borderColor: color.line, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <T size={16} weight="semibold">{`Superset: ${title}`}</T>
                    <T size={13} tint={color.text2}>{`${rounds} rounds`}</T>
                  </View>
                  {allDone ? <T size={20} weight="bold" tint={color.yellow}>✓</T> : null}
                </Pressable>
              );
            }
            return (
              <View key={e.ss} onLayout={place(i)} style={{ backgroundColor: color.surface, borderRadius: 16, padding: 12, gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <T size={17} weight="bold" style={{ fontFamily: font.display, lineHeight: 24 }}>{`Superset: ${title}`}</T>
                    <T size={13} tint={color.text2}>{`${rounds} rounds · rest ${mmss(restFor(api.w, s.exercises[g[g.length - 1]].name, s.exercises[g[g.length - 1]].dose))} after ${L}${g.length}`}</T>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel="Superset menu" onPress={() => setSheet({ k: 'menu', i })} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
                    <T size={22} weight="bold" tint={color.text2}>⋯</T>
                  </Pressable>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <T size={12} weight="bold" tint={color.text2} style={{ width: 30, textAlign: 'center' }}>RND</T>
                  {g.map((j, n) => <T key={j} size={12} weight="bold" tint={color.text2} style={{ flex: 1, textAlign: 'center', letterSpacing: 0.4 }} >{`${L}${n + 1} ${s.exercises[j].name}`.toUpperCase()}</T>)}
                  <View style={{ width: 48 }} />
                </View>
                {Array.from({ length: rounds }, (_, r) => {
                  const ok = roundDone(s, g, r);
                  return (
                    <View key={r} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56 }}>
                      <T size={16} weight="bold" tint={color.text2} style={{ width: 30, textAlign: 'center' }}>{String(r + 1)}</T>
                      {g.map((j) => {
                        const x = s.exercises[j].sets[r];
                        const wt = usesWeight(s.exercises[j], false);
                        return (
                          <Pressable key={j} accessibilityRole="button" accessibilityLabel={`${s.exercises[j].name} round ${r + 1}: ${wt ? `${x.kg} kilos` : ''} ${x.reps} reps. Edit`} onPress={() => setSheet({ k: 'edit', i: j, set: r })} style={{ flex: 1, minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: ok ? '#26262B' : 'transparent', borderWidth: ok ? 0 : 1.5, borderStyle: 'dashed', borderColor: '#5A5A62' }}>
                            <T size={15} weight="bold" tint={ok ? color.text : '#B0B0B8'} style={{ fontFamily: font.display }}>{wt ? `${x.kg > 0 ? x.kg : '—'} × ${x.reps}` : `${x.reps}`}</T>
                          </Pressable>
                        );
                      })}
                      <Pressable accessibilityRole="checkbox" accessibilityLabel={`Round ${r + 1} done`} accessibilityState={{ checked: ok }} onPress={() => logRound(g, r)} style={{ width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: ok ? color.yellow : 'transparent', borderWidth: ok ? 0 : 2, borderColor: '#5A5A62' }}>
                        <T size={22} weight="bold" tint={ok ? color.ink : '#5A5A62'}>✓</T>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            );
          }
          const timed = isTimed(e.name, e.dose);
          const isOpen = focus === i;
          const firstTime = !e.target && usesWeight(e, timed) && e.sets.every((x) => x.kg === 0) && !(history[e.name]?.length);
          if (effortFor === i && e.effort == null) {
            return (
              <View key={e.name} onLayout={place(i)}>
                <EffortCard name={e.name} summary={setsText(volumeSets(doneSets(e)).length ? volumeSets(doneSets(e)) : e.sets)} first={api.w.prs[e.name] == null} onPick={(v: Effort) => { save(setEffort(s, i, v)); setEffortFor(null); }} onSkip={() => setEffortFor(null)} onHelp={() => setSheet({ k: 'effortHelp' })} />
              </View>
            );
          }
          if (!isOpen) {
            const anyTick = e.sets.some((x) => x.ok);
            return (
              <Pressable key={e.name} onLayout={place(i)} accessibilityRole="button" accessibilityLabel={`${e.name}. ${complete(e) ? 'Done' : e.dose}. Open`} onPress={() => setOpen(i)} style={{ minHeight: 56, borderRadius: 12, backgroundColor: complete(e) ? color.surface : 'transparent', borderWidth: complete(e) ? 0 : 1, borderColor: color.line, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <T size={16} weight="semibold" tint={complete(e) ? color.text : color.text}>{e.name}</T>
                  <T size={13} tint={color.text2}>{anyTick ? setsText(volumeSets(doneSets(e)).length ? volumeSets(doneSets(e)) : doneSets(e)) : `${e.planned ? e.dose : 'Extra'}${e.target ? ` · ${Math.max(...e.target.kgs)} kg` : ''}`}</T>
                </View>
                {complete(e) ? <T size={20} weight="bold" tint={color.yellow}>✓</T> : null}
              </Pressable>
            );
          }
          return (
            <View key={e.name} onLayout={place(i)} style={{ backgroundColor: color.surface, borderRadius: 16, padding: 12, gap: 6 }}>
              {headerRow(i)}
              {e.target && !e.sets.some((x) => x.ok) ? <T size={13} tint={color.yellow}>{e.target.why}</T> : null}
              {firstTime ? <T size={14} tint="#F3E7A0" style={{ lineHeight: 20 }}>Pick a weight you could lift about 12 times with good form. Starting light is fine. After set 1, the other sets copy it.</T> : null}
              {setRows(i)}
              <Pressable accessibilityRole="button" onPress={() => save(addSet(s, i))} style={{ minHeight: 48, justifyContent: 'center' }}>
                <T size={15} weight="bold" tint={color.yellow}>+ Add set</T>
              </Pressable>
              {!e.sets.some((x) => x.ok) && e.sets.length > 1 ? <T size={12} tint={color.text2}>Tap a set number to mark a warm-up or drop set. The app also spots them for you.</T> : null}
            </View>
          );
        })}

        {circuitItems(s).length ? (() => {
          const items = circuitItems(s);
          const total = circuitRounds(s);
          const allDone = items.every((x) => x.e.done);
          const rounds = allDone ? total : Math.min(total, s.rounds ?? 0);
          return (
            <View style={{ backgroundColor: color.surface, borderRadius: 16, padding: 12, gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View>
                  <T size={18} weight="bold" style={{ fontFamily: font.display, lineHeight: 24 }}>Core circuit</T>
                  <T size={13} tint={color.text2}>{allDone ? `${total} of ${total} rounds done` : `Round ${rounds + 1} of ${total} · no rest between moves`}</T>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {Array.from({ length: total }, (_, r) => <View key={r} style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: r < rounds ? color.yellow : '#3A3A3A', ...(r === rounds && !allDone ? { borderWidth: 2, borderColor: color.yellow, backgroundColor: 'transparent' } : {}) }} />)}
                </View>
              </View>
              {items.map(({ e }) => {
                const timed = isTimed(e.name, e.dose);
                const amount = e.sets[0]?.reps ?? 10;
                const on = allDone || ticked.includes(e.name);
                return (
                  <View key={e.name} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, borderRadius: 12, backgroundColor: '#0F0F11', paddingLeft: 12, paddingRight: 4, gap: 8 }}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`How to do ${e.name}`} onPress={() => onExercise?.(e.name)} style={{ flex: 1, minHeight: 48, justifyContent: 'center' }}>
                      <T size={16} weight="semibold">{e.name}</T>
                      <T size={13} tint={color.text2}>{timed ? `${amount} seconds` : `${amount} reps`}</T>
                    </Pressable>
                    {timed && !allDone ? (
                      <Pressable accessibilityRole="button" accessibilityLabel={`Start ${amount} second timer for ${e.name}`} onPress={() => startTimer({ exercise: e.name, set: rounds, seconds: amount, rest: false })} style={{ height: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 2, borderColor: color.yellow, alignItems: 'center', justifyContent: 'center' }}>
                        <T size={14} weight="bold" tint={color.yellow}>Timer</T>
                      </Pressable>
                    ) : null}
                    <Pressable accessibilityRole="checkbox" accessibilityLabel={`${e.name} done this round`} accessibilityState={{ checked: on }} disabled={allDone} onPress={() => setTicked(on ? ticked.filter((n) => n !== e.name) : [...ticked, e.name])} style={{ width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? color.yellow : 'transparent', borderWidth: on ? 0 : 2, borderColor: '#5A5A62' }}>
                      <T size={22} weight="bold" tint={on ? color.ink : '#5A5A62'}>✓</T>
                    </Pressable>
                  </View>
                );
              })}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {!allDone ? <View style={{ flex: 1 }}><Button label={`Finish round ${rounds + 1}`} height={48} bg="#26262B" fg={color.text} onPress={() => { save(finishRound(s)); setTicked([]); }} /></View> : null}
                {rounds > 0 || allDone ? <Pressable accessibilityRole="button" onPress={() => { save(undoRound(allDone ? { ...s, rounds: total } : s)); setTicked([]); }} style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1.5, borderColor: '#5A5A62', alignItems: 'center', justifyContent: 'center' }}><T size={15} weight="bold" tint={color.text2}>Undo round</T></Pressable> : null}
              </View>
            </View>
          );
        })() : null}

        <LinkButton label="+ Add an exercise" onPress={() => setSheet({ k: 'add' })} tint={color.yellow} />
        {finished ? <Button label="Save changes" disabled={done === 0} onPress={finishNow} /> : null}
      </ScrollView>

      {barOn && dock ? (
        <Dock timer={timer} now={now} label={dock.label} big={dock.big} button={dock.button} next={overRest ? timer?.next : undefined} onEdit={dock.onEdit} onMain={mainAction}
          onAdjust={adjust} onSkip={stopTimer} onRestSheet={() => focus >= 0 && setSheet({ k: 'rest', i: focus })}
          sip={nudge && water ? { text: `${nudge.ago} min since a drink`, label: `+${gymSip(water.w)} ml`, onDrink: () => water.drink(gymSip(water.w)) } : null} />
      ) : null}
      {renderSheets()}
    </View>
  );

  function renderSheets() {
    if (!sheet) return null;
    const close = () => setSheet(null);
    const ex = (i: number) => s.exercises[i];
    switch (sheet.k) {
      case 'edit': {
        const e = ex(sheet.i);
        if (!e) return null;
        const timed = isTimed(e.name, e.dose);
        return <EditSheet e={e} k={sheet.set} weight={usesWeight(e, timed)} timed={timed} lastText={lastText(history[e.name]?.[0]?.sets, sheet.set)} plates={api.w.plates} onPlates={(c) => api.change((x) => ({ ...x, plates: c }))} onEdit={(v) => save(editSet(s, sheet.i, sheet.set, v))} onLog={() => logSet(sheet.i, sheet.set)} onClose={close} />;
      }
      case 'kind': {
        const e = ex(sheet.i);
        if (!e) return null;
        return <KindSheet kind={kindsOf(e.sets)[sheet.set]} manual={!!e.sets[sheet.set]?.type} onPick={(t) => save(setKind(s, sheet.i, sheet.set, t))} onClose={close} />;
      }
      case 'muscles': {
        const e = ex(sheet.i);
        if (!e) return null;
        return <ExerciseSheet name={e.name} pr={prs[e.name]} target={e.target} onGuide={onExercise ? () => onExercise(e.name) : undefined} onClose={close} />;
      }
      case 'menu': {
        const e = ex(sheet.i);
        if (!e) return null;
        return (
          <ExerciseMenu e={e} w={api.w} date={date} planned={e.planned} hasNext={!!s.exercises[sheet.i + 1] && !s.exercises[sheet.i + 1].circuit && !e.circuit} linked={!!e.ss}
            onReplace={!finished && !e.circuit ? () => setSheet({ k: 'replace', i: sheet.i }) : undefined} onGuide={onExercise ? () => onExercise(e.name) : undefined}
            onWarmup={usesWeight(e, isTimed(e.name, e.dose)) && !hasWarmups(e) && warmupPlan(workingTop(e)).length ? () => save(addWarmups(s, sheet.i)) : undefined} onNote={(t) => save(setNote(s, sheet.i, t))} onAddSet={() => save(addSet(s, sheet.i))} onRemoveSet={() => save(removeSet(s, sheet.i))} onDropSet={() => save(addDropSet(s, sheet.i))}
            onSuperset={() => save(linkSuperset(s, sheet.i))} onUnlink={() => save(unlinkSuperset(s, sheet.i))} onRemove={() => save(removeExtra(s, sheet.i))} onClose={close} />
        );
      }
      case 'replace': {
        const e = ex(sheet.i);
        if (!e) return null;
        return <ReplaceSheet name={e.name} equipment={equipment ?? 'gym'} avoid={avoid ?? []} skip={s.exercises.map((x) => x.name)} onPick={(n) => { save(swapExercise(s, sheet.i, n, api.w)); setOpen(sheet.i); }} onClose={close} />;
      }
      case 'rest': {
        const e = ex(sheet.i);
        if (!e) return null;
        return <RestSheet name={e.name} current={restFor(api.w, e.name, e.dose)} defaultSec={api.w.restDefault ?? null} onPick={(sec) => api.change((x) => ({ ...x, rest: { ...(x.rest ?? {}), [e.name]: sec } }))} onDefault={(sec) => api.change((x) => { const { restDefault: _r, ...rest } = x; return sec == null ? rest : { ...rest, restDefault: sec }; })} onClose={close} />;
      }
      case 'wmenu':
        return (
          <WorkoutMenu
            onClose={close} onAdd={() => setSheet({ k: 'add' })} onAll={s.exercises.some((e) => !e.done) ? () => save(markAllDone(s)) : undefined}
            water={water} now={now} s={s} onBefore={(kg) => saveWithBody(setBody(s, 'before', kg))}
          />
        );
      case 'add':
        return <AddSheet mine={Object.keys(prs)} skip={s.exercises.map((x) => x.name)} onAdd={(n) => save(addExtra(s, n, prs))} onClose={close} />;
      case 'effort': {
        return null;
      }
      case 'effortHelp':
        return <EffortHelp onClose={close} />;
    }
  }
}

function Sheet2Effort({ s, i, onPick, onClose }: { s: Session; i: number; onPick: (v: Effort) => void; onClose: () => void }) {
  const e = s.exercises[i];
  if (!e) return null;
  return (
    <WorkoutEffortSheet name={e.name} onPick={onPick} onClose={onClose} />
  );
}

import { Sheet } from './workoutParts';
import { EFFORTS } from './workoutCore';

function WorkoutEffortSheet({ name, onPick, onClose }: { name: string; onPick: (v: Effort) => void; onClose: () => void }) {
  return (
    <Sheet title={`${name}: how hard was the last set?`} onClose={onClose}>
      <T size={15} tint={color.text2}>How many more reps could you have done?</T>
      {EFFORTS.map((f) => <MenuRow key={f.v} label={`${f.big} more · ${f.small}`} onPress={() => onPick(f.v)} />)}
    </Sheet>
  );
}

function WorkoutMenu({ onClose, onAdd, onAll, water, now, s, onBefore }: { onClose: () => void; onAdd: () => void; onAll?: () => void; water?: WaterApi; now: number; s: Session; onBefore: (kg: number) => void }) {
  return (
    <Sheet title="Workout" onClose={onClose}>
      <MenuRow label="Add an exercise" note="Search our list" onPress={() => { onClose(); onAdd(); }} />
      {onAll ? <MenuRow label="I did all of it" note="Tick every exercise as done" onPress={() => { onAll(); onClose(); }} /> : null}
      {water ? <WaterStrip water={water} now={now} /> : null}
      {water ? <BodyBefore s={s} last={water.w.weightKg ?? null} onChange={onBefore} /> : null}
    </Sheet>
  );
}

export { sweatLoss };
