import { useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';

import { EquipIcon } from './equipIcons';
import { isStretch, STRETCH_WHY } from './stretchTag';
import { equipmentFor, hasGuide, infoFor, MUSCLE_LABEL, muscleList, youtubeLink } from './exerciseInfo';
import { ExerciseClip, hasClip } from './exerciseClip';
import { Figure, MuscleMap } from './figure/Figure';
import { plateauHint } from './plateauCore';
import { ProgressChart } from './progressChart';
import { ymd } from './progressCore';
import { color, font } from './theme';
import { Button, Card, LinkButton, T, Titled, topInset } from './ui';
import { clearRecord, historyOf, prText, setRecord, setsText, suggestFor } from './workoutCore';
import type { WorkoutApi } from './workoutScreen';

type Tab = 'summary' | 'history' | 'how';
const TABS: [Tab, string][] = [['summary', 'Summary'], ['history', 'History'], ['how', 'How to']];

function Step({ label, value, step, unit, onChange }: { label: string; value: number; step: number; unit: string; onChange: (v: number) => void }) {
  const btn = (txt: string, d: number, a11y: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={() => onChange(Math.max(0, Math.round((value + d) * 100) / 100))} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 14, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <Text style={{ fontFamily: font.bold, fontSize: 22, color: color.text }}>{txt}</Text>
    </Pressable>
  );
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
      <T size={12} tint={color.text2}>{label}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {btn('−', -step, `Less ${label}`)}
        <View style={{ minWidth: 46, alignItems: 'center' }}>
          <T size={17} weight="bold">{`${value}`}</T>
          <T size={11} tint={color.text2}>{unit}</T>
        </View>
        {btn('+', step, `More ${label}`)}
      </View>
    </View>
  );
}

/** One exercise: how it looks, which muscles work, your record and history, how to do it and what goes wrong. */
export function ExerciseScreen({ name, api, onBack, backLabel, sex }: { name: string; api: WorkoutApi; onBack: () => void; backLabel: string; sex?: 'male' | 'female' | null }) {
  const [tab, setTab] = useState<Tab>('summary');
  const info = infoFor(name);
  const pr = api.w.prs[name];
  const next = suggestFor(api.w, name, "3 × 8–12");
  const hist = historyOf(api.w, name);
  const [kg, setKg] = useState(pr?.kg ?? 0);
  const [reps, setReps] = useState(pr?.reps ?? 8);
  const [confirm, setConfirm] = useState(false);
  const [saved, setSaved] = useState(false);

  const saveRecord = () => {
    api.change((x) => setRecord(x, name, kg, reps, ymd(Date.now())));
    setSaved(true);
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 32, gap: 16 }} keyboardShouldPersistTaps="handled">
        <View>
          <LinkButton label={`‹ ${backLabel}`} onPress={onBack} />
          <Titled size={28} art="gear">{name}</Titled>
        </View>

        <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: color.line }}>
          {TABS.map(([id, label]) => (
            <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: tab === id }} onPress={() => setTab(id)} style={{ flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderColor: tab === id ? color.yellow : 'transparent' }}>
              <Text style={{ fontFamily: font.semibold, fontSize: 15, color: tab === id ? color.yellow : color.text2 }}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {tab === 'summary' ? (
          <>
            {isStretch(name) ? (
              <Card pad={16} style={{ gap: 4, borderWidth: 1.5, borderColor: color.yellow }}>
                <T size={15} weight="bold" tint={color.yellow}>Stretch exercise</T>
                <T size={14} tint={color.text2}>{STRETCH_WHY}</T>
              </Card>
            ) : null}
            {hasClip(name) ? (
              <Card pad={10}>
                <ExerciseClip name={name} />
              </Card>
            ) : null}
            {info.figure ? (
              <Card pad={12} bg={color.surface}>
                <Figure id={info.figure} label={`${name} demonstration`} primary={info.primary} secondary={info.secondary} sex={sex} />
              </Card>
            ) : null}
            {info.primary.length ? (
              <Card pad={18} style={{ gap: 12 }}>
                <MuscleMap primary={info.primary} secondary={info.secondary} label={`Muscles worked: ${muscleList(info.primary)}`} />
                <View style={{ gap: 0 }}>
                  {[...info.primary.map((x) => [x, 'Main focus'] as const), ...info.secondary.map((x) => [x, 'Secondary focus'] as const)].map(([x, tag], i) => (
                    <View key={`${x}-${tag}`} accessible accessibilityLabel={`${MUSCLE_LABEL[x]}, ${tag}`} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: i ? 1 : 0, borderColor: color.line }}>
                      <T size={16} weight="semibold">{MUSCLE_LABEL[x]}</T>
                      <View style={{ paddingHorizontal: 12, height: 30, borderRadius: 15, justifyContent: 'center', backgroundColor: tag === 'Main focus' ? color.yellow : color.surface2 }}>
                        <T size={12} weight="bold" tint={tag === 'Main focus' ? color.ink : color.text2}>{tag}</T>
                      </View>
                    </View>
                  ))}
                </View>
              </Card>
            ) : null}

            {info.primary.length || info.figure ? (
              <Card pad={18} style={{ gap: 12 }}>
                <T size={13} weight="semibold" tint={color.text2}>You need</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                  {equipmentFor(name).map((q) => (
                    <View key={q} accessible accessibilityLabel={q} style={{ minWidth: 96, alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 18, backgroundColor: color.surface2 }}>
                      <EquipIcon name={q} />
                      <T size={13} weight="semibold" style={{ textAlign: 'center' }}>{q}</T>
                    </View>
                  ))}
                </View>
              </Card>
            ) : null}

            {next ? (
              <Card pad={18} style={{ gap: 6 }}>
                <T size={13} weight="semibold" tint={color.text2}>Next time</T>
                <T size={26} weight="bold" tint={color.yellow}>{`${Math.max(...next.kgs)} kg`}</T>
                <T size={14} tint={color.text2}>{next.why}</T>
              </Card>
            ) : null}

            <Card pad={18} style={{ gap: 12 }}>
              <T size={13} weight="semibold" tint={color.text2}>Personal record</T>
              <T size={26} weight="bold" tint={pr ? color.yellow : color.text2}>{pr ? prText(pr) : 'No record yet'}</T>
              {pr ? <T size={13} tint={color.text2}>{`Set on ${pr.date}`}</T> : null}
              <T size={14} tint={color.text2}>{pr ? 'Did better before the app? Enter it here.' : 'Already lifted this before? Enter your best here. Logging a workout also sets it.'}</T>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Step label="Weight" value={kg} step={2.5} unit="kg" onChange={(v) => { setKg(v); setSaved(false); }} />
                <Step label="Reps" value={reps} step={1} unit="reps" onChange={(v) => { setReps(Math.max(1, v)); setSaved(false); }} />
              </View>
              <Button label={saved ? 'Record saved' : 'Save record'} height={52} disabled={saved} onPress={saveRecord} />
              {pr ? (
                <LinkButton
                  label={confirm ? 'Tap again to remove the record' : 'Remove record'}
                  tint={confirm ? color.yellow : color.text2}
                  onPress={() => {
                    if (!confirm) return setConfirm(true);
                    api.change((x) => clearRecord(x, name));
                    setConfirm(false);
                    setKg(0);
                  }}
                />
              ) : null}
            </Card>
          </>
        ) : null}

        {tab === 'history' ? (
          hist.length ? (
            <>
            {plateauHint(hist) ? <Card pad={16} style={{ gap: 4, borderWidth: 1.5, borderColor: color.yellow }}><T size={15} weight="bold" tint={color.yellow}>{plateauHint(hist)!.headline}</T><T size={14} tint={color.text2}>{plateauHint(hist)!.tip}</T></Card> : null}
            <ProgressChart hist={hist} />
            <Card pad={18} style={{ gap: 0 }}>
              {hist.map((h, i) => (
                <View key={h.date} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: color.line }}>
                  <T size={15} tint={color.text2}>{h.date}</T>
                  <T size={15} weight="bold" style={{ flex: 1, textAlign: 'right' }}>{setsText(h.sets)}</T>
                </View>
              ))}
            </Card>
            </>
          ) : (
            <Card pad={20} style={{ gap: 6 }}>
              <T size={17} weight="semibold">Nothing logged yet</T>
              <T size={14} tint={color.text2}>Tick this exercise and log its sets in a workout. Every session shows up here.</T>
            </Card>
          )
        ) : null}

        {tab === 'how' ? (
          <>
            {hasGuide(name) ? (
              <>
                {info.generic ? <T size={14} tint={color.text2}>A general guide for this kind of exercise. Watch a video for the exact movement.</T> : null}
                <Card pad={18} style={{ gap: 12 }}>
                  <T size={13} weight="semibold" tint={color.text2}>How to do it</T>
                  {info.steps.map((s, i) => (
                    <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
                      <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: color.yellow, alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ fontFamily: font.bold, fontSize: 14, color: color.ink }}>{i + 1}</Text>
                      </View>
                      <T size={15} style={{ flex: 1 }}>{s}</T>
                    </View>
                  ))}
                </Card>
                <Card pad={18} style={{ gap: 14 }}>
                  <T size={13} weight="semibold" tint={color.text2}>Common mistakes</T>
                  {info.mistakes.map((x, i) => (
                    <View key={i} style={{ gap: 2, ...(i ? { borderTopWidth: 1, borderColor: color.line, paddingTop: 14 } : {}) }}>
                      <T size={15} weight="semibold">{x.wrong}</T>
                      <T size={14} tint={color.ok}>{`Fix: ${x.fix}`}</T>
                    </View>
                  ))}
                </Card>
              </>
            ) : (
              <Card pad={20} style={{ gap: 6 }}>
                <T size={17} weight="semibold">No guide for this one yet</T>
                <T size={14} tint={color.text2}>Watch a video below to check your form.</T>
              </Card>
            )}
            <T size={12} tint={color.text2}>General coaching tips, not medical advice. Stop if something hurts, and ask a trainer to check your form on heavy lifts.</T>
            <Button label="Watch how on YouTube" bg={color.surface2} fg={color.text} height={52} onPress={() => Linking.openURL(youtubeLink(name)).catch(() => {})} />
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}
