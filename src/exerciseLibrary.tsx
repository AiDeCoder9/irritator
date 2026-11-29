import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { infoFor } from './exerciseInfo';
import { libraryGroups, type LibGroup } from './planCore';
import { color, font } from './theme';
import { Card, LinkButton, T, Titled, topInset } from './ui';

const GROUP_LABEL: Record<LibGroup, string> = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', rearDelts: 'Rear shoulders', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms',
  quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves', abs: 'Abs', obliques: 'Obliques', lowerBack: 'Lower back', traps: 'Traps',
};

/** Every exercise the plan can use. Search, filter by muscle, open one to see how it is done. */
export function ExerciseLibraryScreen({ onBack, onOpen }: { onBack: () => void; onOpen: (name: string) => void }) {
  const all = useMemo(() => libraryGroups().map(([name, group]) => ({ name, group })), []);
  const [q, setQ] = useState('');
  const [g, setG] = useState<LibGroup | null>(null);
  const groups = useMemo(() => (Object.keys(GROUP_LABEL) as LibGroup[]).filter((k) => all.some((x) => x.group === k)), [all]);
  const text = q.trim().toLowerCase();
  const list = all.filter((x) => (!g || x.group === g) && (!text || x.name.toLowerCase().includes(text) || GROUP_LABEL[x.group].toLowerCase().includes(text)));

  const chip = (label: string, on: boolean, onPress: () => void) => (
    <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={({ pressed }) => ({ height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: on ? color.yellow : color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <Text style={{ fontFamily: font.bold, fontSize: 14, color: on ? color.ink : color.text }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 32, gap: 14 }} keyboardShouldPersistTaps="handled">
        <View>
          <LinkButton label="‹ Settings" onPress={onBack} />
          <Titled size={30} art="gear">Exercises</Titled>
        </View>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search exercises or muscles"
          placeholderTextColor={color.text2}
          accessibilityLabel="Search exercises"
          autoCorrect={false}
          style={{ minHeight: 52, borderRadius: 16, backgroundColor: color.surface2, color: color.text, fontFamily: font.body, fontSize: 16, paddingHorizontal: 16 }}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {chip('All', g === null, () => setG(null))}
          {groups.map((k) => chip(GROUP_LABEL[k], g === k, () => setG(g === k ? null : k)))}
        </View>
        <T size={13} tint={color.text2}>{`${list.length} ${list.length === 1 ? 'exercise' : 'exercises'}`}</T>
        {list.length ? (
          <Card pad={8}>
            {list.map((x, i) => {
              const animated = !!infoFor(x.name).figure;
              return (
                <Pressable key={x.name} accessibilityRole="button" accessibilityLabel={`${x.name}, ${GROUP_LABEL[x.group]}`} onPress={() => onOpen(x.name)} style={({ pressed }) => ({ minHeight: 60, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderColor: color.line, opacity: pressed ? 0.7 : 1 })}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T size={16} weight="semibold">{x.name}</T>
                    <T size={13} tint={color.text2}>{GROUP_LABEL[x.group]}</T>
                  </View>
                  {animated ? <T size={12} weight="semibold" tint={color.yellow}>Animated</T> : null}
                  <T size={18} tint={color.text2}>›</T>
                </Pressable>
              );
            })}
          </Card>
        ) : (
          <Card pad={20} style={{ gap: 6 }}>
            <T size={17} weight="semibold">No match</T>
            <T size={14} tint={color.text2}>Try a muscle name like chest or legs, or clear the filter.</T>
          </Card>
        )}
      </ScrollView>
    </View>
  );
}
