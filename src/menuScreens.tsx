// Meal menu screens: what you eat (diet, allergies, dislikes), the 7-day menu, the dish sheet and the "one more chance" nudge.
// Logging is not changed: "Log this" saves a normal meal. Design: claude/irritator-meal-menu-design-2026-12-17.md
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { ALLERGENS, ALLERGEN_LABEL, DIETS, DIET_LABEL, DIET_SUB, MAX_DISLIKES, MEATS, addDislike, clearAllergens, clearMark, hideDish, markCounts, notForMe, removeDislike, setDiet, toggleAllergen, toggleLike, toggleMeat, type FoodPrefs } from './dietCore';
import { dayTypeOf, targetFor, totalsOf } from './food';
import type { FoodApi } from './foodScreens';
import { safetyOf } from './goalCore';
import { buildWeek, shuffleSlot, type MenuOption, type MenuSlot } from './menuCore';
import { dishName, eatenBySlot, mealFromOption, portionText, recentDishes, usualDishes } from './menuGlue';
import { slotsOf } from './mealScreens';
import { color, font } from './theme';
import { Button, Card, T, Toggle, topInset } from './ui';
import { FillBar } from './viz';

const DAY = 86_400_000;
const page = { paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 40, gap: 14 } as const;
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Back({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 48, justifyContent: 'center' }}>
      <T size={16} weight="semibold" tint={color.text2}>{`‹ ${label}`}</T>
    </Pressable>
  );
}

/** A pill that wraps with its neighbours. */
function Pill({ label, on, onPress, a11y, tone = 'dark' }: { label: string; on: boolean; onPress: () => void; a11y?: string; tone?: 'dark' | 'danger' }) {
  const bg = on ? (tone === 'danger' ? color.text : color.yellow) : color.surface2;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y ?? label} accessibilityState={{ selected: on }} onPress={onPress} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 16, borderRadius: 999, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <Text style={{ fontFamily: font.semibold, fontSize: 15, color: on ? color.ink : color.text }}>{label}</Text>
    </Pressable>
  );
}

const Wrap = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;

/** A bottom sheet over the screen. */
function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.62)' }} />
      <View style={{ backgroundColor: color.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 32, gap: 12, maxHeight: '88%' }}>{children}</View>
    </View>
  );
}

/* ---------- what you eat ---------- */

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

  const add = () => {
    if (!word.trim()) return;
    set((x) => addDislike(x, word));
    setWord('');
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={page} keyboardShouldPersistTaps="handled">
        <Back label={first && step === 'avoid' ? 'Diet' : first ? 'Food' : 'Menu'} onPress={() => (first && step === 'avoid' ? setStep('diet') : onBack())} />
        <View>
          <T size={30} weight="bold" style={{ fontFamily: font.display }}>{first ? (step === 'diet' ? 'What do you eat?' : 'What should we leave out?') : 'What you eat'}</T>
          <T size={14} tint={color.text2} style={{ marginTop: 4 }}>{first ? 'Your menu only uses dishes that fit. Allergies are never shown.' : 'Changes apply to your menu at once.'}</T>
        </View>

        {showDiet ? (
          <>
            {DIETS.map((d) => {
              const on = p.diet === d;
              return (
                <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => set((x) => setDiet(x, d))} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}>
                  <Card pad={18} bg={on ? color.yellow : color.surface} style={{ gap: 2 }}>
                    <T size={20} weight="bold" tint={on ? color.ink : color.text}>{DIET_LABEL[d]}</T>
                    <T size={14} tint={on ? color.inkSoft : color.text2}>{DIET_SUB[d]}</T>
                  </Card>
                </Pressable>
              );
            })}
            {p.diet === 'nonveg' ? (
              <Card pad={16}>
                <T size={15} weight="semibold">Which meats do you eat?</T>
                <T size={13} tint={color.text2}>Leave all off to include every kind.</T>
                <Wrap>{MEATS.map((m) => <Pill key={m} label={cap(m)} on={p.meats.includes(m)} onPress={() => set((x) => toggleMeat(x, m))} />)}</Wrap>
              </Card>
            ) : null}
          </>
        ) : null}

        {showAvoid ? (
          <>
            <Card pad={16}>
              <T size={15} weight="semibold">Allergies</T>
              <T size={13} tint={color.text2}>Any dish with these is hidden right away.</T>
              <Wrap>
                <Pill label="None" on={p.allergens.length === 0} onPress={() => set(clearAllergens)} />
                {ALLERGENS.map((a) => <Pill key={a} label={ALLERGEN_LABEL[a]} on={p.allergens.includes(a)} onPress={() => set((x) => toggleAllergen(x, a))} />)}
              </Wrap>
            </Card>
            <Card pad={16}>
              <T size={15} weight="semibold">Foods you don't like</T>
              <T size={13} tint={color.text2}>Type a food, such as mushroom or bitter gourd.</T>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput value={word} onChangeText={setWord} onSubmitEditing={add} returnKeyType="done" maxLength={30} placeholder="Add a food" placeholderTextColor={color.text2} accessibilityLabel="Food you don't like" style={{ flex: 1, height: 52, borderRadius: 16, backgroundColor: color.surface2, paddingHorizontal: 16, fontFamily: font.body, fontSize: 16, color: color.text }} />
                <Pressable accessibilityRole="button" accessibilityLabel="Add" disabled={p.dislikes.length >= MAX_DISLIKES} onPress={add} style={{ height: 52, paddingHorizontal: 18, borderRadius: 16, backgroundColor: color.yellow, justifyContent: 'center' }}>
                  <T size={15} weight="bold" tint={color.ink}>Add</T>
                </Pressable>
              </View>
              {p.dislikes.length ? <Wrap>{p.dislikes.map((w) => <Pill key={w} label={`${w}  ×`} a11y={`Remove ${w}`} on={false} onPress={() => set((x) => removeDislike(x, w))} />)}</Wrap> : null}
            </Card>
            <Card pad={16} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <T size={15} weight="semibold">Ask once before hiding healthy foods</T>
                  <T size={13} tint={color.text2}>If you tap "Not for me" on a food that is good for your goal, you see why once. Tap it again and it is gone.</T>
                </View>
                <Toggle on={p.askBeforeHiding} label="Ask before hiding healthy foods" onPress={() => set((x) => ({ ...x, askBeforeHiding: !x.askBeforeHiding }))} />
              </View>
            </Card>
          </>
        ) : null}

        {!first && marked.length ? (
          <Card pad={16}>
            <T size={15} weight="semibold">{`Foods you marked (${counts.liked} liked, ${counts.hidden} hidden)`}</T>
            {marked.map(([id, m]) => (
              <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}>
                <T size={15} style={{ flex: 1 }}>{`${m === 'like' ? '♥ ' : ''}${dishName(id)}`}</T>
                <T size={13} tint={color.text2}>{m === 'like' ? 'Liked' : 'Hidden'}</T>
                <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${dishName(id)}`} onPress={() => set((x) => clearMark(x, id))} style={{ minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' }}>
                  <T size={14} weight="bold" tint={color.yellow}>{m === 'like' ? 'Remove' : 'Show again'}</T>
                </Pressable>
              </View>
            ))}
          </Card>
        ) : null}

        {first && step === 'diet' ? <Button label="Continue" onPress={() => setStep('avoid')} /> : null}
        {first && step === 'avoid' ? <Button label="Show my menu" onPress={() => { set((x) => ({ ...x, setUp: true })); onDone(); }} /> : null}
        <T size={13} tint={color.text2}>Calories and protein are estimates. Tap a meal after you log it to change its numbers.</T>
      </ScrollView>
    </View>
  );
}

/* ---------- the menu ---------- */

type Pick = { optionIndex: number };
type Dish = MenuOption['dish'];

export function MenuScreen({ api, now, weightKg, days, kinds, workoutMin, onBack }: { api: FoodApi; now: number; weightKg: number | null; days: boolean[]; kinds: ('gym' | 'run')[]; workoutMin: number | null; onBack: () => void }) {
  const { f, change, saveMeal } = api;
  const [editing, setEditing] = useState(false);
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

  const week = useMemo(() => {
    const recent = recentDishes(f.meals, now);
    const usual = usualDishes(f.meals, now);
    const list = Array.from({ length: 7 }, (_, i) => {
      const dayStart = today + i * DAY;
      const t = targetFor(f.targets, weightKg, dayTypeOf(days, kinds, dayStart + 12 * 3_600_000));
      return { dayStart, kcal: t.kcal, protein: t.protein ?? null, workoutMin: i === 0 ? workoutMin : null, eaten: i === 0 ? eatenBySlot(slots, f.meals, today) : undefined };
    });
    return buildWeek({ goal, slots, prefs, recent, usual, hide: safety.hideFood || safety.noSuggest }, list, Math.floor(today / DAY));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.meals, f.targets, prefs, slots, weightKg, days, kinds, workoutMin, today]);

  if (!prefs.setUp) return <PrefsScreen api={api} first onBack={onBack} onDone={() => {}} />;
  if (editing) return <PrefsScreen api={api} first={false} onBack={() => setEditing(false)} onDone={() => setEditing(false)} />;

  const menu = week[dayIdx];
  const dayStart = today + dayIdx * DAY;
  const dayTarget = targetFor(f.targets, weightKg, dayTypeOf(days, kinds, dayStart + 12 * 3_600_000));
  const isToday = dayIdx === 0;
  const eatenToday = totalsOf(f, now);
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
      <ScrollView contentContainerStyle={page}>
        <Back label="Food" onPress={onBack} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View>
            <T size={30} weight="bold" style={{ fontFamily: font.display }}>Menu</T>
            <T size={14} tint={color.text2}>Built around your goal and your day</T>
          </View>
          <Pressable accessibilityRole="button" onPress={() => setEditing(true)} style={{ minHeight: 44, justifyContent: 'center' }}>
            <T size={15} weight="bold" tint={color.yellow}>What you eat</T>
          </Pressable>
        </View>

        {safety.hideFood || safety.noSuggest ? (
          <Card pad={18}>
            <T size={17} weight="bold">No menu for you</T>
            <T size={14} tint={color.text2}>Your health answers turn off meal suggestions. You can still log what you eat.</T>
          </Card>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {Array.from({ length: 7 }, (_, i) => <Pill key={i} label={dayName(i)} on={i === dayIdx} onPress={() => setDayIdx(i)} />)}
            </ScrollView>

            <Card pad={18} radius={28} style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <T size={14} weight="semibold" tint={color.text2}>{dayTarget.kcal ? `${isToday ? 'Today' : dayName(dayIdx)}'s menu` : 'Menu'}</T>
                <T size={13} tint={color.text2}>{dayTypeLabel(dayTypeOf(days, kinds, dayStart + 12 * 3_600_000))}</T>
              </View>
              <View style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T size={13} tint={color.text2}>Calories</T>
                  <T size={13} tint={color.text2}>{`${menu.kcal.toLocaleString()} of ${dayTarget.kcal.toLocaleString()}`}</T>
                </View>
                <FillBar pct={dayTarget.kcal ? Math.min(100, (menu.kcal / dayTarget.kcal) * 100) : 0} tint={color.yellow} height={8} label="Menu calories against target" />
              </View>
              {dayTarget.protein ? (
                <View style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <T size={13} tint={color.text2}>Protein</T>
                    <T size={13} tint={color.text2}>{`${menu.protein} of ${dayTarget.protein} g`}</T>
                  </View>
                  <FillBar pct={Math.min(100, (menu.protein / dayTarget.protein) * 100)} tint={color.ok} height={8} label="Menu protein against target" />
                </View>
              ) : null}
              {isToday && eatenToday.count ? <T size={13} tint={color.text2}>{`Includes ${eatenToday.kcal} kcal you already logged.`}</T> : null}
            </Card>

            {menu.slots.map((raw) => {
              const ms = shownSlot(raw);
              const key = `${dayIdx}:${ms.slot.id}`;
              if (ms.logged) {
                return (
                  <Card key={ms.slot.id} pad={16} style={{ gap: 2 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <T size={18} weight="bold">{ms.slot.name}</T>
                      <T size={13} weight="bold" tint={color.ok}>Logged</T>
                    </View>
                    <T size={13} tint={color.text2}>Already counted in today's total.</T>
                  </Card>
                );
              }
              const idx = Math.min(picks[key]?.optionIndex ?? 0, Math.max(0, ms.options.length - 1));
              const o = ms.options[idx];
              const others = ms.options.map((x, i) => ({ x, i })).filter(({ i }) => i !== idx);
              return (
                <Card key={ms.slot.id} pad={16} style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <T size={18} weight="bold">{ms.slot.name}</T>
                    {ms.afterWorkout ? <View style={{ height: 22, paddingHorizontal: 8, borderRadius: 11, backgroundColor: color.yellow, justifyContent: 'center' }}><Text style={{ fontFamily: font.bold, fontSize: 12, color: color.ink }}>After workout</Text></View> : null}
                    <View style={{ flex: 1 }} />
                    <T size={13} tint={color.text2}>{`about ${ms.budget.kcal} kcal`}</T>
                  </View>
                  {o ? (
                    <>
                      <Pressable accessibilityRole="button" accessibilityLabel={`${o.dish.name}, details`} onPress={() => setSheet({ o, slotId: ms.slot.id })} style={({ pressed }) => ({ backgroundColor: color.surface2, borderRadius: 20, padding: 16, gap: 4, opacity: pressed ? 0.85 : 1 })}>
                        <T size={20} weight="bold">{`${o.dish.name}${o.liked ? '  ♥' : ''}`}</T>
                        <T size={14} tint={color.text2}>{portionText(o)}</T>
                        <T size={15} weight="semibold">{`${o.kcal} kcal · ${Math.round(o.protein)} g protein`}</T>
                        {o.reason ? <T size={13} tint={color.ok}>{o.reason}</T> : null}
                      </Pressable>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        {isToday ? (
                          <Pressable accessibilityRole="button" accessibilityLabel={`Log ${o.dish.name} for ${ms.slot.name}`} onPress={() => log(o, ms.slot.id)} style={({ pressed }) => ({ flex: 1, height: 52, borderRadius: 16, backgroundColor: color.yellow, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                            <T size={16} weight="bold" tint={color.ink}>Log this</T>
                          </Pressable>
                        ) : <View style={{ flex: 1, justifyContent: 'center' }}><T size={13} tint={color.text2}>You can log it on the day.</T></View>}
                        <Pressable accessibilityRole="button" accessibilityLabel={o.liked ? `Unlike ${o.dish.name}` : `Like ${o.dish.name}`} onPress={() => like(o.dish.id)} style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={{ fontSize: 22, color: o.liked ? color.yellow : color.text2 }}>{o.liked ? '♥' : '♡'}</Text>
                        </Pressable>
                        <Pressable accessibilityRole="button" accessibilityLabel={`Not for me: ${o.dish.name}`} onPress={() => notMe(o.dish)} style={{ height: 52, paddingHorizontal: 14, borderRadius: 16, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center' }}>
                          <T size={14} weight="semibold">Not for me</T>
                        </Pressable>
                      </View>
                      {others.length ? (
                        <View style={{ gap: 6 }}>
                          <T size={12} weight="semibold" tint={color.text2}>Or try</T>
                          <Wrap>{others.map(({ x, i }) => <Pill key={x.dish.id} label={x.dish.name} on={false} onPress={() => setPicks((p) => ({ ...p, [key]: { optionIndex: i } }))} />)}</Wrap>
                        </View>
                      ) : null}
                    </>
                  ) : (
                    <T size={14} tint={color.text2}>No dishes fit your filters for this meal.</T>
                  )}
                  {ms.short ? (
                    <Pressable accessibilityRole="button" onPress={() => setEditing(true)} style={{ minHeight: 44, justifyContent: 'center' }}>
                      <T size={14} weight="semibold" tint={color.yellow}>Few dishes fit. Change what you eat</T>
                    </Pressable>
                  ) : (
                    <Pressable accessibilityRole="button" accessibilityLabel={`Shuffle ${ms.slot.name}`} onPress={() => shuffle(ms)} style={{ minHeight: 44, justifyContent: 'center' }}>
                      <T size={14} weight="semibold" tint={color.text2}>Shuffle</T>
                    </Pressable>
                  )}
                </Card>
              );
            })}
            <T size={13} tint={color.text2}>Calories and protein are estimates for a typical plate.</T>
          </>
        )}
      </ScrollView>

      {toast ? (
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: color.surface2, borderRadius: 16, paddingLeft: 16 }}>
          <T size={15}>{toast.text}</T>
          <Pressable accessibilityRole="button" onPress={toast.undo} style={{ minHeight: 48, paddingHorizontal: 16, justifyContent: 'center' }}>
            <T size={15} weight="bold" tint={color.yellow}>Undo</T>
          </Pressable>
        </View>
      ) : null}

      {sheet ? (
        <Sheet onClose={() => setSheet(null)}>
          <ScrollView contentContainerStyle={{ gap: 10 }}>
            <T size={24} weight="bold" style={{ fontFamily: font.display }}>{sheet.o.dish.name}</T>
            <T size={15} tint={color.text2}>{portionText(sheet.o)}</T>
            <T size={17} weight="bold">{`${sheet.o.kcal} kcal · ${Math.round(sheet.o.protein)} g protein`}</T>
            {sheet.o.dish.good ? <T size={14} tint={color.ok}>{sheet.o.dish.good}</T> : null}
            {sheet.o.reason ? <T size={14} tint={color.text2}>{sheet.o.reason}</T> : null}
            <T size={13} tint={color.text2}>{`Made with ${[sheet.o.dish.ingredients.join(', '), ...sheet.o.sides.map((s) => s.dish.name.toLowerCase())].filter(Boolean).join(', ')}`}</T>
            <T size={12} tint={color.text2}>Numbers are estimates for a typical plate.</T>
          </ScrollView>
          {isToday ? <Button label="Log this" onPress={() => log(sheet.o, sheet.slotId)} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Button label={sheet.o.liked ? 'Liked ♥' : 'Like ♡'} bg={color.surface2} fg={color.text} height={52} onPress={() => { like(sheet.o.dish.id); setSheet({ ...sheet, o: { ...sheet.o, liked: !sheet.o.liked } }); }} /></View>
            <View style={{ flex: 1 }}><Button label="Not for me" bg={color.surface2} fg={color.text} height={52} onPress={() => notMe(sheet.o.dish)} /></View>
          </View>
        </Sheet>
      ) : null}

      {nudge ? (
        <Sheet onClose={() => setNudge(null)}>
          <T size={22} weight="bold" style={{ fontFamily: font.display }}>Give it one more chance?</T>
          <T size={15} tint={color.text2}>{`${nudge.name} is good for you: ${nudge.good ? nudge.good.charAt(0).toLowerCase() + nudge.good.slice(1) : 'it fits your goal'}.`}</T>
          <T size={14} tint={color.text2}>If you still don't like it, we won't show it again.</T>
          <Button label="Keep it for now" onPress={() => setNudge(null)} />
          <Button label="Hide it for good" bg={color.surface2} fg={color.text} onPress={() => { setPrefs((p) => hideDish(p, nudge.id)); setToast({ text: `${nudge.name} hidden`, undo: () => { setPrefs((p) => clearMark(p, nudge.id)); setToast(null); } }); setNudge(null); }} />
        </Sheet>
      ) : null}
    </View>
  );
}

const dayTypeLabel = (d: 'gym' | 'run' | 'rest') => (d === 'gym' ? 'Gym day' : d === 'run' ? 'Run day' : 'Rest day');
