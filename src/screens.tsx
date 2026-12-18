import { hoursText, SLEEP_MAX, SLEEP_MIN, type SleepCardModel } from './sleepCore';
import { useKeepAwake } from 'expo-keep-awake';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { activeGym, travelOf } from './gym';
import { kindOf } from './kinds';
import { levelAt, messageFor } from './motivation';
import { formOf, skipLine } from './formCore';
import { gearFor } from './gearCore';
import type { DayPlan } from './planCore';
import { clockText, DAY_NAMES, dayName, inText, laterLeaveBy, leaveByOf, leftHomeOf, pad, time12, timeOnDay, timeText } from './phase';
import { topUpRings } from './alarm';
import { nextRing, ringsSoFar, SNOOZE_CHOICES } from './ringCore';
import { Places } from './places';
import { WeekPlan } from './weekPlan';
import { useTimePicker } from './timePicker';
import type { State } from './store';
import { color, font, SKIP_WAIT_SEC, TAKEOVER_AFTER_MIN } from './theme';
import { Button, Card, Chevron, Chip, Hero, LinkButton, Row, Stepper, Steps, T, Tape, Toggle, topInset, Titled } from './ui';
import { Drop, Flag, GlyphTile, Ring } from './art';
import { alarmFull, orderFor, type Focus, type Id } from './todayCore';
import { Dumbbell, FillBar, Moon, Sunrise } from './viz';

type Patch = (p: Partial<State>) => void;

const page = { paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 24, gap: 16 } as const;
const DAY_LETTERS: Record<number, string> = { 0: 'S', 1: 'M', 2: 'T', 3: 'W', 4: 'T', 5: 'F', 6: 'S' };
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function Back({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
    >
      <T size={16} weight="semibold" tint={color.text2}>
        ‹ {label}
      </T>
    </Pressable>
  );
}

/* ---------- Today: tomorrow's alarm and nothing else ---------- */


/** Today's form meter, or the comeback card after two or more missed days. Nothing until there is some history. */
function formCard(s: State, now: number) {
  const f = formOf(s.history, s.days, now);
  if (!f.hasHistory) return null;
  if (f.comeback) {
    return (
      <Card bg={color.yellow} pad={18} style={{ gap: 4 }}>
        <T size={14} weight="bold" tint={color.inkSoft}>
          Comeback day
        </T>
        <T size={20} weight="bold" tint={color.ink}>
          {`${f.missRun} days missed. Today only needs one thing: show up.`}
        </T>
        <T size={14} tint={color.inkSoft}>
          {`Even 15 minutes counts and restarts your streak. Your first day back is worth ${f.gainToday} form, not 5. Form is ${f.score} now.`}
        </T>
      </Card>
    );
  }
  return (
    <Card pad={18} style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <T size={14} weight="semibold" tint={color.text2}>
          Form
        </T>
        <T size={20} weight="bold">{`${f.score} / 100`}</T>
      </View>
      <FillBar pct={f.score} label={`Form ${f.score} of 100`} />
      <T size={13} tint={color.text2}>
        {`Skip a day and it drops ${f.skipCost}. Go and it rises ${f.gainToday}.`}
      </T>
    </Card>
  );
}

export function TodayScreen({
  s,
  now,
  notes,
  onToggle,
  onTest,
  onSchedule,
  onPlaces,
  food,
  onFood,
  shopDue,
  onShop,
  safetyPrompt,
  onSafety,
  sleep,
  water,
  gymNow,
  onLog,
  onWater,
  burned,
  train,
  onTrain,
  onLaterChange,
  onLaterNow,
  challenge,
  focus = 'alarm',
  gymPct,
}: {
  s: State;
  now: number;
  notes: string[];
  food?: { eaten: number; target: number; day: string };
  onFood?: () => void;
  /** Month name when this month's shopping list still needs planning (first week of the month). */
  shopDue?: string | null;
  onShop?: () => void;
  /** Show the one-time safety question card. */
  safetyPrompt?: boolean;
  onSafety?: () => void;
  sleep?: SleepCardModel | null;
  /** At the gym right now: the full routine and how much is logged. */
  gymNow?: { title: string; minutes: number; all: { name: string; dose: string }[]; done: number; total: number; finished: boolean } | null;
  onLog?: () => void;
  water?: { text: string; pct?: number };
  /** Today's planned workout, from the training plan. */
  train?: { title: string; minutes: number; lines: string[] } | null;
  onTrain?: () => void;
  burned?: number | null;
  onWater?: () => void;
  onLaterChange?: () => void;
  onLaterNow?: () => void;
  /** The challenge card, drawn below the workout card. */
  challenge?: ReactNode;
  /** Which part of the day matters now. That card moves up and lights. */
  focus?: Focus;
  /** How far today's workout is: 0 to 100. */
  gymPct?: number;
  onToggle: () => void;
  onTest: () => void;
  onSchedule: () => void;
  onPlaces: () => void;
}) {
  const laterBy = laterLeaveBy(s, now);
  const on = s.alarmAt != null;
  const shown = on ? new Date(s.alarmAt!) : null;
  const [hour12, ampm] = (shown ? time12(shown.getHours(), shown.getMinutes()) : time12(s.alarmHour, s.alarmMinute)).split(' ');
  const gym = activeGym(s);
  const nextRun = s.alarmAt != null && kindOf(s) === 'run';
  const fg = on ? color.ink : color.text;
  const soft = on ? color.inkSoft : color.text2;

  const order = orderFor(focus);
  const compactAlarm = (
    <Card pad={16} style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T size={14} weight="semibold" tint={color.text2}>{on ? `Next alarm, ${dayName(s.alarmAt!)}${nextRun ? ', run' : ''}` : 'Alarm is off'}</T>
          <T size={24} weight="bold" style={{ fontVariant: ['tabular-nums'] }}>{`${hour12} ${ampm}`}</T>
        </View>
        <Toggle on={on} onPress={onToggle} label="Alarm" tone="yellow" />
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {DAY_ORDER.map((d) => (
          <View key={d} accessible accessibilityLabel={`${DAY_NAMES[d]} ${s.days[d] ? 'on' : 'off'}`} style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: s.days[d] ? color.surface2 : 'transparent', borderWidth: s.days[d] ? 0 : 1.5, borderColor: color.line }}>
            <Text style={{ fontFamily: font.bold, fontSize: 12, color: s.days[d] ? color.text : color.text2 }}>{DAY_LETTERS[d]}</Text>
          </View>
        ))}
      </View>
      <Pressable accessibilityRole="button" onPress={onSchedule} style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
        <T size={15} weight="bold">Edit schedule ›</T>
      </Pressable>
    </Card>
  );
  const full = alarmFull(focus);
  const nodes: Record<Id, ReactNode> = {
    alarm: full ? (<>
        <Card bg={on ? color.yellow : color.surface} pad={24} radius={32} style={{ gap: 10, overflow: 'hidden' }}>
          <Sunrise tint={on ? color.ink : color.yellow} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T size={14} weight="bold" tint={soft}>
              {on ? `Next alarm, ${dayName(s.alarmAt!)}${nextRun ? ', run' : ''}` : 'Alarm is off'}
            </T>
            <Toggle on={on} onPress={onToggle} label="Alarm" tone="yellow" />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
            <Hero size={96} tint={fg} fit>
              {hour12}
            </Hero>
            <Text style={{ fontFamily: font.display, fontSize: 28, color: fg, paddingBottom: 12 }}>{ampm}</Text>
          </View>
          {on ? (
            <T size={15} weight="semibold" tint={color.inkSoft}>
              {laterBy != null ? 'Moved to later today.' : `Rings ${inText(s.alarmAt! - now)}.`}
            </T>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {DAY_ORDER.map((d) => (
              <View
                key={d}
                accessible
                accessibilityLabel={`${DAY_NAMES[d]} ${s.days[d] ? 'on' : 'off'}`}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: s.days[d] ? (on ? color.ink : color.surface2) : 'transparent',
                  borderWidth: s.days[d] ? 0 : 1.5,
                  borderColor: on ? color.inkSoft : color.line,
                }}
              >
                <Text style={{ fontFamily: font.bold, fontSize: 13, color: s.days[d] ? (on ? color.yellow : color.text) : soft }}>{DAY_LETTERS[d]}</Text>
              </View>
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={onSchedule}
            style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
          >
            <T size={15} weight="bold" tint={fg}>
              Edit schedule ›
            </T>
          </Pressable>
        </Card>
</>) : compactAlarm,
    form: (<>
        {formCard(s, now)}
</>),
    place: (<>
        {nextRun ? (
          <Card pad={18} style={{ gap: 4 }}>
            <T size={14} weight="semibold" tint={color.text2}>
              Run day
            </T>
            <T size={20} weight="bold">
              No gym needed
            </T>
            <T size={14} tint={color.text2}>
              After your run, tap that you ran. Your gyms are under Settings.
            </T>
          </Card>
        ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Gyms"
          onPress={onPlaces}
          style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}
        >
          <Card pad={18} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <T size={14} weight="semibold" tint={color.text2}>
              Gym
            </T>
            <T size={20} weight="bold">
              {gym ? gym.label : 'Add your gym'}
            </T>
            <T size={14} tint={color.text2}>
              {gym ? `${gym.travelMin} min away${s.gyms.length > 1 ? `, ${s.gyms.length} gyms saved` : ''}` : 'The app checks you are there.'}
            </T>
          </View>
          <Dumbbell />
          </Card>
        </Pressable>
        )}
</>),
    workout: (<>
        {gymNow && onLog ? (
          <Card bg={color.yellow} pad={20} radius={28} style={{ gap: 10, overflow: 'hidden' }}>
            <View pointerEvents="none" style={{ position: 'absolute', right: -8, top: -6, opacity: 0.16 }}>
              <Dumbbell size={120} tint={color.ink} />
            </View>
            <T size={14} weight="bold" tint={color.inkSoft}>{gymNow.finished ? '✓ Workout logged' : "You're at the gym"}</T>
            <T size={26} weight="bold" tint={color.ink}>{gymNow.title}</T>
            <T size={14} weight="semibold" tint={color.inkSoft}>{gymNow.minutes ? `${gymNow.total} exercises, about ${gymNow.minutes} min` : `${gymNow.total} exercises`}</T>
            <View style={{ gap: 6, marginTop: 4 }}>
              {gymNow.all.slice(0, 8).map((l) => (
                <View key={l.name} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                  <T size={15} weight="semibold" tint={color.ink} style={{ flex: 1 }}>{l.name}</T>
                  <T size={14} weight="bold" tint={color.inkSoft}>{l.dose}</T>
                </View>
              ))}
              {gymNow.all.length > 8 ? <T size={13} tint={color.inkSoft}>{`and ${gymNow.all.length - 8} more in the plan`}</T> : null}
            </View>
            <FillBar pct={gymNow.total ? (gymNow.done / gymNow.total) * 100 : 0} tint={color.ink} track={color.yellowDeep} height={10} label={`${gymNow.done} of ${gymNow.total} logged`} />
            <Button label={gymNow.finished ? 'Edit my log' : 'Log workout'} onPress={onLog} bg={color.ink} fg={color.yellow} height={54} />
          </Card>
        ) : train && onTrain ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Today's workout" onPress={onTrain} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            <Card pad={18} style={{ gap: 4 }}>
              <T size={14} weight="semibold" tint={color.text2}>
                {`Today's workout, ${train.minutes} min`}
              </T>
              <T size={20} weight="bold">
                {train.title}
              </T>
              <T size={14} tint={color.text2}>
                {train.lines.join(', ')}
              </T>
            </Card>
          </Pressable>
        ) : null}
</>),
    challenge: (<>
        {challenge}
</>),
    sleep: (<>
        {sleep ? (
          <Card pad={18} style={{ gap: 12 }}>
            {sleep.bed ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: sleep.bed.late ? color.yellow : color.surface2, alignItems: 'center', justifyContent: 'center' }}>
                  <Moon size={24} bg={sleep.bed.late ? color.yellow : color.surface2} tint={sleep.bed.late ? color.ink : color.text} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T size={14} weight="semibold" tint={color.text2}>Sleep</T>
                  <T size={20} weight="bold" tint={sleep.bed.late ? color.yellow : color.text}>{sleep.bed.title}</T>
                  <T size={14} tint={color.text2}>{sleep.bed.detail}</T>
                </View>
              </View>
            ) : null}
            {sleep.slept ? (
              <View style={{ gap: 8, ...(sleep.bed ? { borderTopWidth: 1, borderColor: color.line, paddingTop: 12 } : {}) }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <T size={15} weight="semibold">{`Slept ${sleep.slept.text} last night`}</T>
                  <T size={13} tint={color.text2}>{`goal ${sleep.slept.goal}`}</T>
                </View>
                <FillBar pct={sleep.slept.pct} tint={sleep.slept.met ? color.ok : color.yellow} height={8} label={`Slept ${sleep.slept.text}, goal ${sleep.slept.goal}`} />
              </View>
            ) : null}
          </Card>
        ) : null}
</>),
    safety: (<>
        {safetyPrompt && onSafety ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Health and safety questions" onPress={onSafety} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            <Card pad={18} style={{ gap: 4 }}>
              <T size={17} weight="bold">
                One quick question
              </T>
              <T size={14} tint={color.text2}>
                This app shows calorie numbers. Tell it about any health condition first, so it shows only what is safe for you. Tap to answer.
              </T>
            </Card>
          </Pressable>
        ) : null}
</>),
    food: (<>
        {shopDue && onShop ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Shopping list" onPress={onShop} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            <Card bg={color.yellow} pad={18} style={{ gap: 4 }}>
              <T size={14} weight="bold" tint={color.inkSoft}>New month</T>
              <T size={20} weight="bold" tint={color.ink}>{`Your ${shopDue} shopping list is ready to plan.`}</T>
              <T size={14} tint={color.inkSoft}>Tap to see what to buy for your diet and training.</T>
            </Card>
          </Pressable>
        ) : null}
        {food && onFood ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Food" onPress={onFood} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            <Card pad={18} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1, gap: 4 }}>
              <T size={14} weight="semibold" tint={color.text2}>
                {`Food, ${food.day.toLowerCase()} target`}
              </T>
              <T size={20} weight="bold">
                {`${food.eaten} of ${food.target} kcal`}
              </T>
              <T size={14} tint={color.text2}>
                {food.eaten > food.target ? `${food.eaten - food.target} over.` : `${food.target - food.eaten} left.`} Tap to log a meal.
              </T>
              {burned ? (
                <T size={13} tint={color.text2}>
                  {`Your watch counts ${burned} active kcal burned so far. Your target does not change.`}
                </T>
              ) : null}
              </View>
              <Ring pct={food.target > 0 ? (food.eaten / food.target) * 100 : 0} size={60} stroke={8} tint={food.eaten > food.target ? color.text2 : color.yellow} />
            </Card>
          </Pressable>
        ) : null}
</>),
    water: (<>
        {water && onWater ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Water" onPress={onWater} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            <Card pad={18} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1, gap: 4 }}>
              <T size={14} weight="semibold" tint={color.text2}>
                Water today
              </T>
              <T size={20} weight="bold">
                {water.text}
              </T>
              <T size={14} tint={color.text2}>
                Tap to log a drink.
              </T>
              </View>
              <Drop pct={water.pct ?? 0} />
            </Card>
          </Pressable>
        ) : null}
</>),
  };
  /** The card that matters now gets a yellow outline and a short label. The yellow workout card already stands out. */
  const boxed = (id: Id, node: ReactNode): ReactNode => {
    const label = id === 'food' && focus === 'food' ? 'Meal time' : id === 'sleep' && focus === 'sleep' ? 'Wind down' : id === 'workout' && focus === 'gym' && !gymNow ? "Today's workout" : null;
    if (!label) return node;
    return (
      <View style={{ gap: 6 }}>
        <T size={14} weight="bold" tint={color.yellow}>{label}</T>
        <View style={{ borderRadius: 28, borderWidth: 2, borderColor: color.yellow, overflow: 'hidden' }}>{node}</View>
      </View>
    );
  };
  const ringItems: { key: string; label: string; icon: 'dumbbell' | 'drop' | 'food' | 'moon'; pct: number; lit: boolean; tint: string; onPress?: () => void }[] = [
    { key: 'gym', label: 'Gym', icon: 'dumbbell', pct: gymPct ?? 0, lit: focus === 'gym' || focus === 'done', tint: color.yellow, onPress: gymNow && onLog ? onLog : onTrain },
    ...(water ? [{ key: 'water', label: 'Water', icon: 'drop' as const, pct: water.pct ?? 0, lit: false, tint: color.water, onPress: onWater }] : []),
    ...(food ? [{ key: 'food', label: 'Food', icon: 'food' as const, pct: food.target > 0 ? Math.min(100, (food.eaten / food.target) * 100) : 0, lit: focus === 'food', tint: color.yellow, onPress: onFood }] : []),
    ...(sleep ? [{ key: 'sleep', label: 'Sleep', icon: 'moon' as const, pct: sleep.slept?.pct ?? 0, lit: focus === 'sleep', tint: color.yellow }] : []),
  ];
  const ringsRow = (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {ringItems.map((r) => {
        const done = r.pct >= 100;
        return (
          <Pressable key={r.key} disabled={!r.onPress} accessibilityRole={r.onPress ? 'button' : undefined} accessibilityLabel={`${r.label}, ${Math.round(r.pct)} percent${r.lit ? ', needs you now' : ''}`} onPress={r.onPress} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 6, paddingTop: 10, paddingBottom: 8, borderRadius: 20, backgroundColor: r.lit ? 'rgba(255,214,10,0.12)' : color.surface, borderWidth: r.lit ? 1.5 : 0, borderColor: color.yellow, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
            <Ring pct={r.pct} size={52} stroke={6} tint={done ? color.ok : r.tint}>
              <GlyphTile name={r.icon} size={26} />
            </Ring>
            <T size={12} weight={r.lit ? 'bold' : 'semibold'} tint={r.lit ? color.yellow : color.text2}>{r.label}</T>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ ...page, flexGrow: 1 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Hero size={30} tint={color.text}>
            Today
          </Hero>
          <View style={{ height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1.5, borderColor: color.yellow, justifyContent: 'center' }}>
            <T size={14} weight="bold" tint={color.yellow}>
              Day {s.streak + 1}
            </T>
          </View>
        </View>

        {laterBy != null ? (
          <Card bg={color.black} pad={20} style={{ gap: 10, borderWidth: 2, borderColor: color.yellow }}>
            <T size={13} weight="bold" tint={color.yellow}>Training later today</T>
            <T size={28} weight="bold">{`Leave home at ${timeText(laterBy)}`}</T>
            <T size={14} tint={color.text2}>{`The countdown starts ${inText(laterBy - s.countdownMin * 60_000 - now)}. No reminders until then.`}</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {onLaterChange ? <View style={{ flex: 1 }}><Button label="Change time" height={48} bg={color.surface2} fg={color.text} onPress={onLaterChange} /></View> : null}
              {onLaterNow ? <View style={{ flex: 1 }}><Button label="Go now" height={48} onPress={onLaterNow} /></View> : null}
            </View>
          </Card>
        ) : null}

        {ringsRow}

        {order.map((id) => (
          <Fragment key={id}>{boxed(id, nodes[id])}</Fragment>
        ))}

        {notes.map((n) => (
          <T key={n} size={15} weight="semibold" tint={color.yellow}>
            {n}
          </T>
        ))}

        <View style={{ flex: 1, minHeight: 4 }} />
        <LinkButton label="Try it: ring in 30 seconds" onPress={onTest} />
      </ScrollView>
    </View>
  );
}

/* ---------- Schedule ---------- */

export function ScheduleScreen({ s, onChange, onBack, backLabel = 'Settings' }: { s: State; onChange: Patch; onBack: () => void; backLabel?: string }) {
  const [hour12, ampm] = time12(s.alarmHour, s.alarmMinute).split(' ');
  const tp = useTimePicker();

  const setDayTime = (day: number, h: number | null, m = 0) => {
    const next = [...s.dayTimes];
    next[day] = h == null ? null : h * 60 + m;
    onChange({ dayTimes: next });
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ ...page, gap: 22 }}>
        <View>
          <Back label={backLabel} onPress={onBack} />
          <Titled size={34} art="calendar">
            Schedule
          </Titled>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Usual alarm time ${time12(s.alarmHour, s.alarmMinute)}. Tap to change.`}
          onPress={() => tp.open(s.alarmHour, s.alarmMinute, (h, m) => onChange({ alarmHour: h, alarmMinute: m }))}
          style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}
        >
          <Card pad={22} radius={28} style={{ gap: 6 }}>
            <T size={14} weight="semibold" tint={color.text2}>
              Usual alarm time
            </T>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
              <Hero size={88} tint={color.text} fit>
                {hour12}
              </Hero>
              <Text style={{ fontFamily: font.display, fontSize: 26, color: color.text, paddingBottom: 10 }}>{ampm}</Text>
            </View>
            <T size={14} tint={color.text2}>
              Tap to change. Used on every day without its own time.
            </T>
          </Card>
        </Pressable>

        <View style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>
            Your week
          </T>
          <WeekPlan s={s} onChange={onChange} />
          <T size={14} tint={color.text2}>
            Tap a day to switch between gym, run and off.
          </T>
        </View>

        <View style={{ gap: 8 }}>
          <T size={14} weight="semibold" tint={color.text2}>
            Alarm time for each day
          </T>
          <Card pad={8}>
            {DAY_ORDER.filter((d) => s.days[d]).map((d, i) => {
              const [h, m] = timeOnDay(s, d);
              const own = s.dayTimes[d] != null;
              return (
                <Row
                  key={d}
                  first={i === 0}
                  title={DAY_NAMES[d]}
                  sub={`${s.kinds[d] === 'run' ? 'Run' : 'Gym'}${own ? '' : ', usual time'}`}
                  onPress={() => tp.open(h, m, (hh, mm) => setDayTime(d, hh, mm))}
                  right={
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      {own ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Use the usual time on ${DAY_NAMES[d]}`}
                          onPress={() => setDayTime(d, null)}
                          hitSlop={8}
                        >
                          <T size={14} weight="semibold" tint={color.text2}>
                            Reset
                          </T>
                        </Pressable>
                      ) : null}
                      <T size={17} weight="bold" tint={own ? color.yellow : color.text}>
                        {time12(h, m)}
                      </T>
                    </View>
                  }
                />
              );
            })}
          </Card>
        </View>

        <View style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>
            Minutes to get out the door
          </T>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[5, 10, 15, 20, 25, 30].map((m) => (
              <Chip key={m} label={String(m)} a11y={`${m} minutes`} on={s.countdownMin === m} onPress={() => onChange({ countdownMin: m })} />
            ))}
          </View>
          <T size={14} tint={color.text2}>
            The countdown starts when you dismiss the alarm.
          </T>
        </View>

        <View style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>
            Ring again every (minutes)
          </T>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {SNOOZE_CHOICES.map((m) => (
              <Chip key={m} label={String(m)} a11y={`${m} minutes`} on={(s.snoozeMin ?? 5) === m} onPress={() => onChange({ snoozeMin: m })} />
            ))}
          </View>
          <T size={14} tint={color.text2}>
            If you do not dismiss the alarm, it rings again after this many minutes, and keeps going until you dismiss it.
          </T>
        </View>
      </ScrollView>
      {tp.sheet}
    </View>
  );
}

/* ---------- Settings ---------- */

export function SettingsScreen({
  s,
  onChange,
  onSchedule,
  onPlaces,
  onBattery,
  onBgLeave,
  onPrivacy,
  onSetup,
  onHealth,
  onSafety,
  onStarter,
  onBackup,
  onUpdates,
  onTrain,
  onExercises,
}: {
  s: State;
  onChange: Patch;
  onSchedule: () => void;
  onPlaces: () => void;
  onBattery: () => void;
  onBgLeave?: () => void;
  onPrivacy?: () => void;
  onSetup: () => void;
  onHealth: () => void;
  onSafety: () => void;
  onStarter: () => void;
  onBackup: () => void;
  onUpdates: () => void;
  onTrain: () => void;
  onExercises?: () => void;
}) {
  const tp = useTimePicker('I wake up at');
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={page} keyboardShouldPersistTaps="handled">
        <Titled size={30} art="gear">
          Settings
        </Titled>

        <T size={14} weight="semibold" tint={color.text2} style={{ marginTop: 6 }}>
          Alarm and places
        </T>
        <Card pad={8}>
          <Row first title="Schedule" sub={`${s.dayTimes.some((x, d) => x != null && s.days[d]) ? 'Times vary' : time12(s.alarmHour, s.alarmMinute)}, ${s.days.every(Boolean) ? 'every day' : `${s.days.filter(Boolean).length} days a week`}`} right={<Chevron />} onPress={onSchedule} />
          <Row
            title="Places"
            sub={s.gyms.length ? `${s.home ? 'Home and ' : ''}${s.gyms.length} gym${s.gyms.length > 1 ? 's' : ''}` : 'No gym saved yet'}
            right={<Chevron />}
            onPress={onPlaces}
          />
          {onBgLeave ? <Row title="Notice when I leave" sub={s.bgLeave ? 'On, even with the app closed' : 'Off. Works only while the app is open'} right={<Toggle on={s.bgLeave} onPress={onBgLeave} label="Notice when I leave" />} onPress={onBgLeave} /> : null}
          {onBgLeave && s.bgLeave ? <Row title="Check me in at the gym" sub={s.autoCheckIn ? 'On. When you arrive after the alarm' : 'Off. Tap I am at the gym yourself'} right={<Toggle on={s.autoCheckIn} onPress={() => onChange({ autoCheckIn: !s.autoCheckIn })} label="Check me in at the gym" />} onPress={() => onChange({ autoCheckIn: !s.autoCheckIn })} /> : null}
          <Row title="Keep the alarm reliable" sub="Samsung: Battery, Never sleeping apps" right={<Chevron />} onPress={onBattery} />
        </Card>

        <T size={14} weight="semibold" tint={color.text2} style={{ marginTop: 6 }}>
          Training
        </T>
        <Card pad={8}>
          <Row first title="Training plan" sub="A week of workouts from your goal" right={<Chevron />} onPress={onTrain} />
          {onExercises ? <Row title="Exercise library" sub="See how every exercise is done" right={<Chevron />} onPress={onExercises} /> : null}
          <View style={{ paddingHorizontal: 14, paddingVertical: 10, gap: 6 }}>
            <T size={16} weight="semibold">
              Extra things to bring
            </T>
            <T size={13} tint={color.text2}>
              The app already suggests gear from today's exercises. Add your own, separated by commas.
            </T>
            <TextInput
              value={s.bring ?? ''}
              onChangeText={(t) => onChange({ bring: t })}
              placeholder="Boxing gloves, protein shaker"
              placeholderTextColor={color.text2}
              style={{ borderRadius: 14, backgroundColor: color.surface2, paddingHorizontal: 14, paddingVertical: 10, fontFamily: font.body, fontSize: 16, color: color.text }}
            />
            {(s.bringOff ?? []).length ? <LinkButton label={`Show the ${s.bringOff.length} hidden suggestion${s.bringOff.length > 1 ? 's' : ''} again`} onPress={() => onChange({ bringOff: [] })} tint={color.yellow} /> : null}
          </View>
          <Row
            title="Check my location"
            sub="Turn off only to test at home"
            right={<Toggle on={s.verifyLocation} onPress={() => onChange({ verifyLocation: !s.verifyLocation })} label="Check my location at check-in" />}
          />
          <Row title="Starter mode" sub="For starting from zero: a short daily walk" right={<Chevron />} onPress={onStarter} />
        </Card>

        <T size={14} weight="semibold" tint={color.text2} style={{ marginTop: 6 }}>
          Motivation
        </T>
        <Card pad={8}>
          <View style={{ padding: 12, gap: 8 }}>
            <T size={17} weight="semibold">
              Your reason
            </T>
            <TextInput
              value={s.reason}
              onChangeText={(t) => onChange({ reason: t })}
              multiline
              placeholder="Why are you doing this? You will see it when you feel like skipping."
              placeholderTextColor={color.text2}
              style={{
                minHeight: 64,
                borderRadius: 14,
                backgroundColor: color.surface2,
                padding: 14,
                fontFamily: font.body,
                fontSize: 16,
                color: color.text,
                textAlignVertical: 'top',
              }}
            />
            <T size={14} tint={color.text2}>
              Shown on the full screen when you're late.
            </T>
          </View>
        </Card>

        <T size={14} weight="semibold" tint={color.text2} style={{ marginTop: 6 }}>
          Reminders
        </T>
        <Card pad={8}>
          <Row
            first
            title="Sunday review"
            sub="A reminder on Sunday evening to read your week"
            right={<Toggle on={s.reviewNotify} onPress={() => onChange({ reviewNotify: !s.reviewNotify })} label="Sunday review reminder" />}
          />
          <Row
            title="Bedtime reminder"
            sub={s.sleep.enabled ? `Reminds you ${hoursText(s.sleep.hours)} before ${s.sleep.wake != null ? 'you wake up' : 'your alarm'}` : 'Works back from when you wake up'}
            right={<Toggle on={s.sleep.enabled} onPress={() => onChange({ sleep: { ...s.sleep, enabled: !s.sleep.enabled } })} label="Bedtime reminder" />}
          />
          {s.sleep.enabled ? (
            <Row
              title="I wake up at"
              sub={s.sleep.wake == null ? 'Not set. Using your workout alarm' : 'Your workout time no longer changes bedtime'}
              right={<T size={15} weight="semibold" tint={color.yellow}>{s.sleep.wake == null ? 'Set' : time12(Math.floor(s.sleep.wake / 60), s.sleep.wake % 60)}</T>}
              onPress={() => tp.open(s.sleep.wake == null ? 7 : Math.floor(s.sleep.wake / 60), s.sleep.wake == null ? 0 : s.sleep.wake % 60, (h, m) => onChange({ sleep: { ...s.sleep, wake: h * 60 + m } }))}
            />
          ) : null}
          {s.sleep.enabled ? (
            <Row
              title="Sleep you want"
              right={
                <Stepper
                  label="hours"
                  value={hoursText(s.sleep.hours)}
                  atMin={s.sleep.hours <= SLEEP_MIN}
                  atMax={s.sleep.hours >= SLEEP_MAX}
                  onDec={() => onChange({ sleep: { ...s.sleep, hours: Math.max(SLEEP_MIN, s.sleep.hours - 0.5) } })}
                  onInc={() => onChange({ sleep: { ...s.sleep, hours: Math.min(SLEEP_MAX, s.sleep.hours + 0.5) } })}
                />
              }
            />
          ) : null}
        </Card>

        <T size={14} weight="semibold" tint={color.text2} style={{ marginTop: 6 }}>
          Health
        </T>
        <Card pad={8}>
          <Row first title="Health and safety" sub="Conditions that change what the app shows" right={<Chevron />} onPress={onSafety} />
          {Platform.OS === 'android' ? <Row title="Health Connect" sub="Count runs from your watch" right={<Chevron />} onPress={onHealth} /> : null}
        </Card>

        <T size={14} weight="semibold" tint={color.text2} style={{ marginTop: 6 }}>
          App
        </T>
        <Card pad={8}>
          <Row first title="App updates" sub="Download and install the newest version" right={<Chevron />} onPress={onUpdates} />
          <Row title="Backup and restore" sub="Keep your streak if you lose this phone" right={<Chevron />} onPress={onBackup} />
          {onPrivacy ? <Row title="Privacy" sub="What stays on the phone and what is asked for" right={<Chevron />} onPress={onPrivacy} /> : null}
          <Row title="Run setup again" right={<Chevron />} onPress={onSetup} />
        </Card>
      </ScrollView>
      {tp.sheet}
    </View>
  );
}

/* ---------- Places ---------- */

export function PlacesScreen({ s, onChange, onBack, backLabel = 'Settings' }: { s: State; onChange: Patch; onBack: () => void; backLabel?: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ ...page, gap: 20 }} keyboardShouldPersistTaps="handled">
        <View>
          <Back label={backLabel} onPress={onBack} />
          <Titled size={34} art="pin">
            Places
          </Titled>
        </View>
        <Places s={s} onChange={onChange} />
        <View style={{ gap: 10 }}>
          <T size={14} weight="semibold" tint={color.text2}>
            How close counts as at the gym
          </T>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[50, 100, 150, 200].map((m) => (
              <Chip key={m} label={`${m} m`} a11y={`${m} meters`} on={s.gymRadius === m} onPress={() => onChange({ gymRadius: m })} />
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

/* ---------- Alarm ringing ---------- */

export function RingingScreen({ s, now, onDismiss }: { s: State; now: number; onDismiss: () => void }) {
  useKeepAwake();
  // Make sure the rings keep coming even if the app was opened late or the phone restarted.
  useEffect(() => {
    void topUpRings(s).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.alarmAt, s.snoozeMin]);
  const snooze = s.snoozeMin ?? 5;
  const next = s.alarmAt != null ? nextRing(s.alarmAt, snooze, now) : null;
  const rang = s.alarmAt != null ? ringsSoFar(s.alarmAt, snooze, now) : 1;
  return (
    <View style={{ flex: 1, backgroundColor: color.black, paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 28, justifyContent: 'space-between' }}>
      <View />
      <View style={{ gap: 8 }}>
        <T size={20} weight="bold" tint={color.text2}>
          {rang > 1 ? `Time to get up (ring ${rang})` : 'Time to get up'}
        </T>
        <Hero fit size={150} tint={color.yellow}>
          {timeText(now)}
        </Hero>
        <T size={18} tint={color.text}>
          Dismiss to start your {s.countdownMin}-minute countdown.
        </T>
        <T size={15} tint={color.text2}>
          {next != null ? `If you do not, it rings again at ${timeText(next)} and every ${snooze} min after that.` : 'It keeps ringing until you dismiss it.'}
        </T>
      </View>
      <Button label="Dismiss alarm" onPress={onDismiss} />
    </View>
  );
}

/* ---------- Countdown and late (yellow) ---------- */

/** Which session today is, and what to bring for it. Fills the empty middle of the leave-home screens. */
function TodayBring({ s, day, onChange }: { s: State; day: DayPlan | null | undefined; onChange?: (p: Partial<State>) => void }) {
  if (!day) return null;
  const rest = day.kind === 'rest';
  const gear = gearFor(day, s.bring ?? '', s.bringOff ?? []);
  return (
    <View style={{ borderRadius: 24, backgroundColor: color.yellowDeep, padding: 18, gap: 10 }}>
      <T size={13} weight="bold" tint={color.inkSoft}>
        {"Today's session"}
      </T>
      <T size={24} weight="bold" tint={color.ink}>
        {rest ? 'Rest day' : day.title}
      </T>
      {!rest ? (
        <T size={14} weight="semibold" tint={color.inkSoft}>
          {day.lines.slice(0, 4).map((l) => l.name).join(', ')}
          {day.lines.length > 4 ? ` and ${day.lines.length - 4} more` : ''}
        </T>
      ) : null}
      {gear.length ? (
        <View style={{ gap: 8, marginTop: 4 }}>
          <T size={13} weight="bold" tint={color.inkSoft}>
            Bring
          </T>
          {gear.map((g) => (
            <View key={g.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, backgroundColor: color.yellow, paddingLeft: 14, paddingVertical: 8 }}>
              <View style={{ flex: 1 }}>
                <T size={15} weight="bold" tint={color.ink}>
                  {g.name}
                </T>
                <T size={12} tint={color.inkSoft}>
                  {g.why}
                </T>
              </View>
              {onChange ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`I do not need ${g.name}`} onPress={() => onChange({ bringOff: [...(s.bringOff ?? []), g.name] })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <T size={18} weight="bold" tint={color.inkSoft}>
                    ×
                  </T>
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function GymChips({ s, onPick, tone }: { s: State; onPick: (id: string) => void; tone: 'dark' | 'yellow' }) {
  if (s.gyms.length < 2) return null;
  const current = activeGym(s)?.id;
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {s.gyms.slice(0, 3).map((g) => (
        <Chip key={g.id} label={g.label} on={g.id === current} onPress={() => onPick(g.id)} tone={tone} />
      ))}
    </View>
  );
}

function SkipLink({ onPress, onExcuse, onLater }: { onPress: () => void; onExcuse: () => void; onLater?: () => void }) {
  return (
    <View>
      {onLater ? <LinkButton label="I'll train later today" onPress={onLater} tint={color.ink} /> : null}
      <LinkButton label="Can't today? Injured, sick or travelling" onPress={onExcuse} tint={color.ink} />
      <LinkButton label="Skip today (resets your streak to 0)" onPress={onPress} tint={color.ink} />
    </View>
  );
}

export const checkInLabel = (s: State) => (kindOf(s) === 'run' ? 'I ran' : "I'm at the gym");

export function CountdownScreen({
  s,
  now,
  onCheckIn,
  onSkip,
  onExcuse,
  onPickGym,
  day,
  onHideGear,
  onLater,
}: {
  s: State;
  now: number;
  onCheckIn: () => void;
  onSkip: () => void;
  onExcuse: () => void;
  onPickGym: (id: string) => void;
  day?: DayPlan | null;
  onHideGear?: (p: Partial<State>) => void;
  onLater?: () => void;
}) {
  useKeepAwake();
  const leaveBy = leaveByOf(s)!;
  const travel = travelOf(s);
  const gym = activeGym(s);
  const late = now >= leaveBy;
  const lateMin = Math.floor((now - leaveBy) / 60_000);
  const run = kindOf(s) === 'run';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.yellow }} contentContainerStyle={{ flexGrow: 1, paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 24, gap: 14 }}>
      <Steps stage={1} hasHome={s.home != null} leftAt={null} fmt={timeText} run={run} />

      <View style={{ gap: 6, marginTop: 4 }}>
        <T size={20} weight="bold" tint={color.ink}>
          {late ? `${lateMin} min past ${timeText(leaveBy)}` : `Leave by ${timeText(leaveBy)}`}
        </T>
        <Hero fit size={112} tint={color.ink}>
          {late ? clockText(now - leaveBy) : clockText(leaveBy - now)}
        </Hero>
        <T size={18} tint={color.ink}>
          {late ? 'late.' : 'until you should be out the door.'}
        </T>
        <T size={15} weight="semibold" tint={color.inkSoft}>
          {run
            ? `${s.home ? "You're still at home. " : ''}${
                late ? `The full screen comes at ${timeText(leaveBy + TAKEOVER_AFTER_MIN * 60_000)}.` : 'Shoes on, door open. That is the whole job right now.'
              }`
            : `${s.home ? "You're still at home. " : ''}${gym ? gym.label : 'The gym'} is ${travel} min away. ${
                late ? `The full screen comes at ${timeText(leaveBy + TAKEOVER_AFTER_MIN * 60_000)}.` : `Leave on time and you're there by ${timeText(leaveBy + travel * 60_000)}.`
              }`}
        </T>
      </View>

      <Card bg={color.black} pad={20} style={{ gap: 0 }}>
        <T size={19} weight="bold" style={{ lineHeight: 25 }}>
          {messageFor(levelAt(s.dismissedAt!, now), s, now)}
        </T>
      </Card>

      <TodayBring s={s} day={day} onChange={onHideGear} />
      <View style={{ flex: 1, minHeight: 4 }} />
      <GymChips s={s} onPick={onPickGym} tone="yellow" />
      <Button label={checkInLabel(s)} onPress={onCheckIn} bg={color.ink} fg={color.yellow} height={64} />
      <SkipLink onPress={onSkip} onExcuse={onExcuse} onLater={onLater} />
    </ScrollView>
  );
}

/* ---------- On your way (after leaving home) ---------- */

export function OnWayScreen({
  s,
  now,
  onCheckIn,
  onSkip,
  onExcuse,
  onPickGym,
  day,
  onHideGear,
  onLater,
}: {
  s: State;
  now: number;
  onCheckIn: () => void;
  onSkip: () => void;
  onExcuse: () => void;
  onPickGym: (id: string) => void;
  day?: DayPlan | null;
  onHideGear?: (p: Partial<State>) => void;
  onLater?: () => void;
}) {
  useKeepAwake();
  const left = leftHomeOf(s)!;
  const gym = activeGym(s);
  const eta = left + travelOf(s) * 60_000;
  const over = now >= eta;
  const run = kindOf(s) === 'run';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.yellow }} contentContainerStyle={{ flexGrow: 1, paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 24, gap: 14 }}>
      <Steps stage={2} hasHome leftAt={left} fmt={timeText} run={run} />

      <View style={{ gap: 6, marginTop: 4 }}>
        <T size={20} weight="bold" tint={color.ink}>
          {run ? 'Out on your run' : `On your way to ${gym ? gym.label : 'the gym'}`}
        </T>
        <Hero fit size={112} tint={color.ink}>
          {run ? clockText(now - left) : clockText(over ? now - eta : eta - now)}
        </Hero>
        <T size={18} tint={color.ink}>
          {run ? 'since you left home.' : over ? 'past when you should have arrived.' : 'until you arrive.'}
        </T>
        <T size={15} weight="semibold" tint={color.inkSoft}>
          {run ? 'Reminders are off. Tap below when you finish.' : `Reminders are off. Check-in unlocks within ${s.gymRadius} m.`}
        </T>
      </View>

      <TodayBring s={s} day={day} onChange={onHideGear} />
      <View style={{ flex: 1 }} />
      <GymChips s={s} onPick={onPickGym} tone="yellow" />
      <Button label={checkInLabel(s)} onPress={onCheckIn} bg={color.ink} fg={color.yellow} height={64} />
      <SkipLink onPress={onSkip} onExcuse={onExcuse} onLater={onLater} />
    </ScrollView>
  );
}

/* ---------- Motivation screen (last reminder) ---------- */

export function TakeoverScreen({
  s,
  now,
  onCheckIn,
  onSkip,
  onExcuse,
  onBack,
  goalText,
  onLater,
}: {
  s: State;
  now: number;
  onCheckIn: () => void;
  /** Gets the reason you typed, so it can be saved with the day. */
  onSkip: (why: string) => void;
  onExcuse: () => void;
  /** Move today's workout to a time you pick. */
  onLater?: () => void;
  /** Set when you opened this screen yourself to skip. */
  onBack?: () => void;
  /** Goal weight and what skipping does to its date. Null when no goal is set. */
  goalText?: string | null;
}) {
  useKeepAwake();
  const [why, setWhy] = useState('');
  const [mountedAt] = useState(Date.now());

  const waitLeft = Math.max(0, SKIP_WAIT_SEC - Math.floor((now - mountedAt) / 1000));
  const canSkip = waitLeft === 0 && why.trim().length >= 3;
  const leaveBy = leaveByOf(s)!;
  const lateMin = Math.floor((now - leaveBy) / 60_000);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: color.black }}
      contentContainerStyle={{ flexGrow: 1, paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 24, gap: 14 }}
      keyboardShouldPersistTaps="handled"
    >
      <Tape />
      <T size={15} weight="semibold" tint={color.text2}>
        {lateMin > 0
          ? `${s.home ? "You haven't left home. " : ''}This stays until you leave. You're ${lateMin} minutes late.`
          : 'Before you skip, read this.'}
      </T>

      <View style={{ gap: 20, marginTop: 6 }}>
        <Hero size={56} tint={color.yellow}>
          {kindOf(s) === 'run' ? `Day ${s.streak + 1} starts with a run.` : `Day ${s.streak + 1} starts at the gym.`}
        </Hero>
        {s.reason.trim() ? (
          <View style={{ gap: 6 }}>
            <T size={15} tint={color.text2}>
              You wrote this:
            </T>
            <T size={24} weight="bold" style={{ lineHeight: 30 }}>
              {s.reason.trim()}
            </T>
          </View>
        ) : null}
      </View>

      <View style={{ flex: 1, minHeight: 8 }} />
      <Button label={checkInLabel(s)} onPress={onCheckIn} />
      {onBack ? <Button label="Back to countdown" onPress={onBack} bg={color.surface2} fg={color.text} height={54} /> : null}
      {onLater ? <LinkButton label="I'll train later today" onPress={onLater} tint={color.yellow} /> : null}
      <LinkButton label="Injured, sick or travelling? Excuse today" onPress={onExcuse} tint={color.yellow} />
      <T size={15} weight="semibold">
        Skipping today? Say why.
      </T>
      <T size={14} tint={color.yellow}>
        {skipLine(formOf(s.history, s.days, now))}
      </T>
      {goalText ? (
        <T size={14} tint={color.yellow}>
          {goalText}
        </T>
      ) : null}
      <TextInput
        value={why}
        onChangeText={setWhy}
        placeholder="Type your reason"
        placeholderTextColor={color.text2}
        style={{ height: 54, borderRadius: 16, backgroundColor: color.surface, paddingHorizontal: 18, fontFamily: font.body, fontSize: 16, color: color.text }}
      />
      <Button
        label={waitLeft > 0 ? `Skip today unlocks in 0:${pad(waitLeft)}` : 'Skip today'}
        onPress={() => onSkip(why.trim())}
        bg={color.surface}
        fg={color.text2}
        disabled={!canSkip}
        height={54}
      />
    </ScrollView>
  );
}

/* ---------- Cleared ---------- */

export function ClearedScreen({ s, onClose, wasRun }: { s: State; onClose: () => void; wasRun: boolean }) {
  const gym = activeGym(s);
  const run = wasRun;
  return (
    <View style={{ flex: 1, backgroundColor: color.black, paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 28, gap: 14 }}>
      <View
        style={{
          alignSelf: 'flex-start',
          height: 36,
          paddingHorizontal: 14,
          borderRadius: 18,
          backgroundColor: color.okBg,
          justifyContent: 'center',
        }}
      >
        <T size={14} weight="bold" tint={color.ok}>
          {run ? `✓ Run logged at ${timeText(s.checkedInAt!)}` : `✓ Checked in at ${timeText(s.checkedInAt!)}${gym ? `, ${gym.label}` : ''}`}
        </T>
      </View>

      <View style={{ gap: 2, marginTop: 8 }}>
        <T size={22} weight="semibold" tint={color.text2}>
          Day
        </T>
        <View>
          <Hero size={220} tint={color.yellow}>
            {String(s.streak)}
          </Hero>
          <View pointerEvents="none" style={{ position: 'absolute', right: 0, top: 30 }}>
            <Flag size={110} />
          </View>
        </View>
        <T size={18}>in a row. No more reminders until tomorrow.</T>
        <T size={15} tint={color.text2}>{`Form ${formOf(s.history, s.days, Date.now()).score} / 100.`}</T>
      </View>

      <View style={{ flex: 1 }} />
      <T size={15} tint={color.text2} style={{ textAlign: 'center' }}>
        {s.alarmAt != null ? `Next alarm: ${dayName(s.alarmAt)} at ${timeText(s.alarmAt)}.` : 'No alarm is set.'}
      </T>
      <Button label="Done" onPress={onClose} />
    </View>
  );
}

/* ---------- Excuse today ---------- */

const EXCUSES = ['Injured', 'Sick', 'Travelling'];

export function ExcuseScreen({ onExcuse, onBack }: { onExcuse: (why: string) => void; onBack: () => void }) {
  const [why, setWhy] = useState<string | null>(null);
  return (
    <View style={{ flex: 1, backgroundColor: color.black, paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 24, gap: 16 }}>
      <Back label="Back" onPress={onBack} />
      <Titled size={40} art="moon">
        Excuse today
      </Titled>
      <T size={17} tint={color.text2}>
        Your streak stays. Today is logged as excused, and the next alarm is set. Rest, and come back.
      </T>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {EXCUSES.map((e) => (
          <Chip key={e} label={e} on={why === e} onPress={() => setWhy(e)} />
        ))}
      </View>
      <View style={{ flex: 1 }} />
      <Button label="Excuse today" onPress={() => why && onExcuse(why)} disabled={why == null} />
    </View>
  );
}

/* ---------- Run done ---------- */

export function RunDoneScreen({
  onSave,
  onBack,
  onFind,
}: {
  onSave: (note: string) => void;
  onBack: () => void;
  onFind?: () => Promise<{ summary: string } | { message: string }>;
}) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const find = async () => {
    if (!onFind) return;
    setBusy(true);
    setMessage(null);
    try {
      const r = await onFind();
      if ('summary' in r) {
        setNote(r.summary);
        setFound(r.summary);
      } else {
        setMessage(r.message);
      }
    } catch {
      setMessage('Could not check your watch. Type your run below.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.black, paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 24, gap: 16 }}>
      <Back label="Back" onPress={onBack} />
      <Titled size={40} art="walk">
        How was the run?
      </Titled>
      {onFind ? (
        <View style={{ gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            onPress={find}
            disabled={busy}
            style={({ pressed }) => ({ minHeight: 56, borderRadius: 16, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.5 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}
          >
            <T size={17} weight="bold">
              {busy ? 'Checking your watch…' : 'Find my run from my watch'}
            </T>
          </Pressable>
          {found ? (
            <T size={15} weight="semibold" tint={color.ok}>
              {`Found: ${found}`}
            </T>
          ) : null}
          {message ? (
            <T size={14} weight="semibold" tint={color.yellow}>
              {message}
            </T>
          ) : null}
        </View>
      ) : null}
      <T size={17} tint={color.text2}>
        One line is enough. Distance, time, how it felt.
      </T>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="5 km in 32 minutes, felt good"
        placeholderTextColor={color.text2}
        autoFocus={!onFind}
        style={{ height: 56, borderRadius: 16, backgroundColor: color.surface, paddingHorizontal: 18, fontFamily: font.body, fontSize: 17, color: color.text }}
      />
      <View style={{ flex: 1 }} />
      <Button label="Log my run" onPress={() => onSave(note.trim())} disabled={note.trim().length < 3} />
    </View>
  );
}
