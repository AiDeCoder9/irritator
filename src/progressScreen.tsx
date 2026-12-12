import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';

import { achievementsOf } from './achievementsCore';
import type { Workouts } from './workoutCore';
import { lastDays, statsOf, ymd, type Cell } from './progressCore';
import type { State } from './store';
import { color, font } from './theme';
import { Button, Card, Chevron, Hero, LinkButton, Row, T, topInset, Titled } from './ui';
import type { ReactNode } from 'react';
import { Bolt, Drop, Mountain, Ring, Walker, WeightLine } from './art';
import { FillBar } from './viz';
import { formOf } from './formCore';
import { nudgeFor, weightChange, weightRate } from './weightCore';
import { MIN_KCAL, isMinor, suggestedRestKcal, type Targets } from './foodCore';
import { goalOf, type Water } from './waterCore';
import { goalLine, goalPlan, goalProblem, safetyOf } from './goalCore';

const DAY = 86_400_000;

function Dot({ c }: { c: Cell }) {
  const done = c.state === 'done';
  const skipped = c.state === 'skipped';
  const excused = c.state === 'excused';
  const today = c.state === 'today';
  const name = { done: 'went', skipped: 'skipped', excused: 'excused', rest: 'rest day', empty: 'no record', today: 'today' }[c.state];
  return (
    <View accessible accessibilityLabel={`${c.date}, ${name}`} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
      <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: today ? color.yellow : 'transparent' }}>
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: done ? color.yellow : 'transparent',
          borderWidth: done ? 0 : 1.5,
          borderColor: skipped || excused ? color.text2 : today ? color.yellow : color.line,
        }}
      >
        {done ? <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.ink }}>✓</Text> : null}
        {excused ? <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.text2 }}>–</Text> : null}
        {skipped ? <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.text2 }}>×</Text> : null}
      </View>
      </View>
      <Text style={{ fontFamily: font.semibold, fontSize: 12, color: today ? color.yellow : color.text2 }}>{c.label}</Text>
    </View>
  );
}

function Stat({ value, label, sub, visual }: { value: string; label: string; sub?: string; visual?: ReactNode }) {
  return (
    <Card pad={16} style={{ flex: 1, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Hero size={30} tint={color.text} fit>
            {value}
          </Hero>
        </View>
        {visual}
      </View>
      <T size={14} weight="semibold">
        {label}
      </T>
      {sub ? (
        <T size={13} tint={color.text2}>
          {sub}
        </T>
      ) : null}
    </Card>
  );
}

const DAYMS = 86_400_000;

function FormCard({ s, now }: { s: State; now: number }) {
  const f = formOf(s.history, s.days, now);
  return (
    <Card pad={18} style={{ gap: 8 }}>
      <T size={14} weight="semibold" tint={color.text2}>
        Form
      </T>
      <Hero size={44} tint={color.text} fit>
        {f.hasHistory ? `${f.score} / 100` : '50 / 100'}
      </Hero>
      <FillBar pct={f.score} label={`Form ${f.score} of 100`} />
      <T size={14} tint={color.text2}>
        A day done adds 5. A scheduled day missed takes 3, then 5, 7 and up to 11 if you keep missing. After 2 missed days in a row, your first day back adds 8. Excused days and rest days change nothing. It is a motivation score, not a fitness test.
      </T>
    </Card>
  );
}

function WeightCard({ water, targets, now, onLogWeight, onApply }: { water: Water; targets: Targets; now: number; onLogWeight: (kg: number) => void; onApply: (delta: number) => void }) {
  const [text, setText] = useState('');
  const log = [...water.weightLog].sort((a, b) => a.t - b.t);
  const last = log[log.length - 1];
  const change = weightChange(log, now);
  const kg = water.weightKg;
  const entered = parseFloat(text.replace(',', '.'));
  const valid = Number.isFinite(entered) && entered >= 30 && entered <= 250;
  const due = targets.lastAdjust == null || now - targets.lastAdjust >= 14 * DAYMS;
  const rate = weightRate(log, now, targets.lastAdjust ?? 0);
  const rest = targets.restKcal ?? suggestedRestKcal(targets.goal, kg, targets);
  const nudge = nudgeFor({ goal: targets.goal, perWeek: rate?.perWeek ?? null, weightKg: kg ?? last?.kg ?? 70, rest, floor: MIN_KCAL, minor: isMinor(targets) });
  const bars = log.slice(-12);
  const save = () => {
    if (!valid) return;
    onLogWeight(entered);
    setText('');
  };
  return (
    <Card pad={18} style={{ gap: 12 }}>
      <T size={14} weight="semibold" tint={color.text2}>
        Weight
      </T>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <Hero size={44} tint={color.text} fit>
          {last ? `${last.kg} kg` : '–'}
        </Hero>
        {change != null ? (
          <T size={15} tint={color.text2}>
            {change === 0 ? 'no change in 4 weeks' : `${change > 0 ? '+' : ''}${change} kg in 4 weeks`}
          </T>
        ) : null}
      </View>
      {bars.length >= 1 ? <WeightLine values={bars.map((b) => b.kg)} goalKg={targets.goalKg ?? null} /> : null}
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <TextInput
          value={text}
          onChangeText={setText}
          keyboardType="decimal-pad"
          placeholder={last ? `${last.kg}` : '70.0'}
          placeholderTextColor={color.text2}
          accessibilityLabel="Weight in kilograms"
          style={{ flex: 1, borderRadius: 14, backgroundColor: color.surface2, padding: 14, fontFamily: font.body, fontSize: 17, color: color.text }}
        />
        <View style={{ minWidth: 130 }}>
          <Button label="Save today" onPress={save} disabled={!valid} height={52} />
        </View>
      </View>
      {safetyOf(targets.health).noSuggest ? null : nudge.kind === 'up' || nudge.kind === 'down' ? (
        due ? (
          <View style={{ gap: 8, borderTopWidth: 1, borderColor: color.line, paddingTop: 12 }}>
            <T size={15}>{nudge.message}</T>
            <T size={15} weight="semibold">
              {`Try ${nudge.delta > 0 ? '+' : '−'}${Math.abs(nudge.delta)} kcal: rest day ${rest} → ${rest + nudge.delta}.`}
            </T>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={{ minWidth: 120 }}>
                <Button label="Apply" onPress={() => onApply(nudge.delta)} height={52} />
              </View>
              <LinkButton label="Not now" onPress={() => onApply(0)} />
            </View>
          </View>
        ) : null
      ) : (
        <View style={{ borderTopWidth: 1, borderColor: color.line, paddingTop: 12 }}>
          <T size={14} tint={color.text2}>
            {nudge.message}
          </T>
        </View>
      )}
    </Card>
  );
}

/** How far from the first logged weight to the goal. */
function climbPct(water: Water, goalKg: number): number {
  const log = [...water.weightLog].sort((a, b) => a.t - b.t);
  const now = water.weightKg;
  if (!log.length || now == null) return 0;
  const start = log[0].kg;
  const span = start - goalKg;
  if (Math.abs(span) < 0.1) return 100;
  return Math.max(0, Math.min(100, ((start - now) / span) * 100));
}

function GoalCard({ water, targets, now }: { water: Water; targets: Targets; now: number }) {
  const kg = targets.goalKg;
  if (kg == null) return null;
  const w = water.weightKg;
  const bad = goalProblem({ goalKg: kg, weightKg: w, heightCm: targets.heightCm, goal: targets.goal, minor: isMinor(targets) });
  const plan = !bad && w != null ? goalPlan({ goalKg: kg, weightKg: w, goal: targets.goal, now }) : null;
  return (
    <Card pad={18} style={{ gap: 6, overflow: 'hidden' }}>
      <View pointerEvents="none" style={{ position: 'absolute', right: 0, bottom: 0 }}>
        <Mountain w={150} pct={climbPct(water, kg)} />
      </View>
      <T size={14} weight="semibold" tint={color.text2}>
        Goal weight
      </T>
      <Hero size={36} tint={color.text} fit>
        {`${kg} kg`}
      </Hero>
      <View style={{ maxWidth: '62%', gap: 8 }}>
      <T size={15} tint={bad ? color.yellow : color.text2}>
        {bad ?? goalLine(plan, kg)}
      </T>
        {bad ? null : <FillBar pct={climbPct(water, kg)} tint={color.ok} height={8} label="Progress to goal weight" />}
      </View>
    </Card>
  );
}

export function ProgressScreen({
  s,
  water,
  now,
  targets,
  onLogWeight,
  onApply,
  onReview,
  onGoals,
  workouts,
  onMeasure,
  onRecords,
  badges = 0,
  onChallenges,
}: {
  onMeasure?: () => void;
  onRecords?: () => void;
  badges?: number;
  onChallenges?: () => void;
  workouts?: Workouts;
  s: State;
  water: Water;
  now: number;
  targets: Targets;
  onLogWeight: (kg: number) => void;
  onApply: (delta: number) => void;
  onReview: () => void;
  onGoals: () => void;
}) {
  const st = statsOf(s.history, s.days, s.streak, s.bestStreak, now);
  const cells = lastDays(s.history, s.days, now, 14);

  // Water days: how many of the last 7 days reached today's goal (past goals are not stored yet).
  let waterDays = 0;
  for (let i = 0; i < 7; i++) {
    const date = ymd(now - i * DAY);
    const goal = goalOf(water, now - i * DAY);
    const total = water.drinks.filter((d) => ymd(d.t) === date).reduce((a, d) => a + d.ml, 0);
    if (total >= goal) waterDays++;
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 24, gap: 16 }}>
        <Titled size={30} art="chart">
          Progress
        </Titled>

        <Card bg={color.yellow} pad={24} radius={32} style={{ gap: 6, overflow: 'hidden' }}>
          <Bolt />
          <T size={14} weight="bold" tint={color.inkSoft}>
            Days in a row
          </T>
          <Hero size={110} tint={color.ink} fit>
            {String(st.streak)}
          </Hero>
          <T size={15} weight="semibold" tint={color.inkSoft}>
            {st.best > st.streak ? `Your best is ${st.best}.` : st.streak > 0 ? "That's your best so far." : 'Go today and it starts again.'}
          </T>
        </Card>

        <Card pad={18} style={{ gap: 14 }}>
          <T size={14} weight="semibold" tint={color.text2}>
            Last 14 days
          </T>
          <View style={{ flexDirection: 'row' }}>{cells.slice(0, 7).map((c) => <Dot key={c.date} c={c} />)}</View>
          <View style={{ flexDirection: 'row' }}>{cells.slice(7).map((c) => <Dot key={c.date} c={c} />)}</View>
        </Card>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Stat value={`${st.weekDone} of ${st.weekScheduled}`} label="This week" sub="Gym days, Monday on" visual={<Ring pct={st.weekScheduled > 0 ? (st.weekDone / st.weekScheduled) * 100 : 0} size={44} stroke={7} />} />
          <Stat value={st.consistency == null ? '–' : `${st.consistency}%`} label="Consistency" sub="Scheduled days you went, last 28" visual={<Ring pct={st.consistency ?? 0} size={44} stroke={7} tint={color.ok} />} />
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Stat value={`${waterDays} of 7`} label="Water goal" sub="Days you hit your goal" visual={<Drop pct={(waterDays / 7) * 100} w={34} />} />
          <Stat value={String(st.runs)} label="Runs" sub="Logged in the last 28 days" visual={<Walker size={44} tint={color.water} />} />
        </View>

        <FormCard s={s} now={now} />

        {workouts ? <AchievementsCard s={s} workouts={workouts} /> : null}

        {safetyOf(targets.health).hideWeight ? null : (
          <>
            <WeightCard water={water} targets={targets} now={now} onLogWeight={onLogWeight} onApply={onApply} />
            <GoalCard water={water} targets={targets} now={now} />
          </>
        )}

        <Card pad={8}>
          <Row first title="Goals" sub="Weight, BMI, calories, water, gym days" right={<Chevron />} onPress={onGoals} />
          {onChallenges ? <Row title="Challenges" sub={badges ? `${badges} badge${badges === 1 ? '' : 's'} earned` : 'A weekly goal, with a badge to earn'} right={<Chevron />} onPress={onChallenges} /> : null}
          {onRecords ? <Row title="Lift records" sub="Your best lifts by muscle" right={<Chevron />} onPress={onRecords} /> : null}
          {onMeasure ? <Row title="Body measurements" sub="Waist, chest, hips, arm, thigh, neck" right={<Chevron />} onPress={onMeasure} /> : null}
          <Row title="Weekly review" sub="The last 7 days in one place" right={<Chevron />} onPress={onReview} />
        </Card>

        <T size={13} tint={color.text2}>
          History starts the day this screen was added. Earlier days are not counted. A missed day counts as a skip. Excused days don't count for or against you.
        </T>
      </ScrollView>
    </View>
  );
}

/** Milestones: what you have earned and how far the next one is. */
export function AchievementsCard({ s, workouts }: { s: State; workouts: Workouts }) {
  const a = achievementsOf({ history: s.history, streak: s.streak, bestStreak: s.bestStreak, workouts });
  return (
    <Card pad={18} style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <T size={14} weight="semibold" tint={color.text2}>Achievements</T>
        <T size={14} weight="bold" tint={color.yellow}>{`${a.earned} of ${a.total}`}</T>
      </View>
      {a.ladders.map((l, i) => (
        <View key={l.id} style={{ gap: 8, ...(i ? { borderTopWidth: 1, borderColor: color.line, paddingTop: 14 } : {}) }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <T size={16} weight="semibold">{l.title}</T>
            <T size={13} tint={color.text2}>{l.next ? `${l.have} of ${l.next}` : 'All done'}</T>
          </View>
          {l.next ? <FillBar pct={Math.min(100, (l.have / l.next) * 100)} tint={color.yellow} height={8} label={`${l.title}: ${l.have} of ${l.next}`} /> : null}
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {l.steps.map((x) => {
              const got = l.earned.includes(x);
              return (
                <View key={x} accessible accessibilityLabel={`${x} ${l.unit}${got ? ', earned' : ', not yet'}`} style={{ minWidth: 48, height: 36, paddingHorizontal: 12, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: got ? color.yellow : color.surface2 }}>
                  <T size={13} weight="bold" tint={got ? color.ink : color.text2}>{got ? `✓ ${x}` : `${x}`}</T>
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </Card>
  );
}
