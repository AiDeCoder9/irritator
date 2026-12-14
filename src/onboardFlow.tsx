import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { uniqueGymLabel } from './gymCore';
import { newId } from './id';
import { Mark } from './brandMark';
import { type Goal, GOAL_LABEL, type Food } from './foodCore';
import { HEALTH_FLAGS, type HealthFlag, safetyOf } from './goalCore';
import { currentPlace, ensureLocationPermission, findAddress } from './gym';
import {
  alarmShift,
  type Answers,
  answerDefaults,
  canSkip,
  clampStep,
  daysNote,
  type Doing,
  makeOnboardPlan,
  safeCard,
  MINUTE_CHOICES,
  minuteLabel,
  nextStep,
  planInputFor,
  scheduleFor,
  STEP,
  STEPS,
  WEEK,
} from './onboardCore';
import { time12 } from './phase';
import type { PlanApi } from './planScreens';
import { EXPERIENCE_LABEL, type Experience, noTune } from './plan';
import type { State } from './store';
import { cardsFor, cardById } from './targetCore';
import { HelpRow, LookGrid, LookHelp } from './targetScreens';
import { color, font } from './theme';
import { useTimePicker } from './timePicker';
import { FadeIn, T, topInset } from './ui';
import { setWeight, type Water } from './waterCore';

type FoodApi = { f: Food; change: (fn: (f: Food) => Food) => void };
type WaterApi = { w: Water; change: (fn: (w: Water) => Water) => void };

type Props = {
  s: State;
  onChange: (p: Partial<State>) => void;
  food: FoodApi;
  water: WaterApi;
  plan: PlanApi;
  onPermissions: () => Promise<string[]>;
  onBattery: () => void;
  onFinish: () => void;
  onStarter: () => void;
};

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

const ICONS: Record<string, string[]> = {
  gym: ['M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10'],
  run: ['M13 9l-3 4 3 2 1 5M10 13l-4 1M13 9l4 2 2-1'],
  both: ['M3 12h4l2-5 4 10 2-5h6'],
  down: ['M4 6l6 6 4-4 6 6', 'M20 10v4h-4'],
  same: ['M5 9h14M5 15h14'],
  up: ['M4 18l6-6 4 4 6-6', 'M20 14v-4h-4'],
};
function Ico({ name, tint }: { name: string; tint: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={tint} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {name === 'run' ? <Circle cx={14} cy={5} r={2} /> : null}
      {ICONS[name].map((d) => (
        <Path key={d} d={d} />
      ))}
    </Svg>
  );
}

function Choice({ label, sub, on, onPress, icon }: { label: string; sub?: string; on: boolean; onPress: () => void; icon?: string }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 56, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: on ? color.yellow : color.surface2, flexDirection: 'row', alignItems: 'center', gap: 12, transform: [{ scale: pressed ? 0.98 : 1 }] })}
    >
      {icon ? (
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: on ? color.yellowDeep : color.line, alignItems: 'center', justifyContent: 'center' }}>
          <Ico name={icon} tint={on ? color.ink : color.yellow} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: font.semibold, fontSize: 16, color: on ? color.ink : color.text }}>{label}</Text>
        {sub ? <Text style={{ fontFamily: font.body, fontSize: 13, color: on ? color.inkSoft : color.text2 }}>{sub}</Text> : null}
      </View>
      <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.ink }}>{on ? '✓' : ''}</Text>
    </Pressable>
  );
}

function Pill({ label, on, onPress, a11y, grow }: { label: string; on: boolean; onPress: () => void; a11y?: string; grow?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => ({ minWidth: 44, height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: on ? color.yellow : color.surface2, alignItems: 'center', justifyContent: 'center', flex: grow ? 1 : undefined, transform: [{ scale: pressed ? 0.97 : 1 }] })}
    >
      <Text style={{ fontFamily: font.bold, fontSize: 15, color: on ? color.ink : color.text }}>{label}</Text>
    </Pressable>
  );
}

function Square({ label, glyph, onPress }: { label: string; glyph: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 14, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <Text style={{ fontFamily: font.bold, fontSize: 22, color: color.text }}>{glyph}</Text>
    </Pressable>
  );
}

function Box({ children, gap = 12 }: { children: React.ReactNode; gap?: number }) {
  return <View style={{ backgroundColor: color.surface, borderRadius: 28, padding: 18, gap }}>{children}</View>;
}

const Label = ({ children }: { children: string }) => (
  <Text style={{ fontFamily: font.semibold, fontSize: 14, color: color.text2 }}>{children}</Text>
);

function Head({ title, sub, size = 28 }: { title: string; sub?: string; size?: number }) {
  return (
    <View style={{ gap: 8 }}>
      <Text accessibilityRole="header" style={{ fontFamily: font.display, fontSize: size, lineHeight: size * 1.08, color: color.text, letterSpacing: -0.5 }}>
        {title}
      </Text>
      {sub ? <T size={size > 30 ? 16 : 15} tint={color.text2}>{sub}</T> : null}
    </View>
  );
}

function Counter({ label, value, onLess, onMore }: { label: string; value: string; onLess: () => void; onMore: () => void }) {
  return (
    <View style={{ flex: 1, backgroundColor: color.surface, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center', gap: 8 }}>
      <T size={13} weight="semibold" tint={color.text2}>{label}</T>
      <Text style={{ fontFamily: font.display, fontSize: 22, color: color.text }}>{value}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Square label={`Less ${label}`} glyph="−" onPress={onLess} />
        <Square label={`More ${label}`} glyph="+" onPress={onMore} />
      </View>
    </View>
  );
}

/** First-run setup: eight short steps, one decision each. Replaces the old three-step setup. */
export function OnboardFlow({ s, onChange, food, water, plan, onPermissions, onBattery, onFinish, onStarter }: Props) {
  const [step, setStep] = useState(0);
  const tg = food.f.targets;
  const [a, setA] = useState<Answers>({
    ...answerDefaults,
    goal: tg.goal,
    sex: tg.sex,
    card: null,
    age: tg.age ?? 27,
    trainDays: s.days.every(Boolean) ? answerDefaults.trainDays : WEEK.filter((d) => s.days[d.n]).map((d) => d.n),
  });
  const [lookSet, setLookSet] = useState<'m' | 'w'>(tg.sex === 'female' ? 'w' : 'm');
  const [help, setHelp] = useState(false);
  const [sugg, setSugg] = useState<string | null>(null);
  const [kg, setKg] = useState(water.w.weightKg ?? 72);
  const [cm, setCm] = useState(tg.heightCm ?? 174);
  const [age, setAge] = useState(tg.age ?? 27);
  const [health, setHealth] = useState<HealthFlag[]>(tg.health);
  const [travel, setTravel] = useState(20);
  const [saved, setSaved] = useState<string | null>(s.gyms[0]?.label ?? null);
  // The gym this setup made (or the first one already saved). Saving again replaces it instead of adding another.
  const [madeId, setMadeId] = useState<string | null>(s.gyms[0]?.id ?? null);
  const [typing, setTyping] = useState(false);
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [perm, setPerm] = useState({ notif: false, loc: false, battery: false });
  const tp = useTimePicker();

  useEffect(() => {
    Location.getForegroundPermissionsAsync()
      .then((p) => p.status === 'granted' && setPerm((x) => ({ ...x, loc: true })))
      .catch(() => {});
  }, []);

  const doing = a.doing;
  const set = (p: Partial<Answers>) => setA((x) => ({ ...x, ...p }));
  const hideWeight = safetyOf(health).hideWeight;
  const answers: Answers = { ...a, age, heart: health.includes('heart'), hideWeight };
  const plannedNow = plan.saved ? plan.saved.plan : makeOnboardPlan(answers);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await fn();
    } catch (e) {
      setProblem(msg(e));
    } finally {
      setBusy(false);
    }
  };

  /** What each step saves when you leave it forward. A skipped step saves nothing and keeps today's default. */
  const commit = (from: number) => {
    if (from === STEP.doing) {
      if (doing === 'run') onChange({ kinds: s.kinds.map(() => 'run') as State['kinds'] });
    }
    if (from === STEP.goal) {
      food.change((x) => ({ ...x, targets: { ...x.targets, goal: safeCard(answers)?.goal ?? a.goal, sex: a.sex ?? null, age, heightCm: cm } }));
      water.change((x) => setWeight(x, kg));
    }
    if (from === STEP.health) {
      const ed = health.includes('ed');
      food.change((x) => ({ ...x, fast: ed ? { ...x.fast, enabled: false } : x.fast, targets: { ...x.targets, health, healthAsked: true, goalKg: ed ? null : x.targets.goalKg, goal: ed && x.targets.goal === 'lose' ? 'maintain' : x.targets.goal } }));
    }
    if (from === STEP.days) makePlanNow();
  };

  const makePlanNow = () => {
    if (!a.trainDays.length) return;
    const input = planInputFor(answers);
    const built = makeOnboardPlan(answers);
    plan.change((cur) => ({ input, tune: noTune, plan: built, madeAt: Date.now(), appliedAt: cur?.appliedAt ?? null }));
  };

  const applySchedule = () => {
    const p = plan.saved?.plan ?? makeOnboardPlan(answers);
    const sc = scheduleFor(answers, p);
    onChange({ days: sc.days, kinds: sc.kinds });
    plan.change((cur) => (cur ? { ...cur, appliedAt: Date.now() } : cur));
  };

  const go = (dir: 1 | -1, forward = true) => {
    if (dir === 1 && forward) commit(step);
    if (dir === 1 && step === STEP.plan && forward) applySchedule();
    setStep(nextStep(step, dir, doing));
  };
  const skip = () => {
    // A skipped step keeps today's default. A skipped days step still needs a plan so Today has one.
    if (step === STEP.days && !plan.saved) makePlanNow();
    setStep(nextStep(step, 1, doing));
  };

  const addGym = (label: string, lat: number, lng: number) => {
    const id = madeId && s.gyms.some((g) => g.id === madeId) ? madeId : newId('g');
    const gym = { id, label: label === 'My gym' ? uniqueGymLabel(s.gyms.filter((g) => g.id !== id)) : label, lat, lng, travelMin: travel };
    onChange({ gyms: s.gyms.some((g) => g.id === id) ? s.gyms.map((g) => (g.id === id ? gym : g)) : [...s.gyms, gym], activeGymId: s.activeGymId ?? id });
    setMadeId(id);
    setSaved(gym.label);
    setTyping(false);
  };
  const here = () =>
    run(async () => {
      const p = await currentPlace();
      addGym('My gym', p.lat, p.lng);
    });
  const byAddress = () =>
    run(async () => {
      if (!address.trim()) throw new Error('Type an address first.');
      const p = await findAddress(address.trim());
      addGym(address.trim(), p.lat, p.lng);
    });

  const alarmText = time12(s.alarmHour, s.alarmMinute);
  const shift = (d: number) => {
    const t = alarmShift(s.alarmHour, s.alarmMinute, d);
    onChange({ alarmHour: t.h, alarmMinute: t.m });
  };
  const toggleDay = (n: number) => set({ trainDays: a.trainDays.includes(n) ? a.trainDays.filter((x) => x !== n) : [...a.trainDays, n] });
  const toggleHealth = (id: HealthFlag) => setHealth((h) => (h.includes(id) ? h.filter((x) => x !== id) : [...h, id]));

  const nextLabel = ['Next', 'Next', 'Next', 'Make my plan', 'Use this as my schedule', 'Next', 'Next', 'Turn alarm on'][step];
  const blocked = (step === STEP.days && !a.trainDays.length) || (step === STEP.gym && !saved) || busy;
  const onNext = () => (step === STEP.done ? onFinish() : go(1));
  const goalName = hideWeight ? null : GOAL_LABEL[a.goal as Goal];

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 28, gap: 18, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {Array.from({ length: STEPS }, (_, i) => (
              <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i <= step ? color.yellow : color.line }} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            {step > 0 ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => go(-1, false)} style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: font.bold, fontSize: 22, color: color.text }}>‹</Text>
              </Pressable>
            ) : (
              <View style={{ width: 44, height: 44 }} />
            )}
            <T size={13} weight="semibold" tint={color.text2}>{`Step ${step + 1} of ${STEPS}`}</T>
            {canSkip(step) ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Skip this step" onPress={skip} style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 6, alignItems: 'flex-end', justifyContent: 'center' }}>
                <Text style={{ fontFamily: font.semibold, fontSize: 15, color: color.text2 }}>Skip</Text>
              </Pressable>
            ) : (
              <View style={{ width: 44 }} />
            )}
          </View>
        </View>

        <FadeIn key={step} fill={false}>
          <View style={{ gap: 18 }}>
            {step === STEP.doing ? (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
                  <Mark size={26} />
                  <Text style={{ fontFamily: font.display, fontSize: 15, letterSpacing: 0.6, color: color.yellow }}>IRRITATOR</Text>
                </View>
                <Head size={36} title="What do you do?" sub="We will build your week around it. Change any answer later." />
                <View style={{ gap: 10 }}>
                  {([['gym', 'Gym', 'Weights, machines, classes'], ['run', 'Run', 'Outdoors or treadmill'], ['both', 'Both', 'Pick the kind for each day']] as [Doing, string, string][]).map(([id, l, sub]) => (
                    <Choice key={id} label={l} sub={sub} icon={id} on={doing === id} onPress={() => set({ doing: id })} />
                  ))}
                </View>
                <Pressable accessibilityRole="button" onPress={onStarter} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <Text style={{ fontFamily: font.semibold, fontSize: 15, color: color.yellow }}>I do not work out yet. Start small instead.</Text>
                </Pressable>
              </>
            ) : null}

            {step === STEP.goal ? (
              <>
                <Head title="What look do you want?" sub="Pick the closest. This sets your calories, protein and training plan." />
                <HelpRow title={sugg ? 'Change my answers' : 'Not sure? Help me choose'} sub={sugg ? 'Based on your last answers' : 'Three quick questions'} onPress={() => setHelp(true)} />
                {help ? <LookHelp set={lookSet} noLoss={age < 18} onClose={() => setHelp(false)} onPick={(c) => { setLookSet(c.set); set({ card: c.id, goal: c.goal }); setSugg(c.id); setHelp(false); }} /> : null}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {([['m', 'Men'], ['w', 'Women']] as const).map(([k, l]) => (
                    <Pill key={k} label={l} grow on={lookSet === k} onPress={() => setLookSet(k)} />
                  ))}
                </View>
                <LookGrid cards={cardsFor(lookSet).filter((c) => !(c.direction === 'loss' && age < 18))} id={a.card ?? null} suggested={sugg} onPick={(c) => set({ card: c.id, goal: c.goal })} />
                {a.card ? <T size={13} tint={color.text2}>{cardById(a.card)?.hint ?? ''}</T> : <T size={13} tint={color.text2}>You can skip this. We will build a balanced plan. Set a target later on the Training plan screen.</T>}
                <Label>About you</Label>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Counter label="Weight" value={`${kg} kg`} onLess={() => setKg(clampStep(kg, 30, 250, -1))} onMore={() => setKg(clampStep(kg, 30, 250, 1))} />
                  <Counter label="Height" value={`${cm} cm`} onLess={() => setCm(clampStep(cm, 120, 230, -1))} onMore={() => setCm(clampStep(cm, 120, 230, 1))} />
                  <Counter label="Age" value={`${age} yrs`} onLess={() => setAge(clampStep(age, 13, 90, -1))} onMore={() => setAge(clampStep(age, 13, 90, 1))} />
                </View>
                <View style={{ gap: 8 }}>
                  <T size={13} weight="semibold" tint={color.text2}>Sex, optional</T>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {([['male', 'Male'], ['female', 'Female'], [null, 'Prefer not to say']] as const).map(([k, l]) => (
                      <Pill key={l} label={l} on={(a.sex ?? null) === k} onPress={() => { set({ sex: k }); if (k) setLookSet(k === 'male' ? 'm' : 'w'); }} />
                    ))}
                  </View>
                  <T size={13} tint={color.text2}>Used only so calorie and pace estimates fit you. Skip it and we use the middle of both. Stays on this phone.</T>
                </View>
                <T size={13} tint={color.text2}>This is your starting point for Daily targets. You can change it any time in Goals.</T>
              </>
            ) : null}

            {step === STEP.health ? (
              <>
                <Head title="Anything we should know?" sub="Pick any that apply. The app then shows only numbers that are safe for you." />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {HEALTH_FLAGS.map((h) => (
                    <Pill key={h.id} label={h.label} on={health.includes(h.id)} onPress={() => toggleHealth(h.id)} />
                  ))}
                </View>
                <Choice label="None of these" on={health.length === 0} onPress={() => setHealth([])} />
                <Box>
                  <T size={14} tint={color.text2}>
                    {health.includes('heart')
                      ? 'Training starts easy and the plan asks you to check with your doctor first. Answers stay on this phone.'
                      : 'Answers stay on this phone. With an eating disorder, weight, food and BMI are hidden everywhere.'}
                  </T>
                </Box>
              </>
            ) : null}

            {step === STEP.days ? (
              <>
                <Head title="Which days do you train?" sub="The rest are your rest days. Saturday off? Just leave it unticked." />
                <Box>
                  <Label>Training days</Label>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {WEEK.map((d) => (
                      <Pill key={d.n} label={d.letter} a11y={d.name} grow on={a.trainDays.includes(d.n)} onPress={() => toggleDay(d.n)} />
                    ))}
                  </View>
                  <T size={13} tint={color.text2}>{daysNote(a.trainDays)}</T>
                </Box>
                <Box>
                  <Label>Minutes per session</Label>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {MINUTE_CHOICES.map((m) => (
                      <Pill key={m} label={minuteLabel(m)} a11y={`${m} minutes`} on={a.minutes === m} onPress={() => set({ minutes: m })} />
                    ))}
                  </View>
                </Box>
                <Box>
                  <Label>How much have you trained?</Label>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {(Object.keys(EXPERIENCE_LABEL) as Experience[]).map((e) => (
                      <Pill key={e} grow label={e === 'new' ? 'New' : e === 'some' ? 'Some' : 'Experienced'} a11y={EXPERIENCE_LABEL[e]} on={a.experience === e} onPress={() => set({ experience: e })} />
                    ))}
                  </View>
                </Box>
                <T size={13} tint={color.text2}>Split, abs, flexibility and small muscles come next, on the plan. All optional.</T>
              </>
            ) : null}

            {step === STEP.plan ? (
              <>
                <View style={{ backgroundColor: color.yellow, borderRadius: 28, padding: 20, gap: 8 }}>
                  <T size={14} weight="bold" tint={color.inkSoft}>Your week</T>
                  <T size={22} weight="bold" tint={color.ink}>{plannedNow.headline}</T>
                  <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                    {WEEK.map((d) => {
                      const day = plannedNow.days[d.n];
                      const rest = day.kind === 'rest';
                      return (
                        <View key={d.n} accessible accessibilityLabel={`${d.name}: ${day.title}`} style={{ flex: 1, height: 50, borderRadius: 14, backgroundColor: rest ? color.yellowDeep : color.ink, alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={{ fontFamily: font.bold, fontSize: 13, color: rest ? color.inkSoft : color.yellow }}>{d.letter}</Text>
                          <Text style={{ fontFamily: font.semibold, fontSize: 10, color: rest ? color.inkSoft : color.yellow }}>{rest ? 'Off' : day.focus === 'run' ? 'Run' : 'Gym'}</Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
                <Box>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Alarm time ${alarmText}. Tap to change.`} onPress={() => tp.open(s.alarmHour, s.alarmMinute, (h, m) => onChange({ alarmHour: h, alarmMinute: m }))} style={{ flex: 1 }}>
                      <T size={14} weight="semibold" tint={color.text2}>Alarm on training days</T>
                      <Text style={{ fontFamily: font.display, fontSize: 36, color: color.text }}>{alarmText}</Text>
                    </Pressable>
                    <View style={{ gap: 8 }}>
                      <Square label="Later" glyph="+" onPress={() => shift(15)} />
                      <Square label="Earlier" glyph="−" onPress={() => shift(-15)} />
                    </View>
                  </View>
                  <T size={14} tint={color.text2}>Rest days stay silent.</T>
                </Box>
                <T size={13} tint={color.text2}>Not a medical plan. Stop if anything hurts. See every exercise on the plan screen after setup.</T>
              </>
            ) : null}

            {step === STEP.gym ? (
              <>
                <Head title="Where do you train?" sub="The app checks you are there before the day counts." />
                <View style={{ gap: 10 }}>
                  <Pressable accessibilityRole="button" disabled={busy} onPress={here} style={({ pressed }) => ({ height: 56, borderRadius: 999, backgroundColor: color.yellow, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.55 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                    <Text style={{ fontFamily: font.display, fontSize: 17, color: color.ink }}>Use my current location</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={() => setTyping((v) => !v)} style={({ pressed }) => ({ height: 56, borderRadius: 999, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                    <Text style={{ fontFamily: font.bold, fontSize: 16, color: color.text }}>Type an address</Text>
                  </Pressable>
                </View>
                {typing ? (
                  <Box>
                    <TextInput value={address} onChangeText={setAddress} placeholder="Street, area, city" placeholderTextColor={color.text2} accessibilityLabel="Gym address" returnKeyType="search" onSubmitEditing={byAddress} style={{ minHeight: 52, borderRadius: 16, backgroundColor: color.surface2, color: color.text, fontFamily: font.body, fontSize: 16, paddingHorizontal: 16 }} />
                    <Pressable accessibilityRole="button" disabled={busy} onPress={byAddress} style={{ height: 48, borderRadius: 999, backgroundColor: color.yellow, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontFamily: font.bold, fontSize: 16, color: color.ink }}>Find and save</Text>
                    </Pressable>
                  </Box>
                ) : null}
                {saved ? <T size={16} weight="bold" tint={color.ok}>{`✓ ${saved} saved`}</T> : null}
                {problem ? <T size={15} weight="semibold">{problem}</T> : null}
                <Box>
                  <Label>Count me as there within</Label>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {[50, 100, 200].map((m) => (
                      <Pill key={m} grow label={`${m} m`} a11y={`${m} meters`} on={s.gymRadius === m} onPress={() => onChange({ gymRadius: m })} />
                    ))}
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <T size={15} weight="semibold">Travel time</T>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Square label="Less travel time" glyph="−" onPress={() => setTravel(clampStep(travel, 5, 120, -5))} />
                      <Text style={{ fontFamily: font.display, fontSize: 20, color: color.text, minWidth: 72, textAlign: 'center' }}>{`${travel} min`}</Text>
                      <Square label="More travel time" glyph="+" onPress={() => setTravel(clampStep(travel, 5, 120, 5))} />
                    </View>
                  </View>
                </Box>
                <Pressable accessibilityRole="button" onPress={() => { set({ doing: 'run' }); onChange({ kinds: s.kinds.map(() => 'run') as State['kinds'] }); setStep(STEP.allow); }} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <Text style={{ fontFamily: font.semibold, fontSize: 15, color: color.yellow }}>I only run, no gym</Text>
                </Pressable>
              </>
            ) : null}

            {step === STEP.allow ? (
              <>
                <Head title="Let the alarm work" sub="Without these Android quietly stops it. One tap each." />
                <View style={{ backgroundColor: color.surface, borderRadius: 28, paddingHorizontal: 18, paddingVertical: 4 }}>
                  {[
                    { id: 'notif', name: 'Notifications and alarms', sub: 'So it rings on time and nags you', on: perm.notif, act: () => run(async () => { const m = await onPermissions(); if (m.length) setProblem(m.join(' ')); setPerm((x) => ({ ...x, notif: m.length === 0 })); }) },
                    { id: 'loc', name: 'Location', sub: 'Only to check you are at the gym', on: perm.loc, act: () => run(async () => { await ensureLocationPermission(); setPerm((x) => ({ ...x, loc: true })); }) },
                    { id: 'battery', name: 'Battery', sub: 'Samsung: Battery, Never sleeping apps. Without it the alarm can be killed.', on: perm.battery, act: () => { onBattery(); setPerm((x) => ({ ...x, battery: true })); } },
                  ].map((p, i) => (
                    <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderColor: color.line }}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <T size={16} weight="semibold">{p.name}</T>
                        <T size={13} tint={color.text2}>{p.sub}</T>
                      </View>
                      {p.on ? (
                        <T size={15} weight="bold" tint={color.ok}>{p.id === 'battery' ? '✓ Opened' : '✓ On'}</T>
                      ) : (
                        <Pressable accessibilityRole="button" accessibilityLabel={`Allow ${p.name}`} disabled={busy} onPress={p.act} style={{ height: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: color.yellow, alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.ink }}>{p.id === 'battery' ? 'Open' : 'Allow'}</Text>
                        </Pressable>
                      )}
                    </View>
                  ))}
                </View>
                {problem ? <T size={15} weight="semibold">{problem}</T> : null}
                <T size={13} tint={color.text2}>Never locks your phone or any app. You can turn each one off in Android settings.</T>
              </>
            ) : null}

            {step === STEP.done ? (
              <>
                <View style={{ alignItems: 'center', gap: 8 }}>
                  <Svg width={110} height={110} viewBox="0 0 120 120">
                    <Path d="M40 108V24" stroke={color.text} strokeWidth={4} strokeLinecap="round" />
                    <Path d="M40 24l44 14-44 14z" fill={color.yellow} />
                    <Path d="M82 12h8v14h-8z" fill={color.water} />
                    <Path d="M100 48h8v14h-8z" fill={color.ok} />
                    <Path d="M16 40h8v14h-8z" fill={color.yellow} />
                    <Circle cx={96} cy={86} r={5} fill={color.text} />
                    <Circle cx={18} cy={84} r={5} fill={color.water} />
                  </Svg>
                  <Text accessibilityRole="header" style={{ fontFamily: font.display, fontSize: 28, color: color.text, textAlign: 'center' }}>You are set.</Text>
                  <T size={15} tint={color.text2}>Here is what the app will do.</T>
                </View>
                <View style={{ backgroundColor: color.surface, borderRadius: 28, paddingHorizontal: 18, paddingVertical: 6 }}>
                  {[
                    ['Alarm', s.days.some(Boolean) ? `${WEEK.filter((d) => s.days[d.n]).map((d) => d.name.slice(0, 3)).join(', ')} at ${alarmText}` : 'Not set'],
                    ['Plan', plannedNow.headline.replace(/^\d+ days? a week: /, '')],
                    ['Gym', doing === 'run' || !s.gyms.length ? (doing === 'run' ? 'Run only' : 'Add one in Places') : `${s.gyms[0].label}, ${s.gyms[0].travelMin} min away`],
                    ...(goalName ? [['Goal', `${goalName}, ${kg} kg`]] : []),
                  ].map(([k, v], i) => (
                    <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: color.line }}>
                      <T size={15} tint={color.text2}>{k}</T>
                      <T size={15} weight="bold" style={{ textAlign: 'right', flexShrink: 1 }}>{v}</T>
                    </View>
                  ))}
                </View>
                <T size={13} tint={color.text2}>Everything here can be changed later in Settings.</T>
              </>
            ) : null}
          </View>
        </FadeIn>

        <View style={{ flex: 1, minHeight: 8 }} />
        <Pressable accessibilityRole="button" accessibilityLabel={nextLabel} disabled={blocked} onPress={onNext} style={({ pressed }) => ({ height: 60, borderRadius: 999, backgroundColor: color.yellow, alignItems: 'center', justifyContent: 'center', opacity: blocked ? 0.55 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
          <Text style={{ fontFamily: font.display, fontSize: 18, color: color.ink }}>{nextLabel}</Text>
        </Pressable>
      </ScrollView>
      {tp.sheet}
    </View>
  );
}
