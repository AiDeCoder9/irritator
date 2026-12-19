import { perRound, splitCircuit } from './circuitCore';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Pressable, ScrollView, Text, View } from 'react-native';

import { weekInfo } from './bbCore';
import { endEasyNow, startEasyNow } from './planEngine';
import { ABS_LABEL, applyTrouble, groupOf, type Group, PRIORITY_CHOICES, STYLE_LABEL, type Style, weekOf, AVOID_LABEL, type AbsMode, type Avoid, defaultInput, type Equipment, EQUIPMENT_LABEL, type Experience, EXPERIENCE_LABEL, FLEX_LABEL, type FlexMode, FOCUS_CHOICES, FOCUS_LABEL, type Focus, keepTune, loadPlan, makePlan, noTune, type PlanGoal, type PlanInput, savePlan, scheduleOf, SPLIT_LABEL, type SplitStyle, type Plan as PlanType, type Saved, type Trouble, undoTune } from './plan';
import type { State } from './store';
import { REST_DAY, restingHrHint } from './restDay';
import { color, font } from './theme';
import { Button, Chip, T, topInset } from './ui';
import { Pill, Sheet } from './workoutParts';
import { DAY_NAMES } from './phase';
import { targetFor, weeklySets } from './setBudget';
import { planAnswersFor } from './targetCore';
import { isStretch } from './stretchTag';
import { CheckinCard, TargetCard, TargetScreen } from './targetScreens';
import { checkinDue, checkinFor } from './checkinCore';

const GOAL_LABEL: Record<PlanGoal, string> = { lose: 'Lose fat', maintain: 'Stay the same', build: 'Build muscle' };
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MINUTES = [30, 45, 60, 90, 120, 150, 180];
const fmt = (m: number) => (m >= 90 ? `${m / 60 === Math.round(m / 60) ? m / 60 : (m / 60).toFixed(1)} h` : `${m}`);

function Option({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 52, borderRadius: 16, paddingHorizontal: 18, backgroundColor: on ? color.yellow : color.surface2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, transform: [{ scale: pressed ? 0.98 : 1 }] })}
    >
      <Text style={{ flex: 1, fontFamily: font.semibold, fontSize: 16, color: on ? color.ink : color.text }}>{label}</Text>
      <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.ink }}>{on ? '✓' : ''}</Text>
    </Pressable>
  );
}


/** A switch that slides its knob with one strong ease-out. Used for Push harder. */
function Slide({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  const x = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(x, { toValue: on ? 1 : 0, duration: 180, easing: Easing.bezier(0.23, 1, 0.32, 1), useNativeDriver: true }).start();
  }, [on, x]);
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={onPress} style={({ pressed }) => ({ width: 56, height: 48, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
      <View style={{ width: 52, height: 30, borderRadius: 15, backgroundColor: on ? color.yellow : '#3A3A41', justifyContent: 'center' }}>
        <Animated.View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: on ? color.ink : color.text, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [3, 25] }) }] }} />
      </View>
    </Pressable>
  );
}

/** Push harder: muscles still under their weekly range once the plan is built, worst first. */
function pushGaps(plan: PlanType, style: Style): { name: string; have: number; want: number }[] {
  const w = weeklySets(plan, groupOf);
  const out: { name: string; have: number; want: number }[] = [];
  for (const [g, name] of PRIORITY_CHOICES) {
    if (g === 'abs' || g === 'forearms') continue;
    const have = Math.round(w[g]?.direct ?? 0);
    const want = targetFor(g, style, true).floor;
    if (have < want) out.push({ name, have, want });
  }
  return out.sort((a, b) => b.want - b.have - (a.want - a.have)).slice(0, 3);
}

export type PlanContext = { goal: PlanGoal; minor: boolean; heart: boolean; hideWeight: boolean; scheduled: number };

/** Questions, then the plan. Answers are saved so the plan can be rebuilt and shown on Today. */
export function usePlan() {
  const [saved, setSaved] = useState<Saved>(() => loadPlan());
  const change = (fn: (s: Saved) => Saved) => {
    setSaved((cur) => {
      const next = fn(cur);
      savePlan(next);
      return next;
    });
  };
  return { saved, change };
}
export type PlanApi = ReturnType<typeof usePlan>;


/** A pressable that gives a small press response. Used for every row and pill on these screens. */
function Row({ title, sub, onPress, right = '›', accent, on }: { title: string; sub?: string; onPress: () => void; right?: string; accent?: boolean; on?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sub ? `${title}. ${sub}` : title}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 56, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: color.surface, borderWidth: on ? 2 : 0, borderColor: color.yellow, flexDirection: 'row', alignItems: 'center', gap: 12, transform: [{ scale: pressed ? 0.97 : 1 }] })}
    >
      <View style={{ flex: 1 }}>
        <T size={16} weight="semibold" tint={accent ? color.yellow : color.text}>{title}</T>
        {sub ? <T size={13} tint={color.text2}>{sub}</T> : null}
      </View>
      <T size={20} tint={on ? color.yellow : color.text2}>{right}</T>
    </Pressable>
  );
}

function Label({ children }: { children: string }) {
  return <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9, textTransform: 'uppercase' }}>{children}</T>;
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Label>{label}</Label>
      {children}
    </View>
  );
}

function Bar({ n, total, filled }: { n: number; total: number; filled: number }) {
  return (
    <View accessible accessibilityLabel={`Step ${n} of ${total}`} style={{ flex: 1, flexDirection: 'row', gap: 4 }}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i < filled ? color.yellow : color.line }} />
      ))}
    </View>
  );
}

function TopBar({ onBack, title, action }: { onBack: () => void; title?: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={{ paddingTop: topInset, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <T size={28} tint={color.text2}>‹</T>
      </Pressable>
      <T size={18} weight="bold" style={{ fontFamily: font.display }}>{title ?? ''}</T>
      {action ? (
        <Pressable accessibilityRole="button" onPress={action.onPress} style={({ pressed }) => ({ height: 44, paddingHorizontal: 18, borderRadius: 22, borderWidth: 1.5, borderColor: '#4a4a50', alignItems: 'center', justifyContent: 'center', marginRight: 8, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
          <T size={14} weight="semibold">{action.label}</T>
        </Pressable>
      ) : (
        <View style={{ width: 48 }} />
      )}
    </View>
  );
}

const STEP_TITLE = ['Your week', 'Your goal', 'You and your gym', 'Check and make'];
const STEP_SUB = ['Pick the days you can train. I fit the plan around them.', 'This decides sets, reps and rest.', 'So every exercise suits you.', 'Tap Edit to change anything.'];

export function TrainSetupScreen({ api, ctx, onBack, onDone }: { api: PlanApi; ctx: PlanContext; onBack: () => void; onDone: () => void }) {
  const prev = api.saved?.input;
  const [step, setStep] = useState(api.saved ? 3 : 0);
  const [experience, setExperience] = useState<Experience>(prev?.experience ?? 'new');
  const [trainDays, setTrainDays] = useState<number[]>(prev?.trainDays ?? defaultDays(ctx.scheduled));
  const [equipment, setEquipment] = useState<Equipment>(prev?.equipment ?? 'gym');
  const [minutes, setMinutes] = useState<number>(prev?.minutes ?? 45);
  const [split, setSplit] = useState<SplitStyle>(prev?.split ?? 'auto');
  const [abs, setAbs] = useState<AbsMode>(prev?.abs ?? 'off');
  const [flex, setFlex] = useState<FlexMode>(prev?.flex ?? 'finisher');
  const [small, setSmall] = useState<boolean>(prev?.small ?? false);
  const [avoid, setAvoid] = useState<Avoid[]>(prev?.avoid ?? []);
  const [style, setStyle] = useState<Style | undefined>(prev?.style);
  const [priority, setPriority] = useState<Group[]>(prev?.priority ?? []);
  const togglePri = (g: Group) => setPriority((x) => (x.includes(g) ? x.filter((y) => y !== g) : x.length >= 2 ? [x[1], g] : [...x, g]));
  const toggle = (a: Avoid) => setAvoid((x) => (x.includes(a) ? x.filter((y) => y !== a) : [...x, a]));
  const toggleDay = (d: number) => setTrainDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]));
  const effStyle: Style = style ?? (ctx.goal === 'build' ? 'size' : 'fitness');
  const make = () => {
    if (!trainDays.length) return;
    const input: PlanInput = { ...defaultInput, ...prev, goal: ctx.goal, experience, trainDays, equipment, minutes, split, abs, flex, small, avoid, style, priority, minor: ctx.minor, heart: ctx.heart, hideWeight: ctx.hideWeight };
    api.change((cur) => {
      // Keep the tuning you already have: easy-week state, undone changes and days the engine moved that still apply.
      const tune = keepTune(cur?.tune, input);
      return { input, tune, plan: makePlan(input, tune), madeAt: Date.now(), appliedAt: cur?.appliedAt ?? null };
    });
    onDone();
  };
  const next = () => (step < 3 ? setStep(step + 1) : make());
  const back = () => (step > 0 && !(api.saved && step === 3) ? setStep(step - 1) : onBack());
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => (back(), true));
    return () => sub.remove();
  });
  const blocked = step === 0 && !trainDays.length;
  const priLabel = priority.map((g) => PRIORITY_CHOICES.find(([x]) => x === g)?.[1]).filter(Boolean).join(', ');
  const sum = (k: string, v: string, to: number) => (
    <View key={k} style={{ minHeight: 60, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderColor: color.line }}>
      <View style={{ flex: 1 }}>
        <T size={12} tint={color.text2}>{k}</T>
        <T size={15} weight="semibold">{v}</T>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${k}`} onPress={() => setStep(to)} style={{ minHeight: 48, minWidth: 48, alignItems: 'flex-end', justifyContent: 'center' }}>
        <T size={14} weight="semibold" tint={color.yellow}>Edit</T>
      </Pressable>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <View style={{ paddingTop: topInset, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <T size={28} tint={color.text2}>‹</T>
        </Pressable>
        <Bar n={step + 1} total={4} filled={step + 1} />
        <View style={{ width: 16 }} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, gap: 22 }}>
        <View style={{ gap: 4 }}>
          <T size={13} tint={color.text2}>{`Step ${step + 1} of 4`}</T>
          <T size={28} weight="bold" style={{ fontFamily: font.display }}>{STEP_TITLE[step]}</T>
          <T size={14} tint={color.text2}>{STEP_SUB[step]}</T>
        </View>

        {step === 0 ? (
          <>
            <Group label="Days">
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {ORDER.map((d) => (
                  <Chip key={d} label={LETTERS[d]} a11y={DAY_NAMES[d]} on={trainDays.includes(d)} onPress={() => toggleDay(d)} />
                ))}
              </View>
              <T size={13} tint={trainDays.length ? color.text2 : color.yellow}>{trainDays.length ? `${trainDays.length} ${trainDays.length === 1 ? 'day' : 'days'} a week` : 'Pick at least one day.'}</T>
              {experience === 'new' && trainDays.length > 5 ? <T size={13} tint={color.yellow}>That is a lot for someone new. Keep some sessions light.</T> : null}
            </Group>
            <Group label="Time per workout">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {MINUTES.map((m) => (
                  <Pill key={m} label={m >= 90 ? fmt(m) : `${m} min`} a11y={`${m} minutes`} on={minutes === m} onPress={() => setMinutes(m)} />
                ))}
              </View>
              {minutes > 90 ? <T size={13} tint={color.text2}>Long sessions get more exercises for every muscle.</T> : null}
            </Group>
            <Group label="How to split">
              {(Object.keys(SPLIT_LABEL) as SplitStyle[]).map((k) => (
                <Option key={k} label={SPLIT_LABEL[k]} on={split === k} onPress={() => setSplit(k)} />
              ))}
              <T size={13} tint={color.text2}>You can still change any single day on the plan.</T>
            </Group>
          </>
        ) : null}

        {step === 1 ? (
          <>
            {ctx.hideWeight ? null : <T size={13} tint={color.text2}>{`Your goal is ${GOAL_LABEL[ctx.goal].toLowerCase()}. Change it in Daily targets and the plan follows.`}</T>}
            <Group label="What is the training for?">
              {(Object.keys(STYLE_LABEL) as Style[]).map((k) => (
                <Option key={k} label={STYLE_LABEL[k]} on={effStyle === k} onPress={() => setStyle(k)} />
              ))}
            </Group>
            <Group label="Bring up (pick up to 2)">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {PRIORITY_CHOICES.map(([g, label]) => (
                  <Pill key={g} label={label} a11y={label} on={priority.includes(g)} onPress={() => togglePri(g)} />
                ))}
              </View>
            </Group>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Group label="Experience">
              {(Object.keys(EXPERIENCE_LABEL) as Experience[]).map((e) => (
                <Option key={e} label={EXPERIENCE_LABEL[e]} on={experience === e} onPress={() => setExperience(e)} />
              ))}
            </Group>
            <Group label="Equipment">
              {(Object.keys(EQUIPMENT_LABEL) as Equipment[]).map((e) => (
                <Option key={e} label={EQUIPMENT_LABEL[e]} on={equipment === e} onPress={() => setEquipment(e)} />
              ))}
            </Group>
            <Group label="Go easy on (pick any)">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {(Object.keys(AVOID_LABEL) as Avoid[]).map((a) => (
                  <Pill key={a} label={AVOID_LABEL[a]} on={avoid.includes(a)} onPress={() => toggle(a)} />
                ))}
              </View>
            </Group>
            <Group label="Abs">
              {(Object.keys(ABS_LABEL) as AbsMode[]).map((k) => (
                <Option key={k} label={ABS_LABEL[k]} on={abs === k} onPress={() => setAbs(k)} />
              ))}
            </Group>
            <Group label="Flexibility and mobility">
              {(Object.keys(FLEX_LABEL) as FlexMode[]).map((k) => (
                <Option key={k} label={FLEX_LABEL[k]} on={flex === k} onPress={() => setFlex(k)} />
              ))}
            </Group>
            <Group label="Small muscles">
              <Option label="Train forearms, calves, traps and rear shoulders" on={small} onPress={() => setSmall((v) => !v)} />
            </Group>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <View style={{ borderRadius: 18, backgroundColor: color.surface, overflow: 'hidden' }}>
              {sum('Week', `${trainDays.map((d) => DAY_NAMES[d].slice(0, 3)).join(', ') || 'No days yet'} · ${minutes >= 90 ? fmt(minutes) : `${minutes} min`}`, 0)}
              {sum('Goal', `${STYLE_LABEL[effStyle]}${priLabel ? ` · bring up ${priLabel.toLowerCase()}` : ''}`, 1)}
              {sum('Split', SPLIT_LABEL[split], 0)}
              {sum('You', `${EXPERIENCE_LABEL[experience]} · ${EQUIPMENT_LABEL[equipment]}`, 2)}
              {sum('Go easy on', avoid.length ? avoid.map((a) => AVOID_LABEL[a]).join(', ') : 'Nothing', 2)}
            </View>
            <T size={13} tint={color.text2}>{api.saved ? 'Your plan will refresh. Your log stays as it is.' : 'You can change any of this later.'}</T>
          </>
        ) : null}
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, borderTopWidth: 1, borderColor: color.line, backgroundColor: color.black }}>
        <Button label={step < 3 ? 'Next' : api.saved ? 'Update my plan' : 'Make my plan'} onPress={next} disabled={blocked} />
      </View>
    </View>
  );
}

function defaultDays(scheduled: number): number[] {
  const n = Math.max(2, Math.min(6, scheduled || 3));
  return ({ 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] } as Record<number, number[]>)[n];
}

const TROUBLES: { id: Trouble; label: string }[] = [
  { id: 'time', label: 'I do not have the time' },
  { id: 'tired', label: 'I am tired or sore' },
  { id: 'bored', label: 'I am bored of these exercises' },
  { id: 'hurts', label: 'Something hurts' },
  { id: 'easy', label: 'It is too easy' },
];

type SheetKind = null | 'adjust' | 'changes' | 'pickday' | 'focus' | 'trouble' | 'hurt';

function RestDayCard() {
  return (
    <View style={{ borderRadius: 18, backgroundColor: color.surface, padding: 16, gap: 12 }}>
      {REST_DAY.map((r) => (
        <View key={r.title} style={{ gap: 2 }}>
          <T size={15} weight="bold">{r.title}</T>
          <T size={14} tint={color.text2}>{r.detail}</T>
        </View>
      ))}
    </View>
  );
}

export function TrainScreen({ onWods, onCombat, onRuns, onLifts, onSport, loggedToday = false, api, s, onApply, onBack, onEdit, onLog, onExercise, weightKg = null, sex = null, onGoal, weightLog = [], waist = [], nightHr }: { onWods?: () => void; onCombat?: () => void; onRuns?: () => void; onLifts?: () => void; onSport?: () => void; /** Today's workout is already finished. */ loggedToday?: boolean; nightHr?: Record<string, number>; weightLog?: { t: number; kg: number }[]; waist?: { date: string; v: number }[]; onGoal?: (g: PlanGoal, only?: PlanGoal) => PlanGoal | null; weightKg?: number | null; sex?: 'male' | 'female' | null; api: PlanApi; s: State; onApply: (p: Partial<State>) => void; onBack: () => void; onEdit: () => void; onLog: () => void; onExercise?: (name: string) => void }) {
  const hrHint = nightHr ? restingHrHint(nightHr, Date.now()) : null;
  const saved = api.saved;
  const [page, setPage] = useState<number | null>(null);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [target, setTarget] = useState<number>(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [about, setAbout] = useState(false);
  const [showTarget, setShowTarget] = useState(false);
  useEffect(() => {
    if (page == null) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => (setPage(null), true));
    return () => sub.remove();
  }, [page]);
  if (!saved) return null;
  const { plan, input, tune } = saved;
  const sched = scheduleOf(plan);
  const same = s.days.every((d, i) => d === sched.days[i]) && s.kinds.every((k, i) => !s.days[i] || k === sched.kinds[i]);
  const today = new Date().getDay();
  const last = tune.log[tune.log.length - 1];
  const changes = plan.changes ?? [];
  const nChanges = changes.length + (last ? 1 : 0);
  const easyDue = !!plan.block?.due && tune.declinedWeek !== weekOf(Date.now());
  const close = () => setSheet(null);

  /** Saves new answers or tuning, rebuilds, and keeps the alarm schedule in step if the plan was already the schedule. */
  const commit = (nextInput: PlanInput, nextTune: typeof tune) => {
    const nextPlan = makePlan(nextInput, nextTune);
    api.change((cur) => (cur ? { ...cur, input: nextInput, tune: nextTune, plan: nextPlan } : cur));
    if (saved.appliedAt) {
      const n = scheduleOf(nextPlan);
      onApply({ days: n.days, kinds: n.kinds });
    }
  };
  const apply = () => {
    onApply({ days: sched.days, kinds: sched.kinds });
    api.change((cur) => (cur ? { ...cur, appliedAt: Date.now() } : cur));
  };
  const trouble1 = (why: Trouble, joint?: Avoid) => {
    const r = applyTrouble(input, tune, why, joint);
    commit(r.input, r.tune);
    setMsg(r.text);
    close();
  };
  const setDay = (d: number, f: Focus | null) => {
    const days = input.trainDays.filter((x) => x !== d);
    const overrides = { ...input.overrides };
    delete overrides[d];
    if (f == null) commit({ ...input, overrides }, tune);
    else if (f === 'rest') commit({ ...input, trainDays: days, overrides }, tune);
    else commit({ ...input, overrides: { ...overrides, [d]: f } }, tune);
    close();
  };

  const sheets = (
    <>
      {sheet === 'adjust' ? (
        <Sheet title="Adjust your plan" onClose={close}>
          <Row title="Change a day" sub="Swap the focus or make it a rest day" onPress={() => setSheet('pickday')} />
          <View style={{ borderRadius: 16, backgroundColor: color.surface, padding: 16, gap: 10 }}>
            <T size={16} weight="semibold">How does it feel?</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Pill label="Too much" on={tune.feedback === 'much'} onPress={() => trouble1('tired')} />
              <Pill label="Just right" on={tune.feedback === 'right'} onPress={() => { commit(input, { ...tune, feedback: 'right' }); setMsg('Good. I will keep it as it is.'); close(); }} />
              <Pill label="Too easy" on={tune.feedback === 'easy'} onPress={() => trouble1('easy')} />
            </View>
          </View>
          <Row title="Something is not working" sub="Time, soreness, boredom or pain" onPress={() => setSheet('trouble')} />
          <Row title="Change my answers" sub="Days, goal, equipment" onPress={() => { close(); onEdit(); }} />
        </Sheet>
      ) : null}
      {sheet === 'pickday' ? (
        <Sheet title="Which day?" onClose={close}>
          {ORDER.map((d) => (
            <Row key={d} title={DAY_NAMES[d]} sub={plan.days[d].title} onPress={() => { setTarget(d); setSheet('focus'); }} />
          ))}
        </Sheet>
      ) : null}
      {sheet === 'focus' ? (
        <Sheet title={`${DAY_NAMES[target]}: what should it be?`} onClose={close}>
          {FOCUS_CHOICES.map((f) => (
            <Option key={f} label={FOCUS_LABEL[f]} on={f === 'rest' ? plan.days[target].kind === 'rest' : input.overrides[target] === f} onPress={() => setDay(target, f)} />
          ))}
          {input.overrides[target] ? <Row title="Back to the automatic plan" onPress={() => setDay(target, null)} accent right="" /> : null}
        </Sheet>
      ) : null}
      {sheet === 'trouble' ? (
        <Sheet title="What is not working?" onClose={close}>
          {TROUBLES.map((t) => (
            <Option key={t.id} label={t.label} on={false} onPress={() => (t.id === 'hurts' ? setSheet('hurt') : trouble1(t.id))} />
          ))}
        </Sheet>
      ) : null}
      {sheet === 'hurt' ? (
        <Sheet title="Where does it hurt?" onClose={close}>
          {(Object.keys(AVOID_LABEL) as Avoid[]).map((a) => (
            <Option key={a} label={AVOID_LABEL[a]} on={input.avoid.includes(a)} onPress={() => trouble1('hurts', a)} />
          ))}
        </Sheet>
      ) : null}
      {sheet === 'changes' ? (
        <Sheet title="What changed this week" onClose={close}>
          {last ? (
            <View style={{ borderRadius: 14, backgroundColor: color.surface, padding: 14, paddingLeft: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <T size={15} weight="semibold" style={{ flex: 1 }}>{last.text}</T>
              <Pressable accessibilityRole="button" accessibilityLabel="Undo" onPress={() => { commit(input, undoTune(tune)); close(); }} style={{ minHeight: 48, minWidth: 56, alignItems: 'center', justifyContent: 'center' }}>
                <T size={14} weight="bold" tint={color.yellow}>Undo</T>
              </Pressable>
            </View>
          ) : null}
          {changes.map((c) => (
            <View key={c.key} style={{ borderRadius: 14, backgroundColor: color.surface, padding: 14, paddingLeft: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <T size={15} weight="semibold" style={{ flex: 1 }}>{c.text}</T>
              <Pressable accessibilityRole="button" accessibilityLabel={`Undo: ${c.text}`} onPress={() => commit(input, { ...tune, dismissed: [...(tune.dismissed ?? []), c.key].slice(-40) })} style={{ minHeight: 48, minWidth: 56, alignItems: 'center', justifyContent: 'center' }}>
                <T size={14} weight="bold" tint={color.yellow}>Undo</T>
              </Pressable>
            </View>
          ))}
          {!nChanges ? <T size={14} tint={color.text2}>Nothing changed. The plan is as you set it.</T> : null}
        </Sheet>
      ) : null}
    </>
  );

  if (showTarget) {
    const blockedPace = input.minor || input.hideWeight;
    return (
      <TargetScreen
        current={input.target ?? null}
        weightKg={weightKg}
        sex={sex}
        level={input.experience}
        blocked={blockedPace}
        onBack={() => setShowTarget(false)}
        onClear={() => {
          const back = input.target?.foodBefore;
          // Only put the calorie goal back if nobody has changed it since the target set it.
          const reverted = back ? onGoal?.(back, input.goal) : null;
          commit({ ...input, target: null }, tune);
          setShowTarget(false);
          setMsg(`Target removed. Your plan stays as it is.${reverted ? ' Your calorie goal is back to what it was before.' : ''}`);
        }}
        onSave={(t, c) => {
          const a = planAnswersFor(c);
          const prev = onGoal?.(a.goal) ?? null;
          const before = input.target?.foodBefore ?? prev ?? undefined;
          commit({ ...input, target: before ? { ...t, foodBefore: before } : t, goal: a.goal, style: a.style, priority: a.priority }, tune);
          setShowTarget(false);
          setMsg(`Target saved: ${c.name}. The plan now follows it.${prev ? ' Your calorie goal now matches.' : ''}`);
        }}
      />
    );
  }

  // Day page
  if (page != null) {
    const day = plan.days[page];
    const parts = splitCircuit(day.lines);
    return (
      <View style={{ flex: 1, backgroundColor: color.black }}>
        <TopBar onBack={() => setPage(null)} title={`${DAY_NAMES[page]} · ${day.title}`} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, gap: 8 }}>
          <T size={13} tint={color.text2} style={{ paddingBottom: 4 }}>{day.kind === 'rest' ? 'Rest day. Walk, stretch, sleep well.' : `${day.lines.length} items · about ${day.minutes} min`}</T>
          {day.kind === 'rest' ? <RestDayCard /> : null}
          {parts.main.map((l, i) => (
            <Pressable key={i} accessibilityRole={onExercise ? 'button' : undefined} accessibilityLabel={onExercise ? `How to do ${l.name}` : l.name} disabled={!onExercise} onPress={() => onExercise?.(l.name)} style={({ pressed }) => ({ minHeight: 60, borderRadius: 14, backgroundColor: color.surface, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
              <View style={{ flex: 1 }}>
                <T size={16} weight="semibold">{l.name}</T>
                {isStretch(l.name) ? <T size={12} weight="bold" tint={color.yellow}>Stretch</T> : null}
              </View>
              <T size={15} weight="bold" tint={color.yellow}>{l.dose}</T>
            </Pressable>
          ))}
          {parts.core.length ? (
            <View style={{ borderRadius: 14, backgroundColor: color.surface, padding: 16, gap: 6 }}>
              <T size={14} weight="bold" tint={color.yellow}>{`Core circuit · ${parts.rounds} rounds`}</T>
              {parts.core.map((l, i) => (
                <View key={i} style={{ minHeight: 36, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <T size={15} weight="semibold" style={{ flex: 1 }}>{l.name}</T>
                  <T size={15} weight="bold" tint={color.yellow}>{perRound(l.dose)}</T>
                </View>
              ))}
            </View>
          ) : null}
        </ScrollView>
        <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, borderTopWidth: 1, borderColor: color.line, gap: 6 }}>
          <Button label="Change this day" bg={color.surface2} fg={color.text} height={52} onPress={() => { setTarget(page); setSheet('focus'); }} />
          <T size={12} tint={color.text2} style={{ textAlign: 'center' }}>Swap the focus or make it a rest day</T>
        </View>
        {sheets}
      </View>
    );
  }

  const td = plan.days[today];
  const tparts = splitCircuit(td.lines);
  const block = plan.block;
  const pushStyle: Style = input.style ?? (input.goal === 'build' ? 'size' : 'fitness');
  const canPush = !input.heart && !input.minor && !input.hideWeight && input.experience !== 'new' && pushStyle !== 'fitness' && plan.sessions > 0;
  const checkin = !input.heart && !input.minor && !input.hideWeight && checkinDue(input.target ?? null, Date.now()) ? checkinFor(input.target!, weightLog, waist, Date.now()) : null;
  const gaps = input.push && canPush ? pushGaps(plan, pushStyle) : [];
  const nextSession = ORDER.map((_, i) => ORDER[(ORDER.indexOf(today) + 1 + i) % 7]).find((d) => plan.days[d].kind !== 'rest');
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <TopBar onBack={onBack} title="Training plan" action={{ label: 'Adjust', onPress: () => setSheet('adjust') }} />
      <ScrollView contentContainerStyle={{ paddingTop: 12, paddingBottom: 32, gap: 14 }}>
        {!input.heart ? <TargetCard target={input.target ?? null} weightKg={weightKg} sex={sex} blocked={input.minor || input.hideWeight} level={input.experience} pushOn={!!input.push} onPress={() => setShowTarget(true)} /> : null}
        {checkin && input.target ? (
          <CheckinCard
            c={checkin}
            canPush={canPush && !input.push}
            onMove={() => commit({ ...input, target: { ...input.target!, date: checkin.newDate, checkedAt: Date.now() } }, tune)}
            onKeep={() => commit({ ...input, target: { ...input.target!, checkedAt: Date.now() } }, tune)}
            onPush={() => commit({ ...input, push: true, target: { ...input.target!, checkedAt: Date.now() } }, tune)}
            onChange={() => setShowTarget(true)}
          />
        ) : null}
        {block ? (
          <View style={{ paddingHorizontal: 16, gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T size={13} tint={color.text2}><T size={13} weight="semibold">{`Week ${block.week} of 4`}</T>{block.deload ? ' · Easy' : ' · Build'}</T>
              <T size={13} tint={color.text2}>{block.due ? 'Easy week' : 'Easy week comes after'}</T>
            </View>
            <Bar n={block.week} total={4} filled={block.week} />
            {input.sport?.id === 'bodybuilding' ? <T size={13} weight="semibold" tint={color.yellow}>{weekInfo(block.week, block.deload).label}</T> : null}
          </View>
        ) : null}
        {onSport ? (
          <Pressable accessibilityRole="button" accessibilityLabel={input.sport ? 'Change your sport' : 'Train for a sport'} onPress={onSport} style={({ pressed }) => ({ marginHorizontal: 16, minHeight: 52, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: color.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            <View style={{ flex: 1 }}>
              <T size={15} weight="bold">{input.sport?.id === 'bodybuilding' ? 'Sport: Bodybuilding' : input.sport?.id === 'powerlifting' ? 'Sport: Powerlifting' : input.sport?.id === 'running' ? 'Sport: Running' : input.sport?.id === 'combat' ? 'Sport: Combat sports' : input.sport?.id === 'crossfit' ? 'Sport: CrossFit-style' : 'Train for a sport'}</T>
              <T size={13} tint={color.text2}>{input.sport ? 'Change or turn off' : 'Bodybuilding and powerlifting now, more soon'}</T>
            </View>
            <T size={20} tint={color.text2}>›</T>
          </Pressable>
        ) : null}
        {onWods && input.sport?.id === 'crossfit' ? (
          <Pressable accessibilityRole="button" accessibilityLabel="My WODs" onPress={onWods} style={({ pressed }) => ({ marginHorizontal: 16, minHeight: 52, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: color.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            <View style={{ flex: 1 }}>
              <T size={15} weight="bold">My WODs</T>
              <T size={13} tint={color.text2}>Log workouts, benchmarks, history</T>
            </View>
            <T size={20} tint={color.text2}>›</T>
          </Pressable>
        ) : null}
        {onCombat && input.sport?.id === 'combat' ? (
          <Pressable accessibilityRole="button" accessibilityLabel="My training" onPress={onCombat} style={({ pressed }) => ({ marginHorizontal: 16, minHeight: 52, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: color.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            <View style={{ flex: 1 }}>
              <T size={15} weight="bold">My training</T>
              <T size={13} tint={color.text2}>Log sessions, mat time, belts</T>
            </View>
            <T size={20} tint={color.text2}>›</T>
          </Pressable>
        ) : null}
        {onRuns && input.sport?.id === 'running' ? (
          <Pressable accessibilityRole="button" accessibilityLabel="My runs" onPress={onRuns} style={({ pressed }) => ({ marginHorizontal: 16, minHeight: 52, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: color.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            <View style={{ flex: 1 }}>
              <T size={15} weight="bold">My runs</T>
              <T size={13} tint={color.text2}>Log runs, weekly distance, shoes</T>
            </View>
            <T size={20} tint={color.text2}>›</T>
          </Pressable>
        ) : null}
        {onLifts && input.sport?.id === 'powerlifting' ? (
          <Pressable accessibilityRole="button" accessibilityLabel="My lifts" onPress={onLifts} style={({ pressed }) => ({ marginHorizontal: 16, minHeight: 52, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: color.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            <View style={{ flex: 1 }}>
              <T size={15} weight="bold">My lifts</T>
              <T size={13} tint={color.text2}>Estimated maxes and your total</T>
            </View>
            <T size={20} tint={color.text2}>›</T>
          </Pressable>
        ) : null}

        <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 16 }}>
          {ORDER.map((d) => {
            const k = plan.days[d].kind;
            const f = plan.days[d].focus;
            const isToday = d === today;
            const rest = k === 'rest';
            return (
              <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${DAY_NAMES[d]}: ${plan.days[d].title}`} onPress={() => setPage(d)} style={({ pressed }) => ({ flex: 1, height: 68, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: isToday ? color.yellow : color.surface, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
                <T size={15} weight="bold" tint={isToday ? color.ink : rest ? '#6e6e76' : color.text}>{LETTERS[d]}</T>
                <T size={11} weight="semibold" tint={isToday ? color.ink : rest ? '#6e6e76' : color.text2}>{rest ? 'Off' : f === 'run' ? 'Run' : f === 'mobility' ? 'Flex' : 'Gym'}</T>
              </Pressable>
            );
          })}
        </View>

        {easyDue ? (
          <View style={{ marginHorizontal: 16, borderRadius: 18, backgroundColor: color.surface, borderWidth: 1.5, borderColor: color.yellow, padding: 16, gap: 10 }}>
            <View style={{ gap: 2 }}>
              <T size={15} weight="bold" tint={color.yellow}>{block?.deload ? 'Easy week is on' : 'Take an easy week?'}</T>
              <T size={13} tint={color.text2}>{block?.deload ? 'Same exercises, about 40% fewer sets.' : 'You have trained hard for 3 weeks. About 40% fewer sets for 7 days help you come back stronger.'}</T>
            </View>
            {block?.deload ? (
              <Button label="Back to full sets" bg={color.surface2} fg={color.text} height={48} onPress={() => { commit(input, { ...tune, easyWeek: null, declinedWeek: weekOf(Date.now()) }); setMsg('Back to full sets.'); }} />
            ) : (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}><Button label="Start easy week" height={48} onPress={() => commit(input, { ...tune, easyWeek: weekOf(Date.now()), declinedWeek: null })} /></View>
                <View style={{ flex: 1 }}><Button label="Keep full sets" bg={color.surface2} fg={color.text} height={48} onPress={() => commit(input, { ...tune, declinedWeek: weekOf(Date.now()) })} /></View>
              </View>
            )}
          </View>
        ) : null}

        {!easyDue && plan.sessions > 0 ? (
          <View style={{ marginHorizontal: 16, borderRadius: 18, backgroundColor: color.surface, padding: 16, gap: 8 }}>
            <T size={15} weight="bold">{tune.deloadWeek === weekOf(Date.now()) ? 'Easy week is on' : 'Feeling beat up?'}</T>
            <T size={13} tint={color.text2}>{tune.deloadWeek === weekOf(Date.now()) ? 'Same exercises, about 40% fewer sets. Your next block of four weeks starts next week.' : 'Sore joints, bad sleep or a rough week? Take an easy week now: about 40% fewer sets for 7 days. Your block of four weeks starts again after it.'}</T>
            {hrHint && tune.deloadWeek !== weekOf(Date.now()) ? <T size={13} weight="semibold" tint={color.yellow}>{hrHint.text}</T> : null}
            {tune.deloadWeek === weekOf(Date.now()) ? (
              <Button label="Back to full sets" bg={color.surface2} fg={color.text} height={48} onPress={() => { commit(input, endEasyNow(tune)); setMsg('Back to full sets.'); }} />
            ) : (
              <Button label="Take an easy week now" bg={color.surface2} fg={color.text} height={48} onPress={() => { commit(input, startEasyNow(tune, Date.now())); setMsg('Easy week is on. About 40% fewer sets until next week.'); }} />
            )}
          </View>
        ) : null}

        {canPush ? (
          <View style={{ marginHorizontal: 16, borderRadius: 18, backgroundColor: color.surface, padding: 16, paddingRight: 8, gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T size={16} weight="bold">Push harder</T>
                <T size={13} tint={color.text2}>{input.push ? 'One more set on your main lifts and more for muscles that are behind. Same days.' : 'Adds sets so you can reach a faster date. Off keeps the normal plan.'}</T>
              </View>
              <Slide on={!!input.push} label="Push harder" onPress={() => { commit({ ...input, push: !input.push }, tune); setMsg(input.push ? 'Push harder is off. Back to the normal plan.' : 'Push harder is on. Sessions run about 5 minutes longer.'); }} />
            </View>
            {input.push && block?.deload ? <T size={13} tint={color.text2}>Paused during the easy week. It comes back after.</T> : null}
            {input.push && !block?.deload && gaps.length ? <T size={13} tint={color.text2} style={{ paddingRight: 8 }}>{`Most your days and session length fit: ${gaps.map((g) => `${g.name.toLowerCase()} ${g.have} of ${g.want}`).join(', ')} sets a week. A longer session or one more day gets closer.`}</T> : null}
          </View>
        ) : null}

        <Pressable accessibilityRole="button" accessibilityLabel={td.kind === 'rest' ? 'Today is a rest day' : `Today, ${td.title}`} disabled={td.kind === 'rest'} onPress={() => setPage(today)} style={{ marginHorizontal: 16, borderRadius: 22, backgroundColor: color.surface, padding: 16, gap: 6 }}>
          <Label>{`Today · ${DAY_NAMES[today]}`}</Label>
          <View style={{ gap: 2 }}>
            <T size={28} weight="bold" style={{ fontFamily: font.display }}>{td.title}</T>
            {td.kind === 'rest' ? null : <T size={13} tint={color.text2}>{`${td.lines.length} items · ${td.minutes} min`}</T>}
          </View>
          {td.kind === 'rest' ? (
            <T size={14} tint={color.text2}>{nextSession != null ? `Rest and recover. Next: ${DAY_NAMES[nextSession]}, ${plan.days[nextSession].title}.` : 'Rest and recover.'}</T>
          ) : (
            <View>
              {tparts.main.slice(0, 3).map((l, i) => (
                <View key={i} style={{ minHeight: 36, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <T size={15} weight="semibold" style={{ flex: 1 }}>{l.name}</T>
                  <T size={14} weight="bold" tint={color.yellow}>{l.dose}</T>
                </View>
              ))}
              {td.lines.length > 3 ? <T size={13} tint={color.text2} style={{ minHeight: 28 }}>{`+ ${td.lines.length - 3} more`}</T> : null}
            </View>
          )}
          {td.kind === 'rest' ? null : loggedToday ? (
            <Button label="Workout done. View it" bg={color.surface2} fg={color.text} onPress={onLog} />
          ) : (
            <Button label="Start today's workout" onPress={onLog} />
          )}
        </Pressable>

        {msg ? (
          <View style={{ marginHorizontal: 16, borderRadius: 14, backgroundColor: color.surface, padding: 14 }}>
            <T size={14}>{msg}</T>
          </View>
        ) : null}

        {nChanges ? <View style={{ paddingHorizontal: 16 }}><Row title={`${nChanges} small ${nChanges === 1 ? 'change' : 'changes'} this week`} onPress={() => setSheet('changes')} right="Review ›" accent /></View> : null}

        <View style={{ paddingHorizontal: 16, gap: 8 }}>
          <Label>The rest of the week</Label>
          {ORDER.filter((d) => d !== today).map((d) => (
            <Row key={d} title={`${DAY_NAMES[d].slice(0, 3)} · ${plan.days[d].title}`} sub={plan.days[d].kind === 'rest' ? undefined : `${plan.days[d].lines.length} items · ${plan.days[d].minutes} min`} onPress={() => setPage(d)} />
          ))}
        </View>

        <View style={{ paddingHorizontal: 16, gap: 8 }}>
          {same ? <T size={14} weight="semibold" tint={color.ok}>✓ This is your alarm schedule.</T> : <Button label="Use this as my schedule" bg={color.surface2} fg={color.text} height={52} onPress={apply} />}
          {plan.why.length + plan.notes.length ? <Row title="About this plan" sub={about ? undefined : 'Why it looks like this'} right={about ? '⌃' : '⌄'} onPress={() => setAbout((v) => !v)} /> : null}
          {about ? (
            <View style={{ borderRadius: 16, backgroundColor: color.surface, paddingHorizontal: 16 }}>
              {[...plan.why, ...plan.notes].map((w, i) => (
                <View key={i} style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: color.line }}>
                  <T size={14} tint={i < plan.why.length ? color.text : color.text2}>{w}</T>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
      {sheets}
    </View>
  );
}
