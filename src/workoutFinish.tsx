// After the workout: the summary, then the muscles worked and the week so far.
import { Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';

import { Mark } from './brandMark';
import { MuscleMap } from './figure/Figure';
import { BUCKETS, compareLast, muscleLoad, setCount, setsByBucket, volumeOf, WEEK_MAX, WEEK_MIN, weekSets } from './muscleStats';
import type { DayPlan } from './planCore';
import { color, font } from './theme';
import { Button, Card, LinkButton, T, topInset } from './ui';
import { doneSets, kindsOf, setsText, setWorkoutNote, volumeSets, working, type Session, type Workouts } from './workoutCore';
import { mlText } from './waterCore';
import { sweatLoss, setBody } from './workoutCore';

const kgText = (n: number) => n.toLocaleString('en-US');

function Tile({ big, small }: { big: string; small: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: color.surface, borderRadius: 14, padding: 12 }}>
      <T size={24} weight="bold" style={{ fontFamily: font.display, lineHeight: 32 }}>{big}</T>
      <T size={13} tint={color.text2}>{small}</T>
    </View>
  );
}

function Note({ children }: { children: string }) {
  return <View style={{ borderRadius: 12, backgroundColor: '#201C05', borderWidth: 1, borderColor: '#5C4F00', padding: 12 }}><T size={15} tint="#F3E7A0" style={{ lineHeight: 21 }}>{children}</T></View>;
}

/** Duration, sets, volume, records, how it compares with last time, and what is next. */
export function FinishSummary({ s, w, nextDay, lastKg, onSave, onEdit, onRate, onChange, footer }: { s: Session; w: Workouts; nextDay: DayPlan | null; lastKg: number | null; onSave: () => void; onEdit: () => void; onRate: (i: number) => void; onChange: (n: Session) => void; footer?: React.ReactNode }) {
  const minutes = s.startedAt && s.finishedAt ? Math.max(1, Math.round((s.finishedAt - s.startedAt) / 60_000)) : null;
  const cmp = compareLast(w, s);
  const warm = s.exercises.filter((e) => e.done).reduce((a, e) => a + (kindsOf(doneSets(e)).filter((k) => k === 'warmup').length), 0);
  const unrated = s.exercises.map((e, i) => ({ e, i })).filter(({ e }) => e.done && !e.circuit && e.effort == null && working(doneSets(e)).some((x) => x.kg > 0));
  const loss = sweatLoss(s);
  const week = weekSets(w, s.date, s);
  const empty = BUCKETS.filter((b) => b !== 'Core' && week[b] === 0);
  const tomorrow = nextDay && nextDay.kind !== 'rest' ? nextDay : null;
  const bodyBtn = (which: 'before' | 'after', label: string, v: number | undefined) => (
    <View style={{ flex: 1, borderWidth: 1.5, borderColor: '#444', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 6, minHeight: 56 }}>
      <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.8 }}>{label}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Less ${label}`} onPress={() => onChange(setBody(s, which, (v ?? lastKg ?? 70) - 0.1))} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><T size={22} weight="bold">−</T></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={v == null ? `Set ${label}` : `${label} ${v} kilos`} onPress={() => v == null && onChange(setBody(s, which, lastKg ?? s.bodyBefore ?? 70))} style={{ minHeight: 44, justifyContent: 'center' }}><T size={17} weight="bold">{v == null ? 'Tap to set' : `${v} kg`}</T></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`More ${label}`} onPress={() => onChange(setBody(s, which, (v ?? lastKg ?? 70) + 0.1))} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><T size={22} weight="bold">+</T></Pressable>
      </View>
    </View>
  );
  return (
    <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 40, gap: 12 }}>
      <View>
        <T size={14} weight="bold" tint={color.ok}>✓ Logged</T>
        <T size={30} weight="bold" style={{ fontFamily: font.display, lineHeight: 38 }}>Workout done</T>
        <T size={15} tint={color.text2}>{`${s.title}${minutes ? ` · ${minutes} min` : ''}`}</T>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Tile big={String(setCount(s.exercises))} small="working sets" />
        <Tile big={kgText(volumeOf(s.exercises))} small="kg lifted" />
        <Tile big={String(s.newPRs.length)} small={s.newPRs.length === 1 ? 'new record' : 'new records'} />
      </View>
      {s.newPRs.map((p) => (
        <View key={p} style={{ borderRadius: 14, backgroundColor: '#201C05', borderWidth: 1, borderColor: '#5C4F00', padding: 12 }}>
          <T size={13} weight="bold" tint={color.yellow} style={{ letterSpacing: 0.6 }}>NEW RECORD</T>
          <T size={17} weight="semibold">{p}</T>
        </View>
      ))}
      {cmp ? (
        <Card pad={14} style={{ gap: 6 }}>
          <T size={13} weight="bold" tint={color.text2} style={{ letterSpacing: 0.6 }}>{`VS LAST ${cmp.title.toUpperCase()}`}</T>
          {cmp.lifts.map((l) => (
            <View key={l.name} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T size={15}>{l.name}</T>
              <T size={15} weight="bold">{`${l.kg} kg${l.diffKg ? ` · ${l.diffKg > 0 ? 'up' : 'down'} ${Math.abs(l.diffKg)} kg` : ' · same'}`}</T>
            </View>
          ))}
          {cmp.volumePct != null ? <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T size={15}>Total lifted</T><T size={15} weight="bold">{cmp.volumePct === 0 ? 'same' : `${cmp.volumePct > 0 ? 'up' : 'down'} ${Math.abs(cmp.volumePct)}%`}</T></View> : null}
          {cmp.minutes != null ? <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T size={15}>Time</T><T size={15} weight="bold">{cmp.minutes === 0 ? 'same' : `${Math.abs(cmp.minutes)} min ${cmp.minutes < 0 ? 'shorter' : 'longer'}`}</T></View> : null}
        </Card>
      ) : null}
      {warm ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
          <T size={15} tint={color.text2} style={{ flex: 1 }}>{`${warm} ${warm === 1 ? 'set was' : 'sets were'} counted as warm-ups`}</T>
          <LinkButton label="Change" onPress={onEdit} tint={color.yellow} />
        </View>
      ) : null}
      {unrated.slice(0, 3).map(({ e, i }) => (
        <View key={e.name} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
          <T size={15} tint={color.text2} style={{ flex: 1 }}>{`${e.name}: effort not rated`}</T>
          <LinkButton label="Rate" onPress={() => onRate(i)} tint={color.yellow} />
        </View>
      ))}
      <Card pad={14} style={{ gap: 10 }}>
        <T size={13} weight="bold" tint={color.text2} style={{ letterSpacing: 0.6 }}>BODY WEIGHT (OPTIONAL)</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>{bodyBtn('before', 'BEFORE', s.bodyBefore)}{bodyBtn('after', 'AFTER', s.bodyAfter)}</View>
        {loss ? <T size={14} weight="semibold" tint={loss.lossKg > 0 ? color.yellow : color.text2}>{loss.lossKg > 0 ? `Down ${loss.lossKg} kg. Drink about ${mlText(loss.drinkMl)} over the next few hours.` : loss.lossKg < 0 ? `Up ${Math.abs(loss.lossKg)} kg. Probably the water you drank or a meal.` : 'No change.'}</T> : null}
      </Card>
      <View style={{ borderWidth: 1.5, borderColor: '#444', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 }}>
        <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.8 }}>NOTE (OPTIONAL)</T>
        <TextInput
          defaultValue={s.note ?? ''}
          onChangeText={(t) => onChange(setWorkoutNote(s, t))}
          placeholder="How did it feel?"
          placeholderTextColor={color.text2}
          accessibilityLabel="Note for the whole workout"
          multiline
          style={{ minHeight: 44, color: color.text, fontFamily: font.body, fontSize: 17, padding: 0 }}
        />
      </View>
      <Note>{tomorrow ? `Up next: ${tomorrow.title} tomorrow, about ${tomorrow.minutes} min.${empty.length ? ` Your ${empty.map((b) => b.toLowerCase()).join(' and ')} ${empty.length === 1 ? 'is' : 'are'} still empty this week.` : ''}` : `Tomorrow is a rest day.${empty.length ? ` Your ${empty.map((b) => b.toLowerCase()).join(' and ')} ${empty.length === 1 ? 'is' : 'are'} still empty this week.` : ''}`}</Note>
      <Button label="Save workout" onPress={onSave} />
      <LinkButton label="Edit workout" onPress={onEdit} />
      <View style={{ gap: 4 }}>
        {s.exercises.filter((e) => e.done).map((e) => (
          <View key={e.name} style={{ gap: 2, borderTopWidth: 1, borderColor: color.line, paddingTop: 8, paddingBottom: 6 }}>
            <T size={15} weight="semibold">{e.name}</T>
            <T size={14} weight="bold" tint={color.yellow}>{setsText(volumeSets(doneSets(e)).length ? volumeSets(doneSets(e)) : e.sets)}</T>
          </View>
        ))}
      </View>
      {footer}
    </ScrollView>
  );
}

/** What you trained today on the body map. One screen, no scrolling, made to be screenshotted for a story. */
export function MuscleRecap({ s, w, nextDay, onDone, onShare }: { s: Session; w: Workouts; nextDay: DayPlan | null; onDone: () => void; onShare: () => void }) {
  const { width, height } = useWindowDimensions();
  const load = muscleLoad(s.exercises);
  const today = setsByBucket(s.exercises);
  const week = weekSets(w, s.date, s);
  const empty = BUCKETS.filter((b) => b !== 'Core' && week[b] === 0);
  const tomorrow = nextDay && nextDay.kind !== 'rest' ? nextDay : null;
  const minutes = s.startedAt && s.finishedAt ? Math.max(1, Math.round((s.finishedAt - s.startedAt) / 60_000)) : null;
  const names = BUCKETS.filter((b) => today[b] > 0);
  // A pair of figures is about 1.25 times as tall as it is wide. Leave room for the rest of the screen.
  const figW = Math.max(180, Math.min(width - 72, (height - topInset - 480) / 1.25));
  const date = new Date(`${s.date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <View style={{ flex: 1, paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 96, gap: 12 }}>
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Mark size={18} />
            <T size={12} weight="bold" tint={color.yellow} style={{ letterSpacing: 2 }}>IRRITATOR</T>
          </View>
          <T size={26} weight="bold" style={{ fontFamily: font.display, lineHeight: 34 }}>{s.title}</T>
          <T size={14} tint={color.text2}>{date}</T>
        </View>
        {load.primary.length ? (
          <View style={{ alignItems: 'center', borderRadius: 20, backgroundColor: '#121215', borderWidth: 1, borderColor: '#2A2A2F', paddingVertical: 10 }}>
            <View style={{ width: figW }}>
              <MuscleMap mini primary={load.primary} secondary={load.secondary} label={`Muscles worked today: ${load.rows.slice(0, 4).map((r) => r.label).join(', ')}`} />
            </View>
            <T size={14} weight="bold" tint={color.yellow} style={{ marginTop: 6 }}>{names.map((b) => `${b} ${today[b]}`).join('  ·  ')}</T>
          </View>
        ) : <T size={15} tint={color.text2}>No sets with a muscle we know were logged today.</T>}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Tile big={String(setCount(s.exercises))} small="sets" />
          <Tile big={kgText(volumeOf(s.exercises))} small="kg lifted" />
          {minutes != null ? <Tile big={String(minutes)} small="minutes" /> : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 8 }}>
          <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.8, width: '100%' }}>{`THIS WEEK  ·  SHADED = ${WEEK_MIN}–${WEEK_MAX} SETS`}</T>
          {BUCKETS.map((b) => {
            const n = week[b];
            return (
              <View key={b} style={{ width: (width - 40 - 16) / 2 }} accessible accessibilityLabel={`${b}: ${n ? `${n} sets` : 'not trained yet'} this week`}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T size={13} weight="semibold">{b}</T>
                  <T size={13} tint={color.text2}>{n ? String(n) : '–'}</T>
                </View>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: '#2C2C31', overflow: 'hidden', marginTop: 3 }}>
                  <View style={{ position: 'absolute', left: `${(WEEK_MIN / WEEK_MAX) * 100}%`, right: 0, top: 0, bottom: 0, backgroundColor: '#3A3300' }} />
                  <View style={{ width: `${Math.min(100, (n / WEEK_MAX) * 100)}%`, height: 6, borderRadius: 3, backgroundColor: color.yellow }} />
                </View>
              </View>
            );
          })}
        </View>
        {empty.length ? <T size={13} tint="#F3E7A0">{`${empty.join(' and ')} ${empty.length === 1 ? 'is' : 'are'} still empty this week.${tomorrow ? ` Tomorrow: ${tomorrow.title}.` : ''}`}</T> : null}
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: '#0F0F11', borderTopWidth: 1, borderColor: color.line }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Share your workout" onPress={onShare} style={({ pressed }) => ({ width: 120, height: 60, borderRadius: 18, borderWidth: 2, borderColor: color.yellow, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
            <T size={17} weight="bold" tint={color.yellow}>Share</T>
          </Pressable>
          <View style={{ flex: 1 }}><Button label="Done" onPress={onDone} /></View>
        </View>
      </View>
    </View>
  );
}
