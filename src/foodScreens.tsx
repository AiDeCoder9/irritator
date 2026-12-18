import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import {
  DAY_KCAL,
  LOAD_KCAL,
  DayType,
  dayTypeOf,
  EAT_HOURS,
  Goal,
  nextMealBudget,
  slotsFor,
  suggestMeals,
  weekPlan,
  hasProfile,
  isMinor,
  Sex,
  GOAL_KCAL,
  GOAL_LABEL,
  MIN_KCAL,
  suggestedRestKcal,
  targetFor,
  Food,
  loadFood,
  Meal,
  rescheduleFast,
  rescheduleMeals,
  Saved,
  totalsOf,
  updateFood,
  type SessionLoad,
} from './food';
import { newId } from './id';
import { time12 } from './phase';
import { dishesAsSaved } from './localFoods';
import { useTimePicker } from './timePicker';
import { safetyOf } from './goalCore';
import { GoalWeightCard } from './goalScreens';
import { color } from './theme';
import { Card, Chip, Hero, LinkButton, Row, Stepper, T, Toggle, topInset, Titled } from './ui';

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const DAY_NAME: Record<DayType, string> = { gym: 'Gym day', run: 'Run day', rest: 'Rest day' };
const page = { paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 24, gap: 16 } as const;

/** Food lives in storage like water does. Changes save at once and the fasting notifications follow. */
export function useFood() {
  const [f, setF] = useState<Food>(loadFood);
  const [undo, setUndo] = useState<Meal | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    rescheduleFast().catch(() => {});
    rescheduleMeals().catch(() => {});
    return () => void (timer.current && clearTimeout(timer.current));
  }, []);

  const change = useCallback((fn: (f: Food) => Food) => {
    setF(updateFood(fn));
    rescheduleFast().catch(() => {});
    rescheduleMeals().catch(() => {});
  }, []);

  const saveMeal = useCallback(
    (meal: Meal, keep: boolean) =>
      change((x) => {
        const meals = x.meals.some((m) => m.id === meal.id) ? x.meals.map((m) => (m.id === meal.id ? meal : m)) : [...x.meals, meal];
        const already = x.saved.some((s) => s.name.toLowerCase() === meal.name.toLowerCase());
        const saved: Saved[] = keep && !already ? [{ id: `s${meal.t}`, name: meal.name, kcal: meal.kcal, protein: meal.protein }, ...x.saved] : x.saved;
        return { ...x, meals, saved };
      }),
    [change],
  );

  const removeMeal = useCallback(
    (meal: Meal) => {
      change((x) => ({ ...x, meals: x.meals.filter((m) => m.id !== meal.id) }));
      setUndo(meal);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setUndo(null), 6000);
    },
    [change],
  );

  const restore = useCallback(() => {
    if (!undo) return;
    change((x) => ({ ...x, meals: [...x.meals, undo] }));
    setUndo(null);
  }, [undo, change]);

  const removeSaved = useCallback((id: string) => change((x) => ({ ...x, saved: x.saved.filter((s) => s.id !== id) })), [change]);

  return { f, change, saveMeal, removeMeal, restore, undo, removeSaved };
}
export type FoodApi = ReturnType<typeof useFood>;

/* ---------- Fasting settings ---------- */

export function FastingScreen({ api, onBack }: { api: FoodApi; onBack: () => void }) {
  const { f, change } = api;
  const fast = f.fast;
  const tp = useTimePicker('Eating window opens');
  const set = (p: Partial<typeof fast>) => change((x) => ({ ...x, fast: { ...x.fast, ...p } }));
  const closeH = (fast.openHour * 60 + fast.openMinute + fast.eatHours * 60) % (24 * 60);

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ ...page, gap: 18 }}>
        <View>
          <Pressable accessibilityRole="button" onPress={onBack} style={{ minHeight: 48, justifyContent: 'center' }}>
            <T size={16} weight="semibold" tint={color.text2}>
              ‹ Food
            </T>
          </Pressable>
          <Titled size={34} art="clock">
            Fasting
          </Titled>
        </View>

        <Card pad={8}>
          <Row first title="Fasting timer" sub={`Eat for ${fast.eatHours} hours, fast for ${24 - fast.eatHours}`} right={<Toggle on={fast.enabled} onPress={() => set({ enabled: !fast.enabled })} label="Fasting timer" />} />
          <Row
            title="Eating window opens"
            sub={`Closes at ${time12(Math.floor(closeH / 60), closeH % 60)}`}
            right={<T size={17} weight="bold" tint={color.yellow}>{time12(fast.openHour, fast.openMinute)}</T>}
            onPress={() => tp.open(fast.openHour, fast.openMinute, (h, m) => set({ openHour: h, openMinute: m }))}
          />
          <Row title="Tell me when it opens and closes" right={<Toggle on={fast.notify} onPress={() => set({ notify: !fast.notify })} label="Fasting notifications" />} />
        </Card>

        <View style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>
            Hours you can eat
          </T>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {EAT_HOURS.map((h) => (
              <Chip key={h} label={`${h} h`} a11y={`${h} hours eating, ${24 - h} fasting`} on={fast.eatHours === h} onPress={() => set({ eatHours: h })} />
            ))}
          </View>
          <T size={14} tint={color.text2}>
            8 hours is the common 16:8 plan. Nothing longer is offered.
          </T>
        </View>

        <Card pad={16} style={{ gap: 6 }}>
          <T size={15} weight="bold">
            Before you fast
          </T>
          <T size={14} tint={color.text2}>
            Fasting is not for everyone. Skip it, or ask a doctor first, if you are under 18, pregnant or breastfeeding, have diabetes or take medicine that needs food, or have ever had an eating disorder. Stop if you feel unwell. Water and tea are fine while you fast.
          </T>
        </Card>
      </ScrollView>
      {tp.sheet}
    </View>
  );
}

/* ---------- Daily targets ---------- */

export function TargetsScreen({ api, weightKg, onBack, backLabel = 'Food' }: { api: FoodApi; weightKg: number | null; onBack: () => void; backLabel?: string }) {
  const { f, change } = api;
  const tg = f.targets;
  const set = (p: Partial<typeof tg>) => change((x) => ({ ...x, targets: { ...x.targets, ...p } }));
  const suggested = suggestedRestKcal(tg.goal, weightKg, tg);
  const better = hasProfile(weightKg, tg);
  const bump = (key: 'age' | 'heightCm', d: number, start: number, lo: number, hi: number) =>
    set({ [key]: Math.min(hi, Math.max(lo, (tg[key] ?? start - d) + d)), restKcal: null });
  const rest = tg.restKcal ?? suggested;
  const step = (d: number) => set({ restKcal: Math.min(5000, Math.max(800, rest + d)) });

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ ...page, gap: 18 }}>
        <View>
          <Pressable accessibilityRole="button" onPress={onBack} style={{ minHeight: 48, justifyContent: 'center' }}>
            <T size={16} weight="semibold" tint={color.text2}>
              ‹ {backLabel}
            </T>
          </Pressable>
          <Titled size={34} art="target">
            Daily targets
          </Titled>
        </View>

        <View style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>
            Your goal
          </T>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            {(['lose', 'maintain', 'build'] as Goal[]).map((g) => (
              <Chip key={g} label={GOAL_LABEL[g]} on={tg.goal === g} onPress={() => set({ goal: g, restKcal: null })} />
            ))}
          </View>
          <T size={14} tint={color.text2}>
            {`Changing the goal resets rest-day calories to the estimate (${GOAL_KCAL[tg.goal] >= 0 ? '+' : ''}${GOAL_KCAL[tg.goal]} kcal for this goal).`}
          </T>
        </View>

        {safetyOf(tg.health).notice ? (
          <Card pad={16}>
            <T size={14} weight="semibold" tint={color.yellow}>
              {safetyOf(tg.health).notice}
            </T>
          </Card>
        ) : null}

        {safetyOf(tg.health).hideWeight ? null : <GoalWeightCard api={api} weightKg={weightKg} />}

        <Card pad={16} style={{ gap: 12 }}>
          <T size={15} weight="bold">
            About you (optional)
          </T>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {([['male', 'Male'], ['female', 'Female']] as [Sex, string][]).map(([k, l]) => (
              <Chip key={k} label={l} on={tg.sex === k} onPress={() => set({ sex: tg.sex === k ? null : k, restKcal: null })} />
            ))}
          </View>
          <Stepper label="Age" value={tg.age == null ? 'Not set' : `${tg.age}`} onDec={() => bump('age', -1, 25, 10, 90)} onInc={() => bump('age', 1, 25, 10, 90)} atMin={tg.age != null && tg.age <= 10} atMax={tg.age != null && tg.age >= 90} />
          <Stepper label="Height" value={tg.heightCm == null ? 'Not set' : `${tg.heightCm} cm`} onDec={() => bump('heightCm', -1, 170, 120, 230)} onInc={() => bump('heightCm', 1, 170, 120, 230)} atMin={tg.heightCm != null && tg.heightCm <= 120} atMax={tg.heightCm != null && tg.heightCm >= 230} />
          {tg.sex || tg.age != null || tg.heightCm != null ? <LinkButton label="Clear these" onPress={() => set({ sex: null, age: null, heightCm: null, restKcal: null })} /> : null}
          <T size={14} tint={color.text2}>
            {better ? 'Using age, height and weight for a better estimate.' : 'Add age and height, and your weight in Water settings, for a better estimate. They stay on your phone.'}
          </T>
          {isMinor(tg) ? (
            <T size={14} weight="semibold" tint={color.yellow}>
              Under 18: no lose or build adjustment is applied. Ask a doctor about calorie goals.
            </T>
          ) : null}
        </Card>

        <Card pad={16} style={{ gap: 12 }}>
          <Stepper label="Rest-day calories" value={`${rest} kcal`} onDec={() => step(-50)} onInc={() => step(50)} atMin={rest <= 800} atMax={rest >= 5000} />
          {tg.restKcal != null ? <LinkButton label={`Use the estimate (${suggested} kcal)`} onPress={() => set({ restKcal: null })} /> : null}
          <T size={14} tint={color.text2}>
            {weightKg == null ? 'The estimate uses a default because your weight is not set yet. Add it in Water settings.' : better ? `The estimate uses your age, height and ${weightKg} kg, adjusted for your goal.` : `The estimate is about 31 kcal per kg of your ${weightKg} kg, adjusted for your goal.`}
          </T>
        </Card>

        <Card pad={16} style={{ gap: 6 }}>
          <T size={15} weight="bold">
            Training days add food
          </T>
          <T size={14} tint={color.text2}>
            {`Gym days add ${DAY_KCAL.gym} kcal and run days add ${DAY_KCAL.run} kcal on top of a rest day. A heavy session (legs, full body, a long run) adds ${LOAD_KCAL.heavy} more and an easy one (mobility, abs, a short session) takes off ${-LOAD_KCAL.light}. Days follow your alarm week plan, so a day with no alarm is a rest day.`}
          </T>
        </Card>

        <Card pad={16} style={{ gap: 6 }}>
          <T size={15} weight="bold">
            These are estimates
          </T>
          <T size={14} tint={color.text2}>
            {`Real needs depend on age, height, sex and how active you are. The estimate never goes below ${MIN_KCAL} kcal by itself. Use it as a starting point and adjust to how you feel and how your weight moves. Not medical advice. If you are under 18, pregnant, have a health condition, or have ever had an eating disorder, ask a doctor before setting a calorie goal.`}
          </T>
        </Card>
      </ScrollView>
    </View>
  );
}

/* ---------- Meal plan ---------- */

const SHORT: Record<number, string> = { 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat', 0: 'Sun' };

export function PlanScreen({
  api,
  now,
  weightKg,
  days,
  kinds,
  loadOn,
  onBack,
  onAdd,
}: {
  api: FoodApi;
  now: number;
  weightKg: number | null;
  days: boolean[];
  kinds: ('gym' | 'run')[];
  loadOn: (ts: number) => SessionLoad;
  onBack: () => void;
  onAdd: () => void;
}) {
  const { f, saveMeal } = api;
  const day = dayTypeOf(days, kinds, now);
  const goal = targetFor(f.targets, weightKg, day, loadOn(now));
  const eaten = totalsOf(f, now);
  const slots = slotsFor(f.fast.enabled);
  const next = nextMealBudget(goal.kcal, goal.protein, eaten, slots.length);
  // Your own saved meals first, then common dishes to fill the list.
  const own = suggestMeals(f.saved, next.kcal);
  const picks = [...own, ...suggestMeals(dishesAsSaved(f.saved), next.kcal, 3 - own.length)].slice(0, 3);
  const week = weekPlan(f, weightKg, days, kinds, now);
  const perDay = week.openCount > 0 ? Math.round((week.openTarget - Math.max(0, eaten.kcal)) / week.openCount / 10) * 10 : 0;

  const log = (s: Saved) => saveMeal({ id: newId('m'), t: Date.now(), name: s.name, kcal: s.kcal, protein: s.protein }, false);

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ ...page, gap: 16 }}>
        <View>
          <Pressable accessibilityRole="button" onPress={onBack} style={{ minHeight: 48, justifyContent: 'center' }}>
            <T size={16} weight="semibold" tint={color.text2}>
              ‹ Food
            </T>
          </Pressable>
          <Titled size={34} art="food">
            Meal plan
          </Titled>
        </View>

        <Card bg={color.yellow} pad={20} radius={28} style={{ gap: 6 }}>
          <T size={14} weight="bold" tint={color.inkSoft}>
            {next.leftKcal <= 0 ? 'Target reached for today' : 'Next meal, about'}
          </T>
          <Hero size={52} tint={color.ink} fit>
            {next.leftKcal <= 0 ? `${-next.leftKcal} over` : `${next.kcal} kcal`}
          </Hero>
          <T size={15} weight="semibold" tint={color.inkSoft}>
            {next.leftKcal <= 0
              ? 'Nothing more is needed unless you are still hungry. Tomorrow starts fresh.'
              : `${next.leftKcal} kcal left today across about ${next.slotsLeft} ${next.slotsLeft === 1 ? 'meal' : 'meals'}${next.protein != null ? `, around ${next.protein} g protein each` : ''}.`}
          </T>
        </Card>

        {next.leftKcal > 0 ? (
          <View style={{ gap: 8 }}>
            <T size={14} weight="semibold" tint={color.text2}>
              Ideas for this meal
            </T>
            {picks.length ? (
              <Card pad={8}>
                {picks.map((s, i) => (
                  <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: i === 0 ? 0 : 1, borderColor: color.line, paddingHorizontal: 12 }}>
                    <View style={{ flex: 1, minHeight: 64, justifyContent: 'center' }}>
                      <T size={16} weight="semibold">
                        {s.name}
                      </T>
                      <T size={13} tint={color.text2}>{`${s.kcal} kcal${s.protein != null ? `, ${s.protein} g protein` : ''}`}</T>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Log ${s.name}`}
                      onPress={() => log(s)}
                      style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: color.yellow, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}
                    >
                      <T size={15} weight="bold" tint={color.ink}>
                        Log
                      </T>
                    </Pressable>
                  </View>
                ))}
              </Card>
            ) : (
              <Card pad={16} style={{ gap: 8 }}>
                <T size={14} tint={color.text2}>
                  None of your meals or common dishes fit this size.
                </T>
                <LinkButton label="Add a meal" onPress={onAdd} />
              </Card>
            )}
          </View>
        ) : null}

        <View style={{ gap: 8 }}>
          <T size={14} weight="semibold" tint={color.text2}>
            {`How today splits, ${goal.kcal} kcal`}
          </T>
          <Card pad={8}>
            {slots.map((s, i) => (
              <View key={s.name} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, paddingHorizontal: 12, borderTopWidth: i === 0 ? 0 : 1, borderColor: color.line }}>
                <T size={16} weight="semibold">
                  {s.name}
                </T>
                <T size={15} tint={color.text2}>
                  {`${Math.round((goal.kcal * s.share) / 10) * 10} kcal${goal.protein != null ? `, ${Math.round(goal.protein * s.share)} g` : ''}`}
                </T>
              </View>
            ))}
          </Card>
          <T size={13} tint={color.text2}>
            {f.fast.enabled ? 'Two meals and a snack fit your eating window.' : 'A simple split. Eat in whatever order suits you.'}
          </T>
        </View>

        <View style={{ gap: 8 }}>
          <T size={14} weight="semibold" tint={color.text2}>
            This week
          </T>
          <Card pad={8}>
            {week.days.map((d, i) => {
              const dt = new Date(d.t);
              const over = d.eaten > d.target;
              return (
                <View key={d.t} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 12, borderTopWidth: i === 0 ? 0 : 1, borderColor: color.line }}>
                  <View style={{ width: 64 }}>
                    <T size={16} weight={d.when === 'today' ? 'bold' : 'semibold'} tint={d.when === 'today' ? color.yellow : color.text}>
                      {SHORT[dt.getDay()]}
                    </T>
                  </View>
                  <View style={{ flex: 1 }}>
                    <T size={14} tint={color.text2}>
                      {DAY_NAME[d.type]}
                    </T>
                  </View>
                  <T size={15} weight="semibold" tint={d.when === 'ahead' ? color.text2 : over ? color.yellow : color.text}>
                    {d.when === 'ahead' ? `${d.target}` : `${d.eaten} / ${d.target}`}
                  </T>
                </View>
              );
            })}
          </Card>
          <Card pad={16} style={{ gap: 4 }}>
            <T size={15} weight="bold">
              {`${week.eatenSoFar} of ${week.budget} kcal this week`}
            </T>
            <T size={14} tint={color.text2}>
              {week.openCount > 0
                ? `About ${Math.max(0, perDay)} kcal a day for the ${week.openCount} ${week.openCount === 1 ? 'day' : 'days'} still open, counting today. Earlier days are not made up. A day is a fresh start.`
                : 'That is the whole week.'}
            </T>
          </Card>
        </View>

        <T size={13} tint={color.text2}>
          Estimates only. The plan never tells you to eat less than your own target.
        </T>
      </ScrollView>
    </View>
  );
}
