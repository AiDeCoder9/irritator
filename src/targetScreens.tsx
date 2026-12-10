import { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { Sex } from './feasibility';
import type { Checkin } from './checkinCore';
import { type Card, cardById, cardsFor, DATE_CHOICES, dateAfter, daysUntil, silhouette, type Target, verdictFor, type Verdict } from './targetCore';
import { color, font } from './theme';
import { Button, T, topInset } from './ui';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const niceDate = (ymd: string) => { const [, m, d] = ymd.split('-').map(Number); return `${d} ${MON[m - 1]}`; };
export const kgText = (x: number) => `${Math.round(x * 10) / 10}`.replace(/\.0$/, '');

export const STATUS_COLOR: Record<string, string> = { comfortable: '#34D399', 'on-track': '#34D399', stretch: color.yellow, 'too-fast': '#FF7A6B', open: color.text2, blocked: color.text2 };
const SHORT: Record<string, string> = { comfortable: 'Comfortable', 'on-track': 'On track', stretch: 'Stretch', 'too-fast': 'Not realistic', open: 'No deadline', blocked: '' };
export const shortWord = (s: string) => SHORT[s] ?? '';

function Figure({ card, on, size = 30 }: { card: Card; on: boolean; size?: number }) {
  const c = on ? color.yellow : color.text2;
  return (
    <Svg width={size * 0.86} height={size} viewBox="0 0 60 70" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Circle cx={30} cy={11} r={7} fill={c} />
      <Path d={silhouette(card.shape)} fill={c} />
    </Svg>
  );
}

/** The six look cards of one set, two to a row. Used on the Target screen and in setup. */
export function LookGrid({ cards, id, onPick }: { cards: Card[]; id: string | null; onPick: (c: Card) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {cards.map((c) => {
        const on = c.id === id;
        return (
          <Pressable key={c.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${c.name}. ${c.sub}`} onPress={() => onPick(c)} style={({ pressed }) => ({ width: '48.6%', minHeight: 72, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: on ? '#26220A' : color.surface, borderWidth: 1.5, borderColor: on ? color.yellow : color.line, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
            <Figure card={c} on={on} />
            <T size={13} weight="bold" style={{ flex: 1 }}>{c.name}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A date choice that keeps its full label and wraps to the next line instead of squeezing. */
function DateChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 16, borderRadius: 24, justifyContent: 'center', backgroundColor: on ? color.yellow : color.surface2, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <T size={15} weight="semibold" tint={on ? color.ink : color.text}>{label}</T>
    </Pressable>
  );
}

/** Pace bar: what the date needs, against the most that is sensible. The white mark is a normal pace. */
function PaceBar({ v }: { v: Verdict }) {
  const { needed, typical, best } = v.feas;
  const has = !!needed && !!best;
  const fill = has ? Math.max(0.04, Math.min(1, needed / best)) : 0;
  const mark = has ? Math.min(1, typical / best) : 0;
  const w = useRef(new Animated.Value(fill)).current;
  useEffect(() => { Animated.timing(w, { toValue: fill, duration: 240, easing: Easing.bezier(0.23, 1, 0.32, 1), useNativeDriver: false }).start(); }, [fill, w]);
  if (!has) return null;
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T size={12} tint={color.text2}>{`Needed: ${kgText(needed)} kg a month`}</T>
        <T size={12} tint={color.text2}>{`Most: ${kgText(best)}`}</T>
      </View>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: color.line, overflow: 'hidden' }}>
        <Animated.View style={{ height: 10, borderRadius: 5, backgroundColor: STATUS_COLOR[v.status], width: w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
        <View style={{ position: 'absolute', left: `${mark * 100}%`, top: 0, width: 2, height: 10, backgroundColor: color.text }} />
      </View>
      <T size={11} tint={color.text2}>The white mark is a normal pace.</T>
    </View>
  );
}

/** The card at the top of the Training plan screen. Taps open the Target page. */
export function TargetCard({ target, weightKg, sex, blocked, level, pushOn, onPress }: { target: Target | null; weightKg: number | null; sex: Sex; blocked: boolean; level: 'new' | 'some' | 'experienced'; pushOn: boolean; onPress: () => void }) {
  const now = Date.now();
  const card = cardById(target?.card);
  const v = target && card ? verdictFor(target, { weightKg, sex, level, blocked }, now) : null;
  if (!target || !card || !v) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel="Set a target. Pick a look and a date." onPress={onPress} style={({ pressed }) => ({ marginHorizontal: 16, minHeight: 64, borderRadius: 18, backgroundColor: color.surface, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
        <View style={{ flex: 1 }}>
          <T size={16} weight="bold">Set a target</T>
          <T size={13} tint={color.text2}>Pick a look and a date. We check it is realistic.</T>
        </View>
        <T size={20} tint={color.yellow}>›</T>
      </Pressable>
    );
  }
  const size = target.sizeKg ? `${card.unit === 'fat' ? 'Lose' : 'Add'} ${kgText(target.sizeKg)} kg of ${card.unit === 'fat' ? 'fat' : 'muscle'}` : card.sub;
  const when = target.date ? ` by ${niceDate(target.date)}` : '';
  const tag = shortWord(v.status);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Target: ${card.name}. ${size}${when}. ${v.word}.`} onPress={onPress} style={({ pressed }) => ({ marginHorizontal: 16, borderRadius: 22, backgroundColor: color.surface, padding: 16, gap: 12, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#26220A', alignItems: 'center', justifyContent: 'center' }}><Figure card={card} on size={28} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <T size={20} weight="bold" style={{ fontFamily: font.display }}>{card.name}</T>
          <T size={13} tint={color.text2}>{`${size}${when}`}</T>
        </View>
        {tag ? <View style={{ borderWidth: 1.5, borderColor: STATUS_COLOR[v.status], borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5 }}><T size={12} weight="bold" tint={STATUS_COLOR[v.status]}>{tag}</T></View> : null}
      </View>
      <PaceBar v={v} />
      <T size={13} tint={color.text2}>{v.status === 'stretch' && v.feas.pushHelps && pushOn ? 'Push harder is on. It adds the sets to try for this date.' : v.line}</T>
    </Pressable>
  );
}

/** Pick a look, a size and a date. Saves a target; the plan answers the card sets are applied by the caller. */
export function TargetScreen({ current, weightKg, sex, level, blocked, onBack, onSave, onClear }: { current: Target | null; weightKg: number | null; sex: Sex; level: 'new' | 'some' | 'experienced'; blocked: boolean; onBack: () => void; onSave: (t: Target, card: Card) => void; onClear: () => void }) {
  const now = Date.now();
  const startCard = cardById(current?.card);
  const [set, setSet] = useState<'m' | 'w'>(startCard?.set ?? (sex === 'female' ? 'w' : 'm'));
  const [id, setId] = useState<string>(startCard && !(blocked && startCard.direction === 'loss') ? startCard.id : cardsFor(set)[2].id);
  const picked = cardById(id) ?? cardsFor(set)[0];
  const [kg, setKg] = useState<number>(current?.sizeKg ?? picked.defaultKg);
  const keep = current?.date ?? null;
  const [when, setWhen] = useState<number | null | 'keep'>(keep ? 'keep' : null);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => (onBack(), true));
    return () => sub.remove();
  }, [onBack]);
  const date = when === 'keep' ? keep : when == null ? null : dateAfter(when, now);
  const sized = picked.unit !== 'none' && !blocked;
  const dated = (picked.direction === 'gain' || picked.direction === 'loss') && !blocked;
  const draft: Target = { card: picked.id, sizeKg: sized ? kg : null, date: !dated ? null : date, startedAt: current?.startedAt ?? now };
  const v = verdictFor(draft, { weightKg, sex, level, blocked }, now);
  const pick = (c: Card) => { setId(c.id); setKg(c.defaultKg || 0); };
  // Under 18 or the eating-disorder answer: no fat-loss card, no sizes, no dates, no pace.
  const cards = cardsFor(set).filter((c) => !(blocked && c.direction === 'loss'));
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <View style={{ paddingTop: topInset, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><T size={28} tint={color.text2}>‹</T></Pressable>
        <T size={20} weight="bold" style={{ fontFamily: font.display, flex: 1 }}>Target</T>
        {current ? <Pressable accessibilityRole="button" accessibilityLabel="Remove target" onPress={onClear} style={{ minHeight: 48, paddingHorizontal: 12, justifyContent: 'center' }}><T size={14} weight="semibold" tint={color.text2}>Remove</T></Pressable> : null}
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T size={14} weight="bold">Your look</T>
          <View style={{ flexDirection: 'row', gap: 4, backgroundColor: color.surface, borderRadius: 20, padding: 3 }}>
            {(['m', 'w'] as const).map((k) => (
              <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: set === k }} onPress={() => { setSet(k); pick(cardsFor(k).find((c) => !(blocked && c.direction === 'loss')) ?? cardsFor(k)[0]); }} style={{ height: 40, paddingHorizontal: 16, borderRadius: 20, justifyContent: 'center', backgroundColor: set === k ? color.line : 'transparent' }}>
                <T size={13} weight="semibold" tint={set === k ? color.text : color.text2}>{k === 'm' ? 'Men' : 'Women'}</T>
              </Pressable>
            ))}
          </View>
        </View>
        <LookGrid cards={cards} id={picked.id} onPick={pick} />
        <T size={13} tint={color.text2}>{picked.hint}</T>
        {sized ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: color.surface, borderRadius: 16, paddingHorizontal: 16, minHeight: 64 }}>
            <View style={{ flex: 1 }}>
              <T size={15} weight="bold">{picked.unit === 'fat' ? 'Fat to lose' : 'Muscle to add'}</T>
              <T size={13} tint={color.text2}>{`${kgText(kg)} kg`}</T>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[-0.5, 0.5].map((d) => (
                <Pressable key={d} accessibilityRole="button" accessibilityLabel={d < 0 ? 'Less' : 'More'} onPress={() => setKg((x) => Math.max(0.5, Math.min(20, Math.round((x + d) * 10) / 10)))} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.95 : 1 }] })}>
                  <T size={22} weight="bold">{d < 0 ? '−' : '+'}</T>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
        {dated ? (
          <View style={{ gap: 8 }}>
            <T size={14} weight="bold">By when?</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {keep ? <DateChip label={`Keep ${niceDate(keep)}`} on={when === 'keep'} onPress={() => setWhen('keep')} /> : null}
              {DATE_CHOICES.map((o) => <DateChip key={o.label} label={o.label} on={when !== 'keep' && when === o.months} onPress={() => setWhen(o.months)} />)}
            </View>
          </View>
        ) : null}
        {v ? (
          <View style={{ backgroundColor: color.surface, borderRadius: 18, padding: 16, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <T size={18} weight="bold">{v.status === 'open' && !dated ? 'No deadline needed' : v.word}</T>
              {shortWord(v.status) && dated ? <View style={{ borderWidth: 1.5, borderColor: STATUS_COLOR[v.status], borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 }}><T size={12} weight="bold" tint={STATUS_COLOR[v.status]}>{shortWord(v.status)}</T></View> : null}
            </View>
            <T size={13} tint={color.text2}>{v.line}</T>
            {dated ? <PaceBar v={v} /> : null}
            {v.status === 'too-fast' && sized ? <Button label={`Use ${v.feas.earliestMonths} months`} bg={color.surface2} fg={color.text} height={48} onPress={() => setWhen(v.feas.earliestMonths)} /> : null}
          </View>
        ) : null}
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, borderTopWidth: 1, borderColor: color.line }}>
        <Button label="Save target" onPress={() => onSave(draft, picked)} />
      </View>
    </View>
  );
}

/** 4-week check-in: how the real pace compares with the date, and what to do about it. */
export function CheckinCard({ c, canPush, onMove, onKeep, onPush, onChange }: { c: Checkin; canPush: boolean; onMove: () => void; onKeep: () => void; onPush: () => void; onChange: () => void }) {
  const col = c.state === 'behind' ? color.yellow : c.state === 'need-data' ? color.text2 : '#7DDB8A';
  const btn = (label: string, onPress: () => void, primary = false) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ minHeight: 48, borderRadius: 14, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: primary ? color.yellow : '#1F1F23', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <T size={14} weight="bold" tint={primary ? '#14120A' : color.text}>{label}</T>
    </Pressable>
  );
  return (
    <View style={{ marginHorizontal: 16, borderRadius: 22, backgroundColor: color.surface, padding: 16, gap: 10, borderWidth: 1.5, borderColor: col }}>
      <T size={18} weight="bold" style={{ fontFamily: font.display }}>4-week check-in</T>
      <T size={14}>{c.line}</T>
      {c.state !== 'need-data' ? (
        <T size={13} tint={color.text2}>{`${kgText(c.doneKg)} kg so far. Your pace is ${kgText(Math.max(0, c.perMonth))} kg a month. Your date needs ${kgText(Math.round(c.neededPerMonth * 10) / 10)}.${c.waistCm != null ? ` Waist ${c.waistCm > 0 ? '+' : ''}${kgText(c.waistCm)} cm.` : ''}`}</T>
      ) : null}
      <View style={{ gap: 8 }}>
        {c.state === 'behind' && c.newDate ? btn(`Move date to ${niceDate(c.newDate)}`, onMove, true) : null}
        {c.state === 'behind' && canPush ? btn('Turn on Push harder', onPush) : null}
        {c.state === 'behind' ? btn('Change target', onChange) : null}
        {btn(c.state === 'behind' ? 'Keep my date' : 'Got it', onKeep, c.state !== 'behind')}
      </View>
    </View>
  );
}
