// Food by meal slots: Food home, add to a slot, and the slots editor. Design: claude/irritator-meal-page-redesign-design.md
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { newId } from './id';
import { Ring } from './art';
import { atMinutes, dayTypeOf, fastState, hasProfile, hm, mealProblem, parseNum, recentMeals, scaleFor, searchFoods, targetFor, todaysMeals, totalsOf, type Food, type Hit, type Meal } from './food';
import type { FoodApi } from './foodScreens';
import { findDishes, scaleDish, type Dish } from './localFoods';
import { safetyOf } from './goalCore';
import { time12, timeText } from './phase';
import { bySlot, defaultSlots, MAX_SLOTS, nameFor, normalizeSlots, slotAt, slotKcal, suggestSlots, usualFor, type MealSlot, type Usual } from './slotCore';
import { FoodWithMenu } from './menuScreens';
import type { Training } from './menuGlue';
import type { SessionLoad } from './foodCore';
import { useTimePicker } from './timePicker';
import { color, font } from './theme';
import { Button, Card, T, Toggle, topInset } from './ui';
import { FillBar } from './viz';

const DAY_NAME = { gym: 'Gym day', run: 'Run day', rest: 'Rest day' } as const;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const page = { paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 40, gap: 14 } as const;
const input = { height: 54, borderRadius: 16, backgroundColor: color.surface2, paddingHorizontal: 16, fontFamily: font.body, fontSize: 17, color: color.text } as const;
const clock = (m: number) => time12(Math.floor(m / 60), m % 60);

function Plus({ label, onPress, size = 44 }: { label: string; onPress: () => void; size?: number }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, backgroundColor: color.yellow, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <Text style={{ fontFamily: font.bold, fontSize: 26, lineHeight: 28, color: color.ink }}>+</Text>
    </Pressable>
  );
}

function Back({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 48, justifyContent: 'center' }}>
      <T size={16} weight="semibold" tint={color.text2}>{`‹ ${label}`}</T>
    </Pressable>
  );
}

const Sec = ({ children, right }: { children: ReactNode; right?: string }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4 }}>
    <T size={14} weight="semibold" tint={color.text2}>{children}</T>
    {right ? <T size={13} tint={color.text2}>{right}</T> : null}
  </View>
);

/** The slots in use: yours, or the starting set while you have not chosen any. */
export const slotsOf = (f: Food): MealSlot[] => f.slots ?? defaultSlots();

/* ---------- Food home ---------- */

export function FoodHome({
  api,
  now,
  weightKg,
  days,
  kinds,
  onAdd,
  onEdit,
  onFasting,
  onTargets,
  onPlan,
  onSlots,
  onMenu,
  onShop,
  training,
  loadOn,
}: {
  api: FoodApi;
  now: number;
  weightKg: number | null;
  days: boolean[];
  kinds: ('gym' | 'run')[];
  onAdd: (slotId: string) => void;
  onEdit: (m: Meal) => void;
  onFasting: () => void;
  onTargets: () => void;
  onPlan: () => void;
  onSlots: () => void;
  onMenu: () => void;
  onShop: () => void;
  /** When the workout is on a day and how hard it is. null on rest days. */
  training: (ts: number) => Training | null;
  /** How hard the session is on a day. Changes the calorie target a little. */
  loadOn: (ts: number) => SessionLoad;
}) {
  const { f, change, saveMeal, removeMeal, restore, undo } = api;
  const [menu, setMenu] = useState(false);
  const totals = totalsOf(f, now);
  const day = dayTypeOf(days, kinds, now);
  const goal = targetFor(f.targets, weightKg, day, loadOn(now));
  const slots = slotsOf(f);
  const grouped = bySlot(slots, todaysMeals(f, now));
  const current = slotAt(slots, now);
  const fs = fastState(f.fast, now);
  const notice = safetyOf(f.targets.health).notice;
  const safe = safetyOf(f.targets.health);
  const noMenu = safe.hideFood || safe.noSuggest;
  const left = goal.kcal - totals.kcal;
  const pct = goal.kcal > 0 ? Math.min(100, (totals.kcal / goal.kcal) * 100) : 0;
  const date = new Date(now).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

  const setSlots = (s: MealSlot[]) => change((x) => ({ ...x, slots: s, remind: { ...x.remind, times: s.map((v) => v.minutes) } }));

  if (f.slots == null) {
    const sug = suggestSlots(f.meals, f.remind, now);
    const why = sug.from === 'reminders' ? 'These are your meal reminder times.' : sug.from === 'meals' ? 'We looked at when you logged meals in the last 30 days.' : 'A common starting set. You can change it.';
    return (
      <View style={{ flex: 1, backgroundColor: color.black }}>
        <ScrollView contentContainerStyle={page}>
          <View>
            <T size={30} weight="bold" style={{ fontFamily: font.display }}>Set up your meal slots</T>
            <T size={14} tint={color.text2} style={{ marginTop: 4 }}>{why}</T>
          </View>
          <Card pad={0} style={{ overflow: 'hidden' }}>
            {sug.slots.map((s, i) => (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingHorizontal: 16, borderTopWidth: i === 0 ? 0 : 1, borderColor: color.line }}>
                <T size={17} weight="semibold" style={{ flex: 1 }}>{s.name}</T>
                <T size={15} weight="bold">{clock(s.minutes)}</T>
              </View>
            ))}
          </Card>
          <Button label="Use these" onPress={() => setSlots(sug.slots)} />
          <Button label="Change them" bg={color.surface2} fg={color.text} onPress={() => { setSlots(sug.slots); onSlots(); }} />
          <T size={13} tint={color.text2}>You can change this any time from the ⋯ button on Food.</T>
        </ScrollView>
      </View>
    );
  }

  if (f.prefs.setUp && !noMenu) {
    return (
      <View style={{ flex: 1, backgroundColor: color.black }}>
        <FoodWithMenu api={api} now={now} weightKg={weightKg} days={days} kinds={kinds} training={training} loadOn={loadOn} onMore={() => setMenu(true)} onAdd={onAdd} onEdit={onEdit} onTargets={onTargets} onFasting={onFasting} onPrefs={onMenu} onShop={onShop} />
        {menu ? (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={() => setMenu(false)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)' }} />
            <FoodMenu api={api} onClose={() => setMenu(false)} onSlots={() => { setMenu(false); onSlots(); }} onMenu={() => { setMenu(false); onMenu(); }} onShop={() => { setMenu(false); onShop(); }} onFasting={() => { setMenu(false); onFasting(); }} onPlan={() => { setMenu(false); onPlan(); }} onTargets={() => { setMenu(false); onTargets(); }} />
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={page}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View>
            <T size={30} weight="bold" style={{ fontFamily: font.display }}>Food</T>
            <T size={14} tint={color.text2}>{date}</T>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Food settings" onPress={() => setMenu(true)} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
            <Text style={{ fontFamily: font.bold, fontSize: 22, lineHeight: 24, color: color.text }}>⋯</Text>
          </Pressable>
        </View>
        {notice ? <T size={14} weight="semibold" tint={color.yellow}>{notice}</T> : null}

        <Pressable accessibilityRole="button" onPress={onTargets} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}>
          <Card pad={18} radius={28} style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
              <Ring pct={pct} size={92} stroke={11}>
                <Text style={{ fontFamily: font.display, fontSize: 20, color: color.text }}>{`${Math.round(pct)}%`}</Text>
              </Ring>
              <View style={{ flex: 1, gap: 2 }}>
                <T size={14} weight="semibold" tint={color.text2}>{DAY_NAME[day]}</T>
                <Text style={{ fontFamily: font.display, fontSize: 30, color: color.text, fontVariant: ['tabular-nums'] }}>{left >= 0 ? left.toLocaleString() : `${(-left).toLocaleString()} over`}</Text>
                <T size={14} tint={color.text2}>{`${left >= 0 ? 'kcal left. ' : 'kcal. '}${totals.kcal.toLocaleString()} of ${goal.kcal.toLocaleString()} eaten`}</T>
              </View>
            </View>
            {goal.protein != null && goal.protein > 0 ? (
              <View style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T size={13} tint={color.text2}>Protein</T>
                  <T size={13} tint={color.text2}>{`${totals.protein} of ${goal.protein} g`}</T>
                </View>
                <FillBar pct={Math.min(100, (totals.protein / goal.protein) * 100)} tint={color.ok} height={8} label="Protein eaten today" />
              </View>
            ) : (
              <T size={13} tint={color.text2}>Add your weight in Water settings for a protein target.</T>
            )}
            {goal.protein != null && !hasProfile(weightKg, f.targets) ? <T size={13} tint={color.text2}>Tap to add age and height for a better estimate.</T> : null}
          </Card>
        </Pressable>

        {f.fast.enabled ? (
          <Pressable accessibilityRole="button" onPress={onFasting} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, minHeight: 36, opacity: pressed ? 0.6 : 1 })}>
            <T size={14} weight="semibold" tint={fs.eating ? color.ok : color.yellow}>{fs.eating ? 'Eating window open' : 'Fasting'}</T>
            <T size={14} tint={color.text2}>{fs.eating ? `${hm(fs.changeAt - now)} left, closes ${timeText(fs.changeAt)}` : `${hm(fs.changeAt - now)} until ${timeText(fs.changeAt)}`}</T>
          </Pressable>
        ) : null}

        {slots.map((s) => {
          const items = grouped[s.id] ?? [];
          const tot = slotKcal(items);
          const isNow = current?.id === s.id;
          const top = items.length ? null : usualFor(f.meals, f.saved, slots, s.id, now, 1)[0] ?? null;
          return (
            <Card key={s.id} pad={16} style={{ gap: 4, borderWidth: isNow ? 2 : 0, borderColor: color.yellow }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <T size={18} weight="bold">{s.name}</T>
                    {isNow ? <View style={{ height: 22, paddingHorizontal: 8, borderRadius: 11, backgroundColor: color.yellow, justifyContent: 'center' }}><Text style={{ fontFamily: font.bold, fontSize: 12, color: color.ink }}>Now</Text></View> : null}
                  </View>
                  <T size={13} tint={color.text2}>{`Around ${clock(s.minutes)}`}</T>
                </View>
                {tot ? <T size={16} weight="bold">{`${tot} kcal`}</T> : null}
                <Plus label={`Add to ${s.name}`} onPress={() => onAdd(s.id)} />
              </View>
              {items.map((m) => (
                <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`Edit ${m.name}`} onPress={() => onEdit(m)} style={({ pressed }) => ({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, minHeight: 48, borderTopWidth: 1, borderColor: color.line, opacity: pressed ? 0.6 : 1 })}>
                  <View style={{ flex: 1 }}>
                    <T size={15}>{m.name}</T>
                    <T size={12} tint={color.text2}>{timeText(m.t)}</T>
                  </View>
                  <T size={15} tint={color.text2}>{`${m.kcal}`}</T>
                </Pressable>
              ))}
              {top ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderColor: color.line, paddingTop: 10, marginTop: 6 }}>
                  <View style={{ flex: 1 }}>
                    <T size={12} weight="semibold" tint={color.text2}>Your usual</T>
                    <T size={15} weight="semibold">{top.name}</T>
                    <T size={13} tint={color.text2}>{`${top.kcal} kcal${top.protein != null ? ` · ${top.protein} g protein` : ''}`}</T>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Log ${top.name} for ${s.name}`} onPress={() => { const t = Date.now(); saveMeal({ id: `m${t}`, t, name: top.name, kcal: top.kcal, protein: top.protein, slot: s.id }, false); }} style={({ pressed }) => ({ height: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: color.surface2, justifyContent: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
                    <T size={14} weight="bold">Log it</T>
                  </Pressable>
                </View>
              ) : null}
              {!items.length && !top ? <T size={14} tint={color.text2} style={{ marginTop: 2 }}>Nothing yet</T> : null}
            </Card>
          );
        })}

        {undo ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: color.surface2, borderRadius: 16, paddingLeft: 16 }}>
            <T size={15}>{undo.name} removed</T>
            <Pressable accessibilityRole="button" onPress={restore} style={{ minHeight: 48, paddingHorizontal: 16, justifyContent: 'center' }}>
              <T size={15} weight="bold" tint={color.yellow}>Undo</T>
            </Pressable>
          </View>
        ) : null}
        {noMenu ? null : (
          <Pressable accessibilityRole="button" onPress={onMenu} style={({ pressed }) => ({ backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, borderRadius: 22, padding: 16, gap: 2, opacity: pressed ? 0.7 : 1 })}>
            <T size={16} weight="bold">Get meal ideas</T>
            <T size={14} tint={color.text2}>Tell us what you eat. Every meal gets a suggestion that fits your goal and your training. Logging stays the same.</T>
            <T size={14} weight="bold" tint={color.yellow} style={{ marginTop: 6 }}>Set it up ›</T>
          </Pressable>
        )}
        <T size={13} tint={color.text2}>Calories are estimates. Tap any meal to change its numbers.</T>
      </ScrollView>

      {menu ? (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={() => setMenu(false)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.62)' }} />
          <FoodMenu api={api} onClose={() => setMenu(false)} onSlots={() => { setMenu(false); onSlots(); }} onMenu={() => { setMenu(false); onMenu(); }} onShop={() => { setMenu(false); onShop(); }} onFasting={() => { setMenu(false); onFasting(); }} onPlan={() => { setMenu(false); onPlan(); }} onTargets={() => { setMenu(false); onTargets(); }} />
        </View>
      ) : null}
    </View>
  );
}

function MenuRow({ title, sub, onPress, right, first }: { title: string; sub: string; onPress?: () => void; right?: ReactNode; first?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={!onPress} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: first ? 0 : 1, borderColor: color.line, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flex: 1 }}>
        <T size={16} weight="semibold">{title}</T>
        <T size={13} tint={color.text2}>{sub}</T>
      </View>
      {right ?? <T size={22} tint={color.text2}>›</T>}
    </Pressable>
  );
}

function FoodMenu({ api, onClose, onMenu, onShop, onSlots, onFasting, onPlan, onTargets }: { api: FoodApi; onClose: () => void; onMenu: () => void; onShop: () => void; onSlots: () => void; onFasting: () => void; onPlan: () => void; onTargets: () => void }) {
  const { f, change } = api;
  const [keyOpen, setKeyOpen] = useState(false);
  const slots = slotsOf(f);
  return (
    <View style={{ backgroundColor: color.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 16, paddingBottom: 28, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T size={20} weight="bold" style={{ fontFamily: font.display }}>Food settings</T>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: font.bold, fontSize: 20, color: color.text }}>×</Text>
        </Pressable>
      </View>
      <View style={{ backgroundColor: color.surface2, borderRadius: 20, overflow: 'hidden' }}>
        <MenuRow first title="What you eat" sub="Diet, allergies and foods you like or skip" onPress={onMenu} />
        <MenuRow title="Meal slots" sub={`${slots.length} slots, your times`} onPress={onSlots} />
        <MenuRow
          title="Meal reminders"
          sub={f.remind.enabled ? 'On, at your slot times' : 'Off'}
          right={<Toggle on={f.remind.enabled} label="Meal reminders" onPress={() => change((x) => ({ ...x, remind: { enabled: !x.remind.enabled, times: slotsOf(x).map((s) => s.minutes) } }))} />}
        />
        <MenuRow title="Fasting" sub={f.fast.enabled ? `Eating window ${f.fast.eatHours} h` : 'Off'} onPress={onFasting} />
        <MenuRow title="Shopping list" sub="What to buy this month" onPress={onShop} />
        <MenuRow title="Meal plan" sub="What to eat next" onPress={onPlan} />
        <MenuRow title="Daily targets" sub="Calories and protein" onPress={onTargets} />
        <MenuRow title="USDA key" sub={f.fdcKey ? 'Your key is set' : 'For searching the USDA list'} onPress={() => setKeyOpen((x) => !x)} right={<T size={22} tint={color.text2}>{keyOpen ? '⌄' : '›'}</T>} />
        {keyOpen ? (
          <View style={{ padding: 16, paddingTop: 4, gap: 8 }}>
            <T size={13} tint={color.text2}>Without a key you get about 50 searches a day. A free key from fdc.nal.usda.gov/api-key-signup.html allows 1,000 an hour.</T>
            <TextInput value={f.fdcKey} onChangeText={(k) => change((x) => ({ ...x, fdcKey: k.trim() }))} placeholder="USDA key (optional)" placeholderTextColor={color.text2} autoCapitalize="none" autoCorrect={false} accessibilityLabel="USDA API key, optional" style={input} />
          </View>
        ) : null}
      </View>
      <T size={13} tint={color.text2} style={{ paddingHorizontal: 4 }}>You rarely need these, so they live here.</T>
    </View>
  );
}

/* ---------- add to a slot ---------- */

type Item = { name: string; kcal: number; protein: number | null; unit: 'serving' | 'g'; note: string };
type Mode = 'home' | 'list' | 'portion' | 'new';

export function AddToSlotScreen({ api, initial, slotId, onDone }: { api: FoodApi; initial: Meal | null; slotId: string | null; onDone: () => void }) {
  const { f, saveMeal, removeMeal, removeSaved } = api;
  const slots = slotsOf(f);
  const chosen = slots.find((s) => s.id === slotId) ?? slots.find((s) => s.id === initial?.slot) ?? slotAt(slots, initial?.t ?? Date.now()) ?? slots[0];
  const tp = useTimePicker('When did you eat?');
  const [at, setAt] = useState<number | null>(null);
  const eatenAt = () => (at == null ? Date.now() : Math.min(Date.now(), atMinutes(Date.now(), at)));
  const [mode, setMode] = useState<Mode>(initial ? 'new' : 'home');
  const [query, setQuery] = useState('');
  const [listKind, setListKind] = useState<'recent' | 'dishes' | 'saved'>('recent');
  const [item, setItem] = useState<Item | null>(null);
  const [amount, setAmount] = useState(1);
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [name, setName] = useState(initial?.name ?? '');
  const [kcal, setKcal] = useState(initial ? String(initial.kcal) : '');
  const [protein, setProtein] = useState(initial?.protein != null ? String(initial.protein) : '');
  const [keep, setKeep] = useState(!initial);
  const q = query.trim().toLowerCase();

  const logNow = (n: string, k: number, p: number | null, remember = false) => {
    const t = eatenAt();
    saveMeal({ id: `m${t}`, t, name: n.trim(), kcal: Math.round(k), protein: p, slot: chosen.id }, remember);
    onDone();
  };
  const open = (it: Item) => {
    setItem(it);
    setAmount(it.unit === 'g' ? 100 : 1);
    setProblem(null);
    setMode('portion');
  };
  const fromUsual = (u: Usual): Item => ({ name: u.name, kcal: u.kcal, protein: u.protein, unit: 'serving', note: u.why });
  const fromDish = (d: Dish): Item => ({ name: d.name, kcal: d.kcal, protein: d.protein, unit: 'serving', note: d.serving });
  const fromHit = (h: Hit): Item => ({ name: h.name, kcal: h.kcal100, protein: h.protein100, unit: 'g', note: 'USDA, per 100 g' });

  const usual = usualFor(f.meals, f.saved, slots, chosen.id, Date.now(), 6);
  const mine = q ? recentMeals(f, 60).filter((r) => r.name.toLowerCase().includes(q)).slice(0, 5) : [];
  const dishes = q ? findDishes(query, 5) : [];

  const runSearch = async () => {
    setBusy(true);
    setProblem(null);
    try {
      setHits((await searchFoods(query.trim(), f.fdcKey)).slice(0, 8));
    } catch (e) {
      setHits(null);
      setProblem(msg(e));
    } finally {
      setBusy(false);
    }
  };

  const timeChip = initial ? null : (
    <Pressable accessibilityRole="button" accessibilityLabel="When did you eat" onPress={() => { const d = new Date(); tp.open(at == null ? d.getHours() : Math.floor(at / 60), at == null ? d.getMinutes() : at % 60, (h, m) => setAt(h * 60 + m)); }} style={({ pressed }) => ({ height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: color.surface2, justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <T size={14} weight="bold">{at == null ? `Now, ${timeText(Date.now())}` : clock(at)}</T>
    </Pressable>
  );

  const row = (key: string, title: string, sub: string, onPress: () => void, right?: ReactNode, first?: boolean) => (
    <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 64, paddingVertical: 8, borderTopWidth: first ? 0 : 1, borderColor: color.line }}>
      <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => ({ flex: 1, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
        <T size={16} weight="semibold">{title}</T>
        <T size={13} tint={color.text2}>{sub}</T>
      </Pressable>
      {right}
    </View>
  );
  const link = (title: string, sub: string, onPress: () => void, first?: boolean) => row(title, title, sub, onPress, <T size={22} tint={color.text2}>›</T>, first);
  const kcalSub = (k: number, p: number | null, extra?: string) => `${k} kcal${p != null ? ` · ${p} g protein` : ''}${extra ? ` · ${extra}` : ''}`;

  /* ---- portion ---- */
  if (mode === 'portion' && item) {
    const isG = item.unit === 'g';
    const k = Math.round(isG ? scaleFor({ kcal: item.kcal, protein: item.protein }, amount).kcal : item.kcal * amount);
    const p = item.protein == null ? null : isG ? scaleFor({ kcal: item.kcal, protein: item.protein }, amount).protein : Math.round(item.protein * amount * 10) / 10;
    const label = isG ? `${item.name} (${amount} g)` : amount === 1 ? item.name : `${item.name} (${amount}×)`;
    const step = isG ? 10 : 0.5;
    const btn = (t: string, d: number, a: string) => (
      <Pressable accessibilityRole="button" accessibilityLabel={a} onPress={() => setAmount((v) => Math.max(isG ? 10 : 0.5, Math.min(isG ? 2000 : 10, Math.round((v + d) * 10) / 10)))} style={({ pressed }) => ({ width: 56, height: 56, borderRadius: 18, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
        <Text style={{ fontFamily: font.bold, fontSize: 28, color: color.text }}>{t}</Text>
      </Pressable>
    );
    return (
      <View style={{ flex: 1, backgroundColor: color.black }}>
        <ScrollView contentContainerStyle={page} keyboardShouldPersistTaps="handled">
          <Back label={chosen.name} onPress={() => setMode('home')} />
          <View>
            <T size={30} weight="bold" style={{ fontFamily: font.display }}>{item.name}</T>
            <T size={14} tint={color.text2} style={{ marginTop: 4 }}>{item.note}</T>
          </View>
          <Card pad={20} radius={28} style={{ gap: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
              {btn('−', -step, isG ? 'Less grams' : 'Less')}
              <View style={{ minWidth: 96, alignItems: 'center' }}>
                <Text style={{ fontFamily: font.display, fontSize: 40, color: color.text, fontVariant: ['tabular-nums'] }}>{isG ? amount : `×${amount}`}</Text>
                <T size={13} tint={color.text2}>{isG ? 'grams' : 'servings'}</T>
              </View>
              {btn('+', step, isG ? 'More grams' : 'More')}
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1, backgroundColor: color.surface2, borderRadius: 18, padding: 14 }}>
                <T size={13} weight="semibold" tint={color.text2}>Calories</T>
                <Text style={{ fontFamily: font.display, fontSize: 28, color: color.text, fontVariant: ['tabular-nums'] }}>{k}</Text>
                <T size={13} tint={color.text2}>kcal</T>
              </View>
              <View style={{ flex: 1, backgroundColor: color.surface2, borderRadius: 18, padding: 14 }}>
                <T size={13} weight="semibold" tint={color.text2}>Protein</T>
                <Text style={{ fontFamily: font.display, fontSize: 28, color: color.text, fontVariant: ['tabular-nums'] }}>{p ?? '–'}</Text>
                <T size={13} tint={color.text2}>g</T>
              </View>
            </View>
          </Card>
          <Card pad={8}>
            {timeChip ? row('slot', 'Slot and time', `${chosen.name}, ${at == null ? 'now' : clock(at)}`, () => { const d = new Date(); tp.open(at == null ? d.getHours() : Math.floor(at / 60), at == null ? d.getMinutes() : at % 60, (h, m) => setAt(h * 60 + m)); }, <T size={22} tint={color.text2}>›</T>, true) : null}
            {row('fix', 'Fix the numbers', 'Change calories or protein for this meal', () => { setName(label); setKcal(String(k)); setProtein(p == null ? '' : String(p)); setKeep(false); setMode('new'); }, <T size={22} tint={color.text2}>›</T>)}
          </Card>
          <Button label={`Log ${k} kcal`} onPress={() => logNow(label, k, p)} />
        </ScrollView>
        {tp.sheet}
      </View>
    );
  }

  /* ---- new or edit ---- */
  if (mode === 'new') {
    const save = () => {
      const kc = parseNum(kcal);
      const pr = parseNum(protein);
      const bad = mealProblem(name, kc, protein.trim() === '' ? null : pr);
      if (bad) return setProblem(bad);
      if (protein.trim() !== '' && pr == null) return setProblem('Protein should be a number, or leave it empty.');
      const prot = pr == null ? null : Math.round(pr * 10) / 10;
      if (initial) {
        saveMeal({ ...initial, name: name.trim(), kcal: Math.round(kc!), protein: prot }, false);
        onDone();
      } else logNow(name, kc!, prot, keep);
    };
    return (
      <View style={{ flex: 1, backgroundColor: color.black }}>
        <ScrollView contentContainerStyle={page} keyboardShouldPersistTaps="handled">
          <Back label={initial ? 'Food' : chosen.name} onPress={() => (initial ? onDone() : setMode('home'))} />
          <View>
            <T size={30} weight="bold" style={{ fontFamily: font.display }}>{initial ? 'Edit meal' : 'New meal'}</T>
            <T size={14} tint={color.text2} style={{ marginTop: 4 }}>{initial ? `${chosen.name}, ${timeText(initial.t)}` : 'A rough number is fine. Protein is optional.'}</T>
          </View>
          <View style={{ gap: 6 }}>
            <T size={13} weight="semibold" tint={color.text2}>Name</T>
            <TextInput value={name} onChangeText={setName} placeholder="Dal and rice" placeholderTextColor={color.text2} style={input} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <T size={13} weight="semibold" tint={color.text2}>Calories</T>
              <TextInput value={kcal} onChangeText={setKcal} placeholder="540" placeholderTextColor={color.text2} keyboardType="decimal-pad" accessibilityLabel="Calories" style={input} />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <T size={13} weight="semibold" tint={color.text2}>Protein, g</T>
              <TextInput value={protein} onChangeText={setProtein} placeholder="22" placeholderTextColor={color.text2} keyboardType="decimal-pad" accessibilityLabel="Protein in grams, optional" style={input} />
            </View>
          </View>
          {initial ? null : (
            <Card pad={16} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <T size={16} weight="semibold">Save for next time</T>
                <T size={13} tint={color.text2}>Shows up under your usual</T>
              </View>
              <Toggle on={keep} onPress={() => setKeep(!keep)} label="Save for next time" />
            </Card>
          )}
          {problem ? <T size={15} weight="semibold" tint={color.yellow}>{problem}</T> : null}
          <Button label={initial ? 'Save changes' : 'Log meal'} onPress={save} />
          {initial ? <Button label="Remove meal" bg={color.surface2} fg={color.text} onPress={() => { removeMeal(initial); onDone(); }} /> : null}
        </ScrollView>
      </View>
    );
  }

  /* ---- a full list (recent, dishes, saved) ---- */
  if (mode === 'list') {
    const rec = recentMeals(f, 40);
    const rows: { key: string; t: string; s: string; go: () => void; forget?: () => void }[] =
      listKind === 'recent'
        ? rec.map((r) => ({ key: r.name, t: r.name, s: kcalSub(r.kcal, r.protein), go: () => open({ name: r.name, kcal: r.kcal, protein: r.protein, unit: 'serving', note: 'From your meals' }) }))
        : listKind === 'saved'
          ? f.saved.map((r) => ({ key: r.id, t: r.name, s: kcalSub(r.kcal, r.protein), go: () => open({ name: r.name, kcal: r.kcal, protein: r.protein, unit: 'serving', note: 'Saved meal' }), forget: () => removeSaved(r.id) }))
          : findDishes('', 40).map((d) => ({ key: d.name, t: d.name, s: `${d.serving}: about ${d.kcal} kcal, ${d.protein} g protein`, go: () => open(fromDish(d)) }));
    const title = listKind === 'recent' ? 'Recent meals' : listKind === 'saved' ? 'Saved meals' : 'Common dishes';
    return (
      <View style={{ flex: 1, backgroundColor: color.black }}>
        <ScrollView contentContainerStyle={page}>
          <Back label={chosen.name} onPress={() => setMode('home')} />
          <T size={30} weight="bold" style={{ fontFamily: font.display }}>{title}</T>
          <Card pad={0} style={{ overflow: 'hidden' }}>
            {rows.length ? rows.map((r, i) => row(r.key, r.t, r.s, r.go, r.forget ? <Pressable accessibilityRole="button" accessibilityLabel={`Forget ${r.t}`} onPress={r.forget} style={{ minHeight: 48, paddingHorizontal: 8, justifyContent: 'center' }}><T size={14} weight="semibold" tint={color.text2}>Forget</T></Pressable> : undefined, i === 0)) : <T size={14} tint={color.text2} style={{ padding: 16 }}>Nothing here yet.</T>}
          </Card>
        </ScrollView>
      </View>
    );
  }

  /* ---- home: usual, search, or add ---- */
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={page} keyboardShouldPersistTaps="handled">
        <Back label="Food" onPress={onDone} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          <T size={30} weight="bold" style={{ fontFamily: font.display, flex: 1 }}>{chosen.name}</T>
          {timeChip}
        </View>
        <TextInput value={query} onChangeText={(t) => { setQuery(t); setHits(null); setProblem(null); }} placeholder="Search meals and foods" placeholderTextColor={color.text2} accessibilityLabel="Search meals and foods" returnKeyType="search" style={{ ...input, borderRadius: 27, height: 54 }} />

        {q ? (
          <>
            {mine.length ? (
              <>
                <Sec>Your meals</Sec>
                <Card pad={0} style={{ overflow: 'hidden' }}>{mine.map((r, i) => row(r.name, r.name, kcalSub(r.kcal, r.protein), () => open({ name: r.name, kcal: r.kcal, protein: r.protein, unit: 'serving', note: 'From your meals' }), undefined, i === 0))}</Card>
              </>
            ) : null}
            {dishes.length ? (
              <>
                <Sec>Common dishes</Sec>
                <Card pad={0} style={{ overflow: 'hidden' }}>{dishes.map((d, i) => row(d.name, d.name, `${d.serving}: about ${d.kcal} kcal`, () => open(fromDish(d)), undefined, i === 0))}</Card>
              </>
            ) : null}
            <Sec right="per 100 g">From the USDA</Sec>
            {hits ? (
              hits.length ? <Card pad={0} style={{ overflow: 'hidden' }}>{hits.map((h, i) => row(`${h.name}-${i}`, h.name, `${h.kcal100} kcal per 100 g`, () => open(fromHit(h)), undefined, i === 0))}</Card> : <T size={14} tint={color.text2}>Nothing found. Try another word, or type a new meal.</T>
            ) : (
              <Button label={busy ? 'Searching…' : `Search the USDA list for “${query.trim()}”`} bg={color.surface2} fg={color.text} height={52} disabled={busy || q.length < 2} onPress={runSearch} />
            )}
            {problem ? <T size={15} weight="semibold" tint={color.yellow}>{problem}</T> : null}
            {!mine.length && !dishes.length ? <T size={14} tint={color.text2}>Not in your meals or the common dishes. Search the USDA list, or add it as a new meal.</T> : null}
            <Button label="New meal" bg={color.surface2} fg={color.text} height={52} onPress={() => { setName(query.trim()); setKcal(''); setProtein(''); setKeep(true); setProblem(null); setMode('new'); }} />
          </>
        ) : (
          <>
            <Sec right="Same weekday first">{`Your usual for ${chosen.name.toLowerCase()}`}</Sec>
            {usual.length ? (
              <Card pad={0} style={{ overflow: 'hidden' }}>
                {usual.map((u, i) => row(u.name, u.name, kcalSub(u.kcal, u.protein, u.why), () => open(fromUsual(u)), <Plus label={`Log ${u.name}`} onPress={() => logNow(u.name, u.kcal, u.protein)} />, i === 0))}
              </Card>
            ) : (
              <Card pad={16}><T size={14} tint={color.text2}>Nothing here yet. Search above, or add a meal once and it shows up here next time.</T></Card>
            )}
            <Sec>Or add</Sec>
            <Card pad={0} style={{ overflow: 'hidden' }}>
              {link('Recent meals', 'Last 30 days', () => { setListKind('recent'); setMode('list'); }, true)}
              {link('Common dishes', 'Momo, thukpa, dal bhat', () => { setListKind('dishes'); setMode('list'); })}
              {f.saved.length ? link('Saved meals', `${f.saved.length} saved`, () => { setListKind('saved'); setMode('list'); }) : null}
              {link('New meal', 'Type a name and calories', () => { setName(''); setKcal(''); setProtein(''); setKeep(true); setProblem(null); setMode('new'); })}
            </Card>
          </>
        )}
      </ScrollView>
      {tp.sheet}
    </View>
  );
}

/* ---------- slots editor ---------- */

export function SlotsScreen({ api, onBack }: { api: FoodApi; onBack: () => void }) {
  const { f, change } = api;
  const [draft, setDraft] = useState<MealSlot[]>(() => slotsOf(f).map((s) => ({ ...s })));
  const tp = useTimePicker('Meal time');
  const set = (id: string, patch: Partial<MealSlot>) => setDraft((d) => d.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const add = () => {
    const last = Math.max(...draft.map((s) => s.minutes), 6 * 60);
    const m = Math.min(22 * 60, last + 180);
    setDraft((d) => [...d, { id: newId('s'), name: nameFor(m), minutes: m }]);
  };
  const good = normalizeSlots(draft);
  const save = () => {
    if (!good.length) return;
    change((x) => ({ ...x, slots: good, remind: { ...x.remind, times: good.map((s) => s.minutes) } }));
    onBack();
  };
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={page} keyboardShouldPersistTaps="handled">
        <Back label="Food" onPress={onBack} />
        <View>
          <T size={30} weight="bold" style={{ fontFamily: font.display }}>Meal slots</T>
          <T size={14} tint={color.text2} style={{ marginTop: 4 }}>{`Your meals, your times. Up to ${MAX_SLOTS}.`}</T>
        </View>
        <Card pad={0} style={{ overflow: 'hidden' }}>
          {[...draft].sort((a, b) => a.minutes - b.minutes).map((s, i) => (
            <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, minHeight: 68, borderTopWidth: i === 0 ? 0 : 1, borderColor: color.line }}>
              <TextInput value={s.name} onChangeText={(t) => set(s.id, { name: t.slice(0, 20) })} accessibilityLabel="Slot name" placeholder="Name" placeholderTextColor={color.text2} style={{ flex: 1, height: 48, fontFamily: font.semibold, fontSize: 17, color: color.text }} />
              <Pressable accessibilityRole="button" accessibilityLabel={`Time for ${s.name}`} onPress={() => tp.open(Math.floor(s.minutes / 60), s.minutes % 60, (h, m) => set(s.id, { minutes: h * 60 + m }))} style={({ pressed }) => ({ height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: color.surface2, justifyContent: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] })}>
                <T size={14} weight="bold">{clock(s.minutes)}</T>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${s.name}`} disabled={draft.length <= 1} onPress={() => setDraft((d) => d.filter((x) => x.id !== s.id))} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: draft.length <= 1 ? 0.3 : 1 }}>
                <Text style={{ fontFamily: font.bold, fontSize: 22, color: color.text2 }}>×</Text>
              </Pressable>
            </View>
          ))}
        </Card>
        {draft.length < MAX_SLOTS ? <Button label="Add a slot" bg={color.surface2} fg={color.text} height={52} onPress={add} /> : null}
        <Card pad={16} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T size={16} weight="semibold">Remind me at these times</T>
            <T size={13} tint={color.text2}>One nudge at each slot time, and one 30 minutes later if you have not logged.</T>
          </View>
          <Toggle on={f.remind.enabled} label="Meal reminders" onPress={() => change((x) => ({ ...x, remind: { ...x.remind, enabled: !x.remind.enabled } }))} />
        </Card>
        <T size={13} tint={color.text2}>Changing a time re-sorts your past meals. Nothing is deleted.</T>
        <Button label="Save slots" onPress={save} disabled={!good.length} />
      </ScrollView>
      {tp.sheet}
    </View>
  );
}
