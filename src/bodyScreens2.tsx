// Progress v2, phase 2: one measurement, one lift, the monthly check-in, runs, and the extra cards on Strength and Showing up.
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Share, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import { BackHead, Chip, Label, Pill, Step } from './bodyScreens';
import { bodyOn, goodWay, signed, toneOf, valueOn } from './bodyCore';
import { addCheckin, foodDays, liftNames, liftSeries, liftsUp, lIn, lOut, lStep, monthlyState, wIn, wOut, wStep, weeklyCounts, type Prefs, type Units } from './bodyExtraCore';
import type { PrefsApi } from './bodyPrefs';
import type { Targets } from './foodCore';
import { dateText, safetyOf } from './goalCore';
import { lastOf, seriesOf, setValue, SITES, type Site } from './measureCore';
import type { MeasureApi } from './measureScreen';
import { BUCKETS, weekSets, WEEK_MAX, WEEK_MIN } from './muscleStats';
import { ymd, type DayEntry } from './progressCore';
import { color, font } from './theme';
import { Button, Card, T, topInset } from './ui';
import type { Water } from './waterCore';
import { setsText, type Workouts } from './workoutCore';

/* ---------- a plain line chart ---------- */

function LineChart({ values, w = 320, h = 140, unit, labels }: { values: number[]; w?: number; h?: number; unit: string; labels: [string, string] }) {
  if (values.length < 2) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const padL = 8;
  const padR = 8;
  const top = 12;
  const bot = 24;
  const pts = values.map((v, i) => [padL + ((w - padL - padR) * i) / (values.length - 1), top + (h - top - bot) * (1 - (v - lo) / span)] as const);
  const last = pts[pts.length - 1];
  return (
    <View>
      <Svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`}>
        <Line x1={padL} x2={w - padR} y1={h - bot} y2={h - bot} stroke={color.line} strokeWidth={1} />
        <Polyline points={pts.map((p) => `${p[0]},${p[1]}`).join(' ')} fill="none" stroke={color.yellow} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        {pts.length <= 24 ? pts.map((p, i) => <Circle key={i} cx={p[0]} cy={p[1]} r={i === pts.length - 1 ? 5 : 3} fill={i === pts.length - 1 ? color.yellow : color.surface} stroke={color.yellow} strokeWidth={2} />) : <Circle cx={last[0]} cy={last[1]} r={5} fill={color.yellow} />}
      </Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T size={12} tint={color.text2}>{labels[0]}</T>
        <T size={12} tint={color.text2}>{`${lo} to ${hi} ${unit}`}</T>
        <T size={12} tint={color.text2}>{labels[1]}</T>
      </View>
    </View>
  );
}

const shortDate = (d: string) => dateText(new Date(`${d}T12:00:00`).getTime());

/* ---------- one measurement, or the weigh-ins ---------- */

type Entry = { key: string; date: string; t?: number; shown: number };

export function SiteScreen({
  site,
  water,
  measures,
  units,
  targets,
  onBack,
  onLog,
  onPutWeight,
  onRemoveWeight,
}: {
  site: Site | 'weight';
  water: Water;
  measures: MeasureApi;
  units: Units;
  targets: Targets;
  onBack: () => void;
  onLog: () => void;
  onPutWeight: (kg: number, t: number) => void;
  onRemoveWeight: (t: number) => void;
}) {
  const isW = site === 'weight';
  const label = isW ? 'Weight' : SITES.find((x) => x[0] === site)![1];
  const unit = isW ? units.weight : units.length;
  const [editing, setEditing] = useState<string | null>(null);
  const [val, setVal] = useState(0);
  const [confirm, setConfirm] = useState<string | null>(null);
  const asc: Entry[] = isW
    ? [...water.weightLog].sort((a, b) => a.t - b.t).map((e) => ({ key: `${e.t}`, date: ymd(e.t), t: e.t, shown: wOut(e.kg, units) }))
    : seriesOf(measures.m, site).map((e) => ({ key: e.date, date: e.date, shown: lOut(e.v, units) }));
  const list = [...asc].reverse();
  const first = asc[0];
  const last = asc[asc.length - 1];
  const delta = first && last && asc.length > 1 ? Math.round((last.shown - first.shown) * 10) / 10 : null;
  const want = isW ? (targets.goal === 'lose' ? 'down' : targets.goal === 'build' ? 'up' : null) : goodWay(site, targets.goal);
  const tone = delta != null ? toneOf(delta, want) : 'flat';
  const save = (e: Entry) => {
    if (isW) onPutWeight(Math.round(wIn(val, units) * 10) / 10, e.t as number);
    else measures.change((x) => setValue(x, e.date, site as Site, lIn(val, units)));
    setEditing(null);
  };
  const remove = (e: Entry) => {
    if (isW) onRemoveWeight(e.t as number);
    else measures.change((x) => setValue(x, e.date, site as Site, null));
    setConfirm(null);
  };
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 40, gap: 16 }}>
        <BackHead title={label} sub={isW ? 'Every weigh-in' : 'Every time you measured'} onBack={onBack} back="Body" />
        {last ? (
          <Card pad={18} radius={28} style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
              <Text style={{ fontFamily: font.display, fontSize: 40, color: color.text, fontVariant: ['tabular-nums'] }}>{last.shown}</Text>
              <T size={16} weight="semibold" tint={color.text2}>{unit}</T>
              {delta != null ? <View style={{ marginLeft: 8 }}><Pill text={`${signed(delta, unit)} since ${shortDate(first.date)}`} tone={tone} /></View> : null}
            </View>
            {asc.length > 1 ? <LineChart values={asc.slice(-30).map((e) => e.shown)} unit={unit} labels={[shortDate(asc.slice(-30)[0].date), shortDate(last.date)]} /> : <T size={14} tint={color.text2}>Log it once more on another day and the chart appears.</T>}
          </Card>
        ) : (
          <Card pad={18} style={{ gap: 12 }}>
            <T size={17} weight="bold">Nothing logged yet</T>
            <T size={14} tint={color.text2}>Log it today and it starts here.</T>
            <Button label="Log today" onPress={onLog} height={52} />
          </Card>
        )}
        {list.length ? (
          <Card pad={0} style={{ overflow: 'hidden', gap: 0 }}>
            <View style={{ padding: 16, paddingBottom: 6 }}><Label>Entries</Label></View>
            {list.map((e) => (
              <View key={e.key} style={{ paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderColor: color.line, gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <T size={16} weight="semibold">{shortDate(e.date)}</T>
                  </View>
                  <Text style={{ fontFamily: font.display, fontSize: 18, color: color.text, fontVariant: ['tabular-nums'] }}>{e.shown}</Text>
                  <T size={13} tint={color.text2}>{unit}</T>
                </View>
                {editing === e.key ? (
                  <View style={{ gap: 10, alignItems: 'center' }}>
                    <Step value={val} step={isW ? wStep(units) : lStep(units)} min={isW ? (units.weight === 'lb' ? 66 : 30) : units.length === 'in' ? 2 : 5} max={isW ? (units.weight === 'lb' ? 550 : 250) : units.length === 'in' ? 100 : 250} label={label} touched onChange={setVal} />
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Chip label="Save" on onPress={() => save(e)} w={80} />
                      <Chip label="Cancel" on={false} onPress={() => setEditing(null)} w={80} />
                    </View>
                  </View>
                ) : confirm === e.key ? (
                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                    <T size={13} tint={color.text2} style={{ flex: 1 }}>Delete this entry? It cannot be undone.</T>
                    <Chip label="Delete" on onPress={() => remove(e)} w={80} />
                    <Chip label="Keep" on={false} onPress={() => setConfirm(null)} w={64} />
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Chip label="Edit" on={false} onPress={() => { setVal(e.shown); setConfirm(null); setEditing(e.key); }} w={64} />
                    <Chip label="Delete" on={false} onPress={() => { setEditing(null); setConfirm(e.key); }} w={72} />
                  </View>
                )}
              </View>
            ))}
          </Card>
        ) : null}
        {last ? <Button label="Log today" onPress={onLog} bg={color.surface2} fg={color.text} height={52} /> : null}
      </ScrollView>
    </View>
  );
}

/* ---------- one lift ---------- */

export function LiftScreen({ name, workouts, units, onBack, onExercise }: { name: string; workouts: Workouts; units: Units; onBack: () => void; onExercise: () => void }) {
  const ser = liftSeries(workouts, name);
  const hist = Object.values(workouts.sessions)
    .filter((s) => s.exercises.some((e) => e.name === name && e.done))
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 12);
  const kg = ser.some((p) => p.est != null || p.kg > 0);
  const show = (v: number) => (kg ? wOut(v, units) : v);
  const u = kg ? units.weight : 'reps';
  const firstP = ser[0];
  const lastP = ser[ser.length - 1];
  const best = ser.reduce((a, p) => (p.score > a ? p.score : a), 0);
  const pr = workouts.prs[name];
  const delta = firstP && lastP && ser.length > 1 ? Math.round((show(lastP.score) - show(firstP.score)) * 10) / 10 : null;
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 40, gap: 16 }}>
        <BackHead title={name} sub={kg ? 'Best set each session, as an estimated max' : 'Most reps each session'} onBack={onBack} back="Back" />
        {ser.length ? (
          <Card pad={18} radius={28} style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
              <Text style={{ fontFamily: font.display, fontSize: 40, color: color.text, fontVariant: ['tabular-nums'] }}>{show(lastP.score)}</Text>
              <T size={16} weight="semibold" tint={color.text2}>{u}</T>
              {delta != null ? <View style={{ marginLeft: 8 }}><Pill text={`${signed(delta, u)} since ${shortDate(firstP.date)}`} tone={delta > 0 ? 'good' : 'flat'} /></View> : null}
            </View>
            {ser.length > 1 ? <LineChart values={ser.slice(-24).map((p) => show(p.score))} unit={u} labels={[shortDate(ser.slice(-24)[0].date), shortDate(lastP.date)]} /> : <T size={14} tint={color.text2}>Train it once more and the chart appears.</T>}
            <T size={13} tint={color.text2}>{kg ? 'The estimate uses the Epley formula, from sets of up to 12 reps. It is a guide, not a tested max.' : 'Bodyweight lifts are charted by reps.'}</T>
          </Card>
        ) : (
          <Card pad={18}><T size={14} tint={color.text2}>No finished sets logged for this lift yet.</T></Card>
        )}
        <Card pad={18} style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <T size={13} weight="semibold" tint={color.text2}>Record set</T>
            <T size={17} weight="bold">{pr ? (pr.kg > 0 ? `${wOut(pr.kg, units)} ${units.weight} × ${pr.reps}` : `${pr.reps} reps`) : 'None yet'}</T>
            {pr ? <T size={13} tint={color.text2}>{shortDate(pr.date)}</T> : null}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T size={13} weight="semibold" tint={color.text2}>Best estimate</T>
            <T size={17} weight="bold">{best ? `${show(best)} ${u}` : 'None yet'}</T>
            <T size={13} tint={color.text2}>{`${ser.length} ${ser.length === 1 ? 'session' : 'sessions'}`}</T>
          </View>
        </Card>
        {hist.length ? (
          <Card pad={0} style={{ overflow: 'hidden', gap: 0 }}>
            <View style={{ padding: 16, paddingBottom: 6 }}><Label>Recent sessions</Label></View>
            {hist.map((s) => {
              const e = s.exercises.find((x) => x.name === name && x.done)!;
              const sets = e.sets.filter((x) => x.ok || !e.sets.some((y) => y.ok));
              return (
                <View key={s.date} style={{ paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderColor: color.line, gap: 2 }}>
                  <T size={15} weight="semibold">{shortDate(s.date)}</T>
                  <T size={14} tint={color.text2}>{setsText(sets.map((x) => ({ ...x, kg: kg ? wOut(x.kg, units) : x.kg })))}{kg && units.weight === 'lb' ? ' lb' : ''}</T>
                </View>
              );
            })}
          </Card>
        ) : null}
        <Button label="Open the exercise" onPress={onExercise} bg={color.surface2} fg={color.text} height={52} />
      </ScrollView>
    </View>
  );
}

/* ---------- Strength and Showing up extras ---------- */

export function StrengthExtra({ workouts, now, units, onLift }: { workouts: Workouts; now: number; units: Units; onLift: (name: string) => void }) {
  const up = liftsUp(workouts, now, 28);
  const names = liftNames(workouts);
  const wk = weekSets(workouts, ymd(now));
  const any = BUCKETS.some((b) => wk[b] > 0);
  return (
    <>
      <Card pad={18} radius={28} style={{ gap: 10 }}>
        <Label>Lifts up this month</Label>
        {up.length ? (
          up.slice(0, 5).map((l) => (
            <Pressable key={l.name} accessibilityRole="button" onPress={() => onLift(l.name)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, opacity: pressed ? 0.6 : 1 })}>
              <View style={{ flex: 1 }}>
                <T size={16} weight="semibold">{l.name}</T>
                <T size={13} tint={color.text2}>{l.kind === 'reps' ? `${l.from} to ${l.to} reps` : `${wOut(l.from, units)} to ${wOut(l.to, units)} ${units.weight}`}</T>
              </View>
              <Pill text={signed(l.kind === 'reps' ? l.to - l.from : Math.round((wOut(l.to, units) - wOut(l.from, units)) * 10) / 10, l.kind === 'reps' ? 'reps' : units.weight)} />
            </Pressable>
          ))
        ) : (
          <T size={14} tint={color.text2}>{names.length ? 'None up this month yet. A lift counts when its best set beats everything before the last 4 weeks.' : 'Finish a workout with weights and your lifts show up here.'}</T>
        )}
      </Card>
      {any ? (
        <Card pad={18} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Label>Hard sets, last 7 days</Label>
            <T size={13} tint={color.text2}>{`Aim ${WEEK_MIN} to ${WEEK_MAX}`}</T>
          </View>
          {BUCKETS.map((b) => {
            const n = wk[b];
            const pct = Math.min(100, (n / WEEK_MAX) * 100);
            return (
              <View key={b} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T size={14} weight="semibold">{b}</T>
                  <T size={14} tint={color.text2}>{n}</T>
                </View>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: color.surface2, overflow: 'hidden' }}>
                  <View style={{ width: `${pct}%`, height: 8, borderRadius: 4, backgroundColor: n >= WEEK_MIN ? color.ok : color.yellow }} />
                </View>
              </View>
            );
          })}
          <T size={13} tint={color.text2}>Warm-up sets are not counted. Below the aim is fine in a light week.</T>
        </Card>
      ) : null}
      {names.length ? (
        <Card pad={0} style={{ overflow: 'hidden', gap: 0 }}>
          <View style={{ padding: 16, paddingBottom: 6 }}><Label>Your lifts</Label></View>
          {names.slice(0, 12).map((n) => (
            <Pressable key={n} accessibilityRole="button" onPress={() => onLift(n)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, minHeight: 52, borderTopWidth: 1, borderColor: color.line, opacity: pressed ? 0.6 : 1 })}>
              <T size={16} weight="semibold">{n}</T>
              <T size={18} tint={color.text2}>›</T>
            </Pressable>
          ))}
        </Card>
      ) : null}
    </>
  );
}

export function ShowExtra({ meals, hideFood, history, now, onRuns }: { meals: { t: number }[]; hideFood: boolean; history: DayEntry[]; now: number; onRuns: () => void }) {
  const f = foodDays(meals, now, 7);
  const runs = history.filter((e) => e.kind === 'run' && e.result === 'done').length;
  return (
    <>
      {hideFood ? null : (
        <Card pad={18} style={{ gap: 6 }}>
          <Label>Food</Label>
          <T size={22} weight="bold">{`${f} of 7 days logged`}</T>
          <T size={14} tint={color.text2}>{f ? 'Days with at least one meal in the last week.' : 'Log a meal and the days add up here.'}</T>
        </Card>
      )}
      {runs ? (
        <Pressable accessibilityRole="button" onPress={onRuns} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.97 : 1 }] })}>
          <Card pad={18} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ gap: 2 }}>
              <Label>Runs</Label>
              <T size={22} weight="bold">{`${runs} ${runs === 1 ? 'run' : 'runs'} done`}</T>
            </View>
            <T size={22} tint={color.text2}>›</T>
          </Card>
        </Pressable>
      ) : null}
    </>
  );
}

/* ---------- runs ---------- */

export function RunsScreen({ history, now, onBack }: { history: DayEntry[]; now: number; onBack: () => void }) {
  const runs = history.filter((e) => e.kind === 'run' && e.result === 'done').sort((a, b) => (a.date < b.date ? 1 : -1));
  const weeks = weeklyCounts(runs.map((r) => r.at), now, 8);
  const max = Math.max(1, ...weeks);
  const last28 = runs.filter((r) => r.date >= ymd(now - 27 * 86_400_000)).length;
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 40, gap: 16 }}>
        <BackHead title="Runs" sub="Runs you checked in" onBack={onBack} back="Showing up" />
        <Card pad={18} radius={28} style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Text style={{ fontFamily: font.display, fontSize: 40, color: color.text }}>{last28}</Text>
            <T size={16} weight="semibold" tint={color.text2}>runs in 4 weeks</T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 90 }}>
            {weeks.map((n, i) => (
              <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: 90, gap: 4 }}>
                <View style={{ width: '100%', height: Math.max(4, (n / max) * 64), borderRadius: 6, backgroundColor: i === weeks.length - 1 ? color.yellow : color.surface2 }} />
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T size={12} tint={color.text2}>8 weeks ago</T>
            <T size={12} tint={color.text2}>This week</T>
          </View>
        </Card>
        <Card pad={0} style={{ overflow: 'hidden', gap: 0 }}>
          <View style={{ padding: 16, paddingBottom: 6 }}><Label>Recent runs</Label></View>
          {runs.slice(0, 15).map((r) => (
            <View key={`${r.date}-${r.at}`} style={{ paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderColor: color.line }}>
              <T size={15} weight="semibold">{shortDate(r.date)}</T>
              {r.note ? <T size={13} tint={color.text2}>{r.note}</T> : null}
            </View>
          ))}
        </Card>
        <T size={13} tint={color.text2}>Distance and pace are not tracked here. This counts the runs you checked in.</T>
      </ScrollView>
    </View>
  );
}

/* ---------- monthly check-in ---------- */

const CHECK_SITES: Site[] = ['waist', 'neck', 'chest', 'hips', 'arm', 'thigh'];

/** A strip on Body and Progress when a check-in is due. */
export function MonthlyStrip({ prefs, firstDate, today, onOpen }: { prefs: Prefs; firstDate: string | null; today: string; onOpen: () => void }) {
  const st = monthlyState(prefs, firstDate, today);
  if (!st.due) return null;
  return (
    <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <Card pad={16} bg={color.yellow} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.display, fontSize: 18, color: color.ink }}>Monthly check-in</Text>
          <Text style={{ fontFamily: font.body, fontSize: 14, color: color.ink }}>{st.last ? `Last one was ${st.daysSince} days ago.` : `You started ${st.daysSince} days ago.`}</Text>
        </View>
        <Text style={{ fontFamily: font.bold, fontSize: 22, color: color.ink }}>›</Text>
      </Card>
    </Pressable>
  );
}

export function MonthlyScreen({
  water,
  targets,
  measures,
  prefs,
  units,
  now,
  onBack,
  onLog,
}: {
  water: Water;
  targets: Targets;
  measures: MeasureApi;
  prefs: PrefsApi;
  units: Units;
  now: number;
  onBack: () => void;
  onLog: () => void;
}) {
  const hide = safetyOf(targets.health).hideWeight;
  const today = ymd(now);
  const log = [...water.weightLog].sort((a, b) => a.t - b.t);
  const profile = { sex: targets.sex, heightCm: targets.heightCm };
  const st = monthlyState(prefs.p, [...log.map((x) => ymd(x.t)), ...Object.keys(measures.m.entries)].sort()[0] ?? null, today);
  const fromDate = st.last ?? ymd(now - 28 * 86_400_000);
  const done = prefs.p.checkins.includes(today);
  const recent = (site: Site) => {
    const l = lastOf(measures.m, site);
    return l != null && l.date >= ymd(now - 3 * 86_400_000);
  };
  const weighed = log.length > 0 && ymd(log[log.length - 1].t) >= ymd(now - 3 * 86_400_000);
  const a = bodyOn(fromDate, log, measures.m, profile);
  const b = bodyOn(today, log, measures.m, profile);
  const rows: { label: string; text: string; tone: 'good' | 'flat' }[] = [];
  const add = (label: string, x: number | null, y: number | null, unit: string, want: 'down' | 'up' | null, conv: (v: number) => number) => {
    if (x == null || y == null) return;
    const d = Math.round((conv(y) - conv(x)) * 10) / 10;
    rows.push({ label, text: `${conv(x)} to ${conv(y)} ${unit}  ${signed(d)}`, tone: toneOf(Math.round((y - x) * 10) / 10, want) });
  };
  if (!hide) add('Weight', a.trend, b.trend, units.weight, targets.goal === 'lose' ? 'down' : targets.goal === 'build' ? 'up' : null, (v) => wOut(v, units));
  CHECK_SITES.forEach((s) => {
    if (hide && (s === 'waist' || s === 'hips')) return;
    add(SITES.find((x) => x[0] === s)![1], valueOn(seriesOf(measures.m, s), fromDate), valueOn(seriesOf(measures.m, s), today), units.length, goodWay(s, targets.goal), (v) => lOut(v, units));
  });
  if (!hide) add('Body fat, est.', a.bodyFat, b.bodyFat, '%', targets.goal === 'lose' ? 'down' : null, (v) => v);
  const share = () => {
    const lines = rows.map((r) => `${r.label}: ${r.text.replace(/\s{2,}/g, ' ')}`);
    Share.share({ message: `My check-in on IRRITATOR, since ${shortDate(fromDate)}\n${lines.join('\n')}` }).catch(() => {});
  };
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 40, gap: 16 }}>
        <BackHead title="Monthly check-in" sub="Weigh in, measure, see the month" onBack={onBack} back="Back" />
        <Card pad={18} radius={28} style={{ gap: 10 }}>
          <Label>Step 1. Log it</Label>
          {!hide ? <Tick ok={weighed} text="Weigh in" /> : null}
          {CHECK_SITES.filter((s) => !(hide && (s === 'waist' || s === 'hips'))).map((s) => <Tick key={s} ok={recent(s)} text={SITES.find((x) => x[0] === s)![1]} />)}
          <T size={13} tint={color.text2}>Ticks show what you logged in the last 3 days. Waist and neck matter most. Skip any you do not want.</T>
          <Button label="Log now" onPress={onLog} height={52} />
        </Card>
        <Card pad={0} style={{ overflow: 'hidden', gap: 0 }}>
          <View style={{ padding: 16, paddingBottom: 6 }}>
            <Label>Step 2. What changed</Label>
            <T size={13} tint={color.text2}>{`Since ${shortDate(fromDate)}${st.last ? ', your last check-in' : ''}`}</T>
          </View>
          {rows.length ? (
            rows.map((r) => (
              <View key={r.label} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 16, minHeight: 52, borderTopWidth: 1, borderColor: color.line }}>
                <T size={15} weight="semibold">{r.label}</T>
                <View style={{ alignItems: 'flex-end' }}>
                  <Pill text={r.text.split('  ')[1]} tone={r.tone} />
                  <T size={12} tint={color.text2}>{r.text.split('  ')[0]}</T>
                </View>
              </View>
            ))
          ) : (
            <View style={{ padding: 16, paddingTop: 4 }}><T size={14} tint={color.text2}>Nothing to compare yet. Log on two different days and the month shows here.</T></View>
          )}
        </Card>
        {rows.length ? <Button label="Share this" onPress={share} bg={color.surface2} fg={color.text} height={48} /> : null}
        <Button label={done ? 'Checked in today' : 'Finish check-in'} disabled={done} onPress={() => { prefs.change((x) => addCheckin(x, today)); onBack(); }} />
        <T size={13} tint={color.text2}>Green means the change fits your goal. Grey means little or no change. A flat month is normal.</T>
      </ScrollView>
    </View>
  );
}

function Tick({ ok, text }: { ok: boolean; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 32 }}>
      <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: ok ? color.ok : color.surface2 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 14, color: ok ? color.ink : color.text2 }}>{ok ? '✓' : ''}</Text>
      </View>
      <T size={15} weight="semibold" tint={ok ? color.text : color.text2}>{text}</T>
    </View>
  );
}

export type { ReactNode };
