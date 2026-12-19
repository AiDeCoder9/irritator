// CrossFit-style: set up, log a WOD, see benchmarks and your history.
import { useState } from 'react';
import { Pressable, ScrollView, Switch, TextInput, View } from 'react-native';

import { loadOf } from './loadCore';
import { makePlan } from './plan';
import type { PlanApi } from './planScreens';
import { loadSport, saveSport } from './sport';
import { newProfile, setProfile } from './sportCore';
import { deleteEntry, loadSportLog, logEntry } from './sportLog';
import { newId, type WodEntry, type WodFormat, type WodMove } from './sportLogCore';
import { color, font } from './theme';
import { Button, T, topInset } from './ui';
import { generateWod } from './wodGenCore';
import { BENCHMARKS, benchmarkHistory, FORMAT_LABEL, KIT_LABEL, KITS, moveByName, movesText, parseMoves, parseScore, scoreText, wods, type Kit } from './wodCore';

const ymd = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const FORMATS: WodFormat[] = ['amrap', 'fortime', 'emom', 'intervals', 'strength', 'other'];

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
const Label = ({ children }: { children: string }) => <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9, marginTop: 6 }}>{children}</T>;
const field = { height: 52, borderRadius: 12, backgroundColor: color.surface, color: color.text, fontFamily: font.display, fontSize: 20, paddingHorizontal: 14 } as const;

export function CrossFitSetup({ api, onBack, onDone }: { api: PlanApi; onBack: () => void; onDone: () => void }) {
  const store = loadSport();
  const cur = store.profile?.sport === 'crossfit' ? store.profile : null;
  const [scale, setScale] = useState<'beginner' | 'intermediate' | 'rx'>(cur?.cf?.scale ?? 'beginner');
  const [kit, setKit] = useState<string[]>(cur?.cf?.kit ?? []);
  const [own, setOwn] = useState(cur?.cf?.ownProgramming ?? false);
  const input = api.saved?.input;
  const save = () => {
    if (!input) return;
    const base = cur ?? newProfile('crossfit', Date.now());
    saveSport(setProfile(store, { ...base, sport: 'crossfit', trackOnly: !own, cf: { scale, skills: base.cf?.skills ?? [], kit, ownProgramming: own } }));
    const nextInput = { ...input, sport: { id: 'crossfit' } };
    api.change((c) => (c ? { ...c, input: nextInput, plan: makePlan(nextInput, c.tune) } : c));
    onDone();
  };
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <Top onBack={onBack} title="CrossFit-style" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, gap: 10 }}>
        <T size={14} tint={color.text2}>Log your workouts of the day and track benchmarks. If a box programs for you, the app only tracks. It can also write simple workouts for you.</T>
        <Label>YOUR LEVEL</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {([['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['rx', 'Advanced']] as const).map(([id, l]) => <Pill key={id} label={l} on={scale === id} onPress={() => setScale(id)} />)}
        </View>
        <Label>EQUIPMENT YOU HAVE</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {KITS.map((k) => <Pill key={k} label={KIT_LABEL[k]} on={kit.includes(k)} onPress={() => setKit((x) => (x.includes(k) ? x.filter((y) => y !== k) : [...x, k]))} />)}
        </View>
        <View style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 }}>
          <View style={{ flex: 1 }}>
            <T size={15} weight="bold">Write workouts for me</T>
            <T size={13} tint={color.text2}>Off means a box or coach programs and the app only tracks.</T>
          </View>
          <Switch accessibilityLabel="Write workouts for me" value={own} onValueChange={setOwn} trackColor={{ true: color.yellow, false: color.line }} thumbColor={color.text} />
        </View>
        <Button label={cur ? 'Save' : 'Turn on CrossFit-style'} onPress={save} />
      </ScrollView>
    </View>
  );
}

export function LogWodScreen({ onBack, onSaved, prefill }: { onBack: () => void; onSaved: () => void; prefill?: { format: WodFormat; moves: WodMove[]; capMin?: number; benchmark?: string } | null }) {
  const [format, setFormat] = useState<WodFormat>(prefill?.format ?? 'amrap');
  const [movesIn, setMovesIn] = useState(prefill ? prefill.moves.map((m) => `${m.reps ?? ''} ${m.name}`.trim()).join('\n') : '');
  const [bench, setBench] = useState<string | undefined>(prefill?.benchmark);
  const [capMin, setCapMin] = useState<number | undefined>(prefill?.capMin);
  const [scoreIn, setScoreIn] = useState('');
  const [minutes, setMinutes] = useState(String(prefill?.capMin ?? 20));
  const [rx, setRx] = useState(true);
  const [rpe, setRpe] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const last = wods(loadSportLog().entries).slice(-1)[0];
  const hint = format === 'fortime' ? 'Time, like 12:30' : format === 'amrap' ? 'Rounds + reps, like 5+10' : format === 'strength' ? 'Heaviest kg' : 'Total reps';

  const applyBench = (name: string) => {
    const b = BENCHMARKS.find((x) => x.name === name)!;
    setBench(b.name); setFormat(b.format); setCapMin(b.capMin);
    setMovesIn(b.blurb);
    if (b.capMin) setMinutes(String(b.capMin));
  };
  const save = () => {
    const sc = parseScore(format, scoreIn);
    if (!sc) return setMsg(`Score not understood. ${hint}.`);
    const min = Number(minutes);
    if (!(min > 0 && min <= 300)) return setMsg('Add the minutes it took, like 12.');
    const now = Date.now();
    const b = bench ? BENCHMARKS.find((x) => x.name === bench) : undefined;
    const e: WodEntry = { id: newId(now), t: 'wod', date: ymd(now), at: now, minutes: Math.round(min), src: 'manual', format, moves: b && movesIn === b.blurb ? b.moves : parseMoves(movesIn), score: sc, rx, ...(capMin ? { capMin } : {}), ...(bench ? { benchmark: bench } : {}), ...(rpe ? { rpe } : {}) };
    logEntry(e);
    onSaved();
  };
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <Top onBack={onBack} title="Log a WOD" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, gap: 10 }} keyboardShouldPersistTaps="handled">
        <Label>BENCHMARK (OPTIONAL)</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {BENCHMARKS.map((b) => <Pill key={b.name} label={b.name} on={bench === b.name} onPress={() => applyBench(b.name)} />)}
        </View>
        {last ? <Button label="Same as my last one" bg={color.surface} fg={color.text} onPress={() => { setFormat(last.format); setMovesIn(last.moves.map((m) => `${m.reps ?? ''} ${m.name}`.trim()).join('\n')); setBench(last.benchmark); setCapMin(last.capMin); }} /> : null}
        <Label>FORMAT</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{FORMATS.map((f) => <Pill key={f} label={FORMAT_LABEL[f]} on={format === f} onPress={() => setFormat(f)} />)}</View>
        <Label>MOVEMENTS, ONE PER LINE</Label>
        <TextInput accessibilityLabel="Movements" value={movesIn} onChangeText={setMovesIn} multiline placeholder={'21 Thruster\n21 Pull-up'} placeholderTextColor={color.text2} maxLength={600} style={{ ...field, height: 120, fontSize: 16, textAlignVertical: 'top', paddingTop: 12 }} />
        <Label>SCORE</Label>
        <TextInput accessibilityLabel="Score" value={scoreIn} onChangeText={setScoreIn} placeholder={hint} placeholderTextColor={color.text2} maxLength={10} style={field} />
        <Label>MINUTES IT TOOK</Label>
        <TextInput accessibilityLabel="Minutes" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" maxLength={3} style={field} />
        <View style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}><T size={15} weight="bold">As written (Rx)</T><T size={13} tint={color.text2}>Off when you scaled the weight or movements</T></View>
          <Switch accessibilityLabel="As written" value={rx} onValueChange={setRx} trackColor={{ true: color.yellow, false: color.line }} thumbColor={color.text} />
        </View>
        <Label>HOW HARD? 1 EASY, 10 ALL OUT</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => (
            <Pressable key={v} accessibilityRole="button" accessibilityLabel={`Effort ${v}`} accessibilityState={{ selected: rpe === v }} onPress={() => setRpe(rpe === v ? null : v)} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: rpe === v ? color.yellow : color.surface }}>
              <T size={15} weight="bold" tint={rpe === v ? color.ink : color.text}>{String(v)}</T>
            </Pressable>
          ))}
        </View>
        {msg ? <T size={13} tint={color.yellow}>{msg}</T> : null}
        <Button label="Save WOD" onPress={save} />
      </ScrollView>
    </View>
  );
}

export function MyWodsScreen({ onBack, onLog, onToday }: { onBack: () => void; onLog: () => void; onToday?: () => void }) {
  const [log, setLog] = useState(() => loadSportLog());
  const es = wods(log.entries);
  const marks = BENCHMARKS.map((b) => ({ b, h: benchmarkHistory(es, b.name) })).filter((x) => x.h.entries.length);
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <Top onBack={onBack} title="My WODs" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, gap: 12 }}>
        {onToday ? <Button label="Today's workout" onPress={onToday} /> : null}
        <Button label="Log a WOD" onPress={onLog} bg={onToday ? color.surface : undefined} fg={onToday ? color.text : undefined} />
        {marks.length ? <Label>BENCHMARKS</Label> : null}
        {marks.map(({ b, h }) => (
          <View key={b.name} style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14 }}>
            <T size={16} weight="bold">{b.name}</T>
            <T size={13} tint={color.text2}>{b.blurb}</T>
            <T size={14} style={{ marginTop: 4 }}>{`Last ${scoreText(h.entries[0].score)}${h.entries[0].rx ? '' : ' (scaled)'}${h.best ? ` · Rx best ${scoreText(h.best.score)}` : ''}`}</T>
          </View>
        ))}
        <Label>RECENT</Label>
        {es.length === 0 ? <T size={14} tint={color.text2}>No WODs yet.</T> : null}
        {[...es].reverse().slice(0, 20).map((e) => (
          <View key={e.id} style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <T size={15} weight="bold">{`${e.benchmark ?? FORMAT_LABEL[e.format]} · ${scoreText(e.score)}${e.rx ? '' : ' (scaled)'}`}</T>
              <T size={13} tint={color.text2}>{`${e.date}${e.moves.length ? ` · ${movesText(e.moves).slice(0, 80)}` : ''} · load ${loadOf(e)}`}</T>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove the WOD on ${e.date}`} onPress={() => setLog(deleteEntry(e.id))} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
              <T size={13} tint={color.text2}>Remove</T>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

/** Today's workout, written by the app. Only for people who turned on "Write workouts for me". */
export function TodayWodScreen({ api, onBack, onLog }: { api: PlanApi; onBack: () => void; onLog: (w: { format: WodFormat; moves: WodMove[]; capMin?: number }) => void }) {
  const cf = loadSport().profile?.cf;
  const input = api.saved?.input;
  const now = Date.now();
  const w = generateWod({ date: ymd(now), scale: cf?.scale ?? 'beginner', kit: (cf?.kit ?? []) as Kit[], minor: !!input?.minor, heart: !!input?.heart, recent: wods(loadSportLog().entries).slice(-6) });
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <Top onBack={onBack} title="Today's workout" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, gap: 12 }}>
        <View style={{ backgroundColor: color.surface, borderRadius: 20, padding: 18, gap: 8 }}>
          <T size={26} weight="bold" tint={color.yellow} style={{ fontFamily: font.display }}>{w.title}</T>
          {w.moves.map((m) => <T key={m.name} size={18} weight="semibold">{`${m.reps} ${m.name}`}</T>)}
          <T size={13} tint={color.text2}>{w.note}</T>
        </View>
        <Label>MAKE IT EASIER</Label>
        {w.scaleTips.map((t) => <T key={t} size={14} tint={color.text2}>{`• ${t}`}</T>)}
        <T size={13} tint={color.text2}>Warm up for 5 minutes first. The same workout shows all day, a new one tomorrow.</T>
        <Button label="Log my result" onPress={() => onLog({ format: w.format, moves: w.moves, capMin: w.capMin })} />
      </ScrollView>
    </View>
  );
}
