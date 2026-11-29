import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Dumbbell } from './viz';
import { AVOID_LABEL, defaultInput, type Avoid, type Equipment, EQUIPMENT_LABEL, type Experience, EXPERIENCE_LABEL, type PlanGoal, type PlanInput, loadPlan, makePlan, savePlan, scheduleOf, sessionsFor, type Saved } from './plan';
import type { State } from './store';
import { color, font } from './theme';
import { Button, Card, Chip, LinkButton, T, Titled, topInset } from './ui';
import { DAY_NAMES } from './phase';

const GOAL_LABEL: Record<PlanGoal, string> = { lose: 'Lose fat', maintain: 'Stay the same', build: 'Build muscle' };
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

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
  const [days, setDays] = useState<number>(prev?.days ?? Math.max(2, Math.min(6, ctx.scheduled || 3)));
  const [equipment, setEquipment] = useState<Equipment>(prev?.equipment ?? 'gym');
  const [minutes, setMinutes] = useState<20 | 40 | 60>(prev?.minutes ?? 40);
  const [avoid, setAvoid] = useState<Avoid[]>(prev?.avoid ?? []);

  const toggle = (a: Avoid) => setAvoid((x) => (x.includes(a) ? x.filter((y) => y !== a) : [...x, a]));
  const make = () => {
    const input: PlanInput = { goal: ctx.goal, experience, days, equipment, minutes, avoid, minor: ctx.minor, heart: ctx.heart, hideWeight: ctx.hideWeight };
    api.change((cur) => ({ input, plan: makePlan(input), madeAt: Date.now(), appliedAt: cur?.appliedAt ?? null }));
    onDone();
  };
  const cap = sessionsFor({ ...defaultInput, experience, days });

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
          <T size={14} weight="semibold" tint={color.text2}>How much have you trained?</T>
          {(Object.keys(EXPERIENCE_LABEL) as Experience[]).map((e) => (
            <Option key={e} label={EXPERIENCE_LABEL[e]} on={experience === e} onPress={() => setExperience(e)} />
          ))}
        </Card>

        <Card pad={18} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>Days a week you can really train</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[2, 3, 4, 5, 6].map((n) => (
              <Chip key={n} label={String(n)} a11y={`${n} days`} on={days === n} onPress={() => setDays(n)} />
            ))}
          </View>
          {cap < days ? <T size={14} tint={color.yellow}>{`For your level the plan uses ${cap} days.`}</T> : null}
        </Card>

        <Card pad={18} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>What do you have?</T>
          {(Object.keys(EQUIPMENT_LABEL) as Equipment[]).map((e) => (
            <Option key={e} label={EQUIPMENT_LABEL[e]} on={equipment === e} onPress={() => setEquipment(e)} />
          ))}
        </Card>

        <Card pad={18} style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>Minutes per session</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {([20, 40, 60] as const).map((m) => (
              <Chip key={m} label={`${m}`} a11y={`${m} minutes`} on={minutes === m} onPress={() => setMinutes(m)} />
            ))}
          </View>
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

export function TrainScreen({ api, s, onApply, onBack, onEdit }: { api: PlanApi; s: State; onApply: (p: Partial<State>) => void; onBack: () => void; onEdit: () => void }) {
  const saved = api.saved;
  const [open, setOpen] = useState<number | null>(null);
  if (!saved) return null;
  const { plan } = saved;
  const sched = scheduleOf(plan);
  const same = s.days.every((d, i) => d === sched.days[i]) && s.kinds.every((k, i) => !s.days[i] || k === sched.kinds[i]);
  const today = new Date().getDay();
  const apply = () => {
    onApply({ days: sched.days, kinds: sched.kinds });
    api.change((cur) => (cur ? { ...cur, appliedAt: Date.now() } : cur));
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
              return (
                <View key={d} accessible accessibilityLabel={`${DAY_NAMES[d]}: ${k}`} style={{ flex: 1, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: k === 'rest' ? color.yellowDeep : color.ink, borderWidth: d === today ? 2 : 0, borderColor: color.ink }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 14, color: k === 'rest' ? color.inkSoft : color.yellow }}>{LETTERS[d]}</Text>
                  <Text style={{ fontFamily: font.semibold, fontSize: 11, color: k === 'rest' ? color.inkSoft : color.yellow }}>{k === 'rest' ? 'Off' : k === 'run' ? 'Run' : 'Gym'}</Text>
                </View>
              );
            })}
          </View>
        </Card>

        {plan.why.map((w) => (
          <T key={w} size={15} tint={color.text2}>{w}</T>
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
            <Pressable key={d} accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => setOpen(isOpen ? -1 : d)} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}>
              <Card pad={18} style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <T size={14} weight="semibold" tint={d === today ? color.yellow : color.text2}>{d === today ? `${DAY_NAMES[d]}, today` : DAY_NAMES[d]}</T>
                    <T size={20} weight="bold">{day.title}</T>
                  </View>
                  <T size={14} tint={color.text2}>{day.kind === 'rest' ? '' : `${day.minutes} min`}</T>
                </View>
                {isOpen
                  ? day.lines.map((l, i) => (
                      <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderColor: color.line, paddingTop: 10 }}>
                        <View style={{ flex: 1 }}>
                          <T size={16} weight="semibold">{l.name}</T>
                        </View>
                        <T size={15} weight="bold" tint={color.yellow}>{l.dose}</T>
                      </View>
                    ))
                  : null}
              </Card>
            </Pressable>
          );
        })}

        {plan.notes.map((n) => (
          <T key={n} size={13} tint={color.text2}>{n}</T>
        ))}
        <LinkButton label="Change my answers" onPress={onEdit} tint={color.yellow} />
      </ScrollView>
    </View>
  );
}
