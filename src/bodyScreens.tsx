// Progress landing, Body and Log today. Design: claude/irritator-progress-v2-design.md
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { Bolt, Glyph, GlyphTile, Mountain, Ring, Walker } from './art';
import { bodyFatNeeds, bodyOn, chestToWaist, goodWay, paceOf, signed, sinceStart, toneOf, trendAt, valueOn, waistToHeight, type Tone } from './bodyCore';
import type { Targets } from './foodCore';
import { isMinor } from './foodCore';
import { bmiOf, dateText, goalLine, goalPlan, goalProblem, safetyOf } from './goalCore';
import { lastOf, seriesOf, setValue, SITES, type Site } from './measureCore';
import type { MeasureApi } from './measureScreen';
import { prWall } from './prCore';
import { statsOf, ymd } from './progressCore';
import type { State } from './store';
import { color, font } from './theme';
import { Button, Card, Chevron, Hero, LinkButton, T, topInset } from './ui';
import type { Water } from './waterCore';
import { FillBar } from './viz';
import type { Workouts } from './workoutCore';

export type Section = 'body' | 'strength' | 'show' | 'compare' | 'trophies';

/* ---------- small parts ---------- */

function Pill({ text, tone = 'good', yellow }: { text: string; tone?: Tone; yellow?: boolean }) {
  const bg = yellow ? color.yellow : tone === 'good' ? 'rgba(52,211,153,0.14)' : color.surface2;
  const fg = yellow ? color.ink : tone === 'good' ? color.ok : color.text2;
  return (
    <View style={{ height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: bg, justifyContent: 'center', alignSelf: 'flex-start' }}>
      <Text style={{ fontFamily: font.bold, fontSize: 12, color: fg, fontVariant: ['tabular-nums'] }}>{text}</Text>
    </View>
  );
}

function Spark({ values, w = 56, h = 26, tint = color.yellow }: { values: number[]; w?: number; h?: number; tint?: string }) {
  if (values.length < 2) return <View style={{ width: w, height: h }} />;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => [2 + ((w - 4) * i) / (values.length - 1), 2 + (h - 4) * (1 - (v - lo) / span)] as const);
  const last = pts[pts.length - 1];
  return (
    <Svg width={w} height={h}>
      <Polyline points={pts.map((p) => `${p[0]},${p[1]}`).join(' ')} fill="none" stroke={tint} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={last[0]} cy={last[1]} r={3} fill={tint} />
    </Svg>
  );
}

function BackHead({ title, sub, onBack, back = 'Progress' }: { title: string; sub?: string; onBack: () => void; back?: string }) {
  return (
    <View>
      <LinkButton label={`‹ ${back}`} onPress={onBack} />
      <Hero size={30} tint={color.text}>{title}</Hero>
      {sub ? <T size={14} tint={color.text2} style={{ marginTop: 4 }}>{sub}</T> : null}
    </View>
  );
}

const Label = ({ children }: { children: ReactNode }) => <T size={14} weight="semibold" tint={color.text2}>{children}</T>;

function Chev() {
  return (
    <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: font.bold, fontSize: 18, lineHeight: 20, color: color.text2 }}>›</Text>
    </View>
  );
}

/* ---------- landing ---------- */

function HubCard({ title, big, sub, visual, onPress, bigTint = color.text }: { title: string; big: string; sub: string; visual: ReactNode; onPress: () => void; bigTint?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${big}. ${sub}`} onPress={onPress} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <Card pad={20} radius={28} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 132 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Label>{title}</Label>
          <Hero size={32} tint={bigTint} fit>{big}</Hero>
          <T size={14} tint={color.text2}>{sub}</T>
        </View>
        <View style={{ width: 84, alignItems: 'center' }}>{visual}</View>
        <View style={{ position: 'absolute', top: 14, right: 14 }}><Chev /></View>
      </Card>
    </Pressable>
  );
}

function climbPct(water: Water, goalKg: number, trend: number | null): number {
  const log = [...water.weightLog].sort((a, b) => a.t - b.t);
  if (!log.length || trend == null) return 0;
  const start = log[0].kg;
  const span = start - goalKg;
  if (Math.abs(span) < 0.1) return 100;
  return Math.max(0, Math.min(100, ((start - trend) / span) * 100));
}

/** The screen the Progress tab opens: four cards, each with one live number. */
export function ProgressHome({
  s,
  water,
  targets,
  workouts,
  measures,
  now,
  strip,
  onOpen,
  onTrophies,
}: {
  s: State;
  water: Water;
  targets: Targets;
  workouts: Workouts;
  measures: MeasureApi;
  now: number;
  strip?: ReactNode;
  onOpen: (k: Section) => void;
  onTrophies: () => void;
}) {
  const hideWeight = safetyOf(targets.health).hideWeight;
  const log = [...water.weightLog].sort((a, b) => a.t - b.t);
  const trend = trendAt(log, now);
  const first = log[0];
  const waist = sinceStart(seriesOf(measures.m, 'waist'));
  let bodyBig = 'Start here';
  let bodySub = 'Log your weight and waist and this fills in.';
  let bodyTint: string = color.text;
  let bodyVis: ReactNode = <Mountain w={84} pct={0} />;
  if (!hideWeight && first && trend != null && log.length > 1) {
    const d = Math.round((trend - first.kg) * 10) / 10;
    bodyBig = `${signed(d, 'kg')}`;
    bodyTint = color.ok;
    bodySub = `Since ${dateText(first.t)}.${waist && waist.delta !== 0 ? ` Waist ${signed(waist.delta, 'cm')}.` : ''}`;
    bodyVis = <Mountain w={84} pct={targets.goalKg != null ? climbPct(water, targets.goalKg, trend) : 50} />;
  } else if (waist && waist.first.date !== waist.last.date) {
    bodyBig = `Waist ${signed(waist.delta, 'cm')}`;
    bodyTint = color.ok;
    bodySub = `Since ${waist.first.date}.`;
    bodyVis = <Mountain w={84} pct={50} />;
  }
  const wall = prWall(workouts.prs, now);
  const logged = Object.values(workouts.sessions).filter((x) => x.finishedAt != null).length;
  const st = statsOf(s.history, s.days, s.streak, s.bestStreak, now);

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 24, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Hero size={30} tint={color.text}>Progress</Hero>
          <Pressable accessibilityRole="button" accessibilityLabel="Trophies" onPress={onTrophies} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: color.surface2, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
            <Glyph name="target" size={20} tint={color.yellow} />
            <T size={14} weight="bold">Trophies</T>
          </Pressable>
        </View>
        <HubCard title="Body" big={bodyBig} bigTint={bodyTint} sub={bodySub} visual={bodyVis} onPress={() => onOpen('body')} />
        <HubCard
          title="Strength"
          big={wall.total ? (wall.fresh ? `${wall.fresh} new ${wall.fresh === 1 ? 'record' : 'records'}` : `${wall.total} lifts`) : 'No records yet'}
          sub={wall.total ? (wall.fresh ? 'In the last 2 weeks.' : `${logged} workouts logged.`) : 'Finish a workout with weights.'}
          visual={<Ring pct={Math.min(100, (logged / 50) * 100)} size={72} stroke={9} />}
          onPress={() => onOpen('strength')}
        />
        <HubCard
          title="Compare"
          big="Then and now"
          sub="Any two dates, side by side."
          visual={<Spark values={log.slice(-12).map((x) => x.kg)} w={64} h={40} />}
          onPress={() => onOpen('compare')}
        />
        <HubCard
          title="Showing up"
          big={`${st.weekDone} of ${st.weekScheduled}`}
          sub={`Gym days this week. ${st.streak} in a row.`}
          visual={<Ring pct={st.weekScheduled > 0 ? (st.weekDone / st.weekScheduled) * 100 : 0} size={72} stroke={9}><Bolt size={28} tint={color.yellow} opacity={1} /></Ring>}
          onPress={() => onOpen('show')}
        />
        {strip}
      </ScrollView>
    </View>
  );
}

/* ---------- body ---------- */

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <View style={{ width: '48%', backgroundColor: color.surface2, borderRadius: 18, padding: 14, gap: 4 }}>
      <T size={13} weight="semibold" tint={color.text2}>{label}</T>
      <Hero size={26} tint={color.text} fit>{value}</Hero>
      <T size={13} tint={color.text2}>{sub}</T>
    </View>
  );
}

function Since({ label, value, unit, sub }: { label: string; value: string; unit: string; sub: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <T size={13} weight="semibold" tint={color.text2}>{label}</T>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
        <Hero size={26} tint={color.ok} fit>{value}</Hero>
        <T size={13} weight="semibold" tint={color.text2}>{unit}</T>
      </View>
      <T size={13} tint={color.text2}>{sub}</T>
    </View>
  );
}

const split = (v: string) => {
  const m = v.match(/^([+−]?[\d.]+|same)\s?(.*)$/);
  return m ? [m[1], m[2]] : [v, ''];
};

export function BodyScreen({
  water,
  targets,
  measures,
  now,
  onBack,
  onLog,
  onGoals,
  onMeasure,
  onTargets,
  weightCard,
}: {
  water: Water;
  targets: Targets;
  measures: MeasureApi;
  now: number;
  onBack: () => void;
  onLog: () => void;
  onGoals: () => void;
  onMeasure: () => void;
  onTargets: () => void;
  /** The existing weight card (entry box and calorie nudge). */
  weightCard: ReactNode;
}) {
  const safety = safetyOf(targets.health);
  const hide = safety.hideWeight;
  const log = [...water.weightLog].sort((a, b) => a.t - b.t);
  const profile = { sex: targets.sex, heightCm: targets.heightCm };
  const today = ymd(now);
  const nowB = bodyOn(today, log, measures.m, profile);
  const wSer = seriesOf(measures.m, 'waist');
  const nSer = seriesOf(measures.m, 'neck');
  const startDate = wSer.length && nSer.length ? (wSer[0].date > nSer[0].date ? wSer[0].date : nSer[0].date) : today;
  const startB = bodyOn(startDate, log, measures.m, profile);
  const first = log[0];
  const trend = nowB.trend;
  const wSince = sinceStart(wSer);
  const needs = bodyFatNeeds({ ...profile, waist: nowB.waist, neck: nowB.neck, hips: nowB.hips });
  const profileMissing = needs.includes('height') || needs.includes('sex');
  const goalKg = targets.goalKg;
  const bad = goalKg != null && trend != null ? goalProblem({ goalKg, weightKg: trend, heightCm: targets.heightCm, goal: targets.goal, minor: isMinor(targets) }) : null;
  const plan = goalKg != null && trend != null && !bad ? goalPlan({ goalKg, weightKg: trend, goal: targets.goal, now }) : null;
  const pace = hide ? null : paceOf(log, targets.goal, now);
  const bmi = hide ? null : bmiOf(trend ?? nowB.weight, targets.heightCm);

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 40, gap: 16 }}>
        <BackHead title="Body" sub="From your weight and tape measurements" onBack={onBack} />

        {hide ? (
          <Card pad={18} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <GlyphTile name="shield" size={48} />
              <T size={17} weight="bold">Some numbers are hidden</T>
            </View>
            <T size={14} tint={color.text2}>Based on your health answers, weight, body fat and pace are not shown. Measurements and strength still work. You can change this in Health and safety.</T>
          </Card>
        ) : null}

        <Card pad={18} radius={28} style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Label>Since you started</Label>
            {first ? <T size={13} tint={color.text2}>{dateText(first.t)}</T> : null}
          </View>
          {!hide && first && trend != null && log.length > 1 ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {(() => {
                const w = split(signed(Math.round((trend - first.kg) * 10) / 10, 'kg'));
                const out = [<Since key="w" label="Weight" value={w[0]} unit={w[1]} sub={`${first.kg} to ${trend}`} />];
                if (wSince && wSince.first.date !== wSince.last.date) {
                  const c = split(signed(wSince.delta, 'cm'));
                  out.push(<Since key="c" label="Waist" value={c[0]} unit={c[1]} sub={`${wSince.first.v} to ${wSince.last.v}`} />);
                }
                if (startB.bodyFat != null && nowB.bodyFat != null && startDate !== today) {
                  const b = split(signed(Math.round((nowB.bodyFat - startB.bodyFat) * 10) / 10, 'pts'));
                  out.push(<Since key="b" label="Body fat" value={b[0]} unit={b[1]} sub={`${startB.bodyFat} to ${nowB.bodyFat}`} />);
                }
                return out;
              })()}
            </View>
          ) : hide && wSince && wSince.first.date !== wSince.last.date ? (
            <Since label="Waist" value={split(signed(wSince.delta, 'cm'))[0]} unit="cm" sub={`${wSince.first.v} to ${wSince.last.v}`} />
          ) : (
            <T size={14} tint={color.text2}>Log your weight and a measurement on two different days and the change shows here.</T>
          )}
          <Button label="Log today" onPress={onLog} height={52} />
        </Card>

        {hide ? null : (
          <Card pad={18} style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Label>Your goal</Label>
                <Hero size={goalKg != null ? 30 : 22} tint={color.text} fit>{goalKg != null ? `${goalKg} kg` : 'No goal weight yet'}</Hero>
              </View>
              {goalKg != null ? <Mountain w={104} pct={climbPct(water, goalKg, trend)} /> : null}
            </View>
            {goalKg != null && !bad && plan ? (
              <>
                <FillBar pct={climbPct(water, goalKg, trend)} tint={color.ok} height={8} label="Progress to goal weight" />
                {pace ? (
                  <View style={{ gap: 8 }}>
                    <Pill text={pace.verdict === 'on' ? 'On pace' : pace.verdict === 'slow' ? 'Slower than the guide' : 'Faster than the guide'} tone={pace.verdict === 'on' ? 'good' : 'flat'} />
                    <T size={14} tint={color.text2}>{pace.line}</T>
                  </View>
                ) : (
                  <T size={14} tint={color.text2}>Weigh in a few times over two weeks and your pace shows here.</T>
                )}
                <T size={15}>{plan.kind === 'reached' ? `You reached ${goalKg} kg. Set a new goal when you are ready.` : goalLine(plan, goalKg)}</T>
              </>
            ) : bad ? (
              <T size={14} tint={color.yellow}>{bad}</T>
            ) : null}
            {targets.goal === 'lose' && nowB.bodyFat != null ? (
              <T size={14} tint={color.text2}>{`Visible abs usually need about 10 to 15% body fat for men and 15 to 19% for women. Your estimate is ${nowB.bodyFat}%.`}</T>
            ) : null}
            <Pressable accessibilityRole="button" onPress={onGoals} style={({ pressed }) => ({ height: 44, borderRadius: 14, backgroundColor: color.surface2, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', opacity: pressed ? 0.6 : 1 })}>
              <T size={15} weight="bold">Edit goals</T>
              <Chevron />
            </Pressable>
          </Card>
        )}

        {hide ? null : weightCard}

        <Card pad={0} style={{ overflow: 'hidden', gap: 0 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', padding: 16, paddingBottom: 6 }}>
            <Label>Measurements</Label>
            {lastOf(measures.m, 'waist') ? <T size={13} tint={color.text2}>{`Last logged ${lastOf(measures.m, 'waist')!.date}`}</T> : null}
          </View>
          {SITES.filter(([k]) => !(hide && (k === 'waist' || k === 'hips'))).map(([site, label], i) => {
            const ser = seriesOf(measures.m, site);
            const last = ser[ser.length - 1];
            const delta = ser.length > 1 ? Math.round((last.v - ser[0].v) * 10) / 10 : null;
            const tone = delta != null ? toneOf(delta, goodWay(site, targets.goal)) : 'flat';
            return (
              <Pressable key={site} accessibilityRole="button" accessibilityLabel={`${label}${last ? `, ${last.v} centimetres` : ', not logged'}`} onPress={onMeasure} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 64, borderTopWidth: 1, borderColor: color.line, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ flex: 1 }}>
                  <T size={17} weight="semibold">{label}</T>
                  <T size={13} tint={color.text2}>{last ? `Started at ${ser[0].v} cm` : 'Not logged yet'}</T>
                </View>
                <Spark values={ser.slice(-8).map((p) => p.v)} tint={tone === 'good' ? color.yellow : color.text2} />
                <View style={{ alignItems: 'flex-end', gap: 4, minWidth: 74 }}>
                  {last ? <Text style={{ fontFamily: font.display, fontSize: 16, color: color.text, fontVariant: ['tabular-nums'] }}>{last.v}</Text> : null}
                  {delta != null ? <Pill text={signed(delta)} tone={tone} /> : null}
                </View>
              </Pressable>
            );
          })}
          <View style={{ padding: 16, borderTopWidth: 1, borderColor: color.line }}>
            <Button label="Log measurements" onPress={onLog} bg={color.surface2} fg={color.text} height={48} />
          </View>
        </Card>

        {hide ? null : (
          <Card pad={18} style={{ gap: 12 }}>
            <Label>Worked out from your numbers</Label>
            {profileMissing ? (
              <>
                <T size={14} tint={color.text2}>Body fat and the ratios need your height and sex. Add them in Targets. They stay on this phone.</T>
                <Button label="Open Targets" onPress={onTargets} bg={color.surface2} fg={color.text} height={48} />
              </>
            ) : needs.length ? (
              <>
                <T size={14} tint={color.text2}>{`Log your ${needs.join(', ')} to see your body fat estimate.`}</T>
                <Button label="Log measurements" onPress={onLog} bg={color.surface2} fg={color.text} height={48} />
              </>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
              {nowB.bodyFat != null ? <Tile label="Body fat, estimate" value={`${nowB.bodyFat}%`} sub={startB.bodyFat != null && startDate !== today ? `Was ${startB.bodyFat}%` : 'US Navy tape method'} /> : null}
              {nowB.lean != null ? <Tile label="Lean mass, estimate" value={`${nowB.lean} kg`} sub={startB.lean != null && startDate !== today ? `Was ${startB.lean} kg` : 'Weight minus fat'} /> : null}
              {nowB.fat != null ? <Tile label="Fat mass, estimate" value={`${nowB.fat} kg`} sub={startB.fat != null && startDate !== today ? `Was ${startB.fat} kg` : 'Body fat times weight'} /> : null}
              {nowB.waistToHeight != null ? <Tile label="Waist to height" value={nowB.waistToHeight.toFixed(2)} sub={`${wSince && wSince.first.date !== wSince.last.date && targets.heightCm ? `Was ${waistToHeight(wSince.first.v, targets.heightCm)!.toFixed(2)}. ` : ''}Under 0.50 is the mark.`} /> : null}
              {nowB.chestToWaist != null ? <Tile label="Chest to waist" value={nowB.chestToWaist.toFixed(2)} sub="Higher is a broader V." /> : null}
              {bmi != null ? <Tile label="BMI" value={`${bmi}`} sub="A rough guide only" /> : null}
            </View>
            <T size={13} tint={color.text2}>Estimates from your tape and scale. They can be off by a few points, so watch the direction over weeks, not one day.</T>
          </Card>
        )}

        <T size={13} tint={color.text2}>Weight, goal weight, body fat and pace are hidden if your health answers say so.</T>
      </ScrollView>
    </View>
  );
}

/* ---------- log today ---------- */

function Step({ value, unit, step, onChange, touched, min, max, label }: { value: number; unit: string; step: number; onChange: (v: number) => void; touched: boolean; min: number; max: number; label: string }) {
  const btn = (txt: string, d: number, a11y: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={() => onChange(Math.max(min, Math.min(max, Math.round((value + d) * 10) / 10)))} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 14, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <Text style={{ fontFamily: font.bold, fontSize: 22, color: color.text }}>{txt}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {btn('−', -step, `Less ${label}`)}
      <View style={{ minWidth: 64, alignItems: 'center' }}>
        <Text style={{ fontFamily: font.display, fontSize: 20, color: touched ? color.yellow : color.text, fontVariant: ['tabular-nums'] }}>{value}</Text>
      </View>
      {btn('+', step, `More ${label}`)}
    </View>
  );
}

/** Weight and the six measurements in one place. Only what you change is saved. */
export function LogTodayScreen({ water, measures, hideWeight, now, onSaveWeight, onBack }: { water: Water; measures: MeasureApi; hideWeight: boolean; now: number; onSaveWeight: (kg: number) => void; onBack: () => void }) {
  const today = ymd(now);
  const lastW = [...water.weightLog].sort((a, b) => a.t - b.t).slice(-1)[0];
  const [w, setW] = useState<number | null>(null);
  const [draft, setDraft] = useState<Partial<Record<Site, number>>>({});
  const wVal = w ?? lastW?.kg ?? 70;
  const dirty = (w != null && !hideWeight) || Object.keys(draft).length > 0;
  const dateLabel = new Date(now).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const save = () => {
    if (w != null && !hideWeight) onSaveWeight(w);
    (Object.keys(draft) as Site[]).forEach((site) => measures.change((x) => setValue(x, today, site, draft[site] as number)));
    onBack();
  };
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 40, gap: 16 }}>
        <BackHead title="Log today" sub={dateLabel} onBack={onBack} back="Back" />
        {hideWeight ? null : (
          <Card pad={18} radius={28} style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Label>Weight</Label>
              <T size={13} tint={color.text2}>Best first thing in the morning</T>
            </View>
            <View style={{ alignItems: 'center', gap: 8 }}>
              <Step value={wVal} unit="kg" step={0.1} min={30} max={250} label="weight" touched={w != null} onChange={setW} />
              <T size={14} tint={color.text2}>{lastW ? `kg · last ${lastW.kg} on ${dateText(lastW.t)}` : 'kg'}</T>
            </View>
          </Card>
        )}
        <Card pad={0} style={{ overflow: 'hidden', gap: 0 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', padding: 16, paddingBottom: 8 }}>
            <Label>Measurements</Label>
            <T size={13} tint={color.text2}>Log only the ones you want</T>
          </View>
          {SITES.filter(([k]) => !(hideWeight && (k === 'waist' || k === 'hips'))).map(([site, label, start]) => {
            const last = lastOf(measures.m, site);
            const val = draft[site] ?? last?.v ?? start;
            return (
              <View key={site} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, minHeight: 68, borderTopWidth: 1, borderColor: color.line }}>
                <View style={{ flex: 1 }}>
                  <T size={17} weight="semibold">{label}</T>
                  <T size={13} tint={color.text2}>{last ? `Last: ${last.v} on ${last.date}` : 'Not logged yet'}</T>
                </View>
                <Step value={val} unit="cm" step={0.5} min={5} max={250} label={label} touched={draft[site] != null} onChange={(v) => setDraft((d) => ({ ...d, [site]: v }))} />
              </View>
            );
          })}
        </Card>
        <T size={13} tint={color.text2}>Measure the same spot each time, relaxed, once a week. Waist and neck unlock your body fat estimate. Everything stays on this phone.</T>
        <Button label="Save today" onPress={save} disabled={!dirty} />
      </ScrollView>
    </View>
  );
}



/* ---------- compare ---------- */

const DAYMS = 86_400_000;
const RANGES: [string, number | 'start'][] = [['1 week', 7], ['4 weeks', 28], ['12 weeks', 84], ['Start', 'start']];

function CRow({ label, a, b, delta, tone, first }: { label: string; a: string; b: string; delta: string; tone: Tone; first?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 12, minHeight: 56, borderTopWidth: first ? 0 : 1, borderColor: color.line }}>
      <View style={{ flex: 1 }}><T size={15} weight="semibold">{label}</T></View>
      <Text style={{ width: 52, textAlign: 'right', fontFamily: font.body, fontSize: 15, color: color.text2, fontVariant: ['tabular-nums'] }}>{a}</Text>
      <Text style={{ width: 10, textAlign: 'center', fontSize: 13, color: color.text2 }}>›</Text>
      <Text style={{ width: 52, textAlign: 'right', fontFamily: font.bold, fontSize: 15, color: color.text, fontVariant: ['tabular-nums'] }}>{b}</Text>
      <View style={{ width: 72, alignItems: 'flex-end' }}><Pill text={delta} tone={tone} /></View>
    </View>
  );
}

/** Any two dates side by side: weight trend, tape, body fat estimate and sessions. */
export function CompareScreen({ water, targets, measures, workouts, now, onBack, onLog }: { water: Water; targets: Targets; measures: MeasureApi; workouts: Workouts; now: number; onBack: () => void; onLog: () => void }) {
  const hide = safetyOf(targets.health).hideWeight;
  const log = [...water.weightLog].sort((a, b) => a.t - b.t);
  const profile = { sex: targets.sex, heightCm: targets.heightCm };
  const today = ymd(now);
  const dates = [...(hide ? [] : log.map((x) => ymd(x.t))), ...Object.keys(measures.m.entries)].sort();
  const earliest = dates[0] ?? today;
  const distinct = new Set(dates).size;
  const enabled = (r: number | 'start') => (r === 'start' ? distinct >= 2 : earliest <= ymd(now - r * DAYMS));
  const firstOk = RANGES.findIndex(([, r]) => enabled(r) && r === 28) >= 0 ? 1 : Math.max(0, RANGES.findIndex(([, r]) => enabled(r)));
  const [pick, setPick] = useState(firstOk);
  const range = RANGES[pick][1];
  const none = !RANGES.some(([, r]) => enabled(r));
  const fromDate = range === 'start' ? earliest : ymd(now - range * DAYMS);
  const a = bodyOn(fromDate, log, measures.m, profile);
  const b = bodyOn(today, log, measures.m, profile);
  const fmt = (d: string) => dateText(new Date(`${d}T12:00:00`).getTime());
  const rows: { label: string; a: string; b: string; delta: string; tone: Tone }[] = [];
  const add = (label: string, x: number | null, y: number | null, unit: string, want: 'down' | 'up' | null) => {
    if (x == null || y == null) return;
    const d = Math.round((y - x) * 10) / 10;
    rows.push({ label, a: `${x}`, b: `${y}`, delta: signed(d, unit), tone: toneOf(d, want) });
  };
  if (!hide) add('Weight', a.trend, b.trend, 'kg', targets.goal === 'lose' ? 'down' : targets.goal === 'build' ? 'up' : null);
  (['waist', 'chest', 'hips', 'arm', 'thigh', 'neck'] as Site[]).forEach((site) => {
    if (hide && (site === 'waist' || site === 'hips')) return;
    add(SITES.find((x) => x[0] === site)![1], valueOn(seriesOf(measures.m, site), fromDate), valueOn(seriesOf(measures.m, site), today), 'cm', goodWay(site, targets.goal));
  });
  if (!hide) add('Body fat, est.', a.bodyFat, b.bodyFat, 'pts', targets.goal === 'lose' ? 'down' : null);
  const span = range === 'start' ? Math.max(1, Math.round((now - new Date(`${earliest}T12:00:00`).getTime()) / DAYMS)) : range;
  const sess = Object.values(workouts.sessions).filter((x) => x.finishedAt != null).map((x) => x.finishedAt as number);
  const nowN = sess.filter((t) => t > now - span * DAYMS).length;
  const prevN = sess.filter((t) => t > now - 2 * span * DAYMS && t <= now - span * DAYMS).length;

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 40, gap: 16 }}>
        <BackHead title="Compare" sub="Then and now, side by side" onBack={onBack} />
        {none ? (
          <Card pad={18} radius={28} style={{ gap: 12 }}>
            <T size={19} weight="bold">Compare opens with your second entry</T>
            <T size={14} tint={color.text2}>Log your weight or a measurement, then again at least a week later. Then you can see what changed.</T>
            <Button label="Log today" onPress={onLog} height={52} />
          </Card>
        ) : (
          <>
            <Card pad={18} style={{ gap: 12 }}>
              <Label>Compare</Label>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1, backgroundColor: color.surface2, borderRadius: 14, padding: 12 }}>
                  <T size={12} weight="semibold" tint={color.text2}>From</T>
                  <T size={17} weight="bold">{fmt(fromDate)}</T>
                </View>
                <T size={18} tint={color.text2}>›</T>
                <View style={{ flex: 1, backgroundColor: color.surface2, borderRadius: 14, padding: 12 }}>
                  <T size={12} weight="semibold" tint={color.text2}>To</T>
                  <T size={17} weight="bold">Today</T>
                </View>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {RANGES.map(([label, r], i) => {
                  const on = i === pick;
                  const ok = enabled(r);
                  return (
                    <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !ok }} disabled={!ok} onPress={() => setPick(i)} style={({ pressed }) => ({ height: 34, paddingHorizontal: 14, borderRadius: 17, justifyContent: 'center', backgroundColor: on ? color.yellow : color.surface2, opacity: ok ? 1 : 0.4, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                      <Text style={{ fontFamily: font.bold, fontSize: 13, color: on ? color.ink : color.text2 }}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </Card>
            {rows.length ? (
              <Card pad={0} style={{ overflow: 'hidden', gap: 0 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', padding: 16, paddingBottom: 4 }}>
                  <Label>Body</Label>
                  <T size={13} tint={color.text2}>Weight is the trend</T>
                </View>
                <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingBottom: 6 }}>
                  <View style={{ flex: 1 }} />
                  <T size={12} weight="semibold" tint={color.text2} style={{ width: 52, textAlign: 'right' }}>{fmt(fromDate)}</T>
                  <View style={{ width: 10 }} />
                  <T size={12} weight="semibold" tint={color.text2} style={{ width: 52, textAlign: 'right' }}>Today</T>
                  <View style={{ width: 72 }} />
                </View>
                {rows.map((r, i) => <CRow key={r.label} {...r} first={i === 0} />)}
              </Card>
            ) : (
              <Card pad={18}><T size={14} tint={color.text2}>Nothing was logged on both dates yet. Log your weight or a measurement to fill this in.</T></Card>
            )}
            <Card pad={0} style={{ overflow: 'hidden', gap: 0 }}>
              <View style={{ padding: 16, paddingBottom: 4 }}><Label>Training</Label></View>
              <CRow label="Sessions" a={`${prevN}`} b={`${nowN}`} delta={signed(nowN - prevN)} tone={nowN > prevN ? 'good' : 'flat'} first />
            </Card>
            <T size={13} tint={color.text2}>Green means the change fits your goal. Grey means little or no change. Nothing here is red, because a flat month is normal. Sessions compare the same length of time just before.</T>
          </>
        )}
      </ScrollView>
    </View>
  );
}
