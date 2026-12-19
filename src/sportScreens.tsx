// Pick a sport. Today only bodybuilding changes the plan; the others show as coming soon.
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { makePlan } from './plan';
import type { PlanApi } from './planScreens';
import { loadSport, saveSport } from './sport';
import { clearSport, newProfile, setProfile, type SportId } from './sportCore';
import { color, font } from './theme';
import { CrossFitSetup } from './wodScreens';
import { CombatSetup } from './combatScreens';
import { PowerliftingSetup } from './plScreens';
import { Button, T, topInset } from './ui';

type Item = { id: SportId; title: string; sub: string; ready: boolean };
const ITEMS: Item[] = [
  { id: 'bodybuilding', title: 'Bodybuilding', sub: 'Size and shape. A small set ramp each week and reps left in the tank.', ready: true },
  { id: 'powerlifting', title: 'Powerlifting', sub: 'Squat, bench, deadlift. Weights follow how hard sets felt.', ready: true },
  { id: 'running', title: 'Running', sub: 'Log runs, weekly distance and shoes. Your plan stays as it is.', ready: true },
  { id: 'crossfit', title: 'CrossFit-style', sub: 'Workouts of the day, benchmarks, skills.', ready: true },
  { id: 'combat', title: 'Combat sports', sub: 'Boxing, BJJ, MMA and more. Rounds and mat time.', ready: true },
];

function Card({ title, sub, on, soon, onPress }: { title: string; sub: string; on?: boolean; soon?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={soon ? `${title}. Coming soon. ${sub}` : `${title}. ${sub}`}
      accessibilityState={{ disabled: !!soon, selected: !!on }}
      disabled={soon}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 64, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: color.surface, borderWidth: on ? 2 : 0, borderColor: color.yellow, opacity: soon ? 0.55 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T size={17} weight="bold">{title}</T>
        {soon ? <T size={12} weight="bold" tint={color.text2}>SOON</T> : on ? <T size={12} weight="bold" tint={color.yellow}>ON</T> : null}
      </View>
      <T size={13} tint={color.text2} style={{ marginTop: 2 }}>{sub}</T>
    </Pressable>
  );
}

export function SportScreen({ api, prs, onBack, onTimer }: { onTimer?: () => void; api: PlanApi; prs: Record<string, { kg: number; reps: number; date: string }>; onBack: () => void }) {
  const [store, setStore] = useState(() => loadSport());
  const [confirm, setConfirm] = useState<SportId | null>(null);
  const cur = store.profile?.sport ?? null;
  const input = api.saved?.input;

  /** Saves the profile and rebuilds the plan with or without the sport. */
  const choose = (id: SportId | null) => {
    if (!input) return;
    const next = id ? setProfile(store, newProfile(id, Date.now())) : clearSport(store);
    saveSport(next);
    setStore(next);
    const nextInput = id ? { ...input, sport: { id }, style: id === 'bodybuilding' ? ('size' as const) : input.style } : { ...input, sport: null };
    api.change((c) => (c ? { ...c, input: nextInput, plan: makePlan(nextInput, c.tune) } : c));
    setConfirm(null);
  };

  if (confirm === 'crossfit') return <CrossFitSetup api={api} onBack={() => setConfirm(null)} onDone={onBack} />;
  if (confirm === 'combat') return <CombatSetup api={api} onBack={() => setConfirm(null)} onDone={onBack} />;
  if (confirm === 'powerlifting') return <PowerliftingSetup api={api} prs={prs} onBack={() => setConfirm(null)} onDone={onBack} />;

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <View style={{ paddingTop: topInset, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={confirm ? () => setConfirm(null) : onBack} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <T size={28} tint={color.text2}>‹</T>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, gap: 10 }}>
        {confirm === 'bodybuilding' ? (
          <>
            <T size={26} weight="bold" style={{ fontFamily: font.display }}>Bodybuilding</T>
            <T size={15} tint={color.text2}>Your days and exercises stay yours. These things change:</T>
            <View style={{ backgroundColor: color.surface, borderRadius: 16, padding: 16, gap: 10 }}>
              <T size={15}>{'• Each four-week block counts down: 3 reps left, 2, 1, then an easy week.'}</T>
              <T size={15}>{'• Weeks 2 and 3 add a set on your first lifts for each muscle.'}</T>
              <T size={15}>{'• More barbell and machine exercises can appear in your plan and swaps.'}</T>
              <T size={15}>{'• Gentle plans (new lifters, under 18, heart condition) skip the extra sets.'}</T>
            </View>
            <T size={13} tint={color.text2}>You can turn it off any time. Your logs stay.</T>
            <Button label="Turn on bodybuilding" onPress={() => choose('bodybuilding')} />
          </>
        ) : confirm === 'running' ? (
          <>
            <T size={26} weight="bold" style={{ fontFamily: font.display }}>Running</T>
            <T size={15} tint={color.text2}>Your plan stays as it is. These things are added:</T>
            <View style={{ backgroundColor: color.surface, borderRadius: 16, padding: 16, gap: 10 }}>
              <T size={15}>{'• Log runs with distance, time and how hard it felt. Bring them in from Health Connect.'}</T>
              <T size={15}>{'• Weekly distance, pace and shoe distance.'}</T>
              <T size={15}>{'• A warning if a run is more than 10% longer than your longest in 30 days.'}</T>
              <T size={15}>{'• A cautious next-run hint. Easy by effort, not by pace.'}</T>
            </View>
            <T size={13} tint={color.text2}>You can turn it off any time. Your logs stay. Sharp or growing pain means stop and rest.</T>
            <Button label="Turn on running" onPress={() => choose('running')} />
          </>
        ) : (
          <>
            <T size={26} weight="bold" style={{ fontFamily: font.display }}>Train for a sport</T>
            <T size={14} tint={color.text2}>Pick what you train for. Your plan and log follow it. No competition needed.</T>
            <View style={{ gap: 8, marginTop: 6 }}>
              {ITEMS.map((x) => (
                <Card key={x.id} title={x.title} sub={x.sub} on={cur === x.id} soon={!x.ready} onPress={() => (cur === x.id && x.id !== 'powerlifting' && x.id !== 'combat' && x.id !== 'crossfit' ? undefined : setConfirm(x.id))} />
              ))}
              {onTimer ? <Card title="Round timer" sub="Boxing, MMA, BJJ, Tabata and EMOM rounds. Works without picking a sport." onPress={onTimer} /> : null}
              <Card title="Just general fitness" sub="Keep things as they are." on={cur == null} onPress={() => cur && choose(null)} />
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
