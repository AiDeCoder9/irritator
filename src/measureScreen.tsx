import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { changeOf, lastOf, seriesOf, setValue, SITES, type Measures, type Site } from './measureCore';
import { loadMeasures, saveMeasures } from './measureStore';
import { TrendChart } from './progressChart';
import { ymd } from './progressCore';
import { color, font } from './theme';
import { Button, Card, LinkButton, T, Titled, topInset } from './ui';

export function useMeasures() {
  const [m, setM] = useState<Measures>(() => loadMeasures());
  const change = (fn: (x: Measures) => Measures) => {
    setM((cur) => {
      const next = fn(cur);
      saveMeasures(next);
      return next;
    });
  };
  return { m, change };
}
export type MeasureApi = ReturnType<typeof useMeasures>;

function Step({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const btn = (txt: string, d: number, a11y: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={() => onChange(Math.max(5, Math.min(250, Math.round((value + d) * 10) / 10)))} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 14, backgroundColor: color.surface2, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <Text style={{ fontFamily: font.bold, fontSize: 22, color: color.text }}>{txt}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {btn('−', -0.5, `Less ${label}`)}
      <View style={{ minWidth: 70, alignItems: 'center' }}>
        <T size={20} weight="bold">{`${value}`}</T>
        <T size={11} tint={color.text2}>cm</T>
      </View>
      {btn('+', 0.5, `More ${label}`)}
    </View>
  );
}

/** Waist, chest, hips, arm, thigh and neck over time. One entry per site per day. */
export function MeasureScreen({ api, onBack }: { api: MeasureApi; onBack: () => void }) {
  const today = ymd(Date.now());
  const [draft, setDraft] = useState<Partial<Record<Site, number>>>({});
  return (
    <View style={{ flex: 1, backgroundColor: color.black }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: topInset, paddingHorizontal: 20, paddingBottom: 40, gap: 16 }}>
        <View>
          <LinkButton label="‹ Progress" onPress={onBack} />
          <Titled art="chart">Body measurements</Titled>
        </View>
        <T size={14} tint={color.text2}>Measure the same spot, in the morning, tape snug but not tight. Log only the ones you want. They stay on this phone.</T>
        {SITES.map(([site, label, start]) => {
          const series = seriesOf(api.m, site);
          const last = lastOf(api.m, site);
          const change = changeOf(series);
          const value = draft[site] ?? last?.v ?? start;
          const savedToday = api.m.entries[today]?.[site] === value;
          return (
            <View key={site} style={{ gap: 12 }}>
              <Card pad={18} style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <T size={18} weight="bold">{label}</T>
                  <T size={13} tint={color.text2}>{last ? `${last.v} cm on ${last.date}` : 'Not logged yet'}</T>
                </View>
                {change != null ? <T size={14} weight="semibold" tint={color.yellow}>{`${change > 0 ? '+' : ''}${change} cm since ${series[0].date}`}</T> : null}
                <View style={{ alignItems: 'center' }}>
                  <Step value={value} label={label} onChange={(v) => setDraft((d) => ({ ...d, [site]: v }))} />
                </View>
                <Button label={savedToday ? 'Saved today' : 'Save today'} height={52} disabled={savedToday} onPress={() => api.change((x) => setValue(x, today, site, value))} />
                {api.m.entries[today]?.[site] != null ? <LinkButton label="Remove today's entry" onPress={() => api.change((x) => setValue(x, today, site, null))} /> : null}
              </Card>
              <TrendChart title={`${label} over time`} unit="cm" points={series.map((p) => ({ ...p, pr: false }))} signed={false} />
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}
