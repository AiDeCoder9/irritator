// The four records share card styles. Each one is drawn on the same 390 x 693 grid as the workout styles.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';

import { RECORD_TEMPLATES, type BigThree, type RecordLift, type RecordsData } from './recordsCardCore';
import { abs, Brand, DK, SH, Tx } from './shareArt';
import { kgText, type Palette, type Show } from './shareCardCore';
import { font } from './theme';

export type RecordsArtProps = { r: RecordsData; show: Show; c: Palette };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const estLine = (l: RecordLift) => (l.est1rm ? `about ${l.est1rm} kg for one rep` : null);
const Rule = ({ c }: { c: Palette }) => <View style={{ height: 1, backgroundColor: c.ink, opacity: 0.22 }} />;

function R1({ r, show, c }: RecordsArtProps) {
  return (
    <View style={abs({ left: 28, right: 28, top: 130, gap: 14 })}>
      <View>
        <Brand col={c.accent} />
        <Tx size={42} col={c.ink} kind="disp" fit style={SH}>My lift records</Tx>
        {show.date ? <Tx size={15} col={c.ink} style={{ opacity: 0.85 }}>{r.dateLong}</Tx> : null}
      </View>
      <View style={{ gap: 10 }}>
        {r.top.map((l) => (
          <View key={l.name} style={{ gap: 8 }}>
            <Rule c={c} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Tx size={18} col={c.ink} kind="semi" fit style={SH}>{l.name}</Tx>
                {show.kg && estLine(l) ? <Tx size={11} col={c.ink} style={{ opacity: 0.8 }}>{estLine(l)}</Tx> : null}
              </View>
              <Tx size={24} col={l.fresh ? c.accent : c.ink} kind="disp" style={SH}>{l.value}</Tx>
            </View>
          </View>
        ))}
        <Rule c={c} />
      </View>
      <Tx size={13} col={c.ink} kind="semi" style={{ opacity: 0.9 }}>
        {`${plural(r.total, 'record', 'records')}${r.fresh ? ` · ${r.fresh} new in the last 2 weeks` : ''}`}
      </Tx>
    </View>
  );
}

function R2({ r, show, c }: RecordsArtProps) {
  const l = r.hero;
  if (!l) return null;
  return (
    <View style={abs({ left: 0, right: 0, top: 190, alignItems: 'center', gap: 8 })}>
      <Svg width={104} height={104} viewBox="0 0 104 104">
        <Circle cx={52} cy={52} r={34} fill={c.accent} />
        <SvgText x={52} y={61} textAnchor="middle" fontFamily={font.display} fontSize={24} fill={DK}>PR</SvgText>
        <G stroke={c.accent} strokeWidth={3} strokeLinecap="round">
          <Path d="M10 52h10M84 52h10M20 22l8 6M84 22l-8 6M20 82l8-6M84 82l-8-6" />
        </G>
      </Svg>
      <Tx size={14} col={c.ink} kind="semi" style={{ letterSpacing: 1, marginTop: 6 }}>PERSONAL RECORD</Tx>
      <Tx size={28} col={c.ink} kind="disp" fit style={[SH, { width: 330, textAlign: 'center' }]}>{l.name}</Tx>
      <Tx size={50} col={c.ink} kind="disp" fit style={[SH, { width: 340, textAlign: 'center' }]}>{l.value}</Tx>
      {show.kg && estLine(l) ? <Tx size={15} col={c.ink} kind="semi" style={{ opacity: 0.9 }}>{estLine(l)}</Tx> : null}
      {show.date ? <Tx size={14} col={c.ink} style={{ opacity: 0.85 }}>{l.dateShort}</Tx> : null}
      <Brand col={c.accent} />
    </View>
  );
}

const BigRow = ({ b, c }: { b: BigThree; c: Palette }) => (
  <View style={{ gap: 4 }}>
    <Rule c={c} />
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
      <Tx size={15} col={c.ink} kind="semi" style={{ letterSpacing: 1.2, textTransform: 'uppercase', opacity: 0.9 }}>{b.label}</Tx>
      <Tx size={40} col={c.ink} kind="disp" style={SH}>{b.kg != null ? `${kgText(b.kg)} kg` : '–'}</Tx>
    </View>
  </View>
);
function R3({ r, show, c }: RecordsArtProps) {
  return (
    <View style={abs({ left: 28, right: 28, top: 170, gap: 18 })}>
      <View>
        <Brand col={c.accent} />
        <Tx size={38} col={c.ink} kind="disp" fit style={SH}>Big three</Tx>
        {show.date ? <Tx size={15} col={c.ink} style={{ opacity: 0.85 }}>{r.dateLong}</Tx> : null}
      </View>
      <View style={{ gap: 14 }}>{r.bigThree.map((b) => <BigRow key={b.label} b={b} c={c} />)}<Rule c={c} /></View>
      <View>
        <Tx size={12} col={c.ink} kind="semi" style={{ letterSpacing: 1.2, opacity: 0.85 }}>TOTAL</Tx>
        <Tx size={64} col={c.accent} kind="disp" fit style={SH}>{`${kgText(r.bigTotal ?? 0)} kg`}</Tx>
      </View>
    </View>
  );
}

function R4({ r, show, c }: RecordsArtProps) {
  return (
    <View style={abs({ left: 28, right: 28, top: 150, alignItems: 'center' })}>
      <Brand col={c.accent} />
      <Tx size={190} col={c.accent} kind="disp" fit style={[SH, { width: 334, textAlign: 'center', lineHeight: 210 }]}>{String(r.total)}</Tx>
      <Tx size={26} col={c.ink} kind="disp" style={SH}>{r.total === 1 ? 'LIFT RECORD' : 'LIFT RECORDS'}</Tx>
      {r.fresh ? <Tx size={15} col={c.ink} kind="semi" style={{ marginTop: 10, opacity: 0.9 }}>{`${r.fresh} set in the last 2 weeks`}</Tx> : null}
      {show.date ? <Tx size={14} col={c.ink} style={{ marginTop: 6, opacity: 0.8 }}>{r.dateLong}</Tx> : null}
    </View>
  );
}

const ART: Record<string, (p: RecordsArtProps) => ReactNode> = { R1, R2, R3, R4 };
if (__DEV__ && Object.keys(ART).length !== RECORD_TEMPLATES.length) throw new Error('Records styles and drawings are out of step');

/** Draws one records style on the 390 x 693 grid. */
export function RecordsArt({ id, ...p }: RecordsArtProps & { id: string }) {
  const Comp = ART[id];
  return Comp ? <>{Comp(p)}</> : null;
}
