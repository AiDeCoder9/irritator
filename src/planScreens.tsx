import { perRound, splitCircuit } from './circuitCore';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Dumbbell } from './viz';
import { ABS_LABEL, applyTrouble, type Group, PRIORITY_CHOICES, STYLE_LABEL, type Style, weekOf, AVOID_LABEL, type AbsMode, type Avoid, defaultInput, type Equipment, EQUIPMENT_LABEL, type Experience, EXPERIENCE_LABEL, FLEX_LABEL, type FlexMode, FOCUS_CHOICES, FOCUS_LABEL, type Focus, loadPlan, makePlan, noTune, type PlanGoal, type PlanInput, savePlan, scheduleOf, SPLIT_LABEL, type SplitStyle, type Saved, type Trouble, undoTune } from './plan';
import type { State } from './store';
import { color, font } from './theme';
import { Button, Card, Chip, LinkButton, T, Titled, topInset } from './ui';
import { Pill } from './workoutParts';
import { DAY_NAMES } from './phase';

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

export function TrainSetupScreen({ api, ctx, onBack, onDone }: { api: PlanApi; ctx: PlanContext; onBack: () => void; onDone: () => void }) {
  const prev = api.saved?.input;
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
  const make = () => {
    if (!trainDays.length) return;
    const input: PlanInput = { ...defaultInput, ...prev, goal: ctx.goal, experience, trainDays, equipment, minutes, split, abs, flex, small, avoid, style, priority, minor: ctx.minor, heart: ctx.heart, hideWeight: ctx.hideWeight };
    api.change((cur) => ({ input, tune: noTune, plan: makePlan(input), madeAt: Date.now(), appliedAt: cur?.appliedAt ?? null }));
    onDone();
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 32, gap: 16 }}>
        <View>
          <LinkButton label="‹ Back" onPress={onBack} />
          <Titled art="dumbbell">Training plan</Titled>
        </View>
        {ctx.hideWeight ? null : (
          <Card pad={18} style={{ gap: 4 }}>
            <T size={14} weight="semibold" tint={color.text2}>Your goal</T>
            <T size={20} weight="bold">{GOAL_LABEL[ctx.goal]}</T>
            <T size={14} tint={color.text2}>Taken from Daily targets. Change it there and the plan follows.</T>
          </Card>
        )}

        <Card pad={18} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>Which days do you train? The rest are your rest days.</T>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {ORDER.map((d) => (
              <Chip key={d} label={LETTERS[d]} a11y={DAY_NAMES[d]} on={trainDays.includes(d)} onPress={() => toggleDay(d)} />
            ))}
          </View>
          {!trainDays.length ? <T size={14} tint={color.yellow}>Pick at least one day.</T> : null}
          {experience === 'new' && trainDays.length > 5 ? <T size={14} tint={color.yellow}>That is a lot for someone new. Keep some sessions light.</T> : null}
        </Card>

        <Card pad={18} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>Minutes per session</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {MINUTES.slice(0, 4).map((m) => (
              <Chip key={m} label={fmt(m)} a11y={`${m} minutes`} on={minutes === m} onPress={() => setMinutes(m)} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {MINUTES.slice(4).map((m) => (
              <Chip key={m} label={fmt(m)} a11y={`${m} minutes`} on={minutes === m} onPress={() => setMinutes(m)} />
            ))}
          </View>
          {minutes > 90 ? <T size={14} tint={color.text2}>Long sessions get more exercises for every muscle.</T> : null}
        </Card>

        <Card pad={18} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>How do you split your training?</T>
          {(Object.keys(SPLIT_LABEL) as SplitStyle[]).map((k) => (
            <Option key={k} label={SPLIT_LABEL[k]} on={split === k} onPress={() => setSplit(k)} />
          ))}
          <T size={14} tint={color.text2}>You can still change any single day on the plan.</T>
        </Card>

        <Card pad={18} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>What is the training for?</T>
          {(Object.keys(STYLE_LABEL) as Style[]).map((k) => (
            <Option key={k} label={STYLE_LABEL[k]} on={(style ?? (ctx.goal === 'build' ? 'size' : 'fitness')) === k} onPress={() => setStyle(k)} />
          ))}
        </Card>

        <Card pad={18} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>Muscles to bring up? Pick up to two.</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {PRIORITY_CHOICES.map(([g, label]) => (
              <Pill key={g} label={label} a11y={label} on={priority.includes(g)} onPress={() => togglePri(g)} />
            ))}
          </View>
        </Card>

        <Card pad={18} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>Abs</T>
          {(Object.keys(ABS_LABEL) as AbsMode[]).map((k) => (
            <Option key={k} label={ABS_LABEL[k]} on={abs === k} onPress={() => setAbs(k)} />
          ))}
        </Card>

        <Card pad={18} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>Flexibility and mobility</T>
          {(Object.keys(FLEX_LABEL) as FlexMode[]).map((k) => (
            <Option key={k} label={FLEX_LABEL[k]} on={flex === k} onPress={() => setFlex(k)} />
          ))}
        </Card>

        <Card pad={18} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>Small muscles</T>
          <Option label="Train forearms, calves, traps and rear shoulders" on={small} onPress={() => setSmall((v) => !v)} />
        </Card>

        <Card pad={18} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>How much have you trained?</T>
          {(Object.keys(EXPERIENCE_LABEL) as Experience[]).map((e) => (
            <Option key={e} label={EXPERIENCE_LABEL[e]} on={experience === e} onPress={() => setExperience(e)} />
          ))}
        </Card>

        <Card pad={18} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>What do you have?</T>
          {(Object.keys(EQUIPMENT_LABEL) as Equipment[]).map((e) => (
            <Option key={e} label={EQUIPMENT_LABEL[e]} on={equipment === e} onPress={() => setEquipment(e)} />
          ))}
        </Card>

        <Card pad={18} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>Anything to go easy on? Pick any.</T>
          {(Object.keys(AVOID_LABEL) as Avoid[]).map((a) => (
            <Option key={a} label={AVOID_LABEL[a]} on={avoid.includes(a)} onPress={() => toggle(a)} />
          ))}
        </Card>

        <Button label={api.saved ? 'Update my plan' : 'Make my plan'} onPress={make} />
      </ScrollView>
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

export function TrainScreen({ api, s, onApply, onBack, onEdit, onLog, onExercise }: { api: PlanApi; s: State; onApply: (p: Partial<State>) => void; onBack: () => void; onEdit: () => void; onLog: () => void; onExercise?: (name: string) => void }) {
  const saved = api.saved;
  const [open, setOpen] = useState<number | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  const [trouble, setTrouble] = useState(false);
  const [hurt, setHurt] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!saved) return null;
  const { plan, input, tune } = saved;
  const sched = scheduleOf(plan);
  const same = s.days.every((d, i) => d === sched.days[i]) && s.kinds.every((k, i) => !s.days[i] || k === sched.kinds[i]);
  const today = new Date().getDay();
  const last = tune.log[tune.log.length - 1];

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
    setTrouble(false);
    setHurt(false);
  };
  const setDay = (d: number, f: Focus | null) => {
    const days = input.trainDays.filter((x) => x !== d);
    const overrides = { ...input.overrides };
    delete overrides[d];
    if (f == null) commit({ ...input, overrides }, tune);
    else if (f === 'rest') commit({ ...input, trainDays: days, overrides }, tune);
    else commit({ ...input, overrides: { ...overrides, [d]: f } }, tune);
    setPick(null);
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 32, gap: 16 }}>
        <View>
          <LinkButton label="‹ Back" onPress={onBack} />
          <Titled art="dumbbell">Your training plan</Titled>
        </View>

        <Card bg={color.yellow} pad={22} radius={28} style={{ gap: 8, overflow: 'hidden' }}>
          <View pointerEvents="none" style={{ position: 'absolute', right: -6, bottom: -4, opacity: 0.16 }}>
            <Dumbbell size={110} tint={color.ink} />
          </View>
          <T size={14} weight="bold" tint={color.inkSoft}>This week</T>
          <T size={22} weight="bold" tint={color.ink}>{plan.headline}</T>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
            {ORDER.map((d) => {
              const k = plan.days[d].kind;
              const f = plan.days[d].focus;
              return (
                <View key={d} accessible accessibilityLabel={`${DAY_NAMES[d]}: ${plan.days[d].title}`} style={{ flex: 1, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: k === 'rest' ? color.yellowDeep : color.ink, borderWidth: d === today ? 2 : 0, borderColor: color.ink }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 14, color: k === 'rest' ? color.inkSoft : color.yellow }}>{LETTERS[d]}</Text>
                  <Text style={{ fontFamily: font.semibold, fontSize: 11, color: k === 'rest' ? color.inkSoft : color.yellow }}>{k === 'rest' ? 'Off' : f === 'run' ? 'Run' : f === 'mobility' ? 'Flex' : 'Gym'}</Text>
                </View>
              );
            })}
          </View>
        </Card>

        <Button label="Log today's workout" onPress={onLog} bg={color.surface2} fg={color.text} height={56} />

        {last ? (
          <Card pad={16} style={{ gap: 8 }}>
            <T size={15} weight="bold" tint={color.yellow}>Plan adjusted</T>
            <T size={15}>{last.text}</T>
            <LinkButton label="Undo" onPress={() => commit(input, undoTune(tune))} tint={color.yellow} />
          </Card>
        ) : null}
        {msg ? (
          <Card pad={16}>
            <T size={15}>{msg}</T>
          </Card>
        ) : null}

        {plan.why.map((w) => (
          <T key={w} size={15} tint={color.text2}>{w}</T>
        ))}
        {plan.block?.due && tune.declinedWeek !== weekOf(Date.now()) ? (
          <Card pad={16} style={{ gap: 10 }}>
            <T size={15} weight="bold">{plan.block.deload ? 'Easy week is on' : 'Easy week suggested'}</T>
            <T size={14} tint={color.text2}>{plan.block.deload ? 'Same exercises, about 40% fewer sets.' : 'Three weeks of building are done. Same exercises, about 40% fewer sets, so you come back stronger.'}</T>
            {plan.block.deload ? (
              <LinkButton label="Back to full sets" onPress={() => { commit(input, { ...tune, easyWeek: null, declinedWeek: weekOf(Date.now()) }); setMsg('Back to full sets.'); }} tint={color.yellow} />
            ) : (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}><Button label="Start easy week" onPress={() => commit(input, { ...tune, easyWeek: weekOf(Date.now()), declinedWeek: null })} /></View>
                <View style={{ flex: 1 }}><Button label="Keep full sets" bg={color.surface2} fg={color.text} onPress={() => commit(input, { ...tune, declinedWeek: weekOf(Date.now()) })} /></View>
              </View>
            )}
          </Card>
        ) : null}
        {(plan.changes ?? []).map((c) => (
          <Card key={c.key} pad={14} style={{ gap: 4 }}>
            <T size={15}>{c.text}</T>
            <LinkButton label="Undo" onPress={() => commit(input, { ...tune, dismissed: [...(tune.dismissed ?? []), c.key].slice(-40) })} tint={color.yellow} />
          </Card>
        ))}

        {same ? (
          <Card pad={16}>
            <T size={16} weight="bold" tint={color.ok}>✓ This is your alarm schedule.</T>
          </Card>
        ) : (
          <Button label="Use this as my schedule" onPress={apply} />
        )}

        {ORDER.map((d) => {
          const day = plan.days[d];
          const isOpen = open === d || (open == null && d === today && day.kind !== 'rest');
          return (
            <Card key={d} pad={18} style={{ gap: 10 }}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => setOpen(isOpen ? -1 : d)} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <T size={14} weight="semibold" tint={d === today ? color.yellow : color.text2}>{d === today ? `${DAY_NAMES[d]}, today` : DAY_NAMES[d]}</T>
                    <T size={20} weight="bold">{day.title}</T>
                  </View>
                  <T size={14} tint={color.text2}>{day.kind === 'rest' ? '' : `${day.minutes} min`}</T>
                </View>
              </Pressable>
              {isOpen
                ? [...splitCircuit(day.lines).main, ...(splitCircuit(day.lines).core.length ? [{ name: `__core__`, dose: '' }] : []), ...splitCircuit(day.lines).core].map((l, i) => l.name === '__core__' ? (
                    <View key={i} style={{ borderTopWidth: 1, borderColor: color.line, paddingTop: 10, gap: 2 }}>
                      <T size={16} weight="bold" tint={color.yellow}>{`Core circuit, ${splitCircuit(day.lines).rounds} rounds`}</T>
                      <T size={13} tint={color.text2}>One of each, then go round again.</T>
                    </View>
                  ) : (
                    <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderColor: color.line, paddingTop: 10 }}>
                      <View style={{ flex: 1 }}>
                        <T size={16} weight="semibold">{l.name}</T>
                        {onExercise && day.kind !== 'rest' ? (
                          <Pressable accessibilityRole="button" accessibilityLabel={`How to do ${l.name}`} onPress={() => onExercise(l.name)} style={{ minHeight: 44, justifyContent: 'center' }}>
                            <T size={13} weight="semibold" tint={color.yellow}>How to do it</T>
                          </Pressable>
                        ) : null}
                      </View>
                      <T size={15} weight="bold" tint={color.yellow}>{splitCircuit(day.lines).core.some((c) => c.name === l.name) ? perRound(l.dose) : l.dose}</T>
                    </View>
                  ))
                : null}
              {isOpen ? <LinkButton label={pick === d ? 'Close' : 'Change this day'} onPress={() => setPick(pick === d ? null : d)} tint={color.yellow} /> : null}
              {isOpen && pick === d ? (
                <View style={{ gap: 8 }}>
                  {FOCUS_CHOICES.map((f) => (
                    <Option key={f} label={FOCUS_LABEL[f]} on={f === 'rest' ? day.kind === 'rest' : input.overrides[d] === f} onPress={() => setDay(d, f)} />
                  ))}
                  {input.overrides[d] ? <LinkButton label="Back to the automatic plan for this day" onPress={() => setDay(d, null)} /> : null}
                </View>
              ) : null}
            </Card>
          );
        })}

        <Card pad={18} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>How is this plan feeling?</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Chip label="Too much" a11y="Too much" on={tune.feedback === 'much'} onPress={() => trouble1('tired')} />
            <Chip label="Just right" a11y="Just right" on={tune.feedback === 'right'} onPress={() => { commit(input, { ...tune, feedback: 'right' }); setMsg('Good. I will keep it as it is.'); }} />
            <Chip label="Too easy" a11y="Too easy" on={tune.feedback === 'easy'} onPress={() => trouble1('easy')} />
          </View>
          <T size={14} tint={color.text2}>The plan also checks your last two weeks and eases off or moves a day you keep missing. You can undo it.</T>
          <LinkButton label={trouble ? 'Close' : "This plan doesn't work for me"} onPress={() => { setTrouble((v) => !v); setHurt(false); }} tint={color.yellow} />
          {trouble ? (
            <View style={{ gap: 8 }}>
              {TROUBLES.map((t) => (
                <Option key={t.id} label={t.label} on={t.id === 'hurts' && hurt} onPress={() => (t.id === 'hurts' ? setHurt(true) : trouble1(t.id))} />
              ))}
              {hurt ? (
                <View style={{ gap: 8 }}>
                  <T size={14} tint={color.text2}>Where?</T>
                  {(Object.keys(AVOID_LABEL) as Avoid[]).map((a) => (
                    <Option key={a} label={AVOID_LABEL[a]} on={input.avoid.includes(a)} onPress={() => trouble1('hurts', a)} />
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}
        </Card>

        {plan.notes.map((n) => (
          <T key={n} size={13} tint={color.text2}>{n}</T>
        ))}
        <LinkButton label="Change my answers" onPress={onEdit} tint={color.yellow} />
      </ScrollView>
    </View>
  );
}
