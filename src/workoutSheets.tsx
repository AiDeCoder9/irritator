// The sheets of the workout screen: replace, muscles of an exercise, exercise menu, workout menu, add exercise, rest time.
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { equipmentFor, infoFor, MUSCLE_LABEL } from './exerciseInfo';
import { alternativesFlagged, findExercises, isKnown } from './exercisePick';
import { MuscleMap } from './figure/Figure';
import { color, font } from './theme';
import { mmss } from './timerCore';
import { Button, LinkButton, T } from './ui';
import { Pill, Sheet } from './workoutParts';
import { lastNote, prText, type ExLog, type PR, type Workouts } from './workoutCore';
import type { Avoid, Equipment } from './planCore';
import type { ReactNode } from 'react';

const rowBase = { minHeight: 56, borderRadius: 14, paddingHorizontal: 16, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, backgroundColor: '#26262B' };

export function MenuRow({ label, note, onPress, tint = color.text, disabled }: { label: string; note?: string; onPress: () => void; tint?: string; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => ({ ...rowBase, opacity: disabled ? 0.45 : pressed ? 0.7 : 1 })}>
      <View style={{ flex: 1 }}>
        <T size={16} weight="semibold" tint={tint}>{label}</T>
        {note ? <T size={13} tint={color.text2}>{note}</T> : null}
      </View>
    </Pressable>
  );
}

/** Same muscle, with the ones your equipment or joints rule out greyed and explained. */
export function ReplaceSheet({ name, equipment, avoid, skip, onPick, onClose }: { name: string; equipment: Equipment; avoid: Avoid[]; skip: string[]; onPick: (n: string) => void; onClose: () => void }) {
  const alts = alternativesFlagged(name, equipment, avoid, skip, 12);
  const [showAll, setShowAll] = useState(false);
  return (
    <Sheet title={`Replace ${name}`} onClose={onClose}>
      <T size={14} tint={color.text2}>Same muscle. Only changes today's workout, not your plan.</T>
      {alts.filter((a) => a.ok || showAll).map((a) => (
        <Pressable key={a.name} accessibilityRole="button" accessibilityLabel={a.ok ? `Swap ${name} for ${a.name}` : `${a.name}. ${a.why}. Use anyway`} onPress={() => { onPick(a.name); onClose(); }} style={({ pressed }) => ({ ...rowBase, minHeight: 64, opacity: a.ok ? (pressed ? 0.7 : 1) : 0.6 })}>
          <View style={{ flex: 1 }}>
            <T size={16} weight="semibold">{a.name}</T>
            <T size={13} tint={color.text2}>{`${a.group} · ${equipmentFor(a.name).join(', ')}`}</T>
          </View>
          {a.ok ? <T size={14} weight="bold" tint={color.yellow}>Use</T> : <T size={12} weight="bold" tint="#F5A524" style={{ maxWidth: 90, textAlign: 'right' }}>{a.why}</T>}
        </Pressable>
      ))}
      {!alts.some((a) => a.ok) ? <T size={14} tint={color.text2}>No other exercise for this muscle fits your equipment and joints.</T> : null}
      {alts.some((a) => !a.ok) ? (
        <View style={{ borderRadius: 12, backgroundColor: '#201C05', borderWidth: 1, borderColor: '#5C4F00', padding: 12, gap: 4 }}>
          <T size={14} tint="#F3E7A0">Greyed rows are hidden by your joint and equipment settings.</T>
          <LinkButton label={showAll ? 'Hide them' : 'Show them anyway'} onPress={() => setShowAll(!showAll)} tint={color.yellow} />
        </View>
      ) : null}
    </Sheet>
  );
}

/** Muscles an exercise works, what you need, your record and the weight to try. */
export function ExerciseSheet({ name, pr, target, onGuide, onClose }: { name: string; pr?: PR; target?: ExLog['target']; onGuide?: () => void; onClose: () => void }) {
  const info = infoFor(name);
  const tags = [...info.primary.map((x) => [x, 'Main focus'] as const), ...info.secondary.map((x) => [x, 'Secondary focus'] as const)];
  return (
    <Sheet title={name} onClose={onClose}>
      {info.primary.length ? (
        <View style={{ backgroundColor: '#0F0F11', borderRadius: 16, padding: 12, gap: 8 }}>
          <MuscleMap primary={info.primary} secondary={info.secondary} label={`Muscles worked: ${info.primary.map((x) => MUSCLE_LABEL[x]).join(', ')}`} />
          {tags.map(([x, tag]) => (
            <View key={`${x}-${tag}`} accessible accessibilityLabel={`${MUSCLE_LABEL[x]}, ${tag}`} style={{ minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: tag === 'Main focus' ? '#FF4D4D' : '#F5A524' }} />
              <T size={15} weight="semibold" style={{ flex: 1 }}>{MUSCLE_LABEL[x]}</T>
              <T size={12} weight="bold" tint={color.text2}>{tag}</T>
            </View>
          ))}
        </View>
      ) : <T size={14} tint={color.text2}>We do not have a muscle map for this exercise yet.</T>}
      <View style={{ gap: 6 }}>
        <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.8 }}>YOU NEED</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {equipmentFor(name).map((x) => (
            <View key={x} style={{ minHeight: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1.5, borderColor: '#5A5A62', justifyContent: 'center' }}><T size={14} weight="semibold">{x}</T></View>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1, borderWidth: 1.5, borderColor: '#444', borderRadius: 12, padding: 12 }}>
          <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.8 }}>PERSONAL RECORD</T>
          <T size={18} weight="bold" style={{ fontFamily: font.display }}>{pr ? prText(pr) : 'None yet'}</T>
        </View>
        {target ? (
          <View style={{ flex: 1, borderWidth: 1.5, borderColor: color.yellow, borderRadius: 12, padding: 12 }}>
            <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.8 }}>NEXT TIME TRY</T>
            <T size={18} weight="bold" style={{ fontFamily: font.display }}>{`${Math.max(...target.kgs)} kg`}</T>
          </View>
        ) : null}
      </View>
      {onGuide ? <Button label="Steps, mistakes and history" height={52} bg="#26262B" fg={color.text} onPress={() => { onClose(); onGuide(); }} /> : null}
    </Sheet>
  );
}

/** The three-dot menu of one exercise. */
export function ExerciseMenu({ e, w, date, planned, hasNext, linked, onWarmup, onReplace, onGuide, onNote, onAddSet, onRemoveSet, onDropSet, onSuperset, onUnlink, onRemove, onClose }: {
  e: ExLog; w: Workouts; date: string; planned: boolean; hasNext: boolean; linked: boolean; onWarmup?: () => void;
  onReplace?: () => void; onGuide?: () => void; onNote: (t: string) => void; onAddSet: () => void; onRemoveSet: () => void; onDropSet: () => void; onSuperset: () => void; onUnlink: () => void; onRemove?: () => void; onClose: () => void;
}) {
  const prev = lastNote(w, e.name, date);
  const act = (f?: () => void) => () => { onClose(); f?.(); };
  return (
    <Sheet title={e.name} onClose={onClose}>
      {onReplace ? <MenuRow label="Replace exercise" note="Pick another for the same muscle" onPress={act(onReplace)} /> : null}
      {onGuide ? <MenuRow label="How to do it" note="Steps, common mistakes and your history" onPress={act(onGuide)} /> : null}
      {onWarmup ? <MenuRow label="Add warm-up sets" note="A short ramp up to your working weight. Not counted for records" onPress={act(onWarmup)} /> : null}
      <MenuRow label="Add a set" onPress={act(onAddSet)} />
      <MenuRow label="Add a drop set" note="Lighter weight straight after your last set. Not counted for records" onPress={act(onDropSet)} />
      {e.sets.length > 1 ? <MenuRow label="Remove last set" onPress={act(onRemoveSet)} /> : null}
      {linked ? <MenuRow label="Unlink superset" note="Do the moves one after the other again" onPress={act(onUnlink)} /> : hasNext ? <MenuRow label="Superset with the next exercise" note="Alternate them, round by round" onPress={act(onSuperset)} /> : <MenuRow label="Superset with the next exercise" note="Needs another exercise after this one" onPress={() => {}} disabled />}
      {!planned && onRemove ? <MenuRow label="Remove exercise" tint="#FF8A80" onPress={act(onRemove)} /> : null}
      <View style={{ gap: 6 }}>
        <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.8 }}>NOTE</T>
        <TextInput
          defaultValue={e.note ?? ''}
          onChangeText={onNote}
          placeholder="Like seat 4 or felt easy"
          placeholderTextColor={color.text2}
          accessibilityLabel={`Note for ${e.name}`}
          multiline
          style={{ minHeight: 56, borderRadius: 14, backgroundColor: '#26262B', color: color.text, fontFamily: font.body, fontSize: 15, paddingHorizontal: 14, paddingVertical: 10 }}
        />
        {!e.note && prev ? <T size={13} tint={color.text2}>{`Last time: ${prev}`}</T> : null}
      </View>
    </Sheet>
  );
}

/** Search our list, then add an extra exercise. */
export function AddSheet({ mine, skip, onAdd, onClose }: { mine: string[]; skip: string[]; onAdd: (n: string) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const text = q.trim();
  const picks = text ? findExercises(text, mine, skip) : [];
  const add = (n: string) => { onAdd(n); onClose(); };
  return (
    <Sheet title="Add an exercise" onClose={onClose}>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Search, like curl or chest"
        placeholderTextColor={color.text2}
        accessibilityLabel="Search for an exercise"
        autoCorrect={false}
        autoFocus
        returnKeyType="search"
        style={{ minHeight: 52, borderRadius: 16, backgroundColor: '#26262B', color: color.text, fontFamily: font.body, fontSize: 16, paddingHorizontal: 16 }}
      />
      {picks.map((p) => (
        <Pressable key={p.name} accessibilityRole="button" accessibilityLabel={`Add ${p.name}`} onPress={() => add(p.name)} style={({ pressed }) => ({ ...rowBase, opacity: pressed ? 0.7 : 1 })}>
          <View style={{ flex: 1 }}>
            <T size={16} weight="semibold">{p.name}</T>
            <T size={13} tint={color.text2}>{p.group}</T>
          </View>
          <T size={14} weight="bold" tint={color.yellow}>Add</T>
        </Pressable>
      ))}
      {text && !picks.length ? (
        <>
          <T size={14} tint={color.text2}>{isKnown(text, mine) ? "That one is already in today's workout." : 'Nothing in our list matches. You can add it yourself.'}</T>
          {!isKnown(text, mine) ? <Button label={`Add "${text}" as a new exercise`} height={52} bg="#26262B" fg={color.text} onPress={() => add(text)} /> : null}
        </>
      ) : null}
    </Sheet>
  );
}

/** Rest time for this exercise from now on, or no rest at all. Also one default for every exercise. */
export function RestSheet({ name, current, defaultSec, onPick, onDefault, onClose }: { name: string; current: number; defaultSec?: number | null; onPick: (sec: number) => void; onDefault?: (sec: number | null) => void; onClose: () => void }) {
  return (
    <Sheet title="Rest time" onClose={onClose}>
      <T size={14} tint={color.text2}>{`After each set of ${name}, from now on.`}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {[60, 90, 120, 180].map((sec) => <Pill key={sec} label={mmss(sec)} on={current === sec} onPress={() => { onPick(sec); onClose(); }} a11y={`Rest ${mmss(sec)} after each set of ${name}`} />)}
        <Pill label="No rest" on={current === 0} onPress={() => { onPick(0); onClose(); }} />
      </View>
      {onDefault ? (
        <>
          <T size={12} weight="bold" tint={color.text2} style={{ letterSpacing: 0.8, paddingTop: 6 }}>FOR EVERY EXERCISE</T>
          <T size={13} tint={color.text2}>Used where you have not picked a time. Automatic gives heavy lifts longer and light ones shorter.</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Pill label="Automatic" on={defaultSec == null} onPress={() => { onDefault(null); onClose(); }} />
            {[60, 90, 120, 180].map((sec) => <Pill key={sec} label={mmss(sec)} on={defaultSec === sec} onPress={() => { onDefault(sec); onClose(); }} a11y={`Default rest ${mmss(sec)} for every exercise`} />)}
          </View>
        </>
      ) : null}
    </Sheet>
  );
}

export function Group({ children }: { children: ReactNode }) {
  return <View style={{ gap: 8 }}>{children}</View>;
}
