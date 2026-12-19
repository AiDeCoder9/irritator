// Combat sports: set up, log a session (with the head question), see your mat time, belts and the head guard.
import { useState } from 'react';
import { Pressable, ScrollView, Switch, TextInput, View } from 'react-native';

import { askHeadQuestion, combats, HEAD_NOTICE, HEAD_QUESTION, liftDays, TYPE_LABEL, WEEKDAY, weeklyMat } from './combatCore';
import { loadOf, loadTrend } from './loadCore';
import { makePlan } from './plan';
import type { PlanApi } from './planScreens';
import { loadSport, saveSport } from './sport';
import { clearHead, COMBAT_STYLES, flagHead, headFlagged, newProfile, setProfile, type CombatStyle } from './sportCore';
import { deleteEntry, loadSportLog, logEntry } from './sportLog';
import { newId, type CombatEntry } from './sportLogCore';
import { color, font } from './theme';
import { Button, T, topInset } from './ui';

const ymd = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const STYLE_LABEL: Record<CombatStyle, string> = { boxing: 'Boxing', kickboxing: 'Kickboxing', muaythai: 'Muay Thai', bjj: 'BJJ', mma: 'MMA', wrestling: 'Wrestling', judo: 'Judo', karate: 'Karate', other: 'Other' };
const TYPES = Object.keys(TYPE_LABEL) as CombatEntry['type'][];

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

/** Style, class days, how hard the sparring is, and whether to add lifting days. Sessions are yours: the app logs and guards. */
export function CombatSetup({ api, onBack, onDone }: { api: PlanApi; onBack: () => void; onDone: () => void }) {
  const store = loadSport();
  const cur = store.profile?.sport === 'combat' ? store.profile : null;
  const [style, setStyle] = useState<CombatStyle>(cur?.combat?.style ?? 'boxing');
  const [days, setDays] = useState<number[]>(cur?.combat?.classDays ?? []);
  const [spar, setSpar] = useState<'none' | 'light' | 'hard'>(cur?.combat?.sparring ?? 'none');
  const [lift, setLift] = useState(cur?.alsoLift ?? false);
  const input = api.saved?.input;
  const toggle = (d: number) => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d].sort()));
  const good = liftDays(days, spar);

  const save = () => {
    if (!input) return;
    const base = cur ?? newProfile('combat', Date.now());
    saveSport(setProfile(store, { ...base, sport: 'combat', trackOnly: true, alsoLift: lift, combat: { style, classDays: days, sparring: spar, belts: base.combat?.belts ?? [] } }));
    const nextInput = { ...input, sport: { id: 'combat' } };
    api.change((c) => (c ? { ...c, input: nextInput, plan: makePlan(nextInput, c.tune) } : c));
    onDone();
  };
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <Top onBack={onBack} title="Combat sports" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, gap: 10 }}>
        <T size={14} tint={color.text2}>Your coach or class sets the sessions. The app logs them, counts mat time and rounds, and watches for head symptoms.</T>
        <Label>WHAT DO YOU TRAIN?</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{COMBAT_STYLES.map((s) => <Pill key={s} label={STYLE_LABEL[s]} on={style === s} onPress={() => setStyle(s)} />)}</View>
        <Label>CLASS DAYS</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{WEEKDAY.map((n, d) => <Pill key={n} label={n} on={days.includes(d)} onPress={() => toggle(d)} />)}</View>
        <Label>SPARRING</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(['none', 'light', 'hard'] as const).map((s) => <Pill key={s} label={s === 'none' ? 'None' : s === 'light' ? 'Light' : 'Hard'} on={spar === s} onPress={() => setSpar(s)} />)}
        </View>
        <View style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 }}>
          <View style={{ flex: 1 }}>
            <T size={15} weight="bold">Also lift</T>
            <T size={13} tint={color.text2}>{spar === 'hard' && days.length ? `Best days: ${good.map((d) => WEEKDAY[d]).join(', ')}. Never right before hard sparring.` : 'Strength days in your plan, kept short.'}</T>
          </View>
          <Switch accessibilityLabel="Also lift" value={lift} onValueChange={setLift} trackColor={{ true: color.yellow, false: color.line }} thumbColor={color.text} />
        </View>
        <Button label={cur ? 'Save' : 'Turn on combat sports'} onPress={save} />
      </ScrollView>
    </View>
  );
}

/** Log a class or round session. After sparring or hard work it asks the head question. */
export function LogCombatScreen({ onBack, onSaved }: { onBack: () => void; onSaved: () => void }) {
  const [type, setType] = useState<CombatEntry['type']>('class');
  const [minutes, setMinutes] = useState('60');
  const [rounds, setRounds] = useState('');
  const [hard, setHard] = useState(false);
  const [rpe, setRpe] = useState<number | null>(null);
  const [tags, setTags] = useState('');
  const [head, setHead] = useState<boolean | null>(null);
  const [msg, setMsg] = useState('');
  const flagged = headFlagged(loadSport());
  const needHead = askHeadQuestion({ type, hard });

  const save = () => {
    const min = Number(minutes);
    if (!(min > 0 && min <= 600)) return setMsg('Add the minutes, like 60.');
    if (needHead && head == null) return setMsg('Answer the head question first.');
    const now = Date.now();
    const r = Number(rounds);
    const e: CombatEntry = { id: newId(now), t: 'combat', date: ymd(now), at: now, minutes: Math.round(min), src: 'manual', type, ...(r > 0 && r <= 100 ? { rounds: Math.round(r) } : {}), ...(hard && !flagged ? { hard: true } : {}), ...(rpe ? { rpe } : {}), ...(head ? { headSymptoms: true } : {}), ...(tags.trim() ? { tags: tags.split(',').map((t) => t.trim().slice(0, 30)).filter(Boolean).slice(0, 10) } : {}) };
    logEntry(e);
    if (head) saveSport(flagHead(loadSport(), now));
    onSaved();
  };
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <Top onBack={onBack} title="Log a session" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, gap: 10 }} keyboardShouldPersistTaps="handled">
        {flagged ? <T size={13} tint={color.yellow}>{HEAD_NOTICE}</T> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{TYPES.map((t) => <Pill key={t} label={TYPE_LABEL[t]} on={type === t} onPress={() => setType(t)} />)}</View>
        <Label>MINUTES</Label>
        <TextInput accessibilityLabel="Minutes" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" maxLength={3} style={field} />
        <Label>ROUNDS (OPTIONAL)</Label>
        <TextInput accessibilityLabel="Rounds" value={rounds} onChangeText={setRounds} keyboardType="number-pad" maxLength={3} placeholder="0" placeholderTextColor={color.text2} style={field} />
        {!flagged ? (
          <View style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}><T size={15} weight="bold">Hard session</T><T size={13} tint={color.text2}>Full-contact or hard sparring</T></View>
            <Switch accessibilityLabel="Hard session" value={hard} onValueChange={setHard} trackColor={{ true: color.yellow, false: color.line }} thumbColor={color.text} />
          </View>
        ) : null}
        <Label>HOW HARD? 1 EASY, 10 ALL OUT</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => (
            <Pressable key={v} accessibilityRole="button" accessibilityLabel={`Effort ${v}`} accessibilityState={{ selected: rpe === v }} onPress={() => setRpe(rpe === v ? null : v)} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: rpe === v ? color.yellow : color.surface }}>
              <T size={15} weight="bold" tint={rpe === v ? color.ink : color.text}>{String(v)}</T>
            </Pressable>
          ))}
        </View>
        <Label>WHAT YOU WORKED ON (OPTIONAL, COMMA SEPARATED)</Label>
        <TextInput accessibilityLabel="Technique tags" value={tags} onChangeText={setTags} placeholder="jab, guard pass" placeholderTextColor={color.text2} maxLength={120} style={{ ...field, fontSize: 16 }} />
        {needHead ? (
          <View style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14, gap: 10 }}>
            <T size={15} weight="bold">{HEAD_QUESTION}</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pill label="No" on={head === false} onPress={() => setHead(false)} />
              <Pill label="Yes" on={head === true} onPress={() => setHead(true)} />
            </View>
          </View>
        ) : null}
        {msg ? <T size={13} tint={color.yellow}>{msg}</T> : null}
        <Button label="Save session" onPress={save} />
      </ScrollView>
    </View>
  );
}

/** Mat time, rounds, hard rounds, load, belts and the head guard. */
export function MyCombatScreen({ onBack, onLog, onTimer }: { onBack: () => void; onLog: () => void; onTimer: () => void }) {
  const [store, setStore] = useState(() => loadSport());
  const [log, setLog] = useState(() => loadSportLog());
  const [rank, setRank] = useState('');
  const now = Date.now();
  const es = combats(log.entries);
  const weeks = weeklyMat(es, ymd(now), 8);
  const max = Math.max(1, ...weeks.map((w) => w.hours));
  const cur = weeks[7];
  const trend = loadTrend(log.entries, ymd(now));
  const flagged = headFlagged(store);
  const belts = store.profile?.combat?.belts ?? [];
  const addBelt = () => {
    const p = store.profile;
    if (!p?.combat || !rank.trim()) return;
    const next = setProfile(store, { ...p, combat: { ...p.combat, belts: [...p.combat.belts, { date: ymd(now), rank: rank.trim().slice(0, 40) }].slice(-30) } });
    saveSport(next); setStore(next); setRank('');
  };
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <Top onBack={onBack} title="My training" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40, gap: 12 }} keyboardShouldPersistTaps="handled">
        {flagged ? (
          <View style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14, gap: 10, borderWidth: 2, borderColor: color.yellow }}>
            <T size={14}>{HEAD_NOTICE}</T>
            <Button label="A doctor cleared me" onPress={() => { const n = clearHead(store, Date.now()); saveSport(n); setStore(n); }} bg={color.surface2} fg={color.text} />
          </View>
        ) : null}
        <Button label="Log a session" onPress={onLog} />
        <Button label="Round timer" onPress={onTimer} bg={color.surface} fg={color.text} />
        <View style={{ backgroundColor: color.surface, borderRadius: 20, padding: 16, gap: 8 }}>
          <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9 }}>MAT HOURS PER WEEK</T>
          <T size={32} weight="bold" tint={color.yellow} style={{ fontFamily: font.display }}>{`${cur.hours} h`}</T>
          <T size={13} tint={color.text2}>{`${cur.rounds} rounds, ${cur.hardRounds} hard, this week`}</T>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 80 }}>
            {weeks.map((w, k) => <View key={w.week} accessibilityLabel={`Week of ${w.week}: ${w.hours} hours`} style={{ flex: 1, height: Math.max(4, (w.hours / max) * 76), borderRadius: 6, backgroundColor: k === 7 ? color.yellow : color.surface2 }} />)}
          </View>
        </View>
        <View style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14 }}>
          <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9 }}>LOAD (MINUTES × EFFORT)</T>
          <T size={15} style={{ marginTop: 4 }}>{`This week ${trend.thisWeek}. Average of the 4 weeks before: ${trend.avg4}.${trend.change != null ? ` ${trend.change >= 0 ? '+' : ''}${trend.change}%.` : ''}`}</T>
        </View>
        <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9 }}>BELTS AND GRADINGS</T>
        {belts.map((b) => <T key={`${b.date}-${b.rank}`} size={15}>{`${b.date} · ${b.rank}`}</T>)}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput accessibilityLabel="New belt or grading" value={rank} onChangeText={setRank} placeholder="Blue belt" placeholderTextColor={color.text2} maxLength={40} style={{ ...field, flex: 1, fontSize: 16 }} />
          <View style={{ width: 90 }}><Button label="Add" height={52} onPress={addBelt} /></View>
        </View>
        <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.9, marginTop: 4 }}>RECENT SESSIONS</T>
        {es.length === 0 ? <T size={14} tint={color.text2}>No sessions yet.</T> : null}
        {[...es].reverse().slice(0, 20).map((e) => (
          <View key={e.id} style={{ backgroundColor: color.surface, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <T size={15} weight="bold">{`${TYPE_LABEL[e.type]} · ${e.minutes} min${e.rounds ? ` · ${e.rounds} rounds` : ''}`}</T>
              <T size={13} tint={color.text2}>{`${e.date}${e.hard ? ' · hard' : ''}${e.rpe ? ` · effort ${e.rpe}` : ''} · load ${loadOf(e)}`}</T>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove the session on ${e.date}`} onPress={() => setLog(deleteEntry(e.id))} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
              <T size={13} tint={color.text2}>Remove</T>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
