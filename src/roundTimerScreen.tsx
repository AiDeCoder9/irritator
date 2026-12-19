// Round timer screen: pick a preset, start, and the phone rings each bell even when locked.
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { loadOf } from './loadCore';
import { bellTimes, clean, elapsedOf, finished, idle, pause, PRESETS, schedule, start, totalSec, whereAt, type Clock, type Setup } from './roundTimerCore';
import { logEntry } from './sportLog';
import { newId } from './sportLogCore';
import { cancelBells, scheduleBells } from './timerNotify';
import { mmss } from './timerCore';
import { color, font } from './theme';
import { Button, T, topInset } from './ui';

const ymd = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function Step({ label, value, unit, onMinus, onPlus }: { label: string; value: string; unit: string; onMinus: () => void; onPlus: () => void }) {
  const btn = (t: string, on: () => void, a: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={a} onPress={on} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center' }}>
      <T size={22} weight="bold">{t}</T>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: color.surface, borderRadius: 16, padding: 10, paddingLeft: 16 }}>
      <T size={15} weight="bold">{label}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {btn('−', onMinus, `Less ${label}`)}
        <T size={18} weight="bold" style={{ minWidth: 70, textAlign: 'center', fontFamily: font.display }}>{`${value}${unit}`}</T>
        {btn('+', onPlus, `More ${label}`)}
      </View>
    </View>
  );
}

export function RoundTimerScreen({ onBack }: { onBack: () => void }) {
  useKeepAwake();
  const [setup, setSetup] = useState<Setup>(PRESETS[0]);
  const [preset, setPreset] = useState<string>('boxing');
  const [clock, setClock] = useState<Clock>(idle());
  const [now, setNow] = useState(Date.now());
  const [began, setBegan] = useState(false);
  const [rpe, setRpe] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const lastIdx = useRef(-1);

  const ph = schedule(setup);
  const total = totalSec(ph);
  const elapsed = elapsedOf(clock, now);
  const w = whereAt(ph, elapsed);
  const running = clock.startedAt != null && !w.done;

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);
  // A buzz at each change of phase, and a stronger one when the round ends.
  useEffect(() => {
    if (!began || w.index === lastIdx.current) return;
    lastIdx.current = w.index;
    if (w.done) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    else Haptics.notificationAsync(w.phase.kind === 'rest' ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [w.index, w.done, began, w.phase.kind]);
  useEffect(() => () => { cancelBells(); }, []);

  const ring = async (c: Clock, t: number) => {
    await cancelBells();
    if (c.startedAt == null) return;
    const base = c.startedAt - c.used * 1000;
    const bells = bellTimes(ph);
    await scheduleBells(bells.map((s, k) => {
      const nxt = ph[k + 1];
      return { at: base + s * 1000, title: nxt ? (nxt.kind === 'work' ? `Round ${nxt.round}: go` : 'Rest') : 'Done', body: nxt ? (nxt.kind === 'work' ? `Round ${nxt.round} of ${setup.rounds}.` : `Rest ${nxt.sec} seconds.`) : 'Session finished.' };
    }));
    void t;
  };
  const go = () => {
    const t = Date.now();
    const c = start(clock, t);
    setNow(t); setClock(c); setBegan(true);
    ring(c, t);
  };
  const stop = () => {
    const t = Date.now();
    setClock(pause(clock, t)); setNow(t);
    cancelBells();
  };
  const reset = () => { cancelBells(); setClock(idle()); setBegan(false); setSaved(false); setRpe(null); lastIdx.current = -1; };
  const pick = (id: string) => { const p = PRESETS.find((x) => x.id === id)!; setPreset(id); setSetup({ workSec: p.workSec, restSec: p.restSec, rounds: p.rounds }); };
  const tweak = (k: keyof Setup, d: number) => { setPreset('custom'); setSetup((s) => clean({ ...s, [k]: s[k] + d })); };

  const fin = finished(ph, elapsed);
  const saveSession = () => {
    const t = Date.now();
    logEntry({ id: newId(t), t: 'combat', date: ymd(t), at: t, minutes: fin.minutes, src: 'manual', type: 'conditioning', rounds: fin.rounds, roundSec: setup.workSec, restSec: setup.restSec, ...(rpe ? { rpe } : {}) });
    setSaved(true);
  };

  const kind = w.phase.kind;
  const bg = !began ? color.black : w.done ? color.black : kind === 'work' ? color.yellow : kind === 'rest' ? color.surface2 : color.black;
  const fg = kind === 'work' && began && !w.done ? color.ink : color.text;

  if (began) {
    return (
      <View style={{ flex: 1, backgroundColor: bg, paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 24, justifyContent: 'space-between' }}>
        <View style={{ alignItems: 'center', gap: 6, marginTop: 24 }}>
          <T size={16} weight="bold" tint={fg}>{w.done ? 'Done' : kind === 'ready' ? 'Get ready' : kind === 'work' ? `Round ${w.phase.round} of ${setup.rounds}` : `Rest · next round ${w.phase.round + 1}`}</T>
          <T size={96} weight="bold" tint={fg} style={{ fontFamily: font.display }}>{w.done ? '0:00' : mmss(w.left)}</T>
          <T size={14} tint={fg}>{`${mmss(Math.max(0, Math.ceil(total - elapsed)))} left in total`}</T>
        </View>
        {w.done ? (
          <View style={{ gap: 10 }}>
            <T size={18} weight="bold" style={{ textAlign: 'center' }}>{`${fin.rounds} rounds, about ${fin.minutes} min`}</T>
            <T size={13} tint={color.text2} style={{ textAlign: 'center' }}>How hard was it? 1 easy, 10 all out</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => (
                <Pressable key={v} accessibilityRole="button" accessibilityLabel={`Effort ${v}`} accessibilityState={{ selected: rpe === v }} onPress={() => setRpe(rpe === v ? null : v)} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: rpe === v ? color.yellow : color.surface }}>
                  <T size={15} weight="bold" tint={rpe === v ? color.ink : color.text}>{String(v)}</T>
                </Pressable>
              ))}
            </View>
            {saved ? <T size={14} tint={color.text2} style={{ textAlign: 'center' }}>{`Saved to your log. Load ${loadOf({ minutes: fin.minutes, rpe: rpe ?? undefined })}.`}</T> : <Button label="Save to my log" onPress={saveSession} />}
            <Button label={saved ? 'New timer' : 'Discard'} onPress={reset} bg={color.surface} fg={color.text} />
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <Button label={running ? 'Pause' : 'Resume'} onPress={running ? stop : go} />
            <Button label="End and reset" onPress={reset} bg={color.surface} fg={color.text} />
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <View style={{ paddingTop: topInset, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <T size={28} tint={color.text2}>‹</T>
        </Pressable>
        <T size={18} weight="bold" style={{ fontFamily: font.display }}>Round timer</T>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, gap: 10 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {PRESETS.map((p) => (
            <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={p.name} accessibilityState={{ selected: preset === p.id }} onPress={() => pick(p.id)} style={{ minHeight: 48, borderRadius: 24, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: preset === p.id ? color.yellow : color.surface }}>
              <T size={14} weight="bold" tint={preset === p.id ? color.ink : color.text}>{p.name}</T>
            </Pressable>
          ))}
        </View>
        <Step label="Round" value={mmss(setup.workSec)} unit="" onMinus={() => tweak('workSec', setup.workSec > 60 ? -15 : -5)} onPlus={() => tweak('workSec', setup.workSec >= 60 ? 15 : 5)} />
        <Step label="Rest" value={mmss(setup.restSec)} unit="" onMinus={() => tweak('restSec', -5)} onPlus={() => tweak('restSec', 5)} />
        <Step label="Rounds" value={String(setup.rounds)} unit="" onMinus={() => tweak('rounds', -1)} onPlus={() => tweak('rounds', 1)} />
        <T size={13} tint={color.text2}>{`Total ${mmss(total)} with a 10 second get-ready. The phone rings each bell even when it is locked.`}</T>
        <Button label="Start" onPress={go} />
      </ScrollView>
    </View>
  );
}
