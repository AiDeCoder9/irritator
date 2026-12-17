import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { prWall } from './prCore';
import { recordsData } from './recordsCardCore';
import { ShareScreen } from './shareCard';
import { color } from './theme';
import { Card, LinkButton, T, topInset, Titled } from './ui';
import { prText, type PR } from './workoutCore';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (d: string) => { const m = d.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${Number(m[3])} ${MON[Number(m[2]) - 1]}` : d; };

/** Every lift record in one place. Tap a lift to see its history. */
export function PRWallScreen({ prs, now, onBack, onExercise }: { prs: Record<string, PR>; now: number; onBack: () => void; onExercise: (name: string) => void }) {
  const wall = prWall(prs, now);
  // null: closed. A name: that lift's card first. '': the whole wall.
  const [sharing, setSharing] = useState<string | null>(null);
  const records = useMemo(() => (sharing == null ? null : recordsData(prs, now, sharing || null)), [sharing, prs, now]);
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 32, gap: 16 }}>
        <View>
          <LinkButton label="‹ Progress" onPress={onBack} />
          <Titled size={34} art="chart">Lift records</Titled>
        </View>
        {wall.total ? <LinkButton label="Share my records" tint={color.yellow} onPress={() => setSharing('')} /> : null}
        {wall.total ? (
          <Card pad={18} style={{ gap: 2 }}>
            <T size={32} weight="bold" tint={color.yellow}>{String(wall.total)}</T>
            <T size={14} tint={color.text2}>{wall.fresh ? `${wall.fresh} set in the last 2 weeks. Keep going.` : 'Beat one this week and it lights up here.'}</T>
          </Card>
        ) : (
          <Card pad={18} style={{ gap: 6 }}>
            <T size={17} weight="bold">No records yet</T>
            <T size={14} tint={color.text2}>Finish a workout with weights and your best lifts show up here. You can also import old workouts in Backup and restore.</T>
          </Card>
        )}
        {wall.groups.map((g) => (
          <View key={g.key} style={{ gap: 8 }}>
            <T size={13} weight="bold" tint={color.text2} style={{ letterSpacing: 0.8 }}>{g.label.toUpperCase()}</T>
            <Card pad={0} style={{ overflow: 'hidden' }}>
              {g.items.map((it, i) => (
                <Pressable key={it.name} accessibilityRole="button" accessibilityLabel={`${it.name}, record ${prText(it)}, ${short(it.date)}. Open history`} onPress={() => onExercise(it.name)} style={({ pressed }) => ({ minHeight: 64, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderColor: color.line, opacity: pressed ? 0.7 : 1 })}>
                  <View style={{ flex: 1 }}>
                    <T size={16} weight="semibold">{it.name}</T>
                    <T size={12} tint={color.text2}>{`${short(it.date)}${it.est1rm ? ` · about ${it.est1rm} kg for one rep` : ''}`}</T>
                  </View>
                  {it.fresh ? <View style={{ backgroundColor: color.yellow, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}><T size={11} weight="bold" tint={color.ink}>NEW</T></View> : null}
                  <T size={16} weight="bold" tint={color.yellow}>{prText(it)}</T>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Share ${it.name} record`} hitSlop={4} onPress={() => setSharing(it.name)} style={({ pressed }) => ({ width: 40, height: 44, marginRight: -8, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
                    <T size={20} weight="bold" tint={color.text2}>↗</T>
                  </Pressable>
                </Pressable>
              ))}
            </Card>
          </View>
        ))}
      </ScrollView>
      {records ? <ShareScreen records={records} onClose={() => setSharing(null)} /> : null}
    </View>
  );
}
