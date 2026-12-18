// Meal menu screens: what you eat (diet, allergies, dislikes), the 7-day menu, the dish sheet and the "one more chance" nudge.
// Logging is not changed: "Log this" saves a normal meal. Design: claude/irritator-meal-menu-design-2026-12-17.md
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { ALLERGENS, ALLERGEN_LABEL, DIETS, DIET_LABEL, DIET_SUB, MAX_DISLIKES, MEATS, addDislike, clearAllergens, clearMark, hideDish, markCounts, notForMe, removeDislike, setDiet, toggleAllergen, toggleLike, toggleMeat, type FoodPrefs } from './dietCore';
import { Ring } from './art';
import { dayTypeOf, fastState, hm, targetFor, totalsOf, type Meal } from './food';
import type { FoodApi } from './foodScreens';
import { safetyOf } from './goalCore';
import { buildWeek, shuffleSlot, type MenuOption, type MenuSlot } from './menuCore';
import type { Training } from './menuGlue';
import type { SessionLoad } from './foodCore';
import { dishName, eatenBySlot, mealFromOption, portionText, recentDishes, rescale, usualDishes } from './menuGlue';
import { bySlot, defaultSlots, slotAt, usualFor, type MealSlot } from './slotCore';
import { timeText } from './phase';
import { color, font } from './theme';
import { Card, T, Toggle, topInset } from './ui';
import { FillBar } from './viz';

const DAY = 86_400_000;
const page = { paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 40, gap: 14 } as const;
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const Wrap = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;

/* ---------- what you eat ---------- */

/** The big yellow button of the setup screens. */
function Primary({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => ({ height: 56, borderRadius: 28, backgroundColor: color.yellow, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.55 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      <Text style={{ fontFamily: font.display, fontSize: 16, color: color.ink }}>{label}</Text>
    </Pressable>
  );
}

function Outline({ label, onPress, height = 52 }: { label: string; onPress: () => void; height?: number }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ height, borderRadius: height / 2, backgroundColor: color.surface, ...hair, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
      <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.text }}>{label}</Text>
    </Pressable>
  );
}

/** A choice pill with a hairline when off and yellow when on. */
function Choice({ label, on, onPress, a11y }: { label: string; on: boolean; onPress: () => void; a11y?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y ?? label} accessibilityState={{ selected: on }} onPress={onPress} style={({ pressed }) => ({ height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: on ? color.yellow : color.surface, ...(on ? {} : hair), alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <Text style={{ fontFamily: on ? font.bold : font.semibold, fontSize: 15, color: on ? color.ink : color.text }}>{label}</Text>
    </Pressable>
  );
}

const DIET_ICON: Record<string, IconName> = { nonveg: 'meat', egg: 'egg', veg: 'leaf', vegan: 'sprout' };
const GOAL_WORD = { build: 'build muscle', lose: 'lose fat', maintain: 'stay steady' } as const;

export function PrefsScreen({ api, first, onBack, onDone }: { api: FoodApi; first: boolean; onBack: () => void; onDone: () => void }) {
  const { f, change } = api;
  const p = f.prefs;
  const [step, setStep] = useState<'diet' | 'avoid'>('diet');
  const [word, setWord] = useState('');
  const set = (fn: (p: FoodPrefs) => FoodPrefs) => change((x) => ({ ...x, prefs: fn(x.prefs) }));
  const showDiet = !first || step === 'diet';
  const showAvoid = !first || step === 'avoid';
  const counts = markCounts(p);
  const marked = Object.entries(p.marks).filter(([, m]) => m === 'like' || m === 'hidden');
  const goBack = () => (first && step === 'avoid' ? setStep('diet') : onBack());

  const add = () => {
    if (!word.trim()) return;
    set((x) => addDislike(x, word));
    setWord('');
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ ...page, gap: 18 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <RoundBtn label="Back" onPress={goBack}><Ic name="back" /></RoundBtn>
          {!first ? <Text style={{ fontFamily: font.display, fontSize: 22, letterSpacing: -0.4, color: color.text }}>What you eat</Text> : null}
        </View>
        {first ? (
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <View style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: color.yellow }} />
            <View style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: step === 'avoid' ? color.yellow : color.line }} />
          </View>
        ) : null}

        {showDiet ? (
          <>
            <View>
              <Text style={{ fontFamily: font.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.6, color: color.text }}>How do you eat?</Text>
              <T size={15} tint={color.text2} style={{ marginTop: 6 }}>Your menu will only use foods that fit.</T>
            </View>
            <View style={{ gap: 10 }}>
              {DIETS.map((d) => {
                const on = p.diet === d;
                return (
                  <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => set((x) => setDiet(x, d))} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: on ? color.yellow : color.surface, ...(on ? {} : hair), transform: [{ scale: pressed ? 0.98 : 1 }] })}>
                    <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: on ? color.ink : color.surface2, alignItems: 'center', justifyContent: 'center' }}>
                      <Ic name={DIET_ICON[d]} stroke={on ? color.yellow : color.text} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <T size={17} weight="bold" tint={on ? color.ink : color.text}>{DIET_LABEL[d]}</T>
                      <T size={13} tint={on ? color.inkSoft : color.text2}>{DIET_SUB[d]}</T>
                    </View>
                    {on ? (
                      <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center' }}><Ic name="check" size={16} stroke={color.yellow} /></View>
                    ) : (
                      <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: color.line }} />
                    )}
                  </Pressable>
                );
              })}
            </View>
            {p.diet === 'nonveg' ? (
              <View style={{ gap: 10 }}>
                <T size={15} weight="bold">Which meats do you eat?</T>
                <T size={14} tint={color.text2}>Leave all off to include every kind.</T>
                <Wrap>{MEATS.map((m) => <Choice key={m} label={cap(m)} on={p.meats.includes(m)} onPress={() => set((x) => toggleMeat(x, m))} />)}</Wrap>
              </View>
            ) : (
              <T size={14} tint={color.text2} style={{ paddingHorizontal: 4 }}>Choose Non-veg to pick which meats you eat.</T>
            )}
            <View style={{ backgroundColor: color.surface, borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center' }}><Ic name="target" stroke={color.yellow} /></View>
              <View style={{ flex: 1 }}>
                <T size={15} weight="bold">Built around you</T>
                <T size={13} tint={color.text2}>{`Goal: ${GOAL_WORD[f.targets.goal]}. Portions and protein follow your goal and your workout days.`}</T>
              </View>
            </View>
          </>
        ) : null}

        {showAvoid ? (
          <>
            {first ? <Text style={{ fontFamily: font.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.6, color: color.text }}>Anything to avoid?</Text> : null}
            <View style={{ gap: 10 }}>
              <T size={15} weight="bold">Allergies</T>
              <T size={14} tint={color.text2}>These are never shown, right away.</T>
              <Wrap>
                <Choice label="None" on={p.allergens.length === 0} onPress={() => set(clearAllergens)} />
                {ALLERGENS.map((a) => <Choice key={a} label={ALLERGEN_LABEL[a]} on={p.allergens.includes(a)} onPress={() => set((x) => toggleAllergen(x, a))} />)}
              </Wrap>
            </View>
            <View style={{ gap: 10 }}>
              <T size={15} weight="bold">Foods you don't like</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                {p.dislikes.map((w) => (
                  <Pressable key={w} accessibilityRole="button" accessibilityLabel={`Remove ${w}`} onPress={() => set((x) => removeDislike(x, w))} style={{ height: 40, paddingLeft: 14, paddingRight: 8, borderRadius: 20, backgroundColor: color.surface2, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={{ fontFamily: font.semibold, fontSize: 15, color: color.text }}>{w}</Text>
                    <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: color.line, alignItems: 'center', justifyContent: 'center' }}><Ic name="x" size={12} /></View>
                  </Pressable>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput value={word} onChangeText={setWord} onSubmitEditing={add} returnKeyType="done" maxLength={30} placeholder="Type to add" placeholderTextColor={color.text2} accessibilityLabel="Food you don't like" editable={p.dislikes.length < MAX_DISLIKES} style={{ flex: 1, height: 44, borderRadius: 22, borderWidth: 1, borderStyle: 'dashed', borderColor: color.line, paddingHorizontal: 16, fontFamily: font.body, fontSize: 15, color: color.text }} />
                <Pressable accessibilityRole="button" accessibilityLabel="Add" onPress={add} style={{ height: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: color.surface2, justifyContent: 'center' }}>
                  <T size={15} weight="bold">Add</T>
                </Pressable>
              </View>
              <T size={14} tint={color.text2}>We hide these. If one is really good for you, we ask once before we hide it.</T>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: color.surface, borderRadius: 20, padding: 16 }}>
              <View style={{ flex: 1 }}>
                <T size={15} weight="bold">Ask once before hiding healthy foods</T>
                <T size={13} tint={color.text2}>Off means "Not for me" hides a food at once.</T>
              </View>
              <Toggle on={p.askBeforeHiding} label="Ask before hiding healthy foods" onPress={() => set((x) => ({ ...x, askBeforeHiding: !x.askBeforeHiding }))} />
            </View>
          </>
        ) : null}

        {!first && marked.length ? (
          <View style={{ backgroundColor: color.surface, ...hair, borderRadius: 22, padding: 16, gap: 4 }}>
            <T size={15} weight="bold">{`Foods you marked (${counts.liked} liked, ${counts.hidden} hidden)`}</T>
            {marked.map(([id, m]) => (
              <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
                <T size={15} style={{ flex: 1 }}>{dishName(id)}</T>
                <T size={13} tint={color.text2}>{m === 'like' ? 'Liked' : 'Hidden'}</T>
                <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${dishName(id)}`} onPress={() => set((x) => clearMark(x, id))} style={{ minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' }}>
                  <T size={14} weight="bold" tint={color.yellow}>{m === 'like' ? 'Remove' : 'Show again'}</T>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        {first && showAvoid ? <T size={13} tint={color.text2} style={{ textAlign: 'center' }}>Filters follow each dish's tags. With a serious allergy, always check the label.</T> : null}
        {first && step === 'diet' ? <Primary label="Continue" onPress={() => setStep('avoid')} /> : null}
        {first && step === 'avoid' ? <Primary label="See my menu" onPress={() => { set((x) => ({ ...x, setUp: true })); onDone(); }} /> : null}
        {!first ? <Primary label="Done" onPress={onDone} /> : null}
      </ScrollView>
    </View>
  );
}

/* ---------- icons and small pieces that match the design ---------- */

type IconName = 'back' | 'sliders' | 'sunrise' | 'sun' | 'moon' | 'bowl' | 'plus' | 'check' | 'thumb' | 'shuffle' | 'meat' | 'egg' | 'leaf' | 'sprout' | 'target' | 'x' | 'info' | 'search';
function Ic({ name, size = 20, stroke = color.text, fill = 'none', flip }: { name: IconName; size?: number; stroke?: string; fill?: string; flip?: boolean }) {
  const d = (path: string) => <Path d={path} />;
  const body =
    name === 'back' ? d('M15 5l-7 7 7 7')
    : name === 'plus' ? d('M12 5v14M5 12h14')
    : name === 'check' ? d('M5 12l5 5 9-10')
    : name === 'shuffle' ? d('M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5')
    : name === 'thumb' ? d('M7 11v9H4v-9h3zM7 11l4-8a2 2 0 012 2v4h5.5a2 2 0 012 2.3l-1.2 6A2 2 0 0117.3 20H7')
    : name === 'sunrise' ? d('M7 17a5 5 0 0110 0M3 17h18M12 5v3M5.6 9.6l1.5 1.5M18.4 9.6l-1.5 1.5')
    : name === 'moon' ? d('M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z')
    : name === 'bowl' ? (<><Path d="M3 11h18a8 8 0 01-8 8h-2a8 8 0 01-8-8z" /><Path d="M8 7c0-1.5 1-2 1-3M12 7c0-1.5 1-2 1-3M16 7c0-1.5 1-2 1-3" /></>)
    : name === 'x' ? d('M6 6l12 12M18 6L6 18')
    : name === 'egg' ? d('M12 3c3.5 0 6 5 6 9a6 6 0 01-12 0c0-4 2.5-9 6-9z')
    : name === 'leaf' ? d('M5 19c0-8 5-14 14-14 0 9-6 14-14 14zM5 19l7-7')
    : name === 'sprout' ? d('M12 20v-8M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14c0-3 2-5 6-5 0 3-2 5-6 5z')
    : name === 'meat' ? (<><Path d="M15 4a5.5 5.5 0 013.9 9.4L14 18.3 9.7 14l4.9-4.9A5.5 5.5 0 0115 4z" /><Path d="M10 13.5L5 18.5M5 18.5l-1.5-.5M5 18.5l.5 1.5" /></>)
    : name === 'target' ? (<><Circle cx="12" cy="12" r="9" /><Circle cx="12" cy="12" r="5" /><Circle cx="12" cy="12" r="1" /></>)
    : name === 'search' ? (<><Circle cx="11" cy="11" r="7" /><Path d="M20 20l-4-4" /></>)
    : name === 'info' ? (<><Circle cx="12" cy="12" r="9" /><Path d="M12 11v5M12 8h.01" /></>)
    : name === 'sun' ? (<><Circle cx="12" cy="12" r="4" /><Path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" /></>)
    : (<><Path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><Circle cx="15" cy="7" r="2" /><Circle cx="9" cy="17" r="2" /></>);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={flip ? { transform: [{ rotate: '180deg' }] } : undefined}>
      {body}
    </Svg>
  );
}

const iconFor = (minutes: number): IconName => (minutes < 11 * 60 ? 'sunrise' : minutes < 17 * 60 ? 'sun' : 'moon');
const hair = { borderWidth: 1, borderColor: color.line } as const;
const slotsOf = (f: { slots: MealSlot[] | null }): MealSlot[] => f.slots ?? defaultSlots();
const clockText = (m: number) => timeText(new Date(new Date().setHours(Math.floor(m / 60), m % 60, 0, 0)).getTime());

function RoundBtn({ label, onPress, size = 44, children, bg = color.surface }: { label: string; onPress: () => void; size?: number; children: ReactNode; bg?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, ...hair, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
      {children}
    </Pressable>
  );
}

const GOAL_LINE = { build: 'Muscle goal: more calories and protein', lose: 'Fat loss goal: fewer calories, protein kept high', maintain: 'Steady goal: calories that match your day' } as const;

/* ---------- the menu ---------- */

type Pick = { optionIndex: number };
type Dish = MenuOption['dish'];

/** The Food screen: what you ate, a suggested meal for each slot, and a way to log anything else. Days ahead show the plan only. */
export function FoodWithMenu({ api, now, weightKg, days, kinds, training, loadOn, onMore, onAdd, onEdit, onTargets, onFasting, onPrefs, onShop }: { api: FoodApi; now: number; weightKg: number | null; days: boolean[]; kinds: ('gym' | 'run')[]; training: (ts: number) => Training | null; loadOn: (ts: number) => SessionLoad; onMore: () => void; onAdd: (slotId: string) => void; onEdit: (m: Meal) => void; onTargets: () => void; onFasting: () => void; onPrefs: () => void; onShop: () => void }) {
  const { f, change, saveMeal, undo, restore } = api;
  const [dayIdx, setDayIdx] = useState(0);
  const [picks, setPicks] = useState<Record<string, Pick>>({});
  const [shuffled, setShuffled] = useState<Record<string, { prefs: FoodPrefs; slot: MenuSlot }>>({});
  const [sheet, setSheet] = useState<{ o: MenuOption; slotId: string } | null>(null);
  const [nudge, setNudge] = useState<Dish | null>(null);
  const [toast, setToast] = useState<{ text: string; undo: () => void } | null>(null);

  const slots = slotsOf(f);
  const prefs = f.prefs;
  const safety = safetyOf(f.targets.health);
  const today = startOfDay(now);
  const goal = f.targets.goal;

  const trainKey = JSON.stringify(Array.from({ length: 7 }, (_, i) => [training(today + i * DAY + 12 * 3_600_000), loadOn(today + i * DAY + 12 * 3_600_000)]));
  const week = useMemo(() => {
    const recent = recentDishes(f.meals, now);
    const usual = usualDishes(f.meals, now);
    const list = Array.from({ length: 7 }, (_, i) => {
      const dayStart = today + i * DAY;
      const t = targetFor(f.targets, weightKg, dayTypeOf(days, kinds, dayStart + 12 * 3_600_000), loadOn(dayStart + 12 * 3_600_000));
      const tr = training(dayStart + 12 * 3_600_000);
      return { dayStart, kcal: t.kcal, protein: t.protein ?? null, workoutMin: tr?.min ?? null, load: tr?.load, eaten: i === 0 ? eatenBySlot(slots, f.meals, today) : undefined };
    });
    return buildWeek({ goal, slots, prefs, recent, usual, hide: safety.hideFood || safety.noSuggest }, list, Math.floor(today / DAY));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.meals, f.targets, prefs, slots, weightKg, days, kinds, trainKey, today]);


  const menu = week[dayIdx];
  const dayStart = today + dayIdx * DAY;
  const dayTarget = targetFor(f.targets, weightKg, dayTypeOf(days, kinds, dayStart + 12 * 3_600_000), loadOn(dayStart + 12 * 3_600_000));
  const isToday = dayIdx === 0;
  const eatenToday = totalsOf(f, now);
  const leftToday = dayTarget.kcal - eatenToday.kcal;
  const pctToday = dayTarget.kcal > 0 ? Math.min(100, (eatenToday.kcal / dayTarget.kcal) * 100) : 0;
  const fs = fastState(f.fast, now);
  const current = slotAt(slots, now);
  const todaysLogged = f.meals.filter((m) => m.t >= today && m.t < today + DAY);
  const dayName = (i: number) => (i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : new Date(today + i * DAY).toLocaleDateString('en-GB', { weekday: 'short' }));

  const setPrefs = (fn: (p: FoodPrefs) => FoodPrefs) => change((x) => ({ ...x, prefs: fn(x.prefs) }));
  const log = (o: MenuOption, slotId: string) => {
    saveMeal(mealFromOption(o, slotId, Date.now()), false);
    setSheet(null);
  };
  const like = (id: string) => setPrefs((p) => toggleLike(p, id));
  const notMe = (d: Dish) => {
    const r = notForMe(prefs, d.id, d.good != null);
    setPrefs(() => r.prefs);
    setSheet(null);
    if (r.nudge) setNudge(d);
    else setToast({ text: `${d.name} hidden`, undo: () => { setPrefs((p) => clearMark(p, d.id)); setToast(null); } });
  };
  const shuffle = (ms: MenuSlot) => {
    const key = `${dayIdx}:${ms.slot.id}`;
    const shown = ms.options.map((o) => o.dish.id);
    const seed = Math.floor(today / DAY) + dayIdx * 31 + ((shuffled[key] ? 1 : 0) + Object.keys(shuffled).length + 1) * 977;
    const s = shuffleSlot({ kcal: dayTarget.kcal, protein: dayTarget.protein ?? null, goal, slots, prefs, recent: recentDishes(f.meals, now), usual: usualDishes(f.meals, now), seed }, ms.slot.id, shown);
    if (!s) return;
    setShuffled((x) => ({ ...x, [key]: { prefs, slot: s } }));
    setPicks((x) => ({ ...x, [key]: { optionIndex: 0 } }));
  };

  const shownSlot = (ms: MenuSlot): MenuSlot => {
    const sh = shuffled[`${dayIdx}:${ms.slot.id}`];
    return sh && sh.prefs === prefs ? sh.slot : ms;
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ ...page, gap: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View>
            <Text style={{ fontFamily: font.display, fontSize: 30, color: color.text }}>Food</Text>
            <T size={14} tint={color.text2}>{`${new Date(dayStart).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} · ${dayTypeLabel(dayTypeOf(days, kinds, dayStart + 12 * 3_600_000))}`}</T>
          </View>
          <RoundBtn label="Food settings" onPress={onMore} size={44}><Text style={{ fontFamily: font.bold, fontSize: 22, lineHeight: 24, color: color.text }}>⋯</Text></RoundBtn>
        </View>

        {safety.hideFood || safety.noSuggest ? (
          <View style={{ backgroundColor: color.surface, ...hair, borderRadius: 22, padding: 18, gap: 4 }}>
            <T size={17} weight="bold">No menu for you</T>
            <T size={14} tint={color.text2}>Your health answers turn off meal suggestions. You can still log what you eat.</T>
          </View>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {Array.from({ length: 7 }, (_, i) => {
                const on = i === dayIdx;
                const dt = new Date(today + i * DAY);
                return (
                  <Pressable key={i} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={dayName(i)} onPress={() => setDayIdx(i)} style={({ pressed }) => ({ width: 52, height: 64, borderRadius: 18, backgroundColor: on ? color.yellow : color.surface, ...(on ? {} : hair), alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
                    <Text style={{ fontFamily: font.bold, fontSize: 12, color: on ? color.ink : color.text }}>{i === 0 ? 'Today' : dt.toLocaleDateString('en-GB', { weekday: 'short' })}</Text>
                    <Text style={{ fontFamily: font.bold, fontSize: 17, color: on ? color.ink : color.text }}>{dt.getDate()}</Text>
                    {i === 0 ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: on ? color.ink : color.yellow, marginTop: 3 }} /> : <View style={{ height: 8 }} />}
                  </Pressable>
                );
              })}
            </ScrollView>

            {isToday ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Calories and protein targets" onPress={onTargets}>
                <View style={{ backgroundColor: color.surface, ...hair, borderRadius: 22, padding: 18, gap: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
                    <Ring pct={pctToday} size={92} stroke={11}>
                      <Text style={{ fontFamily: font.display, fontSize: 20, color: color.text }}>{`${Math.round(pctToday)}%`}</Text>
                    </Ring>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T size={13} tint={color.text2}>Calories</T>
                      <Text style={{ fontFamily: font.display, fontSize: 30, color: color.text, fontVariant: ['tabular-nums'] }}>{leftToday >= 0 ? `${leftToday.toLocaleString()} left` : `${(-leftToday).toLocaleString()} over`}</Text>
                      <T size={13} tint={color.text2}>{`${eatenToday.kcal.toLocaleString()} of ${dayTarget.kcal.toLocaleString()} eaten`}</T>
                    </View>
                  </View>
                  {dayTarget.protein ? (
                    <View style={{ gap: 6 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <T size={13} tint={color.text2}>Protein</T>
                        <T size={13} tint={color.text2}>{`${eatenToday.protein} of ${dayTarget.protein} g`}</T>
                      </View>
                      <FillBar pct={Math.min(100, (eatenToday.protein / dayTarget.protein) * 100)} tint={color.water} height={8} label="Protein eaten today" />
                    </View>
                  ) : <T size={13} tint={color.text2}>Add your weight in Water settings for a protein target.</T>}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    {menu.onTarget ? <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: color.okBg }}><Text style={{ fontFamily: font.bold, fontSize: 13, color: color.ok }}>Menu on target</Text></View> : null}
                    <T size={12} tint={color.text2}>Dish numbers are estimates.</T>
                  </View>
                </View>
              </Pressable>
            ) : (
              <View style={{ backgroundColor: color.surface, ...hair, borderRadius: 22, padding: 18, gap: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <T size={16} weight="bold">{`${dayTypeLabel(dayTypeOf(days, kinds, dayStart + 12 * 3_600_000))} plan`}</T>
                    <T size={13} tint={color.text2}>{GOAL_LINE[goal]}</T>
                  </View>
                  {menu.onTarget ? <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: color.okBg }}><Text style={{ fontFamily: font.bold, fontSize: 13, color: color.ok }}>On target</Text></View> : null}
                </View>
                <View style={{ flexDirection: 'row', gap: 16 }}>
                  <View style={{ flex: 1, gap: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
                      <Text style={{ fontFamily: font.display, fontSize: 26, color: color.text, fontVariant: ['tabular-nums'] }}>{menu.kcal.toLocaleString()}</Text>
                      <T size={13} tint={color.text2}>kcal planned</T>
                    </View>
                    <FillBar pct={dayTarget.kcal ? Math.min(100, (menu.kcal / dayTarget.kcal) * 100) : 0} tint={color.yellow} height={8} label="Planned calories against target" />
                  </View>
                  {dayTarget.protein ? (
                    <View style={{ flex: 1, gap: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
                        <Text style={{ fontFamily: font.display, fontSize: 26, color: color.text, fontVariant: ['tabular-nums'] }}>{menu.protein}</Text>
                        <T size={13} tint={color.text2}>g protein</T>
                      </View>
                      <FillBar pct={Math.min(100, (menu.protein / dayTarget.protein) * 100)} tint={color.water} height={8} label="Planned protein against target" />
                    </View>
                  ) : null}
                </View>
                <T size={12} tint={color.text2}>You are planning ahead. Log meals on the day.</T>
              </View>
            )}

            {f.fast.enabled && isToday ? (
              <Pressable accessibilityRole="button" onPress={onFasting} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, minHeight: 36, opacity: pressed ? 0.6 : 1 })}>
                <T size={14} weight="semibold" tint={fs.eating ? color.ok : color.yellow}>{fs.eating ? 'Eating window open' : 'Fasting'}</T>
                <T size={14} tint={color.text2}>{fs.eating ? `${hm(fs.changeAt - now)} left, closes ${timeText(fs.changeAt)}` : `${hm(fs.changeAt - now)} until ${timeText(fs.changeAt)}`}</T>
              </Pressable>
            ) : null}

            {menu.tip ? (
              <View style={{ backgroundColor: color.surface, ...hair, borderRadius: 18, padding: 14, gap: 4 }}>
                <T size={13} weight="bold" tint={color.yellow}>Before you train</T>
                <T size={14}>{menu.tip}</T>
              </View>
            ) : null}

            {menu.slots.map((raw) => {
              const ms = shownSlot(raw);
              const key = `${dayIdx}:${ms.slot.id}`;
              const head = (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center' }}>
                    <Ic name={iconFor(ms.slot.minutes)} stroke={color.yellow} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <Text style={{ fontFamily: font.display, fontSize: 18, lineHeight: 22, color: color.text }}>{ms.slot.name}</Text>
                      {isToday && current?.id === ms.slot.id ? <View style={{ height: 24, paddingHorizontal: 10, borderRadius: 12, backgroundColor: color.yellow, justifyContent: 'center' }}><Text style={{ fontFamily: font.bold, fontSize: 12, color: color.ink }}>Now</Text></View> : null}
                      {ms.beforeWorkout ? <View style={{ height: 24, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: color.yellow, justifyContent: 'center' }}><Text style={{ fontFamily: font.bold, fontSize: 12, color: color.yellow }}>Before workout</Text></View> : null}
                      {ms.afterWorkout ? <View style={{ height: 24, paddingHorizontal: 10, borderRadius: 12, backgroundColor: color.yellow, justifyContent: 'center' }}><Text style={{ fontFamily: font.bold, fontSize: 12, color: color.ink }}>After workout</Text></View> : null}
                    </View>
                    <T size={13} tint={color.text2}>{`${clockText(ms.slot.minutes)} · about ${ms.budget.kcal} kcal`}</T>
                  </View>
                  {isToday ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={`Add food to ${ms.slot.name}`} onPress={() => onAdd(ms.slot.id)} hitSlop={4} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: color.yellow, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
                      <Ic name="plus" size={22} stroke={color.ink} />
                    </Pressable>
                  ) : null}
                </View>
              );
              if (ms.logged) {
                const items = isToday ? bySlot(slots, todaysLogged)[ms.slot.id] ?? [] : [];
                if (!items.length) {
                  return (
                    <View key={ms.slot.id} style={{ gap: 10 }}>
                      {head}
                      <View style={{ backgroundColor: color.okBg, borderWidth: 1, borderColor: color.ok, borderRadius: 22, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: color.ok, alignItems: 'center', justifyContent: 'center' }}><Ic name="check" size={24} stroke={color.black} /></View>
                        <View style={{ flex: 1 }}><T size={17} weight="bold">Logged</T><T size={14} tint={color.text2}>Already counted in today&apos;s total.</T></View>
                      </View>
                    </View>
                  );
                }
                return (
                  <View key={ms.slot.id} style={{ gap: 10 }}>
                    {head}
                    {items.map((m) => (
                      <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`Edit ${m.name}`} onPress={() => onEdit(m)} style={({ pressed }) => ({ backgroundColor: color.okBg, borderWidth: 1, borderColor: color.ok, borderRadius: 22, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14, opacity: pressed ? 0.8 : 1 })}>
                        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: color.ok, alignItems: 'center', justifyContent: 'center' }}><Ic name="check" size={24} stroke={color.black} /></View>
                        <View style={{ flex: 1 }}>
                          <T size={17} weight="bold">{m.name}</T>
                          <T size={14} tint={color.text2}>{`Logged ${timeText(m.t)} · ${m.kcal} kcal${m.protein != null ? ` · ${m.protein} g protein` : ''}`}</T>
                        </View>
                        <T size={22} tint={color.text2}>›</T>
                      </Pressable>
                    ))}
                  </View>
                );
              }
              const usualTop = isToday ? usualFor(f.meals, f.saved, slots, ms.slot.id, now, 1)[0] ?? null : null;
              const idx = Math.min(picks[key]?.optionIndex ?? 0, Math.max(0, ms.options.length - 1));
              const o = ms.options[idx];
              const others = ms.options.map((x, i) => ({ x, i })).filter(({ i }) => i !== idx);
              return (
                <View key={ms.slot.id} style={{ gap: 10 }}>
                  {head}
                  <View style={{ backgroundColor: color.surface, ...hair, ...(isToday && current?.id === ms.slot.id ? { borderWidth: 2, borderColor: color.yellow } : null), borderRadius: 22, padding: 14, gap: 12 }}>
                    {o ? (
                      <>
                        <Pressable accessibilityRole="button" accessibilityLabel={`${o.dish.name}, details`} onPress={() => setSheet({ o, slotId: ms.slot.id })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, opacity: pressed ? 0.85 : 1 })}>
                          <View style={{ width: 64, height: 64, borderRadius: 18, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center' }}><Ic name="bowl" size={30} stroke={color.yellow} /></View>
                          <View style={{ flex: 1 }}>
                            <T size={17} weight="bold">{o.dish.name}</T>
                            <T size={14} tint={color.text2}>{`${portionText(o)} · ${o.kcal} kcal · ${Math.round(o.protein)} g protein`}</T>
                          </View>
                        </Pressable>
                        {o.reason ? <T size={13} weight="semibold" tint={color.ok}>{o.reason}</T> : null}
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          {isToday ? (
                            <Pressable accessibilityRole="button" accessibilityLabel={`Log ${o.dish.name} for ${ms.slot.name}`} onPress={() => log(o, ms.slot.id)} style={({ pressed }) => ({ flex: 1, height: 48, borderRadius: 24, backgroundColor: color.yellow, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                              <Ic name="plus" size={18} stroke={color.ink} />
                              <Text style={{ fontFamily: font.display, fontSize: 15, color: color.ink }}>Log this</Text>
                            </Pressable>
                          ) : <View style={{ flex: 1 }}><T size={13} tint={color.text2}>Log it on the day.</T></View>}
                          <RoundBtn size={48} bg={color.surface2} label={o.liked ? `Unlike ${o.dish.name}` : `Like ${o.dish.name}`} onPress={() => like(o.dish.id)}><Ic name="thumb" stroke={o.liked ? color.yellow : color.text} fill={o.liked ? color.yellow : 'none'} /></RoundBtn>
                          <RoundBtn size={48} bg={color.surface2} label={`Not for me: ${o.dish.name}`} onPress={() => notMe(o.dish)}><Ic name="thumb" flip /></RoundBtn>
                        </View>
                        {isToday && usualTop ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: color.surface2, borderRadius: 16, paddingVertical: 8, paddingLeft: 14, paddingRight: 8 }}>
                            <View style={{ flex: 1 }}>
                              <T size={12} tint={color.text2}>Your usual</T>
                              <T size={14} weight="semibold">{`${usualTop.name} `}<Text style={{ fontFamily: font.body, color: color.text2 }}>{`${usualTop.kcal} kcal`}</Text></T>
                            </View>
                            <Pressable accessibilityRole="button" accessibilityLabel={`Log ${usualTop.name} for ${ms.slot.name}`} onPress={() => { const t = Date.now(); saveMeal({ id: `m${t}`, t, name: usualTop.name, kcal: usualTop.kcal, protein: usualTop.protein, slot: ms.slot.id }, false); }} style={({ pressed }) => ({ height: 40, paddingHorizontal: 18, borderRadius: 20, backgroundColor: color.surface, ...hair, justifyContent: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
                              <T size={14} weight="bold">Log it</T>
                            </Pressable>
                          </View>
                        ) : null}
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
                          <Text style={{ fontFamily: font.bold, fontSize: 12, letterSpacing: 1, color: color.text2 }}>OR TRY</Text>
                          {!ms.short || others.length ? <RoundBtn size={40} bg={color.surface2} label={`Shuffle ${ms.slot.name}`} onPress={() => shuffle(ms)}><Ic name="shuffle" size={18} /></RoundBtn> : null}
                        </View>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                          {others.map(({ x, i }) => (
                            <Pressable key={x.dish.id} accessibilityRole="button" accessibilityLabel={`${x.dish.name}, ${x.kcal} kcal`} onPress={() => setPicks((p) => ({ ...p, [key]: { optionIndex: i } }))} style={({ pressed }) => ({ height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: color.surface, ...hair, flexDirection: 'row', alignItems: 'center', gap: 8, opacity: pressed ? 0.8 : 1 })}>
                              <Text style={{ fontFamily: font.semibold, fontSize: 14, color: color.text }}>{x.dish.name}</Text>
                              <Text style={{ fontFamily: font.body, fontSize: 14, color: color.text2 }}>{x.kcal}</Text>
                            </Pressable>
                          ))}
                          {isToday ? (
                            <Pressable accessibilityRole="button" accessibilityLabel={`Add other food to ${ms.slot.name}`} onPress={() => onAdd(ms.slot.id)} style={({ pressed }) => ({ height: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderStyle: 'dashed', borderColor: color.text2, flexDirection: 'row', alignItems: 'center', gap: 6, opacity: pressed ? 0.7 : 1 })}>
                              <Ic name="search" size={16} stroke={color.text2} />
                              <Text style={{ fontFamily: font.semibold, fontSize: 14, color: color.text2 }}>Other food</Text>
                            </Pressable>
                          ) : null}
                        </ScrollView>
                      </>
                    ) : (
                      <T size={14} tint={color.text2}>No dishes fit your filters for this meal.</T>
                    )}
                    {ms.short ? (
                      <Pressable accessibilityRole="button" onPress={() => onPrefs()} style={{ minHeight: 44, justifyContent: 'center' }}>
                        <T size={14} weight="semibold" tint={color.yellow}>Few dishes fit. Change what you eat</T>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              );
            })}
            <Pressable accessibilityRole="button" accessibilityLabel="Shopping list" onPress={onShop} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: color.surface, ...hair, borderRadius: 22, padding: 16, opacity: pressed ? 0.7 : 1 })}>
              <View style={{ flex: 1 }}>
                <T size={16} weight="bold">Shopping list</T>
                <T size={14} tint={color.text2}>What to buy this month for your diet and training.</T>
              </View>
              <T size={22} tint={color.text2}>›</T>
            </Pressable>
          </>
        )}
        {undo ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: color.surface2, borderRadius: 16, paddingLeft: 16 }}>
            <T size={15}>{undo.name} removed</T>
            <Pressable accessibilityRole="button" onPress={restore} style={{ minHeight: 48, paddingHorizontal: 16, justifyContent: 'center' }}>
              <T size={15} weight="bold" tint={color.yellow}>Undo</T>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      {toast ? (
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: color.surface2, borderRadius: 16, paddingLeft: 16 }}>
          <T size={15}>{toast.text}</T>
          <Pressable accessibilityRole="button" onPress={toast.undo} style={{ minHeight: 48, paddingHorizontal: 16, justifyContent: 'center' }}>
            <T size={15} weight="bold" tint={color.yellow}>Undo</T>
          </Pressable>
        </View>
      ) : null}

      {sheet ? (() => {
        const so = sheet.o;
        const sm = menu.slots.find((x) => x.slot.id === sheet.slotId);
        const pct = sm && dayTarget.kcal ? Math.round((sm.budget.kcal / dayTarget.kcal) * 100) : null;
        const setServ = (v: number) => setSheet({ ...sheet, o: rescale(so, v) });
        const stat = (big: string, small: string) => (
          <View style={{ flex: 1, backgroundColor: color.surface, ...hair, borderRadius: 18, padding: 14 }}>
            <Text style={{ fontFamily: font.display, fontSize: 24, color: color.text }}>{big}</Text>
            <T size={13} tint={color.text2}>{small}</T>
          </View>
        );
        return (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: color.black }}>
            <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
              <View style={{ backgroundColor: color.surface2, paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 24, gap: 16 }}>
                <View style={{ flexDirection: 'row' }}><RoundBtn label="Back to Food" onPress={() => setSheet(null)}><Ic name="back" /></RoundBtn></View>
                <View style={{ alignItems: 'center', paddingVertical: 6 }}><Ic name="bowl" size={72} stroke={color.yellow} /></View>
                <View>
                  <Text style={{ fontFamily: font.display, fontSize: 26, lineHeight: 32, letterSpacing: -0.5, color: color.text }}>{so.dish.name}</Text>
                  <T size={14} tint={color.text2} style={{ marginTop: 6 }}>{sm ? `${sm.slot.name} · ${clockText(sm.slot.minutes)}` : ''}</T>
                </View>
              </View>
              <View style={{ padding: 20, gap: 18 }}>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {stat(String(so.kcal), 'kcal')}
                  {stat(`${Math.round(so.protein)} g`, 'protein')}
                  {stat(String(so.servings), 'servings')}
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <RoundBtn size={48} label="Fewer servings" onPress={() => setServ(so.servings - 0.25)}><Text style={{ fontFamily: font.bold, fontSize: 22, color: color.text }}>-</Text></RoundBtn>
                  <View style={{ flex: 1, alignItems: 'center' }}><T size={16} weight="bold">Servings</T><T size={12} tint={color.text2}>{so.dish.serving}</T></View>
                  <RoundBtn size={48} label="More servings" onPress={() => setServ(so.servings + 0.25)}><Text style={{ fontFamily: font.bold, fontSize: 22, color: color.text }}>+</Text></RoundBtn>
                </View>
                {so.sides.length ? <T size={13} tint={color.text2}>{`Comes with ${so.sides.map((x) => `${x.count} ${x.dish.name.toLowerCase()}`).join(' and ')}.`}</T> : null}
                <View style={{ backgroundColor: color.okBg, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16 }}>
                  <T size={14}><Text style={{ fontFamily: font.bold, color: color.ok }}>Sized for you. </Text>{`${dayTypeLabel(dayTypeOf(days, kinds, dayStart + 12 * 3_600_000))}, ${GOAL_WORD[goal]} goal${pct != null ? `: ${sm?.slot.name.toLowerCase()} is about ${pct}% of the day` : ''}. ${so.dish.good ? `${so.dish.good}, and it` : 'It'} fits your ${DIET_LABEL[prefs.diet]} diet.`}</T>
                </View>
                <View>
                  <Text style={{ fontFamily: font.bold, fontSize: 12, letterSpacing: 1, color: color.text2, marginBottom: 6 }}>WHAT IS IN IT</Text>
                  <T size={15}>{cap([...so.dish.ingredients, ...so.sides.map((x) => x.dish.name.toLowerCase())].join(', '))}</T>
                  <T size={12} tint={color.text2} style={{ marginTop: 8 }}>Numbers are estimates for a typical plate.</T>
                </View>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Pressable accessibilityRole="button" onPress={() => { like(so.dish.id); setSheet({ ...sheet, o: { ...so, liked: !so.liked } }); }} style={({ pressed }) => ({ flex: 1, height: 52, borderRadius: 26, backgroundColor: color.surface, ...hair, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: pressed ? 0.8 : 1 })}>
                    <Ic name="thumb" size={18} stroke={so.liked ? color.yellow : color.text} fill={so.liked ? color.yellow : 'none'} />
                    <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.text }}>{so.liked ? 'Liked' : 'I like it'}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={() => notMe(so.dish)} style={({ pressed }) => ({ flex: 1, height: 52, borderRadius: 26, backgroundColor: color.surface, ...hair, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: pressed ? 0.8 : 1 })}>
                    <Ic name="thumb" size={18} flip />
                    <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.text }}>Not for me</Text>
                  </Pressable>
                </View>
                {isToday ? <Primary label={`Log to ${sm?.slot.name ?? 'meal'}`} onPress={() => log(so, sheet.slotId)} /> : <T size={13} tint={color.text2} style={{ textAlign: 'center' }}>Log it on the day.</T>}
              </View>
            </ScrollView>
          </View>
        );
      })() : null}

      {nudge ? (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setNudge(null)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)' }} />
          <View style={{ backgroundColor: color.surface, borderTopWidth: 1, borderColor: color.line, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 14, paddingHorizontal: 20, paddingBottom: 24, gap: 16 }}>
            <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: color.line }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center' }}><Ic name="bowl" size={28} stroke={color.yellow} /></View>
              <Text style={{ flex: 1, fontFamily: font.display, fontSize: 21, lineHeight: 26, letterSpacing: -0.4, color: color.text }}>Give it one more chance?</Text>
            </View>
            <T size={15}>{`${nudge.name} is good for you${nudge.good ? `: ${nudge.good.charAt(0).toLowerCase()}${nudge.good.slice(1)}` : ''}. We will keep it in your menu for now.`}</T>
            <T size={13} tint={color.text2}>If you say no again, we hide it and never show it. Allergies are different: they are hidden right away.</T>
            <Primary label="Keep it in my menu" onPress={() => setNudge(null)} />
            <Outline label="No, hide it for good" onPress={() => { const d = nudge; setPrefs((p) => hideDish(p, d.id)); setToast({ text: `${d.name} hidden`, undo: () => { setPrefs((p) => clearMark(p, d.id)); setToast(null); } }); setNudge(null); }} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** The setup and edit screen for what you eat. Opened from the first-time card and from ⋯ on Food. */
export function MenuScreen({ api, onBack }: { api: FoodApi; onBack: () => void }) {
  return <PrefsScreen api={api} first={!api.f.prefs.setUp} onBack={onBack} onDone={onBack} />;
}

const dayTypeLabel = (d: 'gym' | 'run' | 'rest') => (d === 'gym' ? 'Gym day' : d === 'run' ? 'Run day' : 'Rest day');
