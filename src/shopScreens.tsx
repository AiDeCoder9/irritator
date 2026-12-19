// Shopping list screens: the month's list (staples and weekly fresh food), the month's dishes, and earlier months.
// The rules live in shopCore.ts. Design: claude/irritator-shopping-list-design-2026-12-18.md
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';

import { dishAllowed } from './dietCore';
import { dayTypeOf, targetFor } from './food';
import type { FoodApi } from './foodScreens';
import type { SessionLoad } from './foodCore';
import { safetyOf } from './goalCore';
import { newId } from './id';
import type { WeekDay } from './menuCore';
import { MENU_DISHES, dishById } from './menuDishes';
import { recentDishes, usualDishes, type Training } from './menuGlue';
import { loadShop, saveShop, updatePlan } from './shop';
import {
  active, addCustom, addDish, atHome, buildMonthPlan, changesFrom, confirmPlan, dishRows, dropDish, freshLines, markLine, monthDayStarts, monthKeyOf, monthName, nextMonthKey,
  progressOf, qtyText as qtyRaw, stepFor, removeCustom, removeLine, setAtHome, setBought, setQty, shareText, stapleLines, swapDish, swapOptions, toggleCustom, undoDrop, weeksIn,
  type MonthPlan, type ShopLine, type ShopStore,
} from './shopCore';
import { GROUP_LABEL, type Group } from './shopData';
import { defaultSlots } from './slotCore';
import { color, font } from './theme';
import { Card, T, topInset } from './ui';
import { FillBar } from './viz';

const hair = { borderWidth: 1, borderColor: color.line } as const;
const page = { paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 40, gap: 14 } as const;

/** What the shopping screens need from the rest of the app. */
export type ShopCtx = {
  api: FoodApi;
  now: number;
  weightKg: number | null;
  days: boolean[];
  kinds: ('gym' | 'run')[];
  training: (ts: number) => Training | null;
  loadOn: (ts: number) => SessionLoad;
  /** Show pounds and ounces instead of kilograms and litres (follows the weight unit in Progress settings). */
  imperial: boolean;
};

/** The saved plans, and a way to change one month. */
export function useShop() {
  const [store, setStore] = useState<ShopStore>(() => loadShop());
  const save = useCallback((plan: MonthPlan) => setStore(updatePlan(plan)), []);
  const setRemind = useCallback((on: boolean) => setStore((s) => { const n = { ...s, remind: on }; saveShop(n); return n; }), []);
  const edit = useCallback((month: string, fn: (p: MonthPlan) => MonthPlan) => setStore((s) => {
    const cur = s.plans[month];
    return cur ? updatePlan(fn(cur)) : s;
  }), []);
  return { store, save, edit, setRemind };
}
export type ShopApi = ReturnType<typeof useShop>;

/** True when health answers turn off food numbers, so no list is made. */
export const shopHidden = (api: FoodApi) => {
  const s = safetyOf(api.f.targets.health);
  return s.hideFood || s.noSuggest;
};

/** The month to show a "plan it" card for: this month while it has no confirmed list, in the first week. Otherwise null. */
export function shopDue(store: ShopStore, now: number): string | null {
  const month = monthKeyOf(now);
  if (new Date(now).getDate() > 7) return null;
  return store.plans[month]?.status === 'confirmed' ? null : month;
}

/** Builds a month from what the app knows: the diet, goal, meal slots, and each day's calories and training. */
function buildFor(month: string, c: ShopCtx, prev: MonthPlan | null): MonthPlan {
  const { f } = c.api;
  const days: WeekDay[] = monthDayStarts(month).map((dayStart) => {
    const mid = dayStart + 12 * 3_600_000;
    const t = targetFor(f.targets, c.weightKg, dayTypeOf(c.days, c.kinds, mid), c.loadOn(mid));
    const tr = c.training(mid);
    return { dayStart, kcal: t.kcal, protein: t.protein ?? null, workoutMin: tr?.min ?? null, load: tr?.load };
  });
  return buildMonthPlan({
    month, slots: f.slots ?? defaultSlots(), prefs: f.prefs, goal: f.targets.goal, days, prev,
    recent: recentDishes(f.meals, c.now, 30), usual: usualDishes(f.meals, c.now), hide: shopHidden(c.api), now: c.now,
    snap: { diet: f.prefs.diet, goal: f.targets.goal, gymDays: c.days.filter(Boolean).length, allergens: f.prefs.allergens },
  });
}

const nameOf = (id: string) => dishById(id)?.name ?? id;

function RemindRow({ on, onPress }: { on: boolean; onPress: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 56, paddingHorizontal: 16, borderRadius: 18, backgroundColor: color.surface, ...hair }}>
      <View style={{ flex: 1 }}>
        <T size={15} weight="semibold">Remind me on the 1st</T>
        <T size={13} tint={color.text2}>A nudge at 9:00 to plan the new month.</T>
      </View>
      <Pill label={on ? 'On' : 'Off'} on={on} onPress={onPress} />
    </View>
  );
}

/* ---------- small parts ---------- */

function Top({ title, sub, onBack, backLabel = 'Food', right }: { title: string; sub?: string; onBack: () => void; backLabel?: string; right?: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Pressable accessibilityRole="button" onPress={onBack} style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
        <T size={16} weight="semibold" tint={color.text2}>{`‹ ${backLabel}`}</T>
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.display, fontSize: 30, color: color.text }}>{title}</Text>
          {sub ? <T size={14} tint={color.text2}>{sub}</T> : null}
        </View>
        {right}
      </View>
    </View>
  );
}

function Primary({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ height: 56, borderRadius: 28, backgroundColor: color.yellow, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      <Text style={{ fontFamily: font.display, fontSize: 16, color: color.ink }}>{label}</Text>
    </Pressable>
  );
}

function Pill({ label, onPress, on, tint }: { label: string; onPress: () => void; on?: boolean; tint?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: on ? color.yellow : color.surface, ...(on ? {} : hair), alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
      <Text style={{ fontFamily: font.bold, fontSize: 14, color: on ? color.ink : tint ?? color.text }}>{label}</Text>
    </Pressable>
  );
}

function Check({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={onPress} hitSlop={6} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: on ? color.ok : color.text2, backgroundColor: on ? color.ok : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {on ? <Text style={{ fontFamily: font.bold, fontSize: 14, color: color.black }}>✓</Text> : null}
      </View>
    </Pressable>
  );
}

function NoList({ onBack }: { onBack: () => void }) {
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={page}>
        <Top title="Shopping list" onBack={onBack} />
        <View style={{ backgroundColor: color.surface, ...hair, borderRadius: 22, padding: 18, gap: 4 }}>
          <T size={17} weight="bold">No list for you</T>
          <T size={14} tint={color.text2}>Your health answers turn off meal suggestions, so there is no food to plan a list from.</T>
        </View>
      </ScrollView>
    </View>
  );
}

/* ---------- the month's list ---------- */

type Tab = 'staples' | number;

export function ShopScreen({ ctx, shop, onBack, onDishes, onHistory }: { ctx: ShopCtx; shop: ShopApi; onBack: () => void; onDishes: (month: string) => void; onHistory: () => void }) {
  const thisMonth = monthKeyOf(ctx.now);
  const [month, setMonth] = useState(thisMonth);
  const [tab, setTab] = useState<Tab>('staples');
  const [open, setOpen] = useState<string | null>(null);
  const [homeOpen, setHomeOpen] = useState(false);
  const [removedOpen, setRemovedOpen] = useState(false);
  const [text, setText] = useState('');
  const [qty, setQty2] = useState('');

  if (shopHidden(ctx.api)) return <NoList onBack={onBack} />;

  const qtyText = (item: ShopLine['item'], q: number) => qtyRaw(item, q, ctx.imperial);
  const plan = shop.store.plans[month] ?? null;
  const prevKey = Object.keys(shop.store.plans).filter((k) => k < month).sort().pop();
  const prev = prevKey ? shop.store.plans[prevKey] : null;
  const next = nextMonthKey(thisMonth);
  const canNext = month === thisMonth && new Date(ctx.now).getDate() >= 24;
  const edit = (fn: (p: MonthPlan) => MonthPlan) => shop.edit(month, fn);

  const build = () => shop.save(buildFor(month, ctx, prev));

  /* nothing planned yet */
  if (!plan) {
    return (
      <View style={{ flex: 1, backgroundColor: color.black }}>
        <ScrollView contentContainerStyle={page}>
          <Top title="Shopping list" sub={monthName(month)} onBack={onBack} />
          <View style={{ backgroundColor: color.surface, ...hair, borderRadius: 22, padding: 18, gap: 8 }}>
            <T size={17} weight="bold">{`Plan ${monthName(month)}`}</T>
            <T size={14} tint={color.text2}>We use your diet, allergies, goal, meal times and training days to pick what to eat this month, then list what to buy. You can change anything.</T>
            {prev ? <T size={14} tint={color.text2}>Dishes you ate most last month rest this time, so the list is not the same every month.</T> : null}
          </View>
          <Primary label="Make my list" onPress={build} />
          <T size={13} tint={color.text2}>Amounts are estimates and are rounded up to sizes you can buy.</T>
          {Object.keys(shop.store.plans).length ? <LinkRow label="Earlier months" onPress={onHistory} /> : null}
        </ScrollView>
      </View>
    );
  }

  if (plan.days.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: color.black }}>
        <ScrollView contentContainerStyle={page}>
          <Top title="Shopping list" sub={monthName(month)} onBack={onBack} />
          <View style={{ backgroundColor: color.surface, ...hair, borderRadius: 22, padding: 18, gap: 8 }}>
            <T size={17} weight="bold">Nothing to plan</T>
            <T size={14} tint={color.text2}>Add your diet in Food first, then make the list again.</T>
          </View>
          <Primary label="Try again" onPress={build} />
        </ScrollView>
      </View>
    );
  }

  /* a new month: what changed, then confirm */
  if (plan.status === 'draft') {
    const ch = changesFrom(prev, plan);
    const names = (ids: string[], max = 6) => (ids.length ? ids.slice(0, max).map(nameOf).join(', ') + (ids.length > max ? ` and ${ids.length - max} more` : '') : 'None');
    const rows = dishRows(plan);
    return (
      <View style={{ flex: 1, backgroundColor: color.black }}>
        <ScrollView contentContainerStyle={page}>
          <Top title={monthName(month)} sub={`${rows.length} dishes · built from your goal and training`} onBack={onBack} />
          {prev ? (
            <View style={{ backgroundColor: color.surface, ...hair, borderRadius: 22, padding: 18, gap: 12 }}>
              <T size={17} weight="bold">What changed since {monthName(prev.month)}</T>
              <Block label="New this month" text={names(ch.added)} />
              <Block label="Back again" text={names(ch.kept)} />
              <Block label="Resting this month" text={names(ch.resting)} />
              {ch.stayOff.length ? <Block label="Staying off, as you asked" text={names(ch.stayOff)} /> : null}
            </View>
          ) : (
            <View style={{ backgroundColor: color.surface, ...hair, borderRadius: 22, padding: 18, gap: 12 }}>
              <T size={17} weight="bold">Your dishes this month</T>
              <T size={14} tint={color.text2}>{names(rows.map((r) => r.dish.id), 10)}</T>
            </View>
          )}
          <Primary label="Looks good" onPress={() => edit(confirmPlan)} />
          <Pill label="Change dishes first" onPress={() => onDishes(month)} />
          <RemindRow on={shop.store.remind} onPress={() => shop.setRemind(!shop.store.remind)} />
          <T size={13} tint={color.text2}>Your meals stay your choice. This only plans what to buy.</T>
        </ScrollView>
      </View>
    );
  }

  /* the list */
  const weeks = weeksIn(plan);
  const week = tab === 'staples' ? null : Math.min(tab, weeks);
  const lines = week === null ? stapleLines(plan) : freshLines(plan, week);
  const shown = active(lines);
  const home = atHome(lines);
  const removed = lines.filter((l) => l.mark.removed);
  const prog = progressOf(plan);
  const pct = prog.total ? (prog.bought / prog.total) * 100 : 0;
  const groups = [...new Set(shown.map((l) => l.item.group))] as Group[];
  const sheetLine = open ? lines.find((l) => l.key === open) ?? null : null;

  const share = () => Share.share({ message: shareText(plan, week ?? 'staples', ctx.imperial) }).catch(() => {});

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={page}>
        <Top
          title="Shopping list"
          sub={`${monthName(month)} · ${prog.bought} of ${prog.total} bought`}
          onBack={onBack}
          right={<Pill label="Share" onPress={share} />}
        />
        <FillBar pct={pct} tint={color.ok} height={8} label="Bought so far" />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Pill label="Monthly staples" on={tab === 'staples'} onPress={() => setTab('staples')} />
          {Array.from({ length: weeks }, (_, i) => <Pill key={i} label={`Week ${i + 1} fresh`} on={tab === i + 1} onPress={() => setTab(i + 1)} />)}
        </ScrollView>
        <T size={13} tint={color.text2}>{week === null ? 'Things that keep: buy once for the month.' : `Fresh food for days ${(week - 1) * 7 + 1} to ${Math.min(plan.days.length, week * 7)}. Buy it in the week you cook it.`}</T>

        {groups.map((g) => (
          <View key={g} style={{ gap: 6 }}>
            <T size={13} weight="bold" tint={color.yellow}>{GROUP_LABEL[g].toUpperCase()}</T>
            <View style={{ backgroundColor: color.surface, ...hair, borderRadius: 20, overflow: 'hidden' }}>
              {shown.filter((l) => l.item.group === g).map((l, i) => (
                <LineRow key={l.key} imperial={ctx.imperial} line={l} first={i === 0} onToggle={() => edit((p) => setBought(p, l.key, !l.mark.bought))} onOpen={() => setOpen(l.key)} />
              ))}
            </View>
          </View>
        ))}
        {shown.length === 0 ? <T size={14} tint={color.text2}>{week === null ? 'Nothing left to buy here.' : 'Nothing to buy for this week.'}</T> : null}

        {week === null ? (
          <View style={{ gap: 6 }}>
            <T size={13} weight="bold" tint={color.yellow}>YOUR OWN ITEMS</T>
            <View style={{ backgroundColor: color.surface, ...hair, borderRadius: 20, overflow: 'hidden' }}>
              {plan.custom.map((c, i) => (
                <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, borderTopWidth: i === 0 ? 0 : 1, borderColor: color.line }}>
                  <Check on={c.bought} label={`Bought ${c.name}`} onPress={() => edit((p) => toggleCustom(p, c.id))} />
                  <View style={{ flex: 1 }}>
                    <T size={16} weight="semibold" style={c.bought ? { textDecorationLine: 'line-through', opacity: 0.6 } : undefined}>{c.name}</T>
                    {c.qty ? <T size={13} tint={color.text2}>{c.qty}</T> : null}
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${c.name}`} onPress={() => edit((p) => removeCustom(p, c.id))} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontFamily: font.bold, fontSize: 20, color: color.text2 }}>×</Text>
                  </Pressable>
                </View>
              ))}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderTopWidth: plan.custom.length ? 1 : 0, borderColor: color.line }}>
                <TextInput value={text} onChangeText={setText} placeholder="Add an item" placeholderTextColor={color.text2} accessibilityLabel="Item to add" style={{ flex: 1, height: 44, color: color.text, fontFamily: font.body, fontSize: 15, paddingHorizontal: 8 }} />
                <TextInput value={qty} onChangeText={setQty2} placeholder="Amount" placeholderTextColor={color.text2} accessibilityLabel="Amount, optional" style={{ width: 80, height: 44, color: color.text, fontFamily: font.body, fontSize: 15, paddingHorizontal: 8 }} />
                <Pill label="Add" onPress={() => { const n = text.trim(); if (!n) return; edit((p) => addCustom(p, newId('c'), n, qty.trim())); setText(''); setQty2(''); }} />
              </View>
            </View>
          </View>
        ) : null}

        {home.length ? (
          <Fold label={`At home (${home.length})`} open={homeOpen} onPress={() => setHomeOpen((x) => !x)}>
            {home.map((l) => <SmallRow key={l.key} name={l.item.name} sub="You have it" action="Need it" onAction={() => edit((p) => setAtHome(p, l.key, false))} />)}
          </Fold>
        ) : null}
        {removed.length ? (
          <Fold label={`Removed (${removed.length})`} open={removedOpen} onPress={() => setRemovedOpen((x) => !x)}>
            {removed.map((l) => <SmallRow key={l.key} name={l.item.name} sub={qtyText(l.item, l.suggested)} action="Put back" onAction={() => edit((p) => markLine(p, l.key, { removed: undefined }))} />)}
          </Fold>
        ) : null}

        <View style={{ gap: 8, marginTop: 6 }}>
          <RemindRow on={shop.store.remind} onPress={() => shop.setRemind(!shop.store.remind)} />
          <LinkRow label="This month's dishes" onPress={() => onDishes(month)} />
          <LinkRow label="Earlier months" onPress={onHistory} />
          {canNext && !shop.store.plans[next] ? <LinkRow label={`Plan ${monthName(next)}`} onPress={() => { setMonth(next); setTab('staples'); }} /> : null}
          {month !== thisMonth ? <LinkRow label={`Back to ${monthName(thisMonth)}`} onPress={() => { setMonth(thisMonth); setTab('staples'); }} /> : null}
        </View>
        <T size={13} tint={color.text2}>Amounts are estimates, rounded up to sizes you can buy. Nothing here counts calories.</T>
      </ScrollView>

      {sheetLine ? (
        <ItemSheet
          imperial={ctx.imperial}
          line={sheetLine}
          onClose={() => setOpen(null)}
          onBought={() => edit((p) => setBought(p, sheetLine.key, !sheetLine.mark.bought))}
          onHome={() => { edit((p) => setAtHome(p, sheetLine.key, true)); setOpen(null); }}
          onRemove={() => { edit((p) => removeLine(p, sheetLine.key)); setOpen(null); }}
          onQty={(q) => edit((p) => setQty(p, sheetLine.key, q))}
        />
      ) : null}
    </View>
  );
}

function Block({ label, text }: { label: string; text: string }) {
  return (
    <View style={{ gap: 2 }}>
      <T size={13} weight="bold" tint={color.yellow}>{label}</T>
      <T size={14}>{text}</T>
    </View>
  );
}

function LinkRow({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, borderRadius: 18, backgroundColor: color.surface, ...hair, opacity: pressed ? 0.7 : 1 })}>
      <T size={15} weight="semibold">{label}</T>
      <T size={22} tint={color.text2}>›</T>
    </Pressable>
  );
}

function Fold({ label, open, onPress, children }: { label: string; open: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <View style={{ backgroundColor: color.surface, ...hair, borderRadius: 20, overflow: 'hidden' }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onPress} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 }}>
        <T size={15} weight="semibold">{label}</T>
        <T size={20} tint={color.text2}>{open ? '⌄' : '›'}</T>
      </Pressable>
      {open ? children : null}
    </View>
  );
}

function SmallRow({ name, sub, action, onAction }: { name: string; sub: string; action: string; onAction: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingLeft: 16, borderTopWidth: 1, borderColor: color.line }}>
      <View style={{ flex: 1 }}>
        <T size={15} weight="semibold">{name}</T>
        <T size={13} tint={color.text2}>{sub}</T>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${action}: ${name}`} onPress={onAction} style={{ minHeight: 48, paddingHorizontal: 16, justifyContent: 'center' }}>
        <T size={14} weight="bold" tint={color.yellow}>{action}</T>
      </Pressable>
    </View>
  );
}

function LineRow({ line, first, imperial, onToggle, onOpen }: { imperial: boolean; line: ShopLine; first: boolean; onToggle: () => void; onOpen: () => void }) {
  const done = !!line.mark.bought;
  const qtyText = (item: ShopLine['item'], q: number) => qtyRaw(item, q, imperial);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, borderTopWidth: first ? 0 : 1, borderColor: color.line }}>
      <Check on={done} label={`Bought ${line.item.name}`} onPress={onToggle} />
      <Pressable accessibilityRole="button" accessibilityLabel={`${line.item.name}, ${qtyText(line.item, line.qty)}. Details`} onPress={onOpen} style={{ flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', paddingRight: 16, gap: 8 }}>
        <View style={{ flex: 1, opacity: done ? 0.55 : 1 }}>
          <T size={16} weight="semibold" style={done ? { textDecorationLine: 'line-through' } : undefined}>{line.item.name}</T>
          <Text numberOfLines={1} style={{ fontFamily: font.body, fontSize: 13, color: color.text2 }}>{line.dishes.slice(0, 2).map((d) => nameOf(d.dish)).join(', ')}</Text>
        </View>
        <T size={15} weight="bold" tint={line.mark.qty != null ? color.yellow : color.text}>{qtyText(line.item, line.qty)}</T>
      </Pressable>
    </View>
  );
}

function ItemSheet({ imperial, line, onClose, onBought, onHome, onRemove, onQty }: { imperial: boolean; line: ShopLine; onClose: () => void; onBought: () => void; onHome: () => void; onRemove: () => void; onQty: (q: number | null) => void }) {
  const qtyText = (item: ShopLine['item'], q: number) => qtyRaw(item, q, imperial);
  const step = stepFor(line.item, imperial);
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.62)' }} />
      <View style={{ backgroundColor: color.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 28, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: font.display, fontSize: 22, color: color.text }}>{line.item.name}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: font.bold, fontSize: 20, color: color.text }}>×</Text>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Less" disabled={line.qty <= step} onPress={() => onQty(Math.max(step, line.qty - step))} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center', opacity: line.qty <= step ? 0.4 : 1 }}>
            <Text style={{ fontFamily: font.bold, fontSize: 24, color: color.text }}>−</Text>
          </Pressable>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontFamily: font.display, fontSize: 28, color: color.text }}>{qtyText(line.item, line.qty)}</Text>
            <T size={13} tint={color.text2}>{line.mark.qty != null ? `Suggested ${qtyText(line.item, line.suggested)}` : 'Suggested amount'}</T>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="More" onPress={() => onQty(line.qty + step)} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: font.bold, fontSize: 24, color: color.text }}>+</Text>
          </Pressable>
        </View>
        {line.mark.qty != null ? <Pill label="Use the suggested amount" onPress={() => onQty(null)} /> : null}
        <View style={{ gap: 4 }}>
          <T size={13} weight="bold" tint={color.yellow}>USED IN</T>
          <T size={14}>{line.dishes.map((d) => `${nameOf(d.dish)} (${d.times}x)`).join(', ')}</T>
        </View>
        <Primary label={line.mark.bought ? 'Mark as not bought' : 'Got it'} onPress={() => { onBought(); onClose(); }} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Pill label="I have it at home" onPress={onHome} /></View>
          <View style={{ flex: 1 }}><Pill label="Remove" tint={color.text2} onPress={onRemove} /></View>
        </View>
      </View>
    </View>
  );
}

/* ---------- the month's dishes ---------- */

export function ShopDishesScreen({ ctx, shop, month, onBack }: { ctx: ShopCtx; shop: ShopApi; month: string; onBack: () => void }) {
  const plan = shop.store.plans[month];
  const prefs = ctx.api.f.prefs;
  const [swap, setSwap] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [undo, setUndo] = useState<{ name: string; before: MonthPlan } | null>(null);
  if (!plan) return <NoList onBack={onBack} />;
  const edit = (fn: (p: MonthPlan) => MonthPlan) => shop.edit(month, fn);
  const rows = dishRows(plan);
  const inPlan = new Set(rows.map((r) => r.dish.id));
  const addable = MENU_DISHES.filter((d) => d.kind === 'meal' && !inPlan.has(d.id) && !plan.dropped.includes(d.id) && dishAllowed(d, prefs))
    .sort((a, b) => Number(prefs.marks[b.id] === 'like') - Number(prefs.marks[a.id] === 'like') || (a.name < b.name ? -1 : 1))
    .slice(0, 12);
  const slots = ctx.api.f.slots ?? defaultSlots();

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={page}>
        <Top title="This month's dishes" sub={`${monthName(month)} · ${rows.length} dishes`} onBack={onBack} backLabel="Shopping list" />
        <T size={14} tint={color.text2}>Swap a dish for a similar one, or drop it. The list updates, and dropped dishes stay off next month.</T>
        {rows.map((r) => (
          <Card key={r.dish.id} pad={14} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <T size={16} weight="bold">{r.dish.name}</T>
                <T size={13} tint={color.text2}>{`${r.times} meals · about ${r.servings} servings each`}</T>
              </View>
              <Pill label="Swap" on={swap === r.dish.id} onPress={() => setSwap(swap === r.dish.id ? null : r.dish.id)} />
              <Pill label="Drop" tint={color.text2} onPress={() => { setUndo({ name: r.dish.name, before: plan }); setSwap(null); edit((p) => dropDish(p, r.dish.id)); }} />
            </View>
            {swap === r.dish.id ? (
              <View style={{ gap: 6 }}>
                {swapOptions(plan, r.dish.id, prefs).map((o) => (
                  <Pressable key={o.id} accessibilityRole="button" accessibilityLabel={`Swap for ${o.name}`} onPress={() => { edit((p) => swapDish(p, r.dish.id, o.id)); setSwap(null); }} style={({ pressed }) => ({ minHeight: 48, borderRadius: 14, backgroundColor: color.surface2, paddingHorizontal: 14, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
                    <T size={15} weight="semibold">{o.name}</T>
                  </Pressable>
                ))}
                {swapOptions(plan, r.dish.id, prefs).length === 0 ? <T size={13} tint={color.text2}>No other dish fits your diet and allergies here.</T> : null}
              </View>
            ) : null}
          </Card>
        ))}
        {rows.length === 0 ? <T size={14} tint={color.text2}>No dishes left. Add one below.</T> : null}

        <Pill label={adding ? 'Close' : 'Add a dish'} on={adding} onPress={() => setAdding((x) => !x)} />
        {adding ? (
          <View style={{ gap: 6 }}>
            {addable.map((d) => (
              <Pressable key={d.id} accessibilityRole="button" accessibilityLabel={`Add ${d.name}`} onPress={() => { edit((p) => addDish(p, d.id, slots)); setAdding(false); }} style={({ pressed }) => ({ minHeight: 52, borderRadius: 16, backgroundColor: color.surface, ...hair, paddingHorizontal: 14, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
                <T size={15} weight="semibold">{d.name}</T>
                <T size={13} tint={color.text2}>About once a week</T>
              </Pressable>
            ))}
          </View>
        ) : null}

        {plan.resting.length ? <Block label="Resting this month" text={plan.resting.map(nameOf).join(', ')} /> : null}
        {plan.dropped.length ? <Block label="Dropped, staying off" text={plan.dropped.map(nameOf).join(', ')} /> : null}
      </ScrollView>
      {undo ? (
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: color.surface2, borderRadius: 16, paddingLeft: 16 }}>
          <T size={15}>{`${undo.name} dropped`}</T>
          <Pressable accessibilityRole="button" onPress={() => { const b = undo.before; edit((p) => undoDrop(p, b)); setUndo(null); }} style={{ minHeight: 48, paddingHorizontal: 16, justifyContent: 'center' }}>
            <T size={15} weight="bold" tint={color.yellow}>Undo</T>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

/* ---------- earlier months ---------- */

export function ShopHistoryScreen({ shop, onBack }: { shop: ShopApi; onBack: () => void }) {
  const months = Object.keys(shop.store.plans).sort().reverse();
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={page}>
        <Top title="Earlier months" onBack={onBack} backLabel="Shopping list" />
        {months.length === 0 ? <T size={14} tint={color.text2}>Nothing yet. Your lists will show up here.</T> : null}
        {months.map((m) => {
          const p = shop.store.plans[m];
          const pr = progressOf(p);
          return (
            <Card key={m} pad={16} style={{ gap: 4 }}>
              <T size={17} weight="bold">{monthName(m)}</T>
              <T size={13} tint={color.text2}>{`${dishRows(p).length} dishes · ${p.status === 'confirmed' ? `${pr.bought} of ${pr.total} bought` : 'not confirmed'}`}</T>
            </Card>
          );
        })}
        <T size={13} tint={color.text2}>The last 12 months are kept on your phone. They are included in your backup.</T>
      </ScrollView>
    </View>
  );
}
