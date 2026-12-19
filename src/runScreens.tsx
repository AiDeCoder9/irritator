// Running: your logged runs and the Log a run screen.
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { findRecentRun, minutesOf } from './health';
import { fmtPace, fmtTime, nextRunHint, paceOf, parseKm, parseTime, RUN_LABEL, runs, shoeKm, spikeCheck, weeklyKm } from './runCore';
import { deleteEntry, loadSportLog, logEntry } from './sportLog';
import { loadOf } from './loadCore';
import { newId, type RunEntry, type RunType } from './sportLogCore';
import { color, font } from './theme';
import { Button, T, topInset } from './ui';

const ymd = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const TYPES: RunType[] = ['easy', 'long', 'tempo', 'intervals', 'race', 'other'];

function Top({ onBack, title }: { onBack: () => void; title: string }) {
  return (
    <View style={{ paddingTop: topInset, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center' }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <T size={28} tint={color.text2}>‹</T>
      </Pressable>
      <T size={18} weight="bold" style={{ fontFamily: font.display }}>{title}</T>
    </View>
  );
}
function Pill({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={{ minHeight: 48, borderRadius: 24, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? color.yellow : color.surface }}>
      <T size={14} weight="bold" tint={on ? color.ink : color.text}>{label}</T>
    </Pressable>
  );
}
const field = { height: 52, borderRadius: 12, backgroundColor: color.surface, color: color.text, fontFamily: font.display, fontSize: 20, paddingHorizontal: 14 } as const;

/** Your logged runs: weekly distance, the next easy run, shoes, and a list you can remove from. */
export function MyRunsScreen({ onBack, onLog }: { onBack: () => void; onLog: () => void }) {
  const [log, setLog] = useState(() => loadSportLog());
  const now = Date.now();
  const rs = runs(log.entries) as RunEntry[];
  const weeks = weeklyKm(rs, ymd(now), 8);
  const max = Math.max(1, ...weeks.map((w) => w.km));
  const hint = nextRunHint(rs, now);
  const shoes = shoeKm(rs);
  const recent = [...rs].reverse().slice(0, 20);
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <Top onBack={onBack} title="My runs" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, gap: 12 }}>
        <Button label="Log a run" onPress={onLog} />
        <View style={{ backgroundColor: color.surface, borderRadius: 20, padding: 16, gap: 8 }}>
          <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9 }}>KM PER WEEK</T>
          <T size={32} weight="bold" tint={color.yellow} style={{ fontFamily: font.display }}>{`${weeks[7].km} km`}</T>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 80 }}>
            {weeks.map((w, k) => (
              <View key={w.week} accessibilityLabel={`Week of ${w.week}: ${w.km} km`} style={{ flex: 1, height: Math.max(4, (w.km / max) * 76), borderRadius: 6, backgroundColor: k === 7 ? color.yellow : color.surface2 }} />
            ))}
          </View>
          <T size={12} tint={color.text2}>The last 8 weeks. The bar on the right is this week.</T>
        </View>
        <View style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14 }}>
          <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9 }}>NEXT RUN</T>
          <T size={15} style={{ marginTop: 4 }}>{hint.text}</T>
        </View>
        {shoes.length ? (
          <View style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14, gap: 4 }}>
            <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9 }}>SHOES</T>
            {shoes.map((s) => <T key={s.shoe} size={15}>{`${s.shoe}: ${s.km} km`}</T>)}
          </View>
        ) : null}
        <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9, marginTop: 4 }}>RECENT RUNS</T>
        {recent.length === 0 ? <T size={14} tint={color.text2}>No runs logged yet. Log one, or bring one in from Health Connect.</T> : null}
        {recent.map((e) => (
          <View key={e.id} style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <T size={15} weight="bold">{`${e.km} km · ${fmtTime(e.sec)} · ${fmtPace(paceOf(e.km, e.sec))}/km`}</T>
              <T size={13} tint={color.text2}>{`${e.date} · ${RUN_LABEL[e.type]}${e.rpe ? ` · effort ${e.rpe}` : ''}${e.hr ? ` · ${Math.round(e.hr)} bpm` : ''} · load ${loadOf(e)}`}</T>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove the run on ${e.date}`} onPress={() => setLog(deleteEntry(e.id))} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
              <T size={13} tint={color.text2}>Remove</T>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

/** Log a run by hand, or fill it in from Health Connect. */
export function LogRunScreen({ onBack, onSaved }: { onBack: () => void; onSaved: () => void }) {
  const [type, setType] = useState<RunType>('easy');
  const [km, setKm] = useState('');
  const [time, setTime] = useState('');
  const [rpe, setRpe] = useState<number | null>(null);
  const [shoe, setShoe] = useState('');
  const [hr, setHr] = useState<number | undefined>();
  const [src, setSrc] = useState<'manual' | 'hc'>('manual');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const now = Date.now();
  const kmN = parseKm(km), sec = parseTime(time);
  const guard = kmN != null ? spikeCheck(kmN, runs(loadSportLog().entries) as RunEntry[], now) : null;

  const importRun = async () => {
    setBusy(true);
    setMsg('');
    const r = await findRecentRun(now);
    setBusy(false);
    if ('message' in r) return setMsg(r.message);
    const s = r.run;
    if (s.km != null && s.km > 0) setKm(String(Math.round(s.km * 100) / 100));
    setTime(fmtTime(minutesOf(s) * 60));
    if (s.avgHr) setHr(Math.round(s.avgHr));
    setSrc('hc');
    setMsg('Filled in from Health Connect. Check it, then save.');
  };
  const save = () => {
    if (kmN == null || sec == null) return setMsg('Add a distance and a time, like 5 and 31:20.');
    const e: RunEntry = { id: newId(now), t: 'run', date: ymd(now), at: now, minutes: Math.round(sec / 60), src, type, km: kmN, sec, ...(rpe ? { rpe } : {}), ...(hr ? { hr } : {}), ...(shoe.trim() ? { shoe: shoe.trim().slice(0, 40) } : {}) };
    logEntry(e);
    onSaved();
  };
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <Top onBack={onBack} title="Log a run" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, gap: 12 }} keyboardShouldPersistTaps="handled">
        <Button label={busy ? 'Looking…' : 'Bring in from Health Connect'} onPress={importRun} disabled={busy} bg={color.surface} fg={color.text} />
        {msg ? <T size={13} tint={color.text2}>{msg}</T> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {TYPES.map((t) => <Pill key={t} label={RUN_LABEL[t]} on={type === t} onPress={() => setType(t)} />)}
        </View>
        <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9 }}>DISTANCE, KM</T>
        <TextInput accessibilityLabel="Distance in kilometres" value={km} onChangeText={setKm} keyboardType="decimal-pad" placeholder="5.0" placeholderTextColor={color.text2} maxLength={6} style={field} />
        {guard && !guard.ok ? <T size={13} tint={color.yellow}>{`That is more than 10% longer than your longest run in the last 30 days. Going past ${guard.capKm} km in one go raises injury risk. Easier is fine.`}</T> : null}
        <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9 }}>TIME, MINUTES OR MM:SS</T>
        <TextInput accessibilityLabel="Time" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" placeholder="31:20" placeholderTextColor={color.text2} maxLength={8} style={field} />
        {kmN != null && sec != null ? <T size={14} tint={color.text2}>{`Pace ${fmtPace(paceOf(kmN, sec))} per km`}</T> : null}
        <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9 }}>HOW HARD? 1 EASY, 10 ALL OUT</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => (
            <Pressable key={v} accessibilityRole="button" accessibilityLabel={`Effort ${v}`} accessibilityState={{ selected: rpe === v }} onPress={() => setRpe(rpe === v ? null : v)} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: rpe === v ? color.yellow : color.surface }}>
              <T size={15} weight="bold" tint={rpe === v ? color.ink : color.text}>{String(v)}</T>
            </Pressable>
          ))}
        </View>
        <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9 }}>SHOES (OPTIONAL)</T>
        <TextInput accessibilityLabel="Shoes" value={shoe} onChangeText={setShoe} placeholder="Name" placeholderTextColor={color.text2} maxLength={40} style={{ ...field, fontSize: 16 }} />
        <Button label="Save run" onPress={save} />
      </ScrollView>
    </View>
  );
}
